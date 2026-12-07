"use client";

import Link from "next/link";
import { useActionState } from "react";
import { pedirNovaSenha, type EsqueciState } from "./actions";
import { FormFeedback } from "@/components/motion/FormFeedback";
import { Spinner } from "@/components/ui/Spinner";

const inputClass =
  "w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-white/35 transition-colors focus:border-brand-blue-light/60 focus:outline-none";

export function EsqueciForm() {
  const [state, action, pending] = useActionState<EsqueciState, FormData>(pedirNovaSenha, {});

  if (state.enviado) {
    return (
      <div className="mt-6 space-y-3 text-sm text-muted">
        <p className="text-brand-blue-light">Pronto! Se esse e-mail tiver acesso à Academy, o link já está a caminho.</p>
        <p>Abra o e-mail (olhe também no spam), clique no link e crie a senha nova direto no site.</p>
        <p>O link vale uma vez só e por pouco tempo. Se expirar, é só pedir outro aqui.</p>
        <Link href="/login" className="inline-block text-xs font-semibold text-brand-blue-light hover:underline">
          Voltar para o login →
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="mt-6 flex flex-col gap-4">
      <div>
        <label htmlFor="email" className="mb-1.5 block text-xs uppercase tracking-wide text-subtle">
          E-mail
        </label>
        <input id="email" name="email" type="email" autoComplete="email" required placeholder="seu@email.com" className={inputClass} />
      </div>
      <FormFeedback error={state.error} />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-orange px-6 py-3 text-sm font-semibold text-white transition-all hover:bg-brand-orange-light disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? (
          <>
            <Spinner /> Enviando...
          </>
        ) : (
          "Receber link para criar senha nova"
        )}
      </button>
      <Link href="/login" className="text-center text-xs font-semibold text-brand-blue-light hover:underline">
        Lembrei a senha, voltar para o login
      </Link>
    </form>
  );
}
