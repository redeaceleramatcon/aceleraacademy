import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Container } from "@/components/ui/Container";
import { EsqueciForm } from "./EsqueciForm";

export const metadata = { title: "Esqueci minha senha" };

export default function EsqueciSenhaPage() {
  return (
    <>
      <Header />
      <main className="pt-24 sm:pt-28">
        <Container className="pb-16 pt-2 sm:pt-4">
          <div className="mx-auto max-w-md rounded-2xl border border-white/10 bg-surface p-8">
            <h1 className="text-xl font-bold text-foreground sm:text-2xl">Esqueci minha senha</h1>
            <p className="mt-2 text-sm text-muted">
              Informe o e-mail que você usa para entrar. Você recebe um link para criar a senha nova aqui no site.
            </p>
            <EsqueciForm />
          </div>
        </Container>
      </main>
      <Footer />
    </>
  );
}
