// Publica o Futebol de Terça. Uso: node deploy.mjs access | worker | dominio
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
const dir = path.dirname(fileURLToPath(import.meta.url)), p = (...x) => path.join(dir, ...x);
const E = {}; for (const l of fs.readFileSync("D:/CLAUDE/.env.meta", "utf8").split(/\r?\n/)) { const m = l.match(/^([A-Z0-9_]+)=(.*)/); if (m) E[m[1]] = m[2].replace(/^["']|["']$/g, "").replace(/\s+#.*$/, "").trim(); }
const A = "/accounts/" + E.CLOUDFLARE_ACCOUNT_ID, HOST = "futebasmaroto.com.br", S = "futebol-terca", TEAM = "jolly-dawn-767d.cloudflareaccess.com";
const cf = async (tok, metodo, c, corpo) => { const fd = corpo instanceof FormData; const r = await fetch("https://api.cloudflare.com/client/v4" + c, { method: metodo, headers: { Authorization: "Bearer " + tok, ...(fd ? {} : { "content-type": "application/json" }) }, body: fd ? corpo : corpo && JSON.stringify(corpo) }); const j = await r.json(); if (!j.success) throw new Error(metodo + " " + c + " " + JSON.stringify(j.errors)); return j.result; };
const TIPOS = { html: "text/html", css: "text/css", js: "text/javascript", json: "application/json" };
export function telas() {
  const o = {};
  for (const f of fs.readdirSync(p("web"))) { const t = TIPOS[f.split(".").pop()]; if (t) o["/" + f.replace(/^index\.html$/, "").replace(/\.html$/, "")] = [t, fs.readFileSync(p("web", f), "utf8")]; }
  o["/admin"] = [TIPOS.html, o["/"][1].replace("<title>Futebol de Terça", "<title>Admin, Futebol de Terça").replace("<h1>Futebol de Terça", "<h1>Admin da pelada").replace("/site.js", "/admin.js").replace(/<link rel="manifest"[^>]*>/, "").replaceAll('"/estilo.css"', '"/estilo.css"')];
  return "export const ARQ = " + JSON.stringify(o) + ";";
}
const acao = {
  async access() { // login do /admin: só o Bruno, código por e-mail
    const T = E.CLOUDFLARE_API_TOKEN, dom = HOST + "/admin";
    let app = (await cf(T, "GET", A + "/access/apps")).find((a) => a.name === "Futebol de Terça (admin)");
    if (app) app = await cf(T, "PUT", `${A}/access/apps/${app.id}`, { name: app.name, domain: dom, destinations: [dom, "futebol.brunotropolis.com.br/admin"].map((uri) => ({ type: "public", uri })), type: app.type, session_duration: app.session_duration, app_launcher_visible: false, auto_redirect_to_identity: true, allowed_idps: app.allowed_idps, policies: app.policies.map((x, i) => ({ id: x.id, precedence: i + 1 })) });
    if (!app) {
      const otp = (await cf(T, "GET", A + "/access/identity_providers")).find((i) => i.type === "onetimepin").id;
      app = await cf(T, "POST", A + "/access/apps", { name: "Futebol de Terça (admin)", domain: dom, type: "self_hosted", session_duration: "720h", app_launcher_visible: false, auto_redirect_to_identity: true, allowed_idps: [otp] });
      await cf(T, "POST", `${A}/access/apps/${app.id}/policies`, { name: "Bruno", decision: "allow", include: [{ email: { email: "contato@brunotropolis.com.br" } }] });
    }
    fs.writeFileSync(p(".access.json"), JSON.stringify({ id: app.id, aud: app.aud })); console.log("access ok", app.domain);
  },
  async worker() {
    const T = E.CLOUDFLARE_WORKERS_TOKEN, fd = new FormData(), { aud } = JSON.parse(fs.readFileSync(p(".access.json")));
    const txt = (name, text) => ({ type: "plain_text", name, text });
    fd.append("metadata", new Blob([JSON.stringify({ main_module: "worker.js", compatibility_date: "2026-01-01", observability: { enabled: true }, bindings: [{ type: "secret_text", name: "SUPABASE_KEY", text: E.SUPABASE_SERVICE_ROLE_OFERTAS_BETA }, txt("SUPABASE_URL", E.SUPABASE_URL_OFERTAS_BETA), txt("ACCESS_AUD", aud), txt("ACCESS_TEAM", TEAM), txt("HOST", HOST)] })], { type: "application/json" }));
    for (const [n, c] of [["worker.js", fs.readFileSync(p("worker/worker.js"))], ["regras.js", fs.readFileSync(p("worker/regras.js"))], ["telas.js", telas()]]) fd.append(n, new Blob([c], { type: "application/javascript+module" }), n);
    for (const n of ["arte.jpg", "og.jpg", "fundo.jpg", "icone.png"]) fd.append(n, new Blob([fs.readFileSync(p("web", n))], { type: "application/octet-stream" }), n);
    await cf(T, "PUT", `${A}/workers/scripts/${S}`, fd); console.log("worker ok");
    await cf(T, "POST", `${A}/workers/scripts/${S}/subdomain`, { enabled: false });
  },
  // O endereço antigo (futebol.brunotropolis.com.br) chega pela rota no painel da Cloudflare e abre o app direto (reserva).
  async dominio() {
    const T = E.CLOUDFLARE_WORKERS_TOKEN, zona = (await cf(T, "GET", "/zones?name=" + HOST))[0].id;
    for (const h of [HOST, "www." + HOST]) console.log("dominio ok", (await cf(T, "PUT", A + "/workers/domains", { hostname: h, service: S, zone_id: zona, environment: "production" })).hostname);
  },
};
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { if (!acao[process.argv[2]]) console.log("use: access | worker | dominio"); else await acao[process.argv[2]](); }
