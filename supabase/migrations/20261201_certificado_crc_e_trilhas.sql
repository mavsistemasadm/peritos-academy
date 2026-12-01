-- 20261201_certificado_crc_e_trilhas.sql
--
-- O certificado passa a servir para o CRC validar pontos de EPC
-- (Educação Profissional Continuada), e as trilhas ganham certificado próprio.
--
-- O CRC pede o que o certificado não tinha: carga horária, conteúdo
-- programático, CPF e registro do profissional, período de realização e a
-- capacitadora com o seu cadastro no CFC (a MH Cálculos Assessoria Ltda,
-- SC-00050, que fica em lib/certificados/capacitadora.ts e mais em lugar
-- nenhum). Em 01/12/2026 só 2 dos 76 cursos tinham carga preenchida.

-- ═══════════════════════════════════════════════════════════════════════════
-- 1. CPF e CRC do aluno, numa tabela à parte de propósito.
--    `perfis` é legível por QUALQUER conta logada (policy perfil_proprio,
--    using true) e por anon quando o perfil é público. CPF ali seria CPF de
--    todo mundo para todo mundo. Aqui só o dono lê e escreve.
-- ═══════════════════════════════════════════════════════════════════════════
create table if not exists public.perfil_documentos (
  usuario_id uuid primary key references public.perfis(id) on delete cascade,
  cpf text check (cpf ~ '^[0-9]{11}$'),
  crc text check (char_length(crc) between 3 and 40),
  atualizado_em timestamptz not null default now()
);

alter table public.perfil_documentos enable row level security;

drop policy if exists perfil_documentos_dono_select on public.perfil_documentos;
drop policy if exists perfil_documentos_dono_insert on public.perfil_documentos;
drop policy if exists perfil_documentos_dono_update on public.perfil_documentos;
create policy perfil_documentos_dono_select on public.perfil_documentos
  for select to authenticated using (usuario_id = auth.uid());
create policy perfil_documentos_dono_insert on public.perfil_documentos
  for insert to authenticated with check (usuario_id = auth.uid());
create policy perfil_documentos_dono_update on public.perfil_documentos
  for update to authenticated using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

-- ═══════════════════════════════════════════════════════════════════════════
-- 2. Carga horária: a digitada no admin, senão vídeo × 2 arredondado para
--    cima (decisão do dono em 01/12/2026: o dobro cobre avaliações, provas e
--    revisões). Lida na hora, como antes: ajustar no admin já vale para os
--    certificados emitidos.
-- ═══════════════════════════════════════════════════════════════════════════
create or replace function public.curso_carga_horas(p_curso_id uuid)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select nullif(coalesce(
    nullif(c.carga_horas, 0),
    ceil(coalesce((select sum(a.duracao_seg) from public.modulos m
                   join public.aulas a on a.modulo_id = m.id
                   where m.curso_id = c.id), 0) * 2 / 3600.0)
  ), 0)
  from public.cursos c where c.id = p_curso_id
$$;

-- Cursos que contam para a trilha: os obrigatórios, que são os que
-- trilha_completa exige. Um curso em duas etapas conta uma vez.
create or replace function public.trilha_cursos_certificado(p_trilha_id uuid)
returns table (curso_id uuid, titulo text, ordem bigint)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, c.titulo, row_number() over (order by min(e.ordem), min(em.ordem), c.titulo)
  from public.etapas e
  join public.etapa_missoes em on em.etapa_id = e.id and em.obrigatorio
  join public.cursos c on c.id = em.curso_id
  where e.trilha_id = p_trilha_id
  group by c.id, c.titulo
$$;

create or replace function public.trilha_carga_horas(p_trilha_id uuid)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select nullif(sum(coalesce(public.curso_carga_horas(t.curso_id), 0)), 0)
  from public.trilha_cursos_certificado(p_trilha_id) t
$$;

revoke all on function public.curso_carga_horas(uuid) from public;
revoke all on function public.trilha_cursos_certificado(uuid) from public;
revoke all on function public.trilha_carga_horas(uuid) from public;
grant execute on function public.curso_carga_horas(uuid) to anon, authenticated;
grant execute on function public.trilha_cursos_certificado(uuid) to anon, authenticated;
grant execute on function public.trilha_carga_horas(uuid) to anon, authenticated;

-- Antes do campo calculado abaixo, que lê a coluna (ver seção 3).
alter table public.certificados add column if not exists trilha_id uuid references public.trilhas(id) on delete set null;

-- Campo calculado do PostgREST: select('*, carga_efetiva') em certificados.
create or replace function public.carga_efetiva(c public.certificados)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(c.carga_horas::numeric,
    case when c.trilha_id is not null then public.trilha_carga_horas(c.trilha_id)
         else public.curso_carga_horas(c.curso_id) end)
$$;

-- ═══════════════════════════════════════════════════════════════════════════
-- 3. Certificado de trilha: uma linha em `certificados` com trilha_id e
--    curso_id nulo. `curso_titulo` guarda o nome da trilha: é "o título do que
--    foi concluído", e assim toda lista que já existe (perfil, admin) mostra
--    o certificado de trilha sem mudar nada.
-- ═══════════════════════════════════════════════════════════════════════════
create unique index if not exists uq_cert_usuario_trilha on public.certificados (usuario_id, trilha_id) where trilha_id is not null;

alter table public.trilhas add column if not exists emite_certificado boolean not null default false;

-- As quatro que o dono pediu em 01/12/2026.
update public.trilhas set emite_certificado = true
where slug in ('principal', 'expert-em-calculos-trabalhistas',
               'especialista-em-calculos-prevideniciarios', 'perito-bancario-profissional');

create or replace function public.emitir_certificado_trilha_interno(p_usuario uuid, p_trilha_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trilha record;
  v_local timestamp := now() at time zone 'America/Sao_Paulo';
  v_meses text[] := array['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  v_id uuid;
begin
  if p_usuario is null or p_trilha_id is null then return null; end if;

  select id, nome, slug, emite_certificado into v_trilha from public.trilhas where id = p_trilha_id;
  if not found or not v_trilha.emite_certificado then return null; end if;

  if exists (select 1 from public.certificados where usuario_id = p_usuario and trilha_id = p_trilha_id) then
    return null;
  end if;

  if not public.trilha_completa(p_usuario, p_trilha_id) then return null; end if;

  insert into public.certificados
    (usuario_id, curso_id, trilha_id, curso_titulo, curso_slug, numero, nota,
     emitido_em, emitido_rotulo, progresso_pct)
  values
    (p_usuario, null, p_trilha_id, v_trilha.nome, null,
     'PA-' || extract(year from v_local)::int || '-' || lpad(public.nextval_certificado()::text, 5, '0'),
     null, now(),
     v_meses[extract(month from v_local)::int] || ' de ' || extract(year from v_local)::int, 100)
  on conflict do nothing
  returning id into v_id;

  return v_id;
end;
$$;

revoke execute on function public.emitir_certificado_trilha_interno(uuid, uuid) from public, authenticated, anon;

-- Trigger de certificado: o texto do sino diz "da trilha" quando é trilha, e
-- o email de certificado (que é de CURSO, com nome e aulas do curso) não sai
-- para trilha. Resto idêntico ao corpo vivo de 01/12/2026.
CREATE OR REPLACE FUNCTION public.gam_trg_certificados()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_emite boolean;
  v_total_aulas int;
begin
  if new.numero is not null and new.emitido_em is not null
     and new.usuario_id is not null
     and (tg_op = 'INSERT' or old.numero is null or old.numero is distinct from new.numero) then
    perform public.creditar_gamificacao(new.usuario_id, 'certificado', 'certificado', new.id);

    perform public.notificar(
      new.usuario_id, 'certificado_disponivel',
      case when new.trilha_id is not null then 'Seu certificado da trilha ' else 'Seu certificado do curso ' end,
      coalesce(new.curso_titulo, ''), ' já está disponível',
      '/perfil#certificados', 'certificado',
      jsonb_build_object('certificado_id', new.id, 'curso_id', new.curso_id, 'trilha_id', new.trilha_id, 'numero', new.numero),
      false
    );

    if new.curso_id is not null then
      select emite_certificado into v_emite from public.cursos where id = new.curso_id;
      select count(*) into v_total_aulas
      from public.aulas a join public.modulos m on m.id = a.modulo_id
      where m.curso_id = new.curso_id;

      if coalesce(v_emite, false) and v_total_aulas > 10 then
        perform net.http_post(
          url := 'https://evolua.peritosacademy.com.br/api/internal/email-evento',
          headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'Authorization', 'Bearer ' || public.email_internal_secret()
          ),
          body := jsonb_build_object('tipo', 'certificado', 'usuario_id', new.usuario_id, 'ref_id', new.curso_id)
        );
      end if;
    end if;
  end if;
  return new;
end;
$function$;

-- Corpo vivo de gam_verificar_progresso_curso (01/12/2026) com UMA linha a
-- mais: a emissão do certificado de trilha, quando a etapa fecha. Toda trilha
-- do curso é conferida, não só a principal.
CREATE OR REPLACE FUNCTION public.gam_verificar_progresso_curso(p_usuario uuid, p_curso_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_etapa_id uuid;
  v_todas_completas boolean;
  v_curso_titulo text;
  v_curso_capa text;
  v_credito jsonb;
  v_trilha_id uuid;
  v_trilha_principal boolean;
  v_bonus_curso int;
  v_etapa_xp int;
begin
  if p_curso_id is null or not public.gam_curso_completo(p_usuario, p_curso_id) then
    return;
  end if;

  perform public.emitir_certificado_interno(p_usuario, p_curso_id);

  select bonus_curso_concluido into v_bonus_curso from public.config_gamificacao where id = 1;
  v_credito := public.creditar_gamificacao(p_usuario, 'concluir_curso', 'curso', p_curso_id, v_bonus_curso);

  if (v_credito->>'creditado')::boolean then
    select titulo, coalesce(capa_horizontal_url, capa_url) into v_curso_titulo, v_curso_capa
    from public.cursos where id = p_curso_id;

    perform public.notificar(
      p_usuario, 'curso_concluido',
      'Você concluiu o curso ', coalesce(v_curso_titulo, ''), ', parabéns!',
      '/perfil#certificados', 'certificado',
      jsonb_build_object('curso_id', p_curso_id, 'curso_titulo', v_curso_titulo, 'capa_url', v_curso_capa),
      true
    );

    perform net.http_post(
      url := 'https://evolua.peritosacademy.com.br/api/internal/email-evento',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || public.email_internal_secret()
      ),
      body := jsonb_build_object('tipo', 'curso_concluido', 'usuario_id', p_usuario, 'ref_id', p_curso_id::text)
    );
  end if;

  for v_etapa_id in
    select distinct em.etapa_id from public.etapa_missoes em where em.curso_id = p_curso_id
  loop
    select bool_and(public.gam_curso_completo(p_usuario, em2.curso_id))
    into v_todas_completas
    from public.etapa_missoes em2
    where em2.etapa_id = v_etapa_id;

    if v_todas_completas then
      select xp_conclusao into v_etapa_xp from public.etapas where id = v_etapa_id;
      perform public.creditar_gamificacao(p_usuario, 'concluir_etapa', 'etapa', v_etapa_id, v_etapa_xp);

      select trilha_id into v_trilha_id from public.etapas where id = v_etapa_id;
      select coalesce(principal, false) into v_trilha_principal from public.trilhas where id = v_trilha_id;

      perform public.emitir_certificado_trilha_interno(p_usuario, v_trilha_id);

      if v_trilha_principal and public.trilha_completa(p_usuario, v_trilha_id) then
        perform public.conceder_selo_excelencia_interno(p_usuario);
      end if;
    end if;
  end loop;
end;
$function$;

-- ═══════════════════════════════════════════════════════════════════════════
-- 4. Leitura pública: o certificado e o seu conteúdo programático.
--    O CPF sai MASCARADO (***.456.789-**): o link de verificação é aberto por
--    qualquer pessoa. O CPF inteiro só entra no PDF baixado pelo próprio
--    aluno, lido pela sessão dele (ver app/certificado/[numero]/pdf).
--    O CRC sai inteiro: registro profissional é público.
-- ═══════════════════════════════════════════════════════════════════════════
drop function if exists public.certificado_publico(text);
create function public.certificado_publico(p_numero text)
returns table (
  numero text,
  nome text,
  curso_titulo text,
  curso_slug text,
  nota numeric,
  carga_horas numeric,
  emitido_em timestamptz,
  perito_slug text,
  tipo text,
  cpf_mascarado text,
  crc text,
  inicio_em timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select c.numero,
         p.nome,
         coalesce(t.nome, cu.titulo, c.curso_titulo),
         coalesce(cu.slug, c.curso_slug),
         c.nota,
         public.carga_efetiva(c),
         c.emitido_em,
         case when p.perfil_publico then p.slug end,
         case when c.trilha_id is not null then 'trilha' else 'curso' end,
         case when d.cpf is not null then '***.' || substr(d.cpf, 4, 3) || '.' || substr(d.cpf, 7, 3) || '-**' end,
         d.crc,
         -- início: a primeira aula concluída do curso (ou de qualquer curso da trilha)
         (select min(ap.concluida_em)
          from public.aula_progresso ap
          join public.aulas a on a.id = ap.aula_id
          join public.modulos m on m.id = a.modulo_id
          where ap.usuario_id = c.usuario_id and ap.concluida
            and (m.curso_id = c.curso_id
                 or m.curso_id in (select tc.curso_id from public.trilha_cursos_certificado(c.trilha_id) tc)))
  from public.certificados c
  join public.perfis p on p.id = c.usuario_id
  left join public.cursos cu on cu.id = c.curso_id
  left join public.trilhas t on t.id = c.trilha_id
  left join public.perfil_documentos d on d.usuario_id = c.usuario_id
  where c.numero = upper(trim(p_numero))
    and c.emitido_em is not null
  limit 1
$$;

revoke all on function public.certificado_publico(text) from public;
grant execute on function public.certificado_publico(text) to anon, authenticated;

-- O verso. Curso: os módulos, com o vídeo de cada um (o TS distribui a carga
-- do curso proporcionalmente, para a soma bater com o total). Trilha: os
-- cursos obrigatórios, com a carga e o número do certificado de cada um.
create or replace function public.certificado_conteudo(p_numero text)
returns table (ordem bigint, titulo text, video_seg bigint, carga_horas numeric, numero_certificado text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_cert record;
begin
  select id, usuario_id, curso_id, trilha_id into v_cert
  from public.certificados
  where numero = upper(trim(p_numero)) and emitido_em is not null;
  if not found then return; end if;

  if v_cert.trilha_id is not null then
    return query
      select t.ordem, t.titulo, null::bigint, public.curso_carga_horas(t.curso_id),
             (select c2.numero from public.certificados c2
              where c2.usuario_id = v_cert.usuario_id and c2.curso_id = t.curso_id and c2.numero is not null)
      from public.trilha_cursos_certificado(v_cert.trilha_id) t
      order by t.ordem;
  else
    return query
      select row_number() over (order by m.ordem, m.titulo), m.titulo,
             coalesce((select sum(a.duracao_seg) from public.aulas a where a.modulo_id = m.id), 0)::bigint,
             null::numeric, null::text
      from public.modulos m
      where m.curso_id = v_cert.curso_id
      order by m.ordem, m.titulo;
  end if;
end;
$$;

revoke all on function public.certificado_conteudo(text) from public;
grant execute on function public.certificado_conteudo(text) to anon, authenticated;
