import worker, { CompetitionRelay } from "./src/index.js";
export { CompetitionRelay };

export default {
  async fetch(request, env) {
    const socket = new URL(request.url).pathname === "/v1/connector";
    const id = socket ? "connector.access" : "site.access";
    const secret = socket ? "a".repeat(48) : "s".repeat(48);
    if (request.headers.get("CF-Access-Client-Id") !== id
          || request.headers.get("CF-Access-Client-Secret") !== secret) {
      return new Response(JSON.stringify({error:"fixture_access_denied"}), {status:403});
    }
    return worker.fetch(request, env);
  }
};
