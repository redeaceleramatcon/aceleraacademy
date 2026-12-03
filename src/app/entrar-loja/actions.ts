"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { conferirPrimeiroAcesso } from "@/lib/passe";
import { concluirPrimeiroAcesso, type ResultadoPrimeiroAcesso } from "@/lib/sso";
import { abrirSessao, repoSso } from "@/lib/sso-repo";
import { COOKIE_PRIMEIRO_ACESSO } from "./cookie";

export interface PrimeiroAcessoState {
  error?: string;
  /** O e-mail informado já tem conta: pedir a senha dela. */
  pedirSenha?: boolean;
  nome?: string;
  email?: string;
}

export async function criarAcesso(_prev: PrimeiroAcessoState, formData: FormData): Promise<PrimeiroAcessoState> {
  const nome = String(formData.get("nome") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const senha = String(formData.get("senha") ?? "");
  const volta = { nome, email, pedirSenha: Boolean(senha) };

  const segredo = process.env.ADM_SSO_SECRET;
  const jar = await cookies();
  // a loja vem do cookie assinado pelo servidor, nunca do formulário
  const loja = segredo ? conferirPrimeiroAcesso(jar.get(COOKIE_PRIMEIRO_ACESSO)?.value ?? "", segredo) : null;
  if (!loja) return { ...volta, error: "O tempo deste acesso acabou. Volte ao painel do lojista e clique em Entrar na Academy." };
  if (!nome || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ...volta, error: "Preencha o seu nome e um e-mail válido." };
  }

  let resultado: ResultadoPrimeiroAcesso;
  try {
    resultado = await concluirPrimeiroAcesso(repoSso(), { cnpj: loja.cnpj, nome, email, senha: senha || undefined });
    if (resultado.tipo === "sessao") await abrirSessao(resultado.email);
  } catch (erro) {
    console.error("Falha no primeiro acesso pelo painel:", erro);
    return { ...volta, error: "Não foi possível criar o acesso agora. Tente novamente em instantes." };
  }

  if (resultado.tipo === "pedir_senha") return { nome, email, pedirSenha: true };
  if (resultado.tipo === "erro") return { ...volta, error: resultado.mensagem };

  jar.delete(COOKIE_PRIMEIRO_ACESSO);
  if (resultado.tipo !== "sessao") redirect("/login");
  revalidatePath("/", "layout");
  redirect("/minha-area");
}
