"use client";

import { useActionState } from "react";
import { criarAcesso, type PrimeiroAcessoState } from "./actions";
import { FormFeedback } from "@/components/motion/FormFeedback";
import { Spinner } from "@/components/ui/Spinner";

const inputClass =
  "w-full rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-white/35 transition-colors focus:border-brand-blue-light/60 focus:outline-none";
const labelClass = "mb-1.5 block text-xs uppercase tracking-wide text-subtle";

export function PrimeiroAcessoForm() {
  const [state, formAction, pending] = useActionState<PrimeiroAcessoState, FormData>(criarAcesso, {});

  return (
    <form action={formAction} className="mt-6 space-y-4">
      <div>
        <label htmlFor="nome" className={labelClass}>
          Seu nome
        </label>
        <input id="nome" name="nome" autoComplete="name" required defaultValue={state.nome} className={inputClass} />
      </div>
      <div>
        <label htmlFor="email" className={labelClass}>
          Seu e-mail
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.email}
          placeholder="voce@empresa.com.br"
          className={inputClass}
        />
      </div>

      {state.pedirSenha && (
        <div>
          <p className="mb-3 text-sm text-white/80">
            Esse e-mail já tem conta na Academy. Digite a senha dela para ligar a conta à sua loja.
          </p>
          <label htmlFor="senha" className={labelClass}>
            Senha da conta
          </label>
          <input id="senha" name="senha" type="password" autoComplete="current-password" required className={inputClass} />
        </div>
      )}

      <FormFeedback error={state.error} />

      <button
        type="submit"
        disabled={pending}
        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-orange px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-orange/20 transition-all hover:bg-brand-orange-light disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? (
          <>
            <Spinner /> Entrando...
          </>
        ) : (
          "Entrar na Academy"
        )}
      </button>
    </form>
  );
}
