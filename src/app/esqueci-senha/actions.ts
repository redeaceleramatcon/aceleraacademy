"use server";

import { headers } from "next/headers";
import { supabasePublic } from "@/lib/supabase/public";

export interface EsqueciState {
  enviado?: boolean;
  error?: string;
}

/**
 * Pede o link de nova senha. Usa o cliente público (fluxo "implicit"): o link do e-mail volta com a sessão no
 * endereço, então funciona em qualquer aparelho (o celular dela, por exemplo), não só no navegador que pediu.
 * O link vale uma vez só e expira; a resposta é sempre a mesma, para não revelar quais e-mails têm conta.
 */
export async function pedirNovaSenha(_prev: EsqueciState, formData: FormData): Promise<EsqueciState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email || !email.includes("@")) return { error: "Informe o e-mail que você usa para entrar." };

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "academy.grupoacellera.com.br";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");

  const { error } = await supabasePublic.auth.resetPasswordForEmail(email, {
    redirectTo: `${proto}://${host}/redefinir-senha`,
  });
  if (error && error.status === 429) {
    return { error: "Muitos pedidos em pouco tempo. Espere alguns minutos e tente de novo." };
  }
  if (error) console.error("Falha ao pedir nova senha:", error.message);
  return { enviado: true };
}
