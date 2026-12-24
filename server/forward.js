// homa-telemetry since v1.1.5d: it only passes on what older games still send to this address. The server itself is part of con-duong-anh-hung.
// Needs a Service binding named GAME that points to the Worker con-duong-anh-hung.
const PATHS = /^\/(e|f|forget|config|b\/[a-z]+)$/;
export default {
  async fetch(req, env) {
    if (!PATHS.test(new URL(req.url).pathname)) return new Response("Not found", { status: 404 });
    try { return await env.GAME.fetch(req) } catch (e) {
      console.error(e);   // the game keeps what it wanted to send and tries again later
      return new Response(JSON.stringify({ error: "busy", wait: 900000 }), { status: 503,
        headers: { "content-type": "application/json", "access-control-allow-origin": req.headers.get("origin") || "*", "vary": "origin" } });
    }
  },
};
