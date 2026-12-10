// Teste local (só nesta máquina, sem login): node dev.mjs  >  http://localhost:3335 e /admin. Usa o banco de verdade.
import fs from "fs"; import http from "http"; import path from "path"; import os from "os"; import { fileURLToPath, pathToFileURL } from "url"; import { telas } from "./deploy.mjs";
const dir = path.dirname(fileURLToPath(import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fut-"));
const E = {}; for (const l of fs.readFileSync("D:/CLAUDE/.env.meta", "utf8").split(/\r?\n/)) { const m = l.match(/^([A-Z0-9_]+)=(.*)/); if (m) E[m[1]] = m[2].replace(/^["']|["']$/g, "").trim(); }
const env = { SUPABASE_URL: E.SUPABASE_URL_OFERTAS_BETA, SUPABASE_KEY: E.SUPABASE_SERVICE_ROLE_OFERTAS_BETA };
let n = 0; const PORTA = +process.env.PORT || 3335;
http.createServer(async (q, s) => {
  const d = path.join(tmp, "v" + n++); fs.mkdirSync(d); // recarrega o código a cada pedido
  fs.writeFileSync(path.join(d, "regras.mjs"), fs.readFileSync(path.join(dir, "worker/regras.js"))); fs.writeFileSync(path.join(d, "telas.mjs"), telas());
  fs.writeFileSync(path.join(d, "w.mjs"), 'import fs from "fs";' + fs.readFileSync(path.join(dir, "worker/worker.js"), "utf8").replace(/import (\w+) from "\.\/(\w+\.(?:jpg|png))";/g, (_, v, f) => `const ${v}=fs.readFileSync(${JSON.stringify(path.join(dir, "web", f))});`).replace("./regras.js", "./regras.mjs").replace("./telas.js", "./telas.mjs").replace("!(await admin(req, env))", "false"));
  const w = (await import(pathToFileURL(path.join(d, "w.mjs")).href)).default, b = []; for await (const c of q) b.push(c);
  const h = { ...q.headers }; if (h.origin === "http://localhost:" + PORTA) h.origin = "https://localhost"; delete h.host; delete h.connection; delete h["content-length"];
  const r = await w.fetch(new Request("https://localhost" + q.url, { method: q.method, headers: h, body: b.length ? Buffer.concat(b) : undefined }), env);
  s.writeHead(r.status, Object.fromEntries(r.headers)); s.end(Buffer.from(await r.arrayBuffer())); fs.rmSync(d, { recursive: true });
}).listen(PORTA, "127.0.0.1", () => console.log("ok " + PORTA));
