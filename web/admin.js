import { $, esc, POS, dm, longo, plural, pedir, usarAdmin, aviso, folha, fecharFolha, comBotao, arte } from "/comum.js";
import { sortear } from "/sorteio.js";
usarAdmin(); document.body.classList.add("adm");
let D, T = null, sujo = false, pega = null, blob = null, blobDe = "";
const J = (id) => D.admin.find((j) => j.id === id) || { id, nome: "?", posicoes: [], nivel: 5, nota: null };
const curto = (id) => J(id).apelido || J(id).nome, forca = (id) => J(id).nota ?? Number(J(id).nivel);
const virg = (n) => String(n).replace(".", ",");
const med = (l) => virg((l.length ? l.reduce((s, i) => s + forca(i), 0) / l.length : 0).toFixed(1));

async function atualizar() {
  D = await pedir("estado");
  if (!sujo) T = D.jogo.preto.length ? { preto: [...D.jogo.preto], vermelho: [...D.jogo.vermelho] } : null;
  tela();
}
function blocoTimes(g) {
  if (!T) return g.confirmados.length < 4 ? '<p class="suave">Precisa de pelo menos 4 confirmados pra sortear.</p>' : '<button class="vou cheio" data-a="sortear">Sortear times</button>';
  const nos = [...T.preto, ...T.vermelho], fora = nos.filter((i) => !g.confirmados.includes(i)), sem = g.confirmados.filter((i) => !nos.includes(i));
  const col = (t, rot) => `<div><b>${rot}</b>${T[t].map((id) => `<button class="${t}" data-pega="${esc(id)}" data-t="${t}" aria-pressed="${pega?.id === id}">${esc(curto(id))}<small>${esc(J(id).posicoes[0] || "sem posição")}</small></button>`).join("")}</div>`;
  return `<p class="suave peq">Pra trocar, toca em um jogador de cada time.</p><div class="dupla troca">${col("preto", "Preto")}${col("vermelho", "Vermelho")}</div>
  ${fora.length || sem.length ? `<p class="mt" style="color:var(--ouro)">${fora.length ? "No time sem confirmar: " + fora.map((i) => esc(curto(i))).join(", ") + ". " : ""}${sem.length ? "Confirmado sem time: " + sem.map((i) => esc(curto(i))).join(", ") + "." : ""}</p>` : ""}
  ${sujo ? '<button class="vou cheio mt" data-a="publicar">Publicar no site</button>' : '<div class="dupla mt"><button data-a="copiar">Copiar texto</button><button data-a="imagem">Imagem</button></div>'}
  <button class="cheio mt" data-a="sortear" ${g.confirmados.length < 4 ? "disabled" : ""}>Sortear de novo</button>${sujo ? "" : '<button class="lig cheio" data-a="tirar">tirar os times do site</button>'}`;
}
function tela() {
  const g = D.jogo, canc = g.status === "cancelada";
  $("#topo").innerHTML = `<p class="quando">${longo(g.data)}, 21h</p><p class="onde"><a href="/">ver o site</a></p>`;
  const sit = (id) => (g.confirmados.includes(id) ? "confirmado" : g.espera.includes(id) ? "na espera" : g.nao.includes(id) ? "não vai" : "");
  const ordem = (j) => ["confirmado", "na espera", "", "não vai"].indexOf(sit(j.id)) * 2 + (j.tipo === "avulso");
  const lista = D.admin.filter((j) => j.ativo).sort((a, b) => ordem(a) - ordem(b) || a.nome.localeCompare(b.nome));
  const jogos = D.partidas.filter((p) => p.status !== "cancelada" && p.time_preto.length && (p.data < g.data || (p.data === g.data && D.agora >= g.inicio))).slice(0, 8);
  const linha = (j) => {
    const s = sit(j.id), av = j.tipo === "avulso";
    return `<li><span class="n">${esc(j.nome)}<br><span class="suave peq">${s || "sem resposta"}${av ? ", avulso" : ""}</span></span>${s !== "confirmado" ? `<button data-vai="vou" data-j="${esc(j.id)}">Vai</button>` : ""}${s !== "não vai" && (s || !av) ? `<button class="nao" data-vai="${av ? "limpar" : "nao"}" data-j="${esc(j.id)}">${s ? "Tirar" : "Não vai"}</button>` : ""}</li>`;
  };
  $("#app").innerHTML = `${canc ? `<div class="cx placa"><p>O jogo desta terça está cancelado.</p><button class="vou cheio mt" data-a="reabrir">Reabrir o jogo</button></div>` : `
  <div class="cx placa"><p class="num">${g.confirmados.length}<span> de 12</span></p><p class="suave">${g.espera.length} na espera, ${g.faltam.length} sem responder</p><button class="vou cheio mt" data-a="convite">Copiar convite pro grupo</button></div>
  <h2>Times ${T ? `<small>média ${med(T.preto)} x ${med(T.vermelho)}</small>` : ""}</h2><div class="cx">${blocoTimes(g)}</div>
  <h2>Presença</h2><ul class="lista cx">${lista.map(linha).join("")}</ul>`}
  <h2>Placar</h2><div class="cx">${jogos.length ? jogos.map((p, i) => `<details ${!i && p.placar_preto == null ? "open" : ""}><summary><span>${dm(p.data)}<br><span class="suave peq">${plural(p.votantes, "pessoa votou", "pessoas votaram")}</span></span><span class="res">${p.placar_preto == null ? "sem placar" : `Preto ${p.placar_preto} x ${p.placar_vermelho} Vermelho`}</span></summary><form data-placar="${p.id}" style="padding-bottom:14px"><div class="dupla">${["preto", "vermelho"].map((t) => `<label class="c" style="text-transform:capitalize;margin-top:0">${t}<input name="${t}" type="number" inputmode="numeric" min="0" max="99" value="${p["placar_" + t] ?? ""}"></label>`).join("")}</div><button class="cheio mt">Salvar placar</button></form></details>`).join("") : '<p class="suave">O placar aparece aqui depois do jogo.</p>'}</div>
  <h2>Jogadores</h2><button class="cheio" data-edita="">Cadastrar jogador</button><ul class="lista cx mt">${[...D.admin].sort((a, b) => b.ativo - a.ativo || b.tipo.localeCompare(a.tipo) || a.nome.localeCompare(b.nome)).map((j) => `<li><span class="n">${esc(j.nome)}<br><span class="suave peq">${j.ativo ? j.tipo : "inativo"}, ${j.nota != null ? "nota " + virg(j.nota) : "nível " + virg(j.nivel)}</span></span><button data-edita="${esc(j.id)}">Editar</button></li>`).join("")}</ul>
  ${canc ? "" : `<button class="perigo cheio" style="margin-top:36px" data-a="cancelar">Cancelar o jogo desta terça</button>`}`;
}
function editar(id) {
  const j = id ? J(id) : { nome: "", apelido: "", telefone: "", tipo: "avulso", posicoes: [], nivel: 5, ativo: true };
  folha(`<h2>${id ? "Editar jogador" : "Novo jogador"}</h2><form data-jogador="${esc(id)}"><label class="c">Nome<input name="nome" required minlength="2" maxlength="40" value="${esc(j.nome)}"></label><label class="c">Nome curto, pra camisa e arte<input name="apelido" maxlength="14" value="${esc(j.apelido)}"></label><label class="c">WhatsApp<input name="telefone" type="tel" value="${esc(j.telefone)}"></label><label class="c">Tipo<select name="tipo"><option value="mensalista">Mensalista</option><option value="avulso" ${j.tipo === "avulso" ? "selected" : ""}>Avulso</option></select></label><label class="c">Nível de 0 a 10 (vale até ele ter nota)<input name="nivel" type="number" inputmode="decimal" min="0" max="10" step="0.5" required value="${j.nivel}"></label><p style="margin-top:14px;font-weight:600;font-size:15px">Até 3 posições. Pra mudar a preferida, desmarca tudo e marca ela primeiro.</p><div class="fichas">${[...j.posicoes, ...POS.filter((p) => !j.posicoes.includes(p))].map((p) => `<button type="button" data-pos="${p}" aria-pressed="${j.posicoes.includes(p)}">${p}</button>`).join("")}</div><label class="c">Situação<select name="ativo"><option value="1">Ativo</option><option value="" ${j.ativo ? "" : "selected"}>Inativo</option></select></label><button class="vou cheio mt">Salvar</button></form><button class="lig cheio" data-fechar>Fechar</button>`);
}
async function copiar(t) {
  try { await navigator.clipboard.writeText(t); aviso("Copiado. Só colar no grupo."); }
  catch { folha(`<h2>Copia daqui</h2><textarea readonly rows="12">${esc(t)}</textarea><button class="cheio mt" data-fechar>Fechar</button>`); }
}
function textoConvite() {
  const g = D.jogo, v = 12 - g.confirmados.length;
  return `⚽ *Futebol de Terça*\n${longo(g.data)}, 21h, Sociedade Morgenau\n\n${g.confirmados.length ? `✅ *Confirmados (${g.confirmados.length}/12)*\n${g.confirmados.map((i, n) => `${n + 1}. ${curto(i)}`).join("\n")}\n\n` : ""}${g.espera.length ? `⏳ *Espera:* ${g.espera.map(curto).join(", ")}\n\n` : ""}${v > 0 ? `${v === 1 ? "Falta 1 vaga" : `Faltam ${v} vagas`}. Confirma aqui:` : "Lotou! Lista de espera aqui:"}\n${location.origin}`;
}
const textoTimes = () => `⚽ *Futebol de Terça*\n${longo(D.jogo.data)}, 21h\n\n⚫ *Time Preto*\n${T.preto.map(curto).join("\n")}\n\n🔴 *Time Vermelho*\n${T.vermelho.map(curto).join("\n")}\n\n${location.origin}`;
async function imagem() {
  const k = JSON.stringify(T);
  if (blobDe !== k) { blob = await arte(T.preto.map(curto), T.vermelho.map(curto)); blobDe = k; }
  const f = new File([blob], `escalacao-${D.jogo.data}.png`, { type: "image/png" }), url = URL.createObjectURL(blob), pode = navigator.canShare?.({ files: [f] });
  folha(`<h2>Escalação</h2>${pode ? '<button class="vou cheio" id="mandar">Compartilhar</button>' : ""}<a class="bt cheio mt" style="display:block;text-decoration:none" download="${f.name}" href="${url}">Baixar imagem</a><img class="arte" alt="Escalação da semana" src="${url}"><button class="lig cheio" data-fechar>Fechar</button>`);
  if (pode) $("#mandar").onclick = () => navigator.share({ files: [f] }).catch(() => {});
}
const agir = (b, rota, corpo, msg) => comBotao(b, async () => { await pedir(rota, corpo); await atualizar(); if (msg) aviso(msg); });
const redesenhar = () => { const y = scrollY; tela(); scrollTo(0, y); };

document.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return; const s = b.dataset, g = D?.jogo;
  if (s.pos) { // o que marca vai pra frente dos desmarcados: a ordem é a preferência
    const liga = b.getAttribute("aria-pressed") !== "true", irmaos = [...b.parentNode.children], marcados = irmaos.filter((x) => x !== b && x.getAttribute("aria-pressed") === "true");
    if (liga && marcados.length >= 3) return aviso("São até 3 posições.", true);
    b.setAttribute("aria-pressed", liga); b.parentNode.append(...marcados, ...(liga ? [b] : []), ...irmaos.filter((x) => !marcados.includes(x) && !(liga && x === b))); return;
  }
  if (s.vai) return agir(b, "presenca", { jogador: s.j, status: s.vai });
  if ("edita" in s) return editar(s.edita);
  if (s.pega) {
    if (!pega || pega.t === s.t) pega = pega?.id === s.pega ? null : { id: s.pega, t: s.t };
    else { const i = T[pega.t].indexOf(pega.id), k = T[s.t].indexOf(s.pega); T[pega.t][i] = s.pega; T[s.t][k] = pega.id; pega = null; sujo = true; }
    return redesenhar();
  }
  if (s.a === "convite") copiar(textoConvite());
  if (s.a === "copiar") copiar(textoTimes());
  if (s.a === "imagem") comBotao(b, imagem);
  if (s.a === "sortear") { const r = sortear(g.confirmados.map((id) => ({ id, pos: J(id).posicoes, forca: forca(id) }))); T = { preto: r.preto.map((j) => j.id), vermelho: r.vermelho.map((j) => j.id) }; sujo = true; pega = null; redesenhar(); }
  if (s.a === "publicar") comBotao(b, async () => { await pedir("times", { id: g.id, ...T }); sujo = false; await atualizar(); aviso("Times no site."); });
  if (s.a === "tirar") agir(b, "times", { id: g.id, preto: [], vermelho: [] }, "Times fora do site.");
  if (s.a === "cancelar") folha(`<h2>Cancelar o jogo?</h2><p>O site vai mostrar que não tem jogo em ${dm(g.data)}. Dá pra reabrir depois.</p><button class="perigo cheio mt" data-a="cancelar2">Cancelar o jogo</button><button class="cheio mt" data-fechar>Voltar</button>`);
  if (s.a === "cancelar2") agir(b, "jogo", { id: g.id, status: "cancelada" }, "Jogo cancelado.").then(fecharFolha);
  if (s.a === "reabrir") agir(b, "jogo", { id: g.id, status: "aberta" }, "Jogo reaberto.");
});
document.addEventListener("submit", (e) => {
  e.preventDefault(); const f = e.target, b = $("button:not([type=button])", f);
  if (f.dataset.placar) return agir(b, "placar", { id: +f.dataset.placar, preto: f.preto.value, vermelho: f.vermelho.value }, "Placar salvo.");
  comBotao(b, async () => {
    await pedir("jogador", { id: f.dataset.jogador || undefined, nome: f.nome.value, apelido: f.apelido.value, telefone: f.telefone.value, tipo: f.tipo.value, nivel: f.nivel.value, ativo: !!f.ativo.value, posicoes: [...f.querySelectorAll("[aria-pressed=true]")].map((x) => x.dataset.pos) });
    fecharFolha(); await atualizar(); aviso("Salvo.");
  });
});
atualizar().catch((e) => ($("#app").innerHTML = `<div class="cx placa"><p>${esc(e.message)}</p><p class="suave mt">Se o login venceu, recarrega a página.</p></div>`));
