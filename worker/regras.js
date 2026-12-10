// Regras do Futebol de Terça. Sem rede aqui: dá pra testar com `node teste.mjs`.
export const VAGAS = 12;
const H = 3600e3, DIA = 24 * H;
export const inicio = (data) => Date.parse(data + "T21:00:00-03:00");
export const corte = (data) => inicio(data) - 27 * H; // segunda 18h
export const fim = (data) => inicio(data) + 2 * H;
export const fechaVoto = (data) => inicio(data) + 51 * H; // quinta meia-noite
export const votando = (data, agora) => agora >= inicio(data) + H && agora < fechaVoto(data);

// Terça da vez: a de hoje até 23h, depois a seguinte.
export function proximaTerca(agora) {
  for (let i = 0; i < 9; i++) {
    const d = new Date(agora - 3 * H + i * DIA); // relógio de Brasília
    if (d.getUTCDay() !== 2) continue;
    const data = d.toISOString().slice(0, 10);
    if (fim(data) > agora) return data;
  }
}

// Mensalista tem prioridade até segunda 18h. Depois disso vale a ordem de chegada. `forcar` = o admin colocou.
export function dividir(data, presencas, jogadores, agora) {
  const J = new Map(jogadores.map((j) => [j.id, j]));
  const c = corte(data);
  const vou = presencas.filter((p) => p.status === "vou" && J.has(p.jogador_id)).map((p) => {
    const t = Date.parse(p.respondido_em), m = J.get(p.jogador_id).tipo === "mensalista";
    return { id: p.jogador_id, t, grupo: p.forcar ? 0 : m && t <= c ? 1 : agora < c && !m ? 3 : 2 };
  }).sort((a, b) => a.grupo - b.grupo || a.t - b.t);
  const ok = vou.filter((p) => p.grupo < 3).slice(0, VAGAS).map((p) => p.id);
  const dentro = new Set(ok);
  const respondeu = new Set(presencas.map((p) => p.jogador_id));
  return {
    confirmados: ok,
    espera: vou.filter((p) => !dentro.has(p.id)).map((p) => p.id),
    nao: presencas.filter((p) => p.status === "nao" && J.has(p.jogador_id)).map((p) => p.jogador_id),
    faltam: jogadores.filter((j) => j.tipo === "mensalista" && j.ativo && !respondeu.has(j.id)).map((j) => j.id),
  };
}

const media = (a) => Math.round((a.reduce((s, x) => s + x, 0) / a.length) * 10) / 10;

// Notas só aparecem depois que a votação fecha e com 3 votos ou mais (pra ninguém descobrir quem deu).
export function resumo(partidas, notas, agora) {
  const porJogo = new Map();
  for (const n of notas) {
    const k = n.partida_id + "|" + n.avaliado_id;
    porJogo.has(k) ? porJogo.get(k).push(n.nota) : porJogo.set(k, [n.nota]);
  }
  const R = new Map();
  const de = (id) => R.get(id) || (R.set(id, { id, jogos: 0, v: 0, e: 0, d: 0, notas: [] }), R.get(id));
  const historico = partidas.filter((p) => p.status !== "cancelada" && fim(p.data) <= agora && p.time_preto.length).sort((a, b) => b.data.localeCompare(a.data)).map((p) => {
    const temPlacar = p.placar_preto != null && p.placar_vermelho != null, ns = {};
    for (const [time, meu, deles] of [[p.time_preto, p.placar_preto, p.placar_vermelho], [p.time_vermelho, p.placar_vermelho, p.placar_preto]])
      for (const id of time) {
        const r = de(id); r.jogos++;
        if (temPlacar) meu > deles ? r.v++ : meu < deles ? r.d++ : r.e++;
        const l = porJogo.get(p.id + "|" + id);
        if (l && l.length >= 3 && agora >= fechaVoto(p.data)) { ns[id] = media(l); r.notas.push(ns[id]); }
      }
    const top = Object.entries(ns).sort((a, b) => b[1] - a[1])[0];
    return { id: p.id, data: p.data, preto: p.time_preto, vermelho: p.time_vermelho, placar: temPlacar ? [p.placar_preto, p.placar_vermelho] : null, notas: ns, craque: top ? top[0] : null };
  });
  const ranking = [...R.values()].map(({ notas, ...r }) => ({ ...r, nota: notas.length ? media(notas) : null }))
    .sort((a, b) => (b.nota ?? -1) - (a.nota ?? -1) || b.v - a.v || b.jogos - a.jogos);
  return { historico, ranking };
}
