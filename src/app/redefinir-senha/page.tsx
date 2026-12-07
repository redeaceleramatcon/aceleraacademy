import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Container } from "@/components/ui/Container";
import { DefinirSenhaForm } from "@/app/convite/DefinirSenhaForm";

export const metadata = { title: "Criar senha nova" };

/** Onde cai o link de "Esqueci minha senha": a pessoa cria a senha nova aqui (o link vale uma vez só). */
export default function RedefinirSenhaPage() {
  return (
    <>
      <Header />
      <main className="pt-24 sm:pt-28">
        <Container className="pb-16 pt-2 sm:pt-4">
          <div className="mx-auto max-w-md rounded-2xl border border-white/10 bg-surface p-8">
            <h1 className="text-xl font-bold text-foreground sm:text-2xl">Criar senha nova</h1>
            <p className="mt-2 text-sm text-muted">Escolha a senha que você vai usar para entrar na Academy.</p>
            <DefinirSenhaForm modo="recuperacao" />
          </div>
        </Container>
      </main>
      <Footer />
    </>
  );
}
