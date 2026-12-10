import { $, esc, POS, dm, longo, plural, pedir, aviso, folha, fecharFolha, comBotao, camisa, campo } from "/comum.js";
let D, eu = ler("fut_eu"), notas = {}, htmlAtual = "";
function ler(k) { try { return localStorage.getItem(k); } catch { return null; } }
function gravar(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} }
const J = (id) => D.jogadores.find((j) => j.id === id) || { id, nome: "Jogador", curto: "Jogador", pos: [] };
const mapa = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("Sociedade Morgenau, R. Fernandes de Barros, 2, Cristo Rei, Curitiba");
const nomes = (ids) => ids.map((i) => esc(J(i).curto)).join(", ");
const virg = (n) => n.toFixed(1).replace(".", ",");

function quandoFalta() {
  const h = Math.ceil((D.jogo.inicio - D.agora) / 36e5);
  if (h <= 0) return "Bola rolando!";
  return h >= 48 ? `Faltam ${Math.ceil(h / 24)} dias` : h > 1 ? `Faltam ${h} horas` : "Falta menos de 1 hora";
}
function tela() {
  const g = D.jogo, sou = eu && D.jogadores.find((j) => j.id === eu && j.ativo), h = [];
  if (!sou) eu = null;
  $("#topo").innerHTML = `<p class="quando">${longo(g.data)}, 21h</p><p class="onde"><a href="${mapa}" target="_blank" rel="noopener">Sociedade Morgenau</a></p>`;
  if (g.status === "cancelada") h.push(`<section class="cx placa"><p class="num" style="font-size:38px">Sem jogo nesta terça</p><p class="suave mt">A lista da semana que vem abre na quarta.</p></section>`);
  else {
    const vagas = Math.max(0, 12 - g.confirmados.length), times = g.preto.length > 0;
    h.push(`<section class="placa"><p class="num">${g.confirmados.length}<span> de 12</span></p><p class="suave">${quandoFalta()}</p>${minha(g, sou, vagas)}${times ? "" : `<div class="camisas">${[...Array(Math.max(12, g.confirmados.length))].map((_, i) => { const id = g.confirmados[i]; return id ? camisa(J(id).curto, id === eu ? "eu" : "", i + 1) : camisa("vaga", "vaga"); }).join("")}</div>`}</section>`);
    if (times) h.push(`<h2>Times</h2>${campo(g.preto, g.vermelho, J)}`);
    if (g.espera.length) h.push(`<h2>Na espera <small>${D.agora < g.corte ? "avulso entra segunda, se sobrar vaga" : "entra se alguém sair"}</small></h2><ol class="lista cx">${g.espera.map((id, i) => `<li><span class="pos">${i + 1}</span><span class="n">${esc(J(id).nome)}</span></li>`).join("")}</ol>`);
    if (g.faltam.length && D.agora < g.inicio) h.push(`<h2>Ainda não responderam</h2><p class="cx">${nomes(g.faltam)}</p>`);
    if (g.nao.length) h.push(`<h2>Não vão</h2><p class="cx suave">${nomes(g.nao)}</p>`);
  }
  if (D.voto) h.push(votacao(sou));
  if (D.historico.length) {
    h.push(`<h2>Ranking <small>a nota entra depois da votação</small></h2><ol class="lista cx">${D.ranking.slice(0, 20).map((r, i) => `<li><span class="pos">${i + 1}</span><span class="n">${esc(J(r.id).nome)}</span><span class="p">${plural(r.jogos, "jogo", "jogos")}${r.v ? ", " + plural(r.v, "vitória", "vitórias") : ""}</span>${r.nota != null ? `<b class="res">${virg(r.nota)}</b>` : ""}</li>`).join("")}</ol>`);
    h.push(`<h2>Jogos anteriores</h2><div class="cx">${D.historico.map((p) => `<details><summary><span>${dm(p.data)}/${p.data.slice(2, 4)}${p.craque ? `<br><span class="suave peq">Craque: ${esc(J(p.craque).curto)}</span>` : ""}</span>${p.placar ? `<span class="res">Preto ${p.placar[0]} x ${p.placar[1]} Vermelho</span>` : '<span class="suave peq">ver times</span>'}</summary><div class="elenco">${[["Preto", p.preto], ["Vermelho", p.vermelho]].map(([n, t]) => `<div><b>${n}</b>${t.map((id) => esc(J(id).curto) + (p.notas[id] != null ? ` <span class="suave">${virg(p.notas[id])}</span>` : "")).join("<br>")}</div>`).join("")}</div></details>`).join("")}</div>`);
  }
  const novo = h.join("");
  if (novo !== htmlAtual) { htmlAtual = novo; $("#app").innerHTML = novo; } // não redesenha à toa
}
function minha(g, sou, vagas) {
  if (D.agora >= g.inicio) return "";
  if (!sou) return `<button class="vou cheio mt" data-a="quem">${vagas ? "Confirmar presença" : "Entrar na lista de espera"}</button>`;
  const ok = g.confirmados.includes(eu), esp = g.espera.indexOf(eu), nao = g.nao.includes(eu);
  const msg = ok ? "Você está confirmado." : esp >= 0 ? `Você é o ${esp + 1}º da espera.` : nao ? "Você avisou que não vai." : vagas ? "E aí, você joga?" : "Lotou. Dá pra entrar na espera.";
  return `<div class="cx mt"><p><b>${esc(sou.nome)}</b> <button class="lig" data-a="quem">não sou eu</button></p><p>${msg}</p><div class="dupla mt">${ok || esp >= 0 ? `<button class="nao" style="grid-column:1/-1" data-a="nao">Não vou mais</button>` : `<button class="vou" data-a="vou">Vou</button><button class="nao" data-a="nao" ${nao ? "disabled" : ""}>Não vou</button>`}</div></div>`;
}
function votacao(sou) {
  const v = D.voto, t = [...v.preto, ...v.vermelho], titulo = `<h2>Notas do jogo de ${dm(v.data)} <small>até quinta à noite</small></h2>`;
  if (!sou) return titulo + `<div class="cx"><p>Jogou? Dá a nota da galera. Ninguém vê quem votou.</p><button class="cheio mt" data-a="quem">Dar notas</button></div>`;
  if (!t.includes(eu)) return titulo + `<p class="cx suave">Só vota quem jogou.</p>`;
  if (ler("fut_voto") === v.id + eu) return titulo + `<div class="cx"><p>Notas enviadas. O resultado sai na sexta.</p><button class="lig" data-a="revotar">mudar minhas notas</button></div>`;
  return titulo + `<div class="cx"><p class="suave peq" style="margin-bottom:8px">Mexe só em quem você quiser avaliar. Ninguém vê quem votou.</p>${t.filter((i) => i !== eu).map((i) => `<div class="nota"><label for="n-${esc(i)}"><span>${esc(J(i).nome)}</span><output>${notas[i] ?? "<small>sem nota</small>"}</output></label><input type="range" id="n-${esc(i)}" data-nota="${esc(i)}" min="0" max="10" step="1" value="${notas[i] ?? 5}"></div>`).join("")}<button class="vou cheio mt" data-a="votar">Enviar notas</button></div>`;
}
function escolher() {
  const on = D.jogadores.filter((j) => j.ativo), bt = (l) => `<div class="nomes">${l.map((j) => `<button data-eu="${esc(j.id)}">${esc(j.nome)}</button>`).join("")}</div>`;
  const av = on.filter((j) => j.tipo === "avulso");
  folha(`<h2>Quem é você?</h2>${bt(on.filter((j) => j.tipo === "mensalista"))}${av.length ? `<p class="suave mt" style="margin-bottom:8px">Avulsos</p>${bt(av)}` : ""}<button class="cheio mt" data-a="novo">Não estou na lista</button><button class="lig cheio" data-fechar>Fechar</button>`);
}
function formNovo() {
  folha(`<h2>Entrar como avulso</h2><form id="novo"><label class="c">Seu nome<input name="nome" required minlength="2" maxlength="40" autocomplete="name"></label><label class="c">WhatsApp com DDD, se quiser (só o organizador vê)<input name="telefone" type="tel" autocomplete="tel-national" placeholder="41 99999 8888"></label><p class="c" style="margin-top:14px;font-weight:600;font-size:15px">Onde você joga</p><div class="fichas">${POS.map((p) => `<button type="button" data-pos="${p}" aria-pressed="false">${p}</button>`).join("")}</div><button class="vou cheio mt">Entrar na lista</button></form><button class="lig cheio" data-fechar>Fechar</button>`);
}
async function atualizar() { D = await pedir("estado"); tela(); }

document.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.pos) return b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true");
  if (b.dataset.eu) { eu = b.dataset.eu; notas = {}; gravar("fut_eu", eu); fecharFolha(); return tela(); }
  const a = b.dataset.a;
  if (a === "quem") escolher();
  if (a === "novo") formNovo();
  if (a === "revotar") { gravar("fut_voto", null); tela(); }
  if (a === "vou" || a === "nao") comBotao(b, async () => {
    await pedir("presenca", { jogador: eu, status: a }); await atualizar();
    aviso(a === "nao" ? "Beleza, fica pra próxima." : D.jogo.confirmados.includes(eu) ? "Confirmado. Até terça!" : "Você está na espera.");
  });
  if (a === "votar") comBotao(b, async () => {
    await pedir("votar", { partida: D.voto.id, eu, notas }); gravar("fut_voto", D.voto.id + eu); notas = {}; tela(); aviso("Notas enviadas. Valeu!");
  });
});
document.addEventListener("input", (e) => { const id = e.target.dataset?.nota; if (!id) return; notas[id] = +e.target.value; $("output", e.target.parentNode).textContent = e.target.value; });
document.addEventListener("submit", (e) => {
  e.preventDefault(); const f = e.target;
  comBotao($("button.vou", f), async () => {
    const r = await pedir("avulso", { nome: f.nome.value, telefone: f.telefone.value, posicoes: [...f.querySelectorAll("[aria-pressed=true]")].map((x) => x.dataset.pos) });
    eu = r.novo; gravar("fut_eu", eu); fecharFolha(); await atualizar(); aviso("Pronto, você está na lista.");
  });
});
// voltou pro app: atualiza (menos no meio da votação ou de um formulário)
document.addEventListener("visibilitychange", () => { if (!document.hidden && !Object.keys(notas).length && !$("#folha").open) atualizar().catch(() => {}); });
atualizar().catch((e) => { $("#app").innerHTML = `<div class="cx placa"><p>${esc(e.message)}</p><button class="cheio mt" id="de-novo">Tentar de novo</button></div>`; $("#de-novo").onclick = () => location.reload(); });
