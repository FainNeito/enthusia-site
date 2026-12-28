# Outbound-only Competition Bridge (opt-in)

This transport is an alternative when the Minecraft host cannot run a Cloudflare Tunnel connector alongside Java. It does not require any inbound allocation, host-side process, firewall change, or startup-command change.

```
Website Pages / competition jobs -- HTTPS, bearer + request HMAC --> dedicated Worker
       Worker + one SQLite-backed Durable Object <-- outbound WSS/443 -- Minecraft plugin
                                                                         |
                                                                         +-- 127.0.0.1:8765
```

The original nine loopback routes, request bytes, permissions, reward provider and nonce ledger remain authoritative. The new Worker also verifies the website's signature before forwarding. The connector uses a distinct token to authenticate its socket and signs every response with the original HMAC secret. Requests are not buffered while Minecraft is offline or automatically retried on reconnect. Responses are bound to one request and the exact connector socket; invalid, late and forged responses are rejected. A dropped response after a side effect is **not** proof the operation failed; use the existing durable reward ledger and delivery ID before considering a retry. No player data or secrets are written to Durable Object storage. No arbitrary URL, command, path, or HTTP header forwarding is supported.

The dedicated Worker is an HTTPS/WSS internet endpoint, **not** an exposed Minecraft bridge port. Its outer authentication rejects unauthenticated clients, and the inner bridge independently re-checks signed requests. Use one isolated Worker and three unique high-entropy secrets per environment. Do not reuse the market, staff or shared SMP Test routes. For an Access-protected hostname, issue distinct Service Auth credentials for the site and connector. Both the website's existing configuration and the connector's opt-in Access settings support the standard headers; the Worker still independently checks the bearer and HMAC. Do not reuse the site's token on Minecraft. Access is not enabled by the example file.

The connector times each request from when it arrives, so the relay itself does not compare the two clocks. The signature check still does, within `security.max-clock-skew-seconds`. If the relay cannot connect, the server log gives the reason, at most every ten minutes unless the reason changes.

## Local contract test

Build the exact candidate plugin, then run:

```sh
mvn -B -f minecraft/competition-bridge/pom.xml verify
npm ci --prefix cloudflare/competition-relay
npm test --prefix cloudflare/competition-relay -- "$PWD/minecraft/competition-bridge/target/competition-bridge-1.0.0-SNAPSHOT.jar"
```

The test starts a local Cloudflare runtime and the actual Java outbound client. A synthetic loopback endpoint uses the native RequestAuthenticator and SQLite nonce ledger. It tests exact website-signed UTF-8 payloads on all nine routes, denial cases, reconnect, timeout and signed replies. It does not start Bukkit, call providers, issue rewards, send any Discord messages, or prove real host connectivity.

## Protected rehearsal

1. Create a **separate** Cloudflare Worker and private test hostname using a copy of `wrangler.example.toml`. The example has no routes and does not deploy automatically. Use a dedicated test D1/R2 and Access-protected preview site; unlisted competitions alone are not private. Verify the account's Cloudflare Worker/Durable Objects limits before deployment (SQLite-backed objects support Free plans; hibernatable socket idle pings minimize usage).
2. Set Worker secrets `RELAY_CONNECTOR_TOKEN`, `COMPETITION_BRIDGE_BEARER_TOKEN`, and `COMPETITION_BRIDGE_HMAC_SECRET`. They must be distinct (at least 32 characters). Never commit or print the values. Do not enable request-body logs.
3. On the test plugin, set the existing bridge security pair as before. Keep `server.enabled: true`, `server.bind-host: 127.0.0.1`, `server.allow-non-loopback-bind: false`. Enable `outbound.enabled: true`, set `outbound.url: wss://<test-host>/v1/connector`, and provide `ENTHUSIA_COMPETITION_RELAY_CONNECTOR_TOKEN` or `outbound.connector-token` in the secured plugin config. This feature is **off by default**; old configuration remains valid.
4. Start the isolated backend only. Confirm `/competitionbridge status` shows the outbound relay connected, listener loopback only, and the intended providers. Set the preview Pages/jobs `COMPETITION_BRIDGE_ORIGIN=https://<test-host>` and existing bearer/HMAC secrets. The existing Pages signer is unchanged. Do not turn on or repurpose production jobs. When Access is required, keep `COMPETITION_BRIDGE_ACCESS_REQUIRED=true` and set the site's existing Access client pair. Enable `outbound.access-required: true` and supply the separate connector's `ENTHUSIA_COMPETITION_RELAY_ACCESS_CLIENT_ID` and `ENTHUSIA_COMPETITION_RELAY_ACCESS_CLIENT_SECRET` (or the corresponding secured plugin configuration keys). Configure a deny-by-default Access Service Auth policy for the dedicated relay hostname; verify both identities can reach only that application. Do not disable an existing Access policy.
5. Verify signed request success, unsigned/malformed/replayed denial, cold boot, reconnect, reload, timeouts, concurrent requests, plugin shutdown, actual provider compatibility, and exact artifact digest. Create an ordinary-player entry, independent staff review, independent vote, and results in the protected test only. No actual production rewards.
6. Production release requires independently reviewed merge, exact built and staged artifact verification, comparison with running/queued server builds, confirmed TLS egress on the intended Bloom backend, verified schema and effective secrets, Discord staff notification destination, account linking/command whitelist, and explicit release approval. Staff status `bridge.configured` only validates environment configuration; a successful signed native request is the transport readiness evidence.

## Rollback

Disable `outbound.enabled` and reload only the competition bridge or roll back its artifact/config at an approved restart. Turn off the Worker route, disconnect the active connector and rotate its token to revoke access. A new request only selects sockets authenticated with the current token; verify deployment and disconnection before resuming traffic. Do not remove or replay the native reward/nonce/link databases. Restore the previous Pages bridge settings as a pair. Do not activate the legacy direct HTTP listener on an external address.
