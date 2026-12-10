import assert from "assert"; import { proximaTerca, dividir, resumo } from "./worker/regras.js";
const t = (s) => Date.parse(s + "-03:00");
assert.equal(proximaTerca(t("2026-12-10T12:00:00")), "2026-12-15");
assert.equal(proximaTerca(t("2026-12-15T22:59:00")), "2026-12-15");
assert.equal(proximaTerca(t("2026-12-15T23:00:00")), "2026-12-22");
assert.equal(proximaTerca(t("2026-12-14T23:30:00")), "2026-12-15");
const js = [...Array(12)].map((_, i) => ({ id: "m" + i, tipo: "mensalista", ativo: true })).concat([..."abc"].map((id) => ({ id, tipo: "avulso", ativo: true })));
const p = (id, q, status = "vou", forcar = false) => ({ jogador_id: id, status, forcar, respondido_em: new Date(t(q)).toISOString() });
const pr = [p("a", "2026-12-11T10:00:00"), p("b", "2026-12-11T11:00:00"), p("c", "2026-12-12T11:00:00"), ...[0,1,2,3,4,5,6,7,8].map((i) => p("m" + i, "2026-12-13T10:00:00")), p("m9", "2026-12-11T10:00:00", "nao"), p("m10", "2026-12-14T19:00:00")];
let r = dividir("2026-12-15", pr, js, t("2026-12-14T17:00:00"));
assert.equal(r.confirmados.length, 10); assert.deepEqual(r.espera, ["a", "b", "c"]); assert.deepEqual(r.faltam, ["m11"]);
r = dividir("2026-12-15", pr, js, t("2026-12-14T20:00:00")); // passou o corte: avulsos entram na frente do mensalista atrasado
assert.deepEqual(r.confirmados.slice(9), ["a", "b", "c"]); assert.deepEqual(r.espera, ["m10"]);
r = dividir("2026-12-15", [...pr, p("m11", "2026-12-14T21:00:00", "vou", true)], js, t("2026-12-14T21:30:00"));
assert.equal(r.confirmados[0], "m11"); assert.equal(r.confirmados.length, 12);
const jogo = [{ id: 1, data: "2026-12-08", status: "aberta", time_preto: ["m0"], time_vermelho: ["m1"], placar_preto: 3, placar_vermelho: 1 }];
const n = [8, 9, 7].map((nota, i) => ({ partida_id: 1, avaliador_id: "x" + i, avaliado_id: "m0", nota }));
assert.equal(resumo(jogo, n, t("2026-12-09T10:00:00")).historico[0].craque, null); // votação aberta: nota escondida
const z = resumo(jogo, n, t("2026-12-12T10:00:00")); assert.equal(z.historico[0].craque, "m0"); assert.equal(z.ranking[0].v, 1); assert.equal(z.ranking[0].nota, 8);
console.log("regras ok");
