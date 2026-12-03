-- =============================================================================
-- academy_sso_passes — passes de entrada já usados (uso único).
--
-- O painel do lojista (Monitor) assina um passe que vale 60 segundos; a Academy
-- grava aqui o identificador na primeira vez, e a chave primária impede que o
-- mesmo passe abra uma segunda sessão. Só o servidor (chave de serviço) acessa.
-- =============================================================================

create table public.academy_sso_passes (
  jti      text primary key,
  usado_em timestamptz not null default now()
);

comment on table public.academy_sso_passes is
  'Identificadores de passes de entrada (SSO do painel do lojista) já usados. Pode ser limpa a qualquer momento: passes expiram em 60 s.';

alter table public.academy_sso_passes enable row level security;
revoke all privileges on table public.academy_sso_passes from anon, authenticated;
