package network.enthusia.competitions.bridge;

import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.WebSocket;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.logging.Handler;
import java.util.logging.Level;
import java.util.logging.LogRecord;
import java.util.logging.Logger;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class OutboundRelayTest {
    private static final String TOKEN = "c".repeat(48);
    private final AtomicInteger bridgeCalls = new AtomicInteger();
    private final List<String> sent = new CopyOnWriteArrayList<>();
    private final List<String> warnings = new CopyOnWriteArrayList<>();
    private HttpServer server;
    private OutboundRelay relay;

    @BeforeEach
    void start() throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/competitions/", exchange -> {
            bridgeCalls.incrementAndGet();
            exchange.getRequestBody().readAllBytes();
            exchange.sendResponseHeaders(200, 2);
            exchange.getResponseBody().write("{}".getBytes());
            exchange.close();
        });
        server.createContext("/v1/connector", exchange -> {
            exchange.sendResponseHeaders(401, -1);
            exchange.close();
        });
        server.start();
        Logger logger = Logger.getAnonymousLogger();
        logger.setUseParentHandlers(false);
        logger.addHandler(new Handler() {
            @Override public void publish(LogRecord entry) { if (entry.getLevel() == Level.WARNING) warnings.add(entry.getMessage()); }
            @Override public void flush() {}
            @Override public void close() {}
        });
        String local = "127.0.0.1:" + server.getAddress().getPort();
        relay = new OutboundRelay(URI.create("ws://" + local + "/v1/connector"), URI.create("http://" + local),
                TOKEN, "h".repeat(48), "", "", 65536, 2, logger);
    }

    @AfterEach
    void stop() {
        relay.close();
        server.stop(0);
    }

    @Test
    void requestsAreTimedFromArrivalAndIgnoreTheWorkerClock() throws Exception {
        WebSocket socket = attachSocket();
        for (long workerOffset : new long[] {-60_000, 0, 60_000}) {
            JsonObject request = request();
            request.addProperty("deadline", System.currentTimeMillis() + workerOffset);
            relay.forward(socket, UUID.randomUUID().toString(), request, System.nanoTime());
        }
        assertEquals(3, bridgeCalls.get());
        assertEquals(List.of(200, 200, 200), sent.stream().map(OutboundRelayTest::status).toList());
    }

    @Test
    void aRequestThatWaitedTooLongNeverReachesTheBridge() throws Exception {
        long received = System.nanoTime() - TimeUnit.MILLISECONDS.toNanos(OutboundRelay.REQUEST_BUDGET_MS + 1);
        relay.forward(attachSocket(), UUID.randomUUID().toString(), request(), received);
        assertEquals(0, bridgeCalls.get());
        assertEquals(400, status(sent.getFirst()));
    }

    @Test
    void aRefusedConnectionIsExplainedOnceWithoutCredentials() throws Exception {
        relay.start();
        for (int i = 0; i < 100 && warnings.isEmpty(); i++) Thread.sleep(50);
        assertEquals(1, warnings.size());
        assertTrue(warnings.getFirst().contains("401"), warnings.getFirst());
        assertFalse(warnings.getFirst().contains(TOKEN));
        relay.warnUnavailable(new java.net.UnknownHostException("secret-host"));
        relay.warnUnavailable(new java.net.UnknownHostException("secret-host"));
        assertEquals(2, warnings.size());
        assertFalse(warnings.get(1).contains("secret-host"));
    }

    private static int status(String frame) {
        return JsonParser.parseString(frame).getAsJsonObject().get("status").getAsInt();
    }

    private static JsonObject request() {
        JsonObject headers = new JsonObject();
        for (String name : List.of("authorization", "content-type", "x-enthusia-timestamp", "x-enthusia-nonce",
                "x-enthusia-content-sha256", "x-enthusia-signature")) headers.addProperty(name, "fixture");
        JsonObject request = new JsonObject();
        request.addProperty("path", "/v1/competitions/player-lookup");
        request.addProperty("body", "e30");
        request.add("headers", headers);
        return request;
    }

    @SuppressWarnings("unchecked")
    private WebSocket attachSocket() throws Exception {
        WebSocket socket = (WebSocket) java.lang.reflect.Proxy.newProxyInstance(getClass().getClassLoader(),
                new Class<?>[] {WebSocket.class}, (proxy, method, arguments) -> switch (method.getName()) {
                    case "sendText" -> {
                        sent.add(arguments[0].toString());
                        yield CompletableFuture.completedFuture(proxy);
                    }
                    case "isInputClosed", "isOutputClosed" -> false;
                    default -> null;
                });
        var field = OutboundRelay.class.getDeclaredField("socket");
        field.setAccessible(true);
        ((AtomicReference<WebSocket>) field.get(relay)).set(socket);
        return socket;
    }
}
