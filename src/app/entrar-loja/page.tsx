import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Container } from "@/components/ui/Container";
import { conferirPrimeiroAcesso } from "@/lib/passe";
import { COOKIE_PRIMEIRO_ACESSO } from "./cookie";
import { PrimeiroAcessoForm } from "./PrimeiroAcessoForm";

export const metadata: Metadata = { title: "Primeiro acesso da loja" };

const ERROS: Record<string, string> = {
  expirado: "Esse acesso já foi usado ou o tempo dele acabou.",
  indisponivel: "Não foi possível abrir a Academy agora.",
};

/** Primeiro acesso (ou erro) de quem veio pelo painel do lojista. */
export default async function EntrarLojaPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const segredo = process.env.ADM_SSO_SECRET;
  const valor = (await cookies()).get(COOKIE_PRIMEIRO_ACESSO)?.value ?? "";
  const loja = !erro && segredo ? conferirPrimeiroAcesso(valor, segredo) : null;

  return (
    <main className="relative flex min-h-screen items-center overflow-hidden py-16">
      <div className="absolute inset-0 bg-gradient-to-b from-brand-blue-dark/70 via-background to-background" />
      <Container className="relative">
        <div className="mx-auto w-full max-w-md">
          <span className="text-lg font-bold tracking-tight text-white">
            Acelera <span className="text-brand-orange">Academy</span>
          </span>
          <div className="mt-8 rounded-2xl border border-white/10 bg-surface/80 p-6 backdrop-blur-sm sm:p-8">
            {loja ? (
              <>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-orange-light">Primeiro acesso</p>
                <h1 className="mt-2 text-2xl font-bold text-white">{loja.loja || "Sua loja"}</h1>
                <p className="mt-2 text-sm text-subtle">
                  Você será o responsável pela loja na Academy e poderá cadastrar os colaboradores em Minha equipe. Só é
                  preciso fazer isto uma vez.
                </p>
                <PrimeiroAcessoForm />
              </>
            ) : (
              <>
                <h1 className="text-2xl font-bold text-white">Volte ao painel do lojista</h1>
                <p className="mt-3 text-sm text-subtle">
                  {ERROS[erro ?? ""] ?? "O tempo deste acesso acabou."} No painel, abra <b>Ensino › Acelera Academy</b> e
                  clique em <b>Entrar na Academy</b>.
                </p>
              </>
            )}
          </div>
        </div>
      </Container>
    </main>
  );
}
