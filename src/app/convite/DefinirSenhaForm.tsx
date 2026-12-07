"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { FormFeedback } from "@/components/motion/FormFeedback";
import { PasswordStrength } from "@/components/motion/PasswordStrength";
import { SuccessCheck } from "@/components/motion/SuccessCheck";
import { Spinner } from "@/components/ui/Spinner";

type Estado = "verificando" | "aguardando_clique" | "confirmando" | "pronto" | "salvando" | "sucesso" | "erro";

const inputClass =
  "w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/35 transition-colors focus:border-brand-blue-light/60 focus:outline-none";

const labelClass = "mb-1.5 block text-xs uppercase tracking-wide text-subtle";

/**
 * O e-mail de convite/recuperação do Supabase confirma o token no domínio
 * dele e redireciona pra cá com a sessão pronta em `#access_token=...` — o
 * fragmento nunca chega ao servidor, então isso só dá pra ler no navegador.
 */
type Modo = "convite" | "recuperacao";

const TEXTOS: Record<Modo, { expirado: string; invalido: string; verificando: string; botao: string; sucesso: string }> = {
  convite: {
    expirado: "Esse link expirou ou já foi usado (cada link vale uma vez só). Se era para trocar a senha, peça outro em \"Esqueci minha senha\"; se era um convite, peça um novo a quem te chamou.",
    invalido: "Link inválido ou incompleto. Peça um novo convite a quem te chamou pra Academy.",
    verificando: "Confirmando seu convite...",
    botao: "Entrar na Academy",
    sucesso: "Senha definida! Entrando na Academy...",
  },
  recuperacao: {
    expirado: "Esse link expirou ou já foi usado (ele vale uma vez só). Peça um novo em \"Esqueci minha senha\".",
    invalido: "Link inválido ou incompleto. Peça um novo em \"Esqueci minha senha\".",
    verificando: "Conferindo seu link...",
    botao: "Salvar nova senha",
    sucesso: "Senha nova salva! Entrando na Academy...",
  },
};

export function DefinirSenhaForm({ modo: modoInicial = "convite" }: { modo?: Modo }) {
  // O Supabase pode mandar o link de "esqueci minha senha" para /convite (endereço padrão do projeto):
  // o próprio link diz "type=recovery", e aí a tela fala de senha nova, não de convite.
  const [modo, setModo] = useState<Modo>(modoInicial);
  const t = TEXTOS[modo];
  const router = useRouter();
  const [estado, setEstado] = useState<Estado>("verificando");
  const [erro, setErro] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");

  useEffect(() => {
    (async () => {
      await Promise.resolve(); // o estado só muda depois de um tick: não dentro do corpo do efeito
      // Link "à prova de prévia" (?token_hash=...): o WhatsApp e outros apps abrem o link sozinhos para
      // montar a prévia e gastariam o link de uso único. Aqui nada é gasto até a pessoa apertar "Continuar".
      const busca = new URLSearchParams(window.location.search);
      const tokenHash = busca.get("token_hash");
      if (tokenHash) {
        if (busca.get("type") === "recovery") setModo("recuperacao");
        setEstado("aguardando_clique");
        return;
      }

      const hash = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : "";
      const params = new URLSearchParams(hash);
      const textos = params.get("type") === "recovery" ? TEXTOS.recuperacao : TEXTOS[modoInicial];
      if (params.get("type") === "recovery") setModo("recuperacao");

      const descricaoErro = params.get("error_description");
      if (descricaoErro) {
        setErro(textos.expirado);
        setEstado("erro");
        return;
      }

      const accessToken = params.get("access_token");
      const refreshToken = params.get("refresh_token");
      if (!accessToken || !refreshToken) {
        setErro(textos.invalido);
        setEstado("erro");
        return;
      }

      const supabase = createClient();
      supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken }).then(({ error }) => {
        if (error) {
          setErro(textos.expirado);
          setEstado("erro");
          return;
        }
        // Tira o token da barra de endereço — já cumpriu o papel dele.
        window.history.replaceState(null, "", window.location.pathname);
        setEstado("pronto");
      });
    })();
  }, [modoInicial]);

  async function confirmarLink() {
    const busca = new URLSearchParams(window.location.search);
    const tokenHash = busca.get("token_hash");
    const tipo = busca.get("type") === "invite" ? "invite" : "recovery";
    if (!tokenHash) return;
    setEstado("confirmando");
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: tipo });
    if (error) {
      setErro(t.expirado);
      setEstado("erro");
      return;
    }
    window.history.replaceState(null, "", window.location.pathname);
    setEstado("pronto");
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErro("");

    if (senha.length < 8) {
      setErro("A senha precisa ter pelo menos 8 caracteres.");
      return;
    }
    if (senha !== confirmacao) {
      setErro("As senhas não coincidem.");
      return;
    }

    setEstado("salvando");
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: senha });
    if (error) {
      setErro("Não foi possível salvar a senha agora. Tente novamente.");
      setEstado("pronto");
      return;
    }

    setEstado("sucesso");
    setTimeout(() => router.push("/minha-area"), 1200);
  }

  if (estado === "aguardando_clique" || estado === "confirmando") {
    return (
      <div className="mt-6 flex flex-col gap-3">
        <p className="text-sm text-muted">Clique em continuar para criar a sua senha.</p>
        <button
          type="button"
          onClick={confirmarLink}
          disabled={estado === "confirmando"}
          className="rounded-lg bg-brand-orange px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-orange-light disabled:cursor-not-allowed disabled:opacity-60"
        >
          {estado === "confirmando" ? (
            <span className="flex items-center justify-center gap-2">
              <Spinner /> Conferindo...
            </span>
          ) : (
            "Continuar"
          )}
        </button>
      </div>
    );
  }

  if (estado === "verificando") {
    return (
      <p className="mt-6 flex items-center gap-3 text-sm text-muted">
        <Spinner className="border-white/20 border-t-brand-orange" /> {t.verificando}
      </p>
    );
  }

  if (estado === "erro") {
    return (
      <div className="mt-6">
        <p className="text-sm text-brand-orange-light">{erro}</p>
        <div className="mt-4 flex flex-wrap gap-4">
          <Link href="/esqueci-senha" className="text-xs font-semibold text-brand-blue-light hover:underline">
            Pedir um link novo de senha →
          </Link>
          {modo === "convite" && (
            <Link href="/login" className="text-xs font-semibold text-brand-blue-light hover:underline">
              Ir para o login →
            </Link>
          )}
        </div>
      </div>
    );
  }

  if (estado === "sucesso") {
    return (
      <div className="mt-6 flex flex-col items-center gap-3 text-center">
        <SuccessCheck />
        <p className="text-sm text-brand-blue-light">{t.sucesso}</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
      <div>
        <label className={labelClass} htmlFor="senha">
          Nova senha
        </label>
        <input
          id="senha"
          type="password"
          required
          minLength={8}
          placeholder="Mínimo de 8 caracteres"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          className={inputClass}
        />
        <PasswordStrength senha={senha} />
      </div>

      <div>
        <label className={labelClass} htmlFor="confirmacao">
          Confirmar senha
        </label>
        <input
          id="confirmacao"
          type="password"
          required
          minLength={8}
          value={confirmacao}
          onChange={(e) => setConfirmacao(e.target.value)}
          className={inputClass}
        />
      </div>

      <button
        type="submit"
        disabled={estado === "salvando"}
        className="rounded-lg bg-brand-orange px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-orange-light disabled:cursor-not-allowed disabled:opacity-60"
      >
        {estado === "salvando" ? (
          <span className="flex items-center justify-center gap-2">
            <Spinner /> Salvando...
          </span>
        ) : (
          t.botao
        )}
      </button>

      <FormFeedback error={erro || undefined} />
    </form>
  );
}
