// Regras da entrada pelo painel do lojista. Rodar com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { assinarPrimeiroAcesso, conferirPasse, conferirPrimeiroAcesso } from "../src/lib/passe.ts";
import { concluirPrimeiroAcesso, decidirEntrada, entrarPelaLoja } from "../src/lib/sso.ts";

const SEGREDO = "s".repeat(40);
const CNPJ = "11222333000181";

// mesmo formato que o Monitor assina (academyPasseService.ts)
function passeDoMonitor(dados, segredo = SEGREDO) {
  const corpo = Buffer.from(JSON.stringify(dados)).toString("base64url");
  return `${corpo}.${createHmac("sha256", segredo).update(`passe.${corpo}`).digest("base64url")}`;
}

test("passe válido é aceito; vencido, adulterado ou de outro segredo não", () => {
  const dados = { cnpj: CNPJ, loja: "Loja Boa", exp: 1060, jti: "abc" };
  const passe = passeDoMonitor(dados);
  assert.deepEqual(conferirPasse(passe, SEGREDO, 1000), dados);
  assert.equal(conferirPasse(passe, SEGREDO, 1061), null);
  assert.equal(conferirPasse(passeDoMonitor(dados, "x".repeat(40)), SEGREDO, 1000), null);
  const outraLoja = Buffer.from(JSON.stringify({ ...dados, cnpj: "99999999000199" })).toString("base64url");
  assert.equal(conferirPasse(`${outraLoja}.${passe.split(".")[1]}`, SEGREDO, 1000), null);
  assert.equal(conferirPasse("lixo", SEGREDO, 1000), null);
});

test("cookie de primeiro acesso não serve de passe, nem o contrário", () => {
  const cookie = assinarPrimeiroAcesso({ cnpj: CNPJ, loja: "L", exp: 2000 }, SEGREDO);
  assert.equal(conferirPrimeiroAcesso(cookie, SEGREDO, 1000).cnpj, CNPJ);
  assert.equal(conferirPasse(cookie, SEGREDO, 1000), null);
  assert.equal(conferirPrimeiroAcesso(passeDoMonitor({ cnpj: CNPJ, loja: "L", exp: 2000, jti: "1" }), SEGREDO, 1000), null);
});

function repo({ contas = {}, master = null, rede = [], jaMaster = [] } = {}) {
  const feito = { criadas: [], masters: [] };
  return {
    feito,
    masterAtivo: async () => master,
    contaDaRede: async (id) => rede.includes(id),
    emailDoUsuario: async (id) => Object.entries(contas).find(([, c]) => c.id === id)?.[0] ?? null,
    usuarioPorEmail: async (email) => contas[email]?.id ?? null,
    jaFoiMaster: async (id) => jaMaster.includes(id),
    senhaConfere: async (email, senha) => contas[email]?.senha === senha,
    criarConta: async (email) => (feito.criadas.push(email), "novo"),
    tornarMaster: async (id) => void feito.masters.push(id),
  };
}
const CONTAS = {
  "dono@loja.com": { id: "u1", senha: "certa123" },
  "admin@rede.com": { id: "adm", senha: "segredo123" },
};

test("loja com responsável entra direto; sem responsável vai para o primeiro acesso", async () => {
  assert.deepEqual(await decidirEntrada(repo({ contas: CONTAS, master: "u1" }), CNPJ), { tipo: "sessao", email: "dono@loja.com" });
  assert.deepEqual(await decidirEntrada(repo(), CNPJ), { tipo: "primeiro_acesso" });
});

test("responsável que é da equipe da Rede não abre sessão pela loja", async () => {
  const r = repo({ contas: CONTAS, master: "adm", rede: ["adm"] });
  assert.deepEqual(await decidirEntrada(r, CNPJ), { tipo: "login_normal" });
});

test("e-mail novo cria a conta e vira responsável", async () => {
  const r = repo();
  const res = await concluirPrimeiroAcesso(r, { cnpj: CNPJ, nome: "Ana", email: "ana@loja.com" });
  assert.deepEqual(res, { tipo: "sessao", email: "ana@loja.com" });
  assert.deepEqual(r.feito, { criadas: ["ana@loja.com"], masters: ["novo"] });
});

test("digitar o e-mail de uma conta existente não entra nela sem a senha", async () => {
  const r = repo({ contas: CONTAS });
  const dados = { cnpj: CNPJ, nome: "X", email: "dono@loja.com" };
  assert.deepEqual(await concluirPrimeiroAcesso(r, dados), { tipo: "pedir_senha" });
  assert.equal((await concluirPrimeiroAcesso(r, { ...dados, senha: "errada" })).tipo, "erro");
  assert.deepEqual(r.feito.masters, []);
  assert.equal((await concluirPrimeiroAcesso(r, { ...dados, senha: "certa123" })).tipo, "sessao");
  assert.deepEqual(r.feito.masters, ["u1"]);
});

test("e-mail da equipe da Rede é recusado mesmo com a senha certa", async () => {
  const r = repo({ contas: CONTAS, rede: ["adm"] });
  const res = await concluirPrimeiroAcesso(r, { cnpj: CNPJ, nome: "X", email: "admin@rede.com", senha: "segredo123" });
  assert.equal(res.tipo, "erro");
  assert.deepEqual(r.feito.masters, []);
});

test("quem já foi o responsável desta loja volta sem senha", async () => {
  const r = repo({ contas: CONTAS, jaMaster: ["u1"] });
  const res = await concluirPrimeiroAcesso(r, { cnpj: CNPJ, nome: "X", email: "dono@loja.com" });
  assert.equal(res.tipo, "sessao");
});

test("se a loja ganhou um responsável no meio do caminho, não cria outro", async () => {
  const r = repo({ contas: CONTAS, master: "u1" });
  const res = await concluirPrimeiroAcesso(r, { cnpj: CNPJ, nome: "X", email: "outro@loja.com" });
  assert.deepEqual(res, { tipo: "sessao", email: "dono@loja.com" });
  assert.deepEqual(r.feito, { criadas: [], masters: [] });
});

test("com nome e e-mail do cadastro, cria o acesso sem formulário", async () => {
  const r = repo();
  const res = await entrarPelaLoja(r, { cnpj: CNPJ, nome: "Ana", email: "ana@loja.com" });
  assert.deepEqual(res, { tipo: "sessao", email: "ana@loja.com" });
  assert.deepEqual(r.feito, { criadas: ["ana@loja.com"], masters: ["novo"] });
});

test("conta que já existe com o e-mail do cadastro é ligada sem senha", async () => {
  const r = repo({ contas: CONTAS });
  const res = await entrarPelaLoja(r, { cnpj: CNPJ, nome: "Dono", email: "dono@loja.com" });
  assert.equal(res.tipo, "sessao");
  assert.deepEqual(r.feito, { criadas: [], masters: ["u1"] });
});

test("e-mail do cadastro que é da equipe da Rede não é usado: vai para o formulário", async () => {
  const r = repo({ contas: CONTAS, rede: ["adm"] });
  const res = await entrarPelaLoja(r, { cnpj: CNPJ, nome: "X", email: "admin@rede.com" });
  assert.deepEqual(res, { tipo: "primeiro_acesso" });
  assert.deepEqual(r.feito.masters, []);
});

test("sem e-mail no cadastro, vai para o formulário", async () => {
  const r = repo();
  assert.deepEqual(await entrarPelaLoja(r, { cnpj: CNPJ }), { tipo: "primeiro_acesso" });
  assert.deepEqual(r.feito.criadas, []);
});

test("o passe só leva o contato quando o e-mail é válido", () => {
  const base = { cnpj: CNPJ, loja: "L", exp: 2000, jti: "1" };
  assert.equal(conferirPasse(passeDoMonitor({ ...base, nome: "Ana", email: "Ana@Loja.com" }), SEGREDO, 1000).email, "ana@loja.com");
  assert.equal(conferirPasse(passeDoMonitor({ ...base, nome: "Ana", email: "ruim" }), SEGREDO, 1000).email, undefined);
});
