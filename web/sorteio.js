// Testa todas as divisões possíveis (12 jogadores = 924) e sorteia entre as mais equilibradas.
export function sortear(jog, aleatorio = Math.random) {
  const n = jog.length, k = Math.floor(n / 2), todas = [], P = ["Zagueiro", "Meia", "Ponta", "Atacante"];
  const conta = (t, p) => t.filter((j) => j.pos[0] === p).length;
  const media = (t) => t.reduce((s, j) => s + j.forca, 0) / t.length;
  (function monta(i, a) {
    if (a.length === k) {
      const A = a.map((x) => jog[x]), B = jog.filter((_, x) => !a.includes(x));
      const pos = P.reduce((s, p) => s + Math.max(0, Math.abs(conta(A, p) - conta(B, p)) - 1), 0);
      todas.push({ A, B, custo: Math.abs(media(A) - media(B)) * 2 + pos }); return;
    }
    for (let x = i; x <= n - (k - a.length); x++) monta(x + 1, [...a, x]);
  })(0, []);
  todas.sort((x, y) => x.custo - y.custo);
  const boas = todas.filter((t) => t.custo <= todas[0].custo + 0.4), t = boas[Math.floor(aleatorio() * boas.length)];
  return aleatorio() < 0.5 ? { preto: t.A, vermelho: t.B } : { preto: t.B, vermelho: t.A };
}
