import Link from "next/link";
import { redirect } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/motion/Reveal";
import { getSessionProfile } from "@/lib/auth";
import { listarEquipe } from "@/lib/vinculos";
import { CNPJ_DEMONSTRACAO } from "@/lib/sso";
import { ConvidarForm } from "./ConvidarForm";
import { RemoverButton } from "./RemoverButton";

/**
 * Minha equipe — só existe para quem é master de pelo menos uma loja.
 * Funcionário que tentar acessar direto cai de volta em /minha-area: não tem
 * vínculo master nenhum pra montar a lista.
 */
export default async function EquipePage() {
  const profile = await getSessionProfile();
  if (!profile) redirect("/login?redirect=/equipe");

  // master sempre tem loja_cnpj (a constraint do banco garante isso) — o filtro
  // final só existe pra provar isso pro TypeScript, que não sabe da constraint.
  const lojasMaster = profile.vinculos
    .filter((v) => v.papel === "master")
    .map((v) => v.lojaCnpj)
    .filter((cnpj): cnpj is string => cnpj !== null);
  if (lojasMaster.length === 0) redirect("/minha-area");

  const equipesPorLoja = await Promise.all(
    lojasMaster.map(async (cnpj) => ({ cnpj, membros: await listarEquipe(cnpj) })),
  );

  return (
    <>
      <Header />
      <main className="pt-24 sm:pt-28">
        <Container className="pb-16 pt-2 sm:pt-4">
          <h1 className="text-xl font-bold text-foreground sm:text-2xl">Minha equipe</h1>
          <p className="mt-2 text-sm text-muted">
            Convide quem da sua loja também vai acessar a Academy. A pessoa recebe um e-mail para
            criar a própria senha.
          </p>

          {equipesPorLoja.map(({ cnpj, membros }) => (
            <Reveal key={cnpj} className="mt-8 rounded-2xl border border-white/10 bg-surface p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-subtle">
                {cnpj === CNPJ_DEMONSTRACAO ? "Loja de demonstração" : `CNPJ ${cnpj}`}
              </p>

              <ConvidarForm lojaCnpj={cnpj} />

              <ul className="mt-6 divide-y divide-white/10">
                {membros.map((m) => (
                  <li key={m.vinculoId} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {m.nome || m.email}
                        {m.papel === "master" && (
                          <span className="ml-2 text-xs font-normal text-brand-orange-light">
                            responsável
                          </span>
                        )}
                      </p>
                      {m.nome && <p className="truncate text-xs text-muted">{m.email}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <Link
                        href={`/atividade/${m.userId}`}
                        className="text-xs font-semibold text-brand-blue-light hover:underline"
                      >
                        Ver atividade
                      </Link>
                      {m.papel === "funcionario" && <RemoverButton vinculoId={m.vinculoId} />}
                    </div>
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </Container>
      </main>
      <Footer />
    </>
  );
}
