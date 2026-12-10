export const $ = (s, r = document) => r.querySelector(s);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
export const POS = ["Zagueiro", "Meia", "Ponta", "Atacante"];
const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
export const dm = (d) => d.slice(8, 10) + "/" + d.slice(5, 7);
export const longo = (d) => DIAS[new Date(d + "T12:00:00Z").getUTCDay()] + ", " + dm(d);
export const plural = (n, um, varios) => n + " " + (n === 1 ? um : varios);

let base = "/api/";
export const usarAdmin = () => (base = "/admin/api/");
export async function pedir(rota, corpo) {
  let r, j;
  try {
    r = await fetch(base + rota, corpo ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corpo) } : {});
    j = await r.json();
  } catch { throw new Error("Sem conexão. Tenta de novo."); }
  if (!r.ok) throw new Error(j.erro || "Deu erro. Tenta de novo.");
  return j;
}
let tmr;
export function aviso(t, ruim) {
  const a = $("#aviso"); a.textContent = t; a.className = ruim ? "ruim" : "";
  try { a.hidePopover(); } catch {}
  try { a.showPopover(); } catch {}
  clearTimeout(tmr); tmr = setTimeout(() => { try { a.hidePopover(); } catch {} }, ruim ? 5000 : 3000);
}
export function folha(html) {
  const f = $("#folha"); f.innerHTML = html; f.scrollTop = 0; if (!f.open) f.showModal(); return f;
}
export const fecharFolha = () => $("#folha").close();
$("#folha").addEventListener("click", (e) => { if (e.target.id === "folha" || e.target.closest("[data-fechar]")) fecharFolha(); });
// trava o botão enquanto grava
export async function comBotao(b, fn) {
  if (b.disabled) return; b.disabled = true;
  try { await fn(); } catch (e) { aviso(e.message, true); } finally { b.disabled = false; }
}
export const camisa = (nome, cls = "", n = "") => `<div class="cam ${cls}"><svg viewBox="0 0 50 46" aria-hidden="true"><path class="corpo" d="M17 2 4 8 1 20l9 3v21h30V23l9-3L46 8 33 2c-2 5-14 5-16 0z"/><text x="25" y="31">${esc(n)}</text></svg>${esc(nome)}</div>`;
const LINHA = { Zagueiro: 0, Meia: 1, Ponta: 2, Atacante: 3 };
export function campo(preto, vermelho, J) {
  const lado = (ids, cls) => {
    const o = [...ids].sort((a, b) => (LINHA[J(a).pos[0]] ?? 1) - (LINHA[J(b).pos[0]] ?? 1)), filas = [];
    for (let i = 0; i < o.length; i += 3) filas.push(o.slice(i, i + 3));
    return `<div class="lado"><h3>Time ${cls}</h3>${filas.map((f) => `<div class="fila">${f.map((id) => camisa(J(id).curto, cls)).join("")}</div>`).join("")}</div>`;
  };
  return `<div class="campo">${lado(preto, "preto")}${lado(vermelho, "vermelho")}</div>`;
}
// Arte da escalação (a mesma do vídeo), desenhada no próprio celular
export async function arte(preto, vermelho) {
  const im = new Image(); im.src = "/arte.jpg"; await im.decode();
  await document.fonts.load('800 31px "Saira Condensed"').catch(() => {});
  const c = document.createElement("canvas"); c.width = 720; c.height = 1280;
  const x = c.getContext("2d"); x.drawImage(im, 0, 0); x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff"; x.shadowColor = "#000"; x.shadowBlur = 6;
  for (const [nomes, cx] of [[preto, 148], [vermelho, 575]]) nomes.forEach((n, i) => {
    let t = nomes.length > 6 ? 25 : 31;
    const y = 730 + i * (nomes.length > 6 ? 246 / nomes.length : 41);
    do x.font = `800 ${t}px "Saira Condensed",sans-serif`; while (x.measureText(n).width > 235 && --t > 12);
    x.fillText(n, cx, y);
  });
  return new Promise((ok) => c.toBlob(ok, "image/png"));
}
