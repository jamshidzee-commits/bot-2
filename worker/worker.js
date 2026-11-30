// Cloudflare Worker: принимает заказ из мини-приложения и отдаёт его боту.
// Переменные Worker: BOT_TOKEN (Secret), привязка KV: ORDERS.
const CORS = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type,x-auth", "Access-Control-Allow-Methods": "GET,POST,OPTIONS"};
const J = (o, st = 200) => new Response(JSON.stringify(o), {status: st, headers: {...CORS, "content-type": "application/json"}});
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
async function hmac(key, msg) {
  const k = await crypto.subtle.importKey("raw", key, {name: "HMAC", hash: "SHA-256"}, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(msg)));
}
// Проверка подписи Telegram initData → объект пользователя или null
async function checkInit(initData, token) {
  const p = new URLSearchParams(initData), hash = p.get("hash");
  if (!hash) return null;
  p.delete("hash");
  const str = [...p.entries()].map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const sig = hex(await hmac(await hmac(enc.encode("WebAppData"), token), str));
  if (sig !== hash || Date.now() / 1000 - Number(p.get("auth_date") || 0) > 86400) return null;
  try { return JSON.parse(p.get("user")); } catch { return null; }
}
const clip = (v, n) => String(v == null ? "" : v).slice(0, n);
export default {
  async fetch(req, env) {
    if (req.method === "OPTIONS") return new Response(null, {headers: CORS});
    const url = new URL(req.url);
    if (req.method === "POST" && url.pathname === "/order") {
      let b; try { b = await req.json(); } catch { return J({error: "bad json"}, 400); }
      const u = await checkInit(b.initData || "", env.BOT_TOKEN);
      if (!u) return J({error: "bad initData"}, 403);
      const o = b.order || {};
      const ph = String(o.phone || "").replace(/\D/g, "");
      if (ph.length !== 9 || !o.items) return J({error: "bad order"}, 400);
      const id = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
      const rec = {user: String(u.id), order: {name: clip(o.name, 80), phone: ph, ri: Number(o.ri), di: Number(o.di),
                   street: clip(o.street, 200), comment: clip(o.comment, 300), items: clip(o.items, 300)}};
      await env.ORDERS.put(id, JSON.stringify(rec), {expirationTtl: 86400});
      return J({id});
    }
    const m = url.pathname.match(/^\/order\/([0-9a-f]{16})$/);
    if (req.method === "GET" && m) {   // только бот: X-Auth = sha256(BOT_TOKEN)
      const want = hex(await crypto.subtle.digest("SHA-256", enc.encode(env.BOT_TOKEN)));
      if (req.headers.get("x-auth") !== want) return J({error: "forbidden"}, 403);
      const v = await env.ORDERS.get(m[1]);
      if (!v) return J({error: "not found"}, 404);
      await env.ORDERS.delete(m[1]);
      return J(JSON.parse(v));
    }
    return J({ok: true});
  },
};
