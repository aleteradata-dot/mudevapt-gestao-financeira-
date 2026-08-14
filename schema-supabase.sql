-- ==========================================================
-- MudeVapt — Schema completo do banco (Supabase / Postgres)
-- ==========================================================

create table socios (
  id text primary key,
  nome text not null,
  email text,
  participacao numeric,
  status text default 'Ativo',
  cor text
);

create table lancamentos (
  id text primary key,
  data date,
  competencia text,
  descricao text,
  categoria text,
  subcategoria text,
  tipo text,
  fornecedor text,
  valor numeric,
  recorrencia text,
  periodicidade text,
  vencimento date,
  status text,
  forma_pagamento text,
  socio_pagador text references socios(id),
  divisao text,
  observacoes text,
  criado_em timestamptz,
  atualizado_em timestamptz
);

create table investimentos (
  id text primary key,
  descricao text,
  categoria text,
  valor numeric,
  objetivo text,
  competencia text,
  socio_pagador text references socios(id),
  status text default 'Ativo',
  criado_em timestamptz,
  atualizado_em timestamptz
);

create table aportes (
  id text primary key,
  socio_id text references socios(id),
  valor numeric,
  data date,
  descricao text,
  categoria text,
  status text default 'Ativo',
  criado_em timestamptz,
  atualizado_em timestamptz
);

create table receitas (
  id text primary key,
  descricao text,
  cliente text,
  categoria text,
  subcategoria text,
  valor numeric,
  competencia text,
  data_prevista date,
  data_recebimento date,
  status text default 'Pendente',
  forma_pagamento text,
  socio_responsavel text references socios(id),
  observacoes text,
  criado_em timestamptz,
  atualizado_em timestamptz
);

create table auditoria (
  id text primary key,
  "timestamp" timestamptz,
  usuario text,
  entidade text,
  acao text,
  lancamento_id text,
  descricao text,
  campo text,
  valor_anterior text,
  valor_novo text
);

-- RLS: necessário liberar leitura/escrita para a anon key,
-- já que este painel não tem um sistema de login próprio.
alter table socios enable row level security;
alter table lancamentos enable row level security;
alter table investimentos enable row level security;
alter table aportes enable row level security;
alter table receitas enable row level security;
alter table auditoria enable row level security;

create policy "allow all socios" on socios for all using (true) with check (true);
create policy "allow all lancamentos" on lancamentos for all using (true) with check (true);
create policy "allow all investimentos" on investimentos for all using (true) with check (true);
create policy "allow all aportes" on aportes for all using (true) with check (true);
create policy "allow all receitas" on receitas for all using (true) with check (true);
create policy "allow all auditoria" on auditoria for all using (true) with check (true);
