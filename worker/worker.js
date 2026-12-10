// futebasmaroto.com.br: serve as telas e fala com o Supabase (tabelas fut_*, fechadas).
// /admin e /admin/api ficam atrás do Cloudflare Access, e o token é conferido de novo aqui dentro.
// O que é público (/api) nunca devolve telefone nem nível.
import { proximaTerca, dividir, resumo, inicio, corte, fim, fechaVoto, votando } from "./regras.js";
import { ARQ } from "./telas.js";
import arte from "./arte.jpg";
import og from "./og.jpg";
import fundo from "./fundo.jpg";
import icone from "./icone.png";

const ADMINS = ["contato@brunotropolis.com.br"];
const IMG = { "/arte.jpg": [arte, "image/jpeg"], "/og.jpg": [og, "image/jpeg"], "/fundo.jpg": [fundo, "image/jpeg"], "/icone.png": [icone, "image/png"] };
const POS = ["Zagueiro", "Meia", "Ponta", "Atacante"];
const SEG = {
  "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "same-origin",
  "content-security-policy": "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' blob: data:; base-uri 'none'; frame-ancestors 'none'",
};
class Erro extends Error { constructor(m, s = 400) { super(m); this.s = s; } }
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...SEG, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

/* ---------- banco ---------- */
async function db(env, metodo, caminho, corpo, prefer) {
  const r = await fetch(env.SUPABASE_URL + "/rest/v1/" + caminho, {
    method: metodo, body: corpo === undefined ? undefined : JSON.stringify(corpo),
    headers: { apikey: env.SUPABASE_KEY, Authorization: "Bearer " + env.SUPABASE_KEY, "content-type": "application/json", Prefer: prefer || "return=minimal" },
  });
  if (!r.ok) { console.log("banco", r.status, caminho.split("?")[0], await r.text()); throw new Erro("Não consegui falar com o banco. Tenta de novo.", 502); }
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
async function tudo(env, caminho) { // o Supabase corta em 1000 linhas
  const out = [];
  for (let o = 0; ; o += 1000) { const p = await db(env, "GET", caminho + "&limit=1000&offset=" + o); out.push(...p); if (p.length < 1000) return out; }
}
async function carregar(env, agora) {
  const terca = proximaTerca(agora);
  let [jogadores, partidas, notas] = await Promise.all([
    tudo(env, "fut_jogadores?select=*&order=nome"), tudo(env, "fut_partidas?select=*&order=data.desc"),
    tudo(env, "fut_notas?select=partida_id,avaliador_id,avaliado_id,nota&order=partida_id,avaliador_id,avaliado_id"),
  ]);
  if (!partidas.some((p) => p.data === terca)) {
    await db(env, "POST", "fut_partidas?on_conflict=data", { data: terca }, "resolution=ignore-duplicates,return=minimal");
    partidas = await tudo(env, "fut_partidas?select=*&order=data.desc");
  }
  const jogo = partidas.find((p) => p.data === terca);
  const presencas = await tudo(env, `fut_presencas?select=*&partida_id=eq.${jogo.id}&order=jogador_id`);
  return { agora, jogadores, partidas, notas, jogo, presencas };
}
function montar(d) {
  const { agora, jogadores, partidas, notas, jogo, presencas } = d;
  const voto = partidas.find((p) => p.status !== "cancelada" && p.time_preto.length && votando(p.data, agora));
  const { historico, ranking } = resumo(partidas, notas, agora);
  return {
    agora,
    jogo: { id: jogo.id, data: jogo.data, status: jogo.status, inicio: inicio(jogo.data), corte: corte(jogo.data), fim: fim(jogo.data), preto: jogo.time_preto, vermelho: jogo.time_vermelho, ...dividir(jogo.data, presencas, jogadores, agora) },
    voto: voto ? { id: voto.id, data: voto.data, fecha: fechaVoto(voto.data), preto: voto.time_preto, vermelho: voto.time_vermelho } : null,
    historico, ranking,
    jogadores: jogadores.map((j) => ({ id: j.id, nome: j.nome, curto: j.apelido || j.nome, tipo: j.tipo, pos: j.posicoes, ativo: j.ativo })),
  };
}

/* ---------- validação ---------- */
const texto = (v, min, max, rotulo) => { const s = String(v ?? "").replace(/[<>\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim(); if (s.length < min || s.length > max) throw new Erro(`${rotulo}: use de ${min} a ${max} letras.`); return s; };
const posicoes = (v) => [...new Set(Array.isArray(v) ? v : [])].filter((p) => POS.includes(p)).slice(0, 3);
const fone = (v) => { const s = String(v ?? "").replace(/\D/g, ""); if (!s) return null; if (s.length < 10 || s.length > 13) throw new Erro("Confere o WhatsApp: precisa do DDD."); return s; };
const quem = (d, id) => { const j = d.jogadores.find((x) => x.id === id && x.ativo); if (!j) throw new Erro("Não achei esse jogador na lista."); return j; };

async function marcar(env, d, j, status, forcar) {
  const antes = d.presencas.find((p) => p.jogador_id === j.id);
  const l = { partida_id: d.jogo.id, jogador_id: j.id, status, forcar: !!forcar };
  // confirmar de novo não perde o lugar na fila
  l.respondido_em = antes && antes.status === status ? antes.respondido_em : new Date(d.agora).toISOString();
  await db(env, "POST", "fut_presencas?on_conflict=partida_id,jogador_id", l, "resolution=merge-duplicates,return=minimal");
}
function jogoAberto(d) {
  if (d.jogo.status === "cancelada") throw new Erro("O jogo desta terça foi cancelado.");
  if (d.agora >= inicio(d.jogo.data)) throw new Erro("O jogo já começou.");
}

/* ---------- rotas públicas ---------- */
const PUB = {
  async presenca(env, d, b) {
    jogoAberto(d); const j = quem(d, b.jogador);
    if (!["vou", "nao"].includes(b.status)) throw new Erro("Resposta inválida.");
    const antes = d.presencas.find((p) => p.jogador_id === j.id);
    await marcar(env, d, j, b.status, b.status === "vou" && antes?.forcar);
  },
  async avulso(env, d, b) {
    jogoAberto(d);
    const nome = texto(b.nome, 2, 40, "Nome"), telefone = fone(b.telefone);
    const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    if (d.jogadores.some((j) => norm(j.nome) === norm(nome))) throw new Erro("Esse nome já está na lista. Procura ele acima, ou põe o sobrenome.");
    if (d.jogadores.filter((j) => d.agora - Date.parse(j.criado_em) < 864e5).length >= 15) throw new Erro("Muita gente nova hoje. Fala com o Bruno.", 429);
    const [j] = await db(env, "POST", "fut_jogadores", { nome, telefone, posicoes: posicoes(b.posicoes), apelido: nome.length > 14 ? nome.split(" ")[0].slice(0, 14) : null }, "return=representation");
    await marcar(env, d, j, "vou");
    return { novo: j.id };
  },
  async votar(env, d, b) {
    const p = d.partidas.find((x) => x.id === b.partida);
    if (!p || p.status === "cancelada" || !votando(p.data, d.agora)) throw new Erro("A votação desse jogo já fechou.");
    const times = [...p.time_preto, ...p.time_vermelho];
    if (!times.includes(b.eu)) throw new Erro("Só vota quem jogou.");
    const l = Object.entries(b.notas || {}).filter(([id, n]) => times.includes(id) && id !== b.eu && Number.isInteger(n) && n >= 0 && n <= 10)
      .map(([id, nota]) => ({ partida_id: p.id, avaliador_id: b.eu, avaliado_id: id, nota }));
    if (!l.length) throw new Erro("Dá pelo menos uma nota.");
    await db(env, "POST", "fut_notas?on_conflict=partida_id,avaliador_id,avaliado_id", l, "resolution=merge-duplicates,return=minimal");
  },
};

/* ---------- rotas do admin ---------- */
const partida = (d, id) => { const p = d.partidas.find((x) => x.id === id); if (!p) throw new Erro("Jogo não encontrado."); return p; };
const ADM = {
  async presenca(env, d, b) {
    const j = quem(d, b.jogador);
    if (b.status === "limpar") return void (await db(env, "DELETE", `fut_presencas?partida_id=eq.${d.jogo.id}&jogador_id=eq.${encodeURIComponent(j.id)}`));
    if (!["vou", "nao"].includes(b.status)) throw new Erro("Resposta inválida.");
    await marcar(env, d, j, b.status, b.status === "vou");
  },
  async jogo(env, d, b) {
    if (!["aberta", "cancelada"].includes(b.status)) throw new Erro("Situação inválida.");
    await db(env, "PATCH", "fut_partidas?id=eq." + partida(d, b.id).id, { status: b.status });
  },
  async times(env, d, b) {
    const p = partida(d, b.id), a = b.preto, v = b.vermelho;
    if (!Array.isArray(a) || !Array.isArray(v) || a.length > 11 || v.length > 11 || new Set([...a, ...v]).size !== a.length + v.length || [...a, ...v].some((id) => !d.jogadores.some((j) => j.id === id))) throw new Erro("Times inválidos.");
    await db(env, "PATCH", "fut_partidas?id=eq." + p.id, { time_preto: a, time_vermelho: v });
  },
  async placar(env, d, b) {
    const p = partida(d, b.id), n = (x) => (x === null || x === "" ? null : Number.isInteger(+x) && +x >= 0 && +x <= 99 ? +x : NaN);
    const a = n(b.preto), v = n(b.vermelho);
    if (Number.isNaN(a) || Number.isNaN(v) || (a === null) !== (v === null)) throw new Erro("Preenche os dois placares.");
    await db(env, "PATCH", "fut_partidas?id=eq." + p.id, { placar_preto: a, placar_vermelho: v });
  },
  async jogador(env, d, b) {
    const nivel = Number(b.nivel);
    if (!(nivel >= 0 && nivel <= 10)) throw new Erro("Nível vai de 0 a 10.");
    const l = { nome: texto(b.nome, 2, 40, "Nome"), apelido: b.apelido ? texto(b.apelido, 1, 14, "Nome na camisa") : null, telefone: fone(b.telefone), tipo: b.tipo === "mensalista" ? "mensalista" : "avulso", posicoes: posicoes(b.posicoes), nivel, ativo: b.ativo !== false };
    if (b.id) await db(env, "PATCH", "fut_jogadores?id=eq." + encodeURIComponent(b.id), l); else await db(env, "POST", "fut_jogadores", l);
  },
};

/* ---------- login do admin (Cloudflare Access) ---------- */
const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
let certs = null, certsEm = 0;
async function admin(req, env) {
  const tok = req.headers.get("Cf-Access-Jwt-Assertion") || (req.headers.get("cookie") || "").match(/CF_Authorization=([^;]+)/)?.[1];
  try {
    const [h, p, s] = tok.split("."), ler = (x) => JSON.parse(new TextDecoder().decode(b64(x)));
    const head = ler(h), body = ler(p);
    if (!certs || Date.now() - certsEm > 36e5) { certs = (await (await fetch(`https://${env.ACCESS_TEAM}/cdn-cgi/access/certs`)).json()).keys; certsEm = Date.now(); }
    const jwk = certs.find((k) => k.kid === head.kid); if (!jwk) return false;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    return (await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64(s), new TextEncoder().encode(h + "." + p))) && [].concat(body.aud).includes(env.ACCESS_AUD)
      && body.iss === "https://" + env.ACCESS_TEAM && body.exp * 1000 > Date.now() && ADMINS.includes(String(body.email || "").toLowerCase());
  } catch { return false; }
}

const ANTIGAS = { "/presenca.html": "/", "/confirmar.html": "/", "/app.html": "/", "/cadastro.html": "/", "/index.html": "/", "/times.html": "/", "/avaliar.html": "/", "/admin.html": "/admin" };

export default {
  async fetch(req, env) {
    const u = new URL(req.url), c = u.pathname.length > 1 ? u.pathname.replace(/\/+$/, "") : "/";
    try {
      // www e http vão pro oficial. O endereço antigo abre o app direto: serve de reserva se o DNS do novo falhar
      if (env.HOST && (u.host.startsWith("www.") || u.protocol === "http:")) return Response.redirect("https://" + u.host.replace(/^www\./, "") + u.pathname + u.search, 301);
      const eAdmin = c === "/admin" || c.startsWith("/admin/");
      if (eAdmin && !(await admin(req, env))) return new Response("Só com login.", { status: 403, headers: SEG });
      const m = c.match(/^(\/admin)?\/api\/([a-z]+)$/);
      if (m) {
        const agora = Date.now();
        if (req.method === "GET" && m[2] === "estado") {
          const d = await carregar(env, agora), o = montar(d);
          if (eAdmin) {
            const R = new Map(o.ranking.map((r) => [r.id, r]));
            o.admin = d.jogadores.map((j) => ({ ...j, jogos: R.get(j.id)?.jogos || 0, nota: R.get(j.id)?.nota ?? null }));
            o.partidas = d.partidas.map((p) => ({ ...p, votantes: new Set(d.notas.filter((n) => n.partida_id === p.id).map((n) => n.avaliador_id)).size }));
          }
          return json(o);
        }
        const f = (eAdmin ? ADM : PUB), acao = Object.hasOwn(f, m[2]) && f[m[2]];
        if (req.method !== "POST" || !acao) throw new Erro("Não existe.", 404);
        if (req.headers.get("origin") !== u.origin || !(req.headers.get("content-type") || "").startsWith("application/json")) throw new Erro("Pedido recusado.", 403);
        const t = await req.text(); if (t.length > 8000) throw new Erro("Pedido grande demais.", 413);
        let b; try { b = JSON.parse(t); } catch { throw new Erro("Pedido inválido."); }
        if (!b || typeof b !== "object") throw new Erro("Pedido inválido.");
        const r = await acao(env, await carregar(env, agora), b);
        return json({ ok: true, ...r });
      }
      if (ANTIGAS[c]) return Response.redirect(u.origin + ANTIGAS[c], 302);
      if (IMG[c]) return new Response(IMG[c][0], { headers: { ...SEG, "content-type": IMG[c][1], "cache-control": "public, max-age=86400" } });
      if (Object.hasOwn(ARQ, c)) return new Response(ARQ[c][1], { headers: { ...SEG, "content-type": ARQ[c][0] + "; charset=utf-8", "cache-control": "no-cache" } });
      return new Response("Página não encontrada.", { status: 404, headers: SEG });
    } catch (e) {
      if (e instanceof Erro) return json({ erro: e.message }, e.s);
      console.log(e.stack); return json({ erro: "Deu erro aqui. Tenta de novo." }, 500);
    }
  },
};
