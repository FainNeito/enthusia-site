package network.enthusia.competitions.bridge;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.concurrent.Executors;
import java.util.logging.Logger;

/** Synthetic loopback fixture: real native authenticator/nonce ledger and outbound client, no Bukkit/provider calls. */
public final class VerifyOutboundRelay {
    public static void main(String[] args) throws Exception {
        var security = new BridgeConfig.Security("b".repeat(48), "h".repeat(48), 90, 300);
        try (var repository = new BridgeRepository(Path.of(args[1]))) {
            var authenticator = new RequestAuthenticator(security, repository);
            var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 16);
            var worker = Executors.newFixedThreadPool(4);
            server.setExecutor(worker);
            server.createContext("/", exchange -> {
                try {
                    var body = exchange.getRequestBody().readNBytes(65537);
                    var headers = exchange.getRequestHeaders();
                    var result = authenticator.verify(exchange.getRequestMethod(), exchange.getRequestURI().getPath(), body,
                            new RequestAuthenticator.Headers(headers.getFirst("Authorization"), headers.getFirst("X-Enthusia-Timestamp"),
                                headers.getFirst("X-Enthusia-Nonce"), headers.getFirst("X-Enthusia-Content-Sha256"), headers.getFirst("X-Enthusia-Signature")));
                    byte[] output = result.accepted() ? body : ("{\"error\":\"" + result.error() + "\"}").getBytes(StandardCharsets.UTF_8);
                    exchange.sendResponseHeaders(result.status(), output.length);
                    exchange.getResponseBody().write(output);
                    if (result.accepted()) System.out.println("HANDLED " + exchange.getRequestURI().getPath());
                } catch (Exception failure) {
                    exchange.sendResponseHeaders(503, -1);
                } finally { exchange.close(); }
            });
            server.start();
            try (var relay = new OutboundRelay(URI.create(args[0]), URI.create("http://127.0.0.1:" + server.getAddress().getPort()),
                    "c".repeat(48), "h".repeat(48), "connector.access", "a".repeat(48), 65536, 4, Logger.getLogger("fixture"))) {
                relay.start();
                long deadline = System.currentTimeMillis() + 15000;
                while (!relay.connected() && System.currentTimeMillis() < deadline) Thread.sleep(50);
                if (!relay.connected()) throw new IllegalStateException("Relay fixture failed to connect");
                System.out.println("RELAY_READY");
                System.in.read();
            } finally {
                server.stop(0);
                worker.shutdownNow();
            }
        }
    }
}
