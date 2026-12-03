/**
 * Regras de quem entra em qual conta quando a loja chega pelo painel do
 * lojista. Sem Supabase aqui: o acesso a dados vem por `RepoSso`
 * (implementado em sso-repo.ts), o que deixa as regras testáveis.
 *
 * O que o passe prova é "estou no painel da loja X". Ele NÃO prova a posse de
 * um e-mail — por isso digitar o e-mail de uma conta existente não basta para
 * entrar nela.
 */
export interface RepoSso {
  masterAtivo(cnpj: string): Promise<string | null>;
  /** Admin, editor ou interno da Rede: nunca abre sessão a partir de uma loja. */
  contaDaRede(userId: string): Promise<boolean>;
  emailDoUsuario(userId: string): Promise<string | null>;
  usuarioPorEmail(email: string): Promise<string | null>;
  jaFoiMaster(userId: string, cnpj: string): Promise<boolean>;
  senhaConfere(email: string, senha: string): Promise<boolean>;
  criarConta(email: string, nome: string): Promise<string>;
  /** Vira o responsável da loja (se já era colaborador dela, o vínculo é trocado). */
  tornarMaster(userId: string, cnpj: string): Promise<void>;
}

export type Entrada =
  | { tipo: "sessao"; email: string }
  | { tipo: "primeiro_acesso" }
  /** A conta responsável é da equipe da Rede: tem que entrar com a senha. */
  | { tipo: "login_normal" };

export async function decidirEntrada(repo: RepoSso, cnpj: string): Promise<Entrada> {
  const master = await repo.masterAtivo(cnpj);
  if (!master) return { tipo: "primeiro_acesso" };
  if (await repo.contaDaRede(master)) return { tipo: "login_normal" };
  const email = await repo.emailDoUsuario(master);
  return email ? { tipo: "sessao", email } : { tipo: "login_normal" };
}

export type ResultadoPrimeiroAcesso =
  | Entrada
  | { tipo: "pedir_senha" }
  | { tipo: "erro"; mensagem: string };

export async function concluirPrimeiroAcesso(
  repo: RepoSso,
  dados: { cnpj: string; nome: string; email: string; senha?: string },
): Promise<ResultadoPrimeiroAcesso> {
  const { cnpj, nome, email, senha } = dados;

  // outra aba/pessoa pode ter concluído antes: segue com o responsável que já existe
  if (await repo.masterAtivo(cnpj)) return decidirEntrada(repo, cnpj);

  const existente = await repo.usuarioPorEmail(email);
  if (existente) {
    if (await repo.contaDaRede(existente)) {
      return { tipo: "erro", mensagem: "Esse e-mail não pode ser usado como responsável de loja. Informe outro." };
    }
    if (!(await repo.jaFoiMaster(existente, cnpj))) {
      if (!senha) return { tipo: "pedir_senha" };
      if (!(await repo.senhaConfere(email, senha))) {
        return { tipo: "erro", mensagem: "Senha incorreta para esse e-mail." };
      }
    }
    await repo.tornarMaster(existente, cnpj);
    return { tipo: "sessao", email };
  }

  const novo = await repo.criarConta(email, nome);
  await repo.tornarMaster(novo, cnpj);
  return { tipo: "sessao", email };
}
