package network.enthusia.competitions.bridge;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;

import java.net.URI;
import java.net.ProxySelector;
import java.net.UnknownHostException;
import java.nio.channels.UnresolvedAddressException;
import javax.net.ssl.SSLException;
import java.security.MessageDigest;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.net.http.WebSocket;
import java.net.http.WebSocketHandshakeException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import java.util.logging.Logger;

final class OutboundRelay implements AutoCloseable {
    private static final Set<String> ROUTES = Set.of(
            "/v1/competitions/player-context", "/v1/competitions/player-lookup",
            "/v1/competitions/guild-members", "/v1/competitions/rewards/deliver",
            "/v1/competitions/notifications/submission", "/v1/competitions/notifications/contributor",
            "/v1/competitions/link/register", "/v1/competitions/link/status", "/v1/competitions/link/consume");
    private static final List<String> HEADERS = List.of(
            "authorization", "content-type", "x-enthusia-timestamp", "x-enthusia-nonce",
            "x-enthusia-content-sha256", "x-enthusia-signature");
    private static final int MAX_FRAME = 96 * 1024;
    private static final int MAX_RESPONSE = 256 * 1024;
    private static final long HEARTBEAT_TIMEOUT_MS = 45_000;
    // Just under the Worker's own timeout, so a reply can still be used.
    static final long REQUEST_BUDGET_MS = 4_300;
    private static final long WARNING_REPEAT_NANOS = TimeUnit.MINUTES.toNanos(10);

    private final URI endpoint;
    private final URI loopback;
    private final String connectorToken;
    private final String hmacSecret;
    private final String accessClientId;
    private final String accessClientSecret;
    private final int maxRequestBytes;
    private final Logger logger;
    private final HttpClient client = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(4))
            .proxy(ProxySelector.of(null))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();
    private final ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor(r -> daemon(r, "CompetitionRelay-connect"));
    private final ThreadPoolExecutor workers;
    private final AtomicReference<WebSocket> socket = new AtomicReference<>();
    private final AtomicBoolean connecting = new AtomicBoolean();
    private volatile boolean closed;
    private volatile long lastPong;
    private String lastWarning;
    private long lastWarningAt;

    // Package-private constructor permits a loopback WebSocket fixture. Runtime
    // configuration only permits exact wss:// URLs and the fixed local listener.
    OutboundRelay(URI endpoint, URI loopback, String connectorToken, String hmacSecret, String accessClientId, String accessClientSecret,
                  int maxRequestBytes, int concurrency, Logger logger) {
        this.endpoint = endpoint;
        this.loopback = loopback;
        this.connectorToken = connectorToken;
        this.hmacSecret = hmacSecret;
        this.accessClientId = accessClientId;
        this.accessClientSecret = accessClientSecret;
        this.maxRequestBytes = maxRequestBytes;
        this.logger = logger;
        workers = new ThreadPoolExecutor(concurrency, concurrency, 0, TimeUnit.SECONDS,
                new ArrayBlockingQueue<>(8), r -> daemon(r, "CompetitionRelay-request"));
    }

    private static Thread daemon(Runnable runnable, String name) {
        Thread thread = new Thread(runnable, name);
        thread.setDaemon(true);
        return thread;
    }

    void start() {
        scheduler.scheduleWithFixedDelay(this::tick, 0, 5, TimeUnit.SECONDS);
    }

    boolean connected() {
        WebSocket current = socket.get();
        return current != null && !current.isInputClosed() && !current.isOutputClosed()
                && System.currentTimeMillis() - lastPong <= HEARTBEAT_TIMEOUT_MS;
    }

    private void tick() {
        if (closed) return;
        try {
            WebSocket current = socket.get();
            if (current != null && !connected()) disconnect(current);
            current = socket.get();
            if (current != null) {
                send(current, "ping");
            } else if (connecting.compareAndSet(false, true)) {
                WebSocket.Builder builder = client.newWebSocketBuilder()
                        .connectTimeout(Duration.ofSeconds(4))
                        .header("Authorization", "Bearer " + connectorToken);
                if (!accessClientId.isEmpty()) {
                    builder.header("CF-Access-Client-Id", accessClientId)
                            .header("CF-Access-Client-Secret", accessClientSecret);
                }
                builder.buildAsync(endpoint, new Listener())
                        .whenComplete((ws, error) -> {
                            connecting.set(false);
                            if (error != null && !closed) warnUnavailable(error);
                            if (closed && ws != null) ws.abort();
                        });
            }
        } catch (Exception failure) {
            connecting.set(false);
            warnUnavailable(failure);
        }
    }

    // Says why the relay is down without flooding the log. Never includes exception text, headers or credentials.
    synchronized void warnUnavailable(Throwable error) {
        String reason = failureReason(error);
        long now = System.nanoTime();
        if (reason.equals(lastWarning) && now - lastWarningAt < WARNING_REPEAT_NANOS) return;
        lastWarning = reason;
        lastWarningAt = now;
        logger.warning("Competition relay cannot connect: " + reason + ". Retrying every few seconds.");
    }

    private synchronized void clearWarning() { lastWarning = null; }

    private static String failureReason(Throwable error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof WebSocketHandshakeException handshake) {
                int status = handshake.getResponse() == null ? 0 : handshake.getResponse().statusCode();
                return switch (status) {
                    case 401 -> "HTTP 401, the connector token was refused";
                    case 403 -> "HTTP 403, check the Cloudflare Access credentials";
                    case 404 -> "HTTP 404, check outbound.url";
                    case 503 -> "HTTP 503, the relay Worker is missing its secrets";
                    default -> "HTTP " + status;
                };
            }
            if (cause instanceof UnresolvedAddressException || cause instanceof UnknownHostException) return "the outbound.url host was not found";
            if (cause instanceof SSLException) return "the secure connection failed";
            if (cause instanceof HttpTimeoutException) return "the connection timed out";
        }
        return "network error (" + error.getClass().getSimpleName() + ")";
    }

    private final class Listener implements WebSocket.Listener {
        private final StringBuilder message = new StringBuilder();
        @Override public void onOpen(WebSocket ws) {
            if (closed || !socket.compareAndSet(null, ws)) {
                ws.abort();
                return;
            }
            lastPong = System.currentTimeMillis();
            clearWarning();
            logger.info("Competition relay connected (outbound)");
            ws.request(1);
        }

        @Override public CompletionStage<?> onText(WebSocket ws, CharSequence data, boolean last) {
            if (closed || socket.get() != ws || message.length() + data.length() > MAX_FRAME) {
                disconnect(ws);
                return null;
            }
            message.append(data);
            if (last) {
                String frame = message.toString();
                message.setLength(0);
                if (frame.equals("pong")) lastPong = System.currentTimeMillis();
                else accept(ws, frame);
            }
            ws.request(1);
            return null;
        }

        @Override public CompletionStage<?> onBinary(WebSocket ws, java.nio.ByteBuffer data, boolean last) {
            disconnect(ws);
            return null;
        }

        @Override public CompletionStage<?> onClose(WebSocket ws, int status, String reason) {
            disconnect(ws);
            return null;
        }

        @Override public void onError(WebSocket ws, Throwable error) { disconnect(ws); }
    }

    private void accept(WebSocket ws, String frame) {
        // Measured on this machine only. Comparing clocks with the Worker would refuse
        // every request once the two differ by about a second.
        long received = System.nanoTime();
        String id;
        JsonObject request;
        try {
            request = JsonParser.parseString(frame).getAsJsonObject();
            id = request.get("id").getAsString();
            if (!id.matches("[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}")) throw new IllegalArgumentException();
        } catch (Exception error) {
            disconnect(ws);
            return;
        }
        try {
            workers.execute(() -> forward(ws, id, request, received));
        } catch (RejectedExecutionException error) {
            reply(ws, id, 503, error("relay_busy"));
        }
    }

    private static long remaining(long received) {
        return REQUEST_BUDGET_MS - TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - received);
    }

    void forward(WebSocket ws, String id, JsonObject request, long received) {
        if (closed || socket.get() != ws) return;
        try {
            String path = request.get("path").getAsString();
            if (!ROUTES.contains(path) || remaining(received) <= 0) {
                reply(ws, id, 400, error("invalid_or_expired_request"));
                return;
            }
            String encoded = request.get("body").getAsString();
            if (encoded.length() > (maxRequestBytes * 4 + 2) / 3 || !encoded.matches("[A-Za-z0-9_-]+")) {
                reply(ws, id, 413, error("request_too_large"));
                return;
            }
            byte[] bytes = Base64.getUrlDecoder().decode(encoded);
            if (bytes.length > maxRequestBytes || !Base64.getUrlEncoder().withoutPadding().encodeToString(bytes).equals(encoded)) {
                reply(ws, id, 400, error("invalid_body"));
                return;
            }
            JsonObject headers = request.getAsJsonObject("headers");
            HttpRequest.Builder builder = HttpRequest.newBuilder(loopback.resolve(path))
                    .timeout(Duration.ofMillis(Math.max(1, remaining(received))))
                    .POST(HttpRequest.BodyPublishers.ofByteArray(bytes));
            for (String header : HEADERS) {
                String value = headers.get(header).getAsString();
                if (value.length() > 1024 || value.indexOf('\r') >= 0 || value.indexOf('\n') >= 0) throw new IllegalArgumentException();
                builder.header(header, value);
            }
            // Only the existing loopback handler executes a request and verifies
            // its bearer, HMAC, exact body, timestamp and durable nonce.
            if (closed || socket.get() != ws || remaining(received) <= 0) return;
            HttpResponse<byte[]> result = client.send(builder.build(), HttpResponse.BodyHandlers.ofByteArray());
            if (result.body().length > MAX_RESPONSE) {
                reply(ws, id, 502, error("response_too_large"));
            } else {
                reply(ws, id, result.statusCode(), result.body());
            }
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
        } catch (Exception failure) {
            reply(ws, id, 503, error("bridge_unavailable"));
        }
    }

    private static byte[] error(String code) {
        return ("{\"error\":\"" + code + "\"}").getBytes(StandardCharsets.UTF_8);
    }

    private void reply(WebSocket ws, String id, int status, byte[] body) {
        JsonObject result = new JsonObject();
        result.addProperty("id", id);
        result.addProperty("status", status);
        result.addProperty("body", Base64.getUrlEncoder().withoutPadding().encodeToString(body));
        try {
            String hash = Base64.getUrlEncoder().withoutPadding().encodeToString(MessageDigest.getInstance("SHA-256").digest(body));
            String canonical = "RESPONSE\n" + id + "\n" + status + "\n" + hash;
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(hmacSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            result.addProperty("signature", Base64.getUrlEncoder().withoutPadding().encodeToString(mac.doFinal(canonical.getBytes(StandardCharsets.UTF_8))));
            send(ws, result.toString());
        } catch (Exception failure) {
            disconnect(ws);
        }
    }

    private void send(WebSocket ws, String frame) {
        if (closed || socket.get() != ws) return;
        // Java's WebSocket permits only one outstanding text send.
        synchronized (ws) {
            if (closed || socket.get() != ws) return;
            try { ws.sendText(frame, true).get(2, TimeUnit.SECONDS); }
            catch (InterruptedException interrupted) { Thread.currentThread().interrupt(); disconnect(ws); }
            catch (Exception failure) { disconnect(ws); }
        }
    }

    private void disconnect(WebSocket ws) {
        if (socket.compareAndSet(ws, null) && !closed) logger.info("Competition relay disconnected; retrying");
        ws.abort();
    }

    @Override public void close() {
        closed = true;
        WebSocket current = socket.getAndSet(null);
        if (current != null) current.abort();
        scheduler.shutdownNow();
        workers.shutdownNow();
        client.shutdownNow();
    }
}
