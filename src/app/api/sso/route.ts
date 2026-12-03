import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { assinarPrimeiroAcesso, conferirPasse } from "@/lib/passe";
import { entrarPelaLoja } from "@/lib/sso";
import { abrirSessao, repoSso, usarPasse } from "@/lib/sso-repo";
import { COOKIE_PRIMEIRO_ACESSO, VALIDADE_PRIMEIRO_ACESSO_SEG } from "@/app/entrar-loja/cookie";

/**
 * Entrada da loja pelo painel do lojista. O Monitor envia, por formulário, um
 * passe assinado de uso único; aqui ele é conferido e vira uma sessão do
 * responsável da loja. Loja sem responsável tem o acesso criado com os dados do
 * cadastro; se faltarem, abre o formulário de primeiro acesso.
 */
export async function POST(request: Request) {
  // 303: o navegador segue com GET, sem reenviar o passe
  const ir = (caminho: string) => NextResponse.redirect(new URL(caminho, request.url), 303);

  const segredo = process.env.ADM_SSO_SECRET;
  if (!segredo) {
    console.error("ADM_SSO_SECRET não configurado — entrada pelo painel bloqueada (fail-closed).");
    return ir("/entrar-loja?erro=indisponivel");
  }

  try {
    const formulario = await request.formData();
    const passe = conferirPasse(String(formulario.get("passe") ?? ""), segredo);
    if (!passe || !(await usarPasse(passe.jti))) return ir("/entrar-loja?erro=expirado");

    const entrada = await entrarPelaLoja(repoSso(), passe);
    const jar = await cookies();

    if (entrada.tipo === "sessao") {
      jar.delete(COOKIE_PRIMEIRO_ACESSO);
      await abrirSessao(entrada.email);
      return ir("/minha-area");
    }
    if (entrada.tipo === "login_normal") return ir("/login");

    const exp = Math.floor(Date.now() / 1000) + VALIDADE_PRIMEIRO_ACESSO_SEG;
    jar.set(COOKIE_PRIMEIRO_ACESSO, assinarPrimeiroAcesso({ cnpj: passe.cnpj, loja: passe.loja, exp }, segredo), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: VALIDADE_PRIMEIRO_ACESSO_SEG,
    });
    return ir("/entrar-loja");
  } catch (erro) {
    console.error("Falha na entrada pelo painel:", erro);
    return ir("/entrar-loja?erro=indisponivel");
  }
}
