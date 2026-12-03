import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { listarTodasAsContas } from "@/lib/supabase/contas";
import type { RepoSso } from "@/lib/sso";

/** Implementação das regras de sso.ts sobre o Supabase. Só no servidor. */
export function repoSso(): RepoSso {
  const db = createServiceClient();
  const falhou = (onde: string, erro: { message: string }) => {
    // não decidir acesso em cima de uma consulta que falhou
    throw new Error(`SSO: ${onde}: ${erro.message}`);
  };

  return {
    async masterAtivo(cnpj) {
      const { data, error } = await db
        .from("academy_vinculos")
        .select("user_id")
        .eq("loja_cnpj", cnpj)
        .eq("papel", "master")
        .eq("status", "ativo")
        .limit(1);
      if (error) falhou("master", error);
      return data?.[0]?.user_id ?? null;
    },
    async contaDaRede(userId) {
      const [admin, editor, interno] = await Promise.all([
        db.from("academy_admins").select("user_id").eq("user_id", userId).limit(1),
        db.from("academy_editores").select("user_id").eq("user_id", userId).limit(1),
        db.from("academy_vinculos").select("id").eq("user_id", userId).eq("papel", "interno").eq("status", "ativo").limit(1),
      ]);
      for (const r of [admin, editor, interno]) if (r.error) falhou("papel da conta", r.error);
      return [admin, editor, interno].some((r) => (r.data?.length ?? 0) > 0);
    },
    async emailDoUsuario(userId) {
      const { data, error } = await db.auth.admin.getUserById(userId);
      if (error) falhou("e-mail da conta", error);
      return data.user?.email ?? null;
    },
    async usuarioPorEmail(email) {
      const { users, error } = await listarTodasAsContas(db);
      if (error) falhou("busca por e-mail", error);
      return users.find((u) => u.email?.toLowerCase() === email)?.id ?? null;
    },
    async jaFoiMaster(userId, cnpj) {
      const { data, error } = await db
        .from("academy_vinculos")
        .select("id")
        .eq("user_id", userId)
        .eq("loja_cnpj", cnpj)
        .eq("papel", "master")
        .limit(1);
      if (error) falhou("histórico", error);
      return (data?.length ?? 0) > 0;
    },
    async senhaConfere(email, senha) {
      // cliente descartável: só confere a senha, sem mexer nos cookies de quem está no navegador
      const teste = createSupabaseClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        { auth: { persistSession: false, autoRefreshToken: false } },
      );
      const { error } = await teste.auth.signInWithPassword({ email, password: senha });
      return !error;
    },
    async criarConta(email, nome) {
      const { data, error } = await db.auth.admin.createUser({
        email,
        email_confirm: true,
        user_metadata: { full_name: nome },
      });
      if (error || !data.user) falhou("criar conta", error ?? { message: "sem usuário" });
      return data.user!.id;
    },
    async tornarMaster(userId, cnpj) {
      // só existe um vínculo ativo por pessoa e loja: se era colaborador, encerra antes
      const encerrar = await db
        .from("academy_vinculos")
        .update({ status: "revogado", revogado_em: new Date().toISOString(), revogado_motivo: "manual" })
        .eq("user_id", userId)
        .eq("loja_cnpj", cnpj)
        .eq("papel", "funcionario")
        .eq("status", "ativo");
      if (encerrar.error) falhou("trocar vínculo", encerrar.error);
      const { error } = await db.from("academy_vinculos").insert({
        user_id: userId,
        loja_cnpj: cnpj,
        papel: "master",
        status: "ativo",
        origem: "auto_responsavel_adm",
      });
      if (error) falhou("vínculo de responsável", error);
    },
  };
}

/** Marca o passe como usado. `false` = já tinha sido usado. */
export async function usarPasse(jti: string): Promise<boolean> {
  const { error } = await createServiceClient().from("academy_sso_passes").insert({ jti });
  if (!error) return true;
  if (error.code === "23505") return false;
  throw new Error(`SSO: registrar passe: ${error.message}`);
}

/** Abre a sessão da conta neste navegador, sem senha e sem enviar e-mail. */
export async function abrirSessao(email: string): Promise<void> {
  const { data, error } = await createServiceClient().auth.admin.generateLink({ type: "magiclink", email });
  if (error || !data.properties?.hashed_token) {
    throw new Error(`SSO: gerar entrada: ${error?.message ?? "sem token"}`);
  }
  const supabase = await createClient();
  const { error: erroSessao } = await supabase.auth.verifyOtp({ type: "email", token_hash: data.properties.hashed_token });
  if (erroSessao) throw new Error(`SSO: abrir sessão: ${erroSessao.message}`);
}
