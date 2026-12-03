import type { SupabaseClient, User } from "@supabase/supabase-js";

/**
 * Todas as contas do Auth, página por página. `listUsers` devolve só uma página
 * por vez: pedir "as primeiras 200" deixava de achar gente quando a Academy
 * passava desse tamanho.
 */
export async function listarTodasAsContas(
  service: SupabaseClient,
): Promise<{ users: User[]; error: Error | null }> {
  const porPagina = 1000;
  const users: User[] = [];
  for (let page = 1; page <= 100; page++) {
    const { data, error } = await service.auth.admin.listUsers({ page, perPage: porPagina });
    if (error) return { users, error };
    users.push(...data.users);
    if (data.users.length < porPagina) break;
  }
  return { users, error: null };
}
