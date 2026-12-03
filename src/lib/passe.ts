import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Bilhetes assinados da entrada pelo painel do lojista (SSO).
 *
 * O Monitor assina o "passe" (src/services/academyPasseService.ts lá) com o
 * mesmo segredo configurado aqui em ADM_SSO_SECRET. A assinatura inclui um
 * prefixo por finalidade, para um bilhete não valer no lugar de outro.
 */
export interface DadosPasse {
  cnpj: string;
  loja: string;
  exp: number;
  jti: string;
  /** Responsável no cadastro da Rede (CRM). Vêm os dois ou nenhum. */
  nome?: string;
  email?: string;
}

export interface PrimeiroAcesso {
  cnpj: string;
  loja: string;
  exp: number;
}

const assinatura = (finalidade: string, corpo: string, segredo: string) =>
  createHmac("sha256", segredo).update(`${finalidade}.${corpo}`).digest("base64url");

function abrir(valor: string, finalidade: string, segredo: string, agoraSeg: number): Record<string, unknown> | null {
  const [corpo, recebida, sobra] = valor.split(".");
  if (!corpo || !recebida || sobra !== undefined) return null;
  const a = Buffer.from(assinatura(finalidade, corpo, segredo));
  const b = Buffer.from(recebida);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const dados = JSON.parse(Buffer.from(corpo, "base64url").toString()) as Record<string, unknown>;
    if (typeof dados.exp !== "number" || dados.exp < agoraSeg) return null;
    if (typeof dados.cnpj !== "string" || !/^[0-9]{14}$/.test(dados.cnpj)) return null;
    return dados;
  } catch {
    return null;
  }
}

export function conferirPasse(passe: string, segredo: string, agoraSeg = Math.floor(Date.now() / 1000)): DadosPasse | null {
  const d = abrir(passe, "passe", segredo, agoraSeg);
  if (!d || typeof d.jti !== "string" || !d.jti) return null;
  const nome = typeof d.nome === "string" ? d.nome.trim() : "";
  const email = typeof d.email === "string" ? d.email.trim().toLowerCase() : "";
  return {
    cnpj: d.cnpj as string,
    loja: String(d.loja ?? ""),
    exp: d.exp as number,
    jti: d.jti,
    ...(nome && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? { nome, email } : {}),
  };
}

/** Guarda, num cookie assinado, qual loja está fazendo o primeiro acesso. */
export function assinarPrimeiroAcesso(dados: PrimeiroAcesso, segredo: string): string {
  const corpo = Buffer.from(JSON.stringify(dados)).toString("base64url");
  return `${corpo}.${assinatura("primeiro", corpo, segredo)}`;
}

export function conferirPrimeiroAcesso(
  valor: string,
  segredo: string,
  agoraSeg = Math.floor(Date.now() / 1000),
): PrimeiroAcesso | null {
  const d = abrir(valor, "primeiro", segredo, agoraSeg);
  return d ? { cnpj: d.cnpj as string, loja: String(d.loja ?? ""), exp: d.exp as number } : null;
}
