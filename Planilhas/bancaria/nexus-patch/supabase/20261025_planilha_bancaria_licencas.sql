-- Licença da Planilha Bancária (Kit Bancário), v2.4. Ver lib/planilha-bancaria/licenca.ts.
--
-- Substitui a lista de e-mails numa planilha do Google, lida pela macro com uma
-- chave de API escrita no VBA (qualquer pessoa com a chave lia os e-mails dos
-- clientes). Quem decide se a pessoa pode usar é a Academy (tem_acesso_curso do
-- Kit Bancário); aqui ficam só o código enviado por e-mail e os computadores
-- ativados. As duas tabelas são lidas e escritas apenas pelo servidor
-- (service role): RLS ligada e nenhuma policy.

create table if not exists public.planilha_licenca_codigos (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  codigo_hash text not null,
  criado_em timestamptz not null default now(),
  expira_em timestamptz not null,
  tentativas int not null default 0,
  usado_em timestamptz
);
create index if not exists planilha_licenca_codigos_email on public.planilha_licenca_codigos (email, criado_em desc);
alter table public.planilha_licenca_codigos enable row level security;

create table if not exists public.planilha_licenca_aparelhos (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  academy_user_id uuid,
  maquina_hash text not null,
  nome_maquina text,
  token_hash text not null unique,
  versao text,
  criado_em timestamptz not null default now(),
  ultimo_uso timestamptz not null default now(),
  revogado_em timestamptz
);
-- Um computador ativo por e-mail: ativar de novo no mesmo computador troca o token.
create unique index if not exists planilha_licenca_aparelhos_ativo
  on public.planilha_licenca_aparelhos (email, maquina_hash) where revogado_em is null;
alter table public.planilha_licenca_aparelhos enable row level security;
