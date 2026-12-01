-- 20261201_credenciamento_cfc.sql
--
-- O certificado passa a carregar o credenciamento no CFC, e a carga horária
-- passa a ser a do credenciamento. A MH Cálculos Assessoria Ltda. (SC-00050)
-- tem 13 cursos credenciados (lista do cérebro do suporte, agent_suporte_projetos
-- 'academy', seção PONTUAÇÃO NO CRC). O CRC confere nome, código e carga contra
-- o credenciamento: certificado de 26h para um curso credenciado com 40 pontos
-- é devolvido. Em EPC, 1 ponto = 1 hora de curso.
--
-- Decisões do dono em 01/12/2026:
--  - Trilhas Formação, Trabalhista e Previdenciária: um código cada, e só o
--    certificado da trilha.
--  - Bancária: certificado da trilha E um por curso credenciado (6 códigos).
--  - Tributários (3) e PASEP: fora das trilhas, voltam a emitir certificado.
--
-- SC-03149 e SC-03153 foram casados pelo conteúdo, não pelo nome (os títulos
-- da plataforma são outros), e confirmados pelo dono em 01/12/2026.

alter table public.cursos  add column if not exists codigo_cfc text;
alter table public.cursos  add column if not exists titulo_cfc text;
alter table public.cursos  add column if not exists pontos_cfc numeric;
alter table public.trilhas add column if not exists codigo_cfc text;
alter table public.trilhas add column if not exists titulo_cfc text;
alter table public.trilhas add column if not exists pontos_cfc numeric;

update public.trilhas t set codigo_cfc = v.c, titulo_cfc = v.n, pontos_cfc = v.p
from (values
  ('principal', 'SC-03147', 'Formação de Peritos em Cálculos Judiciais de Alta Performance', 40),
  ('expert-em-calculos-trabalhistas', 'SC-03148', 'Formação de Peritos em Cálculos Trabalhistas', 60),
  ('especialista-em-calculos-prevideniciarios', 'SC-03155', 'Formação de Peritos em Cálculos Previdenciários', 30)
) v(slug, c, n, p)
where t.slug = v.slug;

update public.cursos cu set codigo_cfc = v.c, titulo_cfc = v.n, pontos_cfc = v.p, emite_certificado = true
from (values
  ('calculos-revisionais-de-financiamento-e-emprestimos', 'SC-03149', 'Expert em Cálculos Revisionais de Financiamentos Bancários', 15),
  ('calculos-revisionais-de-cheque-especial', 'SC-03150', 'Cálculos Revisionais de Cheque Especial', 6),
  ('calculos-revisionais-de-cartao-de-credito1', 'SC-03151', 'Cálculos Revisionais de Cartão de Crédito', 6),
  ('calculos-revisionais-de-financiamento-habitacional-sfh', 'SC-03152', 'Cálculos Revisionais de Contratos do SFH', 8),
  ('desvendando-os-segredos-das-instituicoes-bancarias', 'SC-03153', 'Formação Inicial de Peritos em Cálculos Bancários', 6),
  ('recalculo-de-contratos-estudantis-fies', 'SC-03154', 'Cálculos Revisionais de Contratos Bancários Estudantis (FIES)', 3),
  ('exclusao-do-icms-da-base-pis-e-cofins', 'SC-03156', 'Cálculo de exclusão do ICMS da base Pis/Cofins', 5),
  ('revisao-do-tributos-municipais-e-parcelamentos', 'SC-03157', 'Recálculo dos tributos municipais e a limitação pela SELIC', 4),
  ('excusao-do-icms-da-base-tusd-e-tust-na-energia-eletrica', 'SC-03158', 'Exclusão do ICMS na base TUSD e TUST', 3),
  ('revisao-do-saldo-da-conta-pasep', 'SC-03159', 'Curso de Cálculo de Revisão do Saldo PASEP', 4)
) v(slug, c, n, p)
where cu.slug = v.slug;

-- Carga: pontos do CFC > digitada no admin > vídeo × 2.
create or replace function public.curso_carga_horas(p_curso_id uuid)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select nullif(coalesce(
    c.pontos_cfc,
    nullif(c.carga_horas, 0),
    ceil(coalesce((select sum(a.duracao_seg) from public.modulos m
                   join public.aulas a on a.modulo_id = m.id
                   where m.curso_id = c.id), 0) * 2 / 3600.0)
  ), 0)
  from public.cursos c where c.id = p_curso_id
$$;

create or replace function public.trilha_carga_horas(p_trilha_id uuid)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select pontos_cfc from public.trilhas where id = p_trilha_id),
    (select nullif(sum(coalesce(public.curso_carga_horas(t.curso_id), 0)), 0)
     from public.trilha_cursos_certificado(p_trilha_id) t))
$$;

-- Credenciado manda: a carga gravada na emissão não vence os pontos do CFC.
create or replace function public.carga_efetiva(c public.certificados)
returns numeric
language sql
stable
security definer
set search_path = public
as $$
  select case
    when c.trilha_id is not null then
      coalesce((select pontos_cfc from public.trilhas where id = c.trilha_id), c.carga_horas::numeric, public.trilha_carga_horas(c.trilha_id))
    else
      coalesce((select pontos_cfc from public.cursos where id = c.curso_id), c.carga_horas::numeric, public.curso_carga_horas(c.curso_id))
  end
$$;

drop function if exists public.certificado_publico(text);
create function public.certificado_publico(p_numero text)
returns table (
  numero text, nome text, curso_titulo text, curso_slug text, nota numeric,
  carga_horas numeric, emitido_em timestamptz, perito_slug text, tipo text,
  cpf_mascarado text, crc text, inicio_em timestamptz,
  codigo_cfc text, titulo_cfc text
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
         (select min(ap.concluida_em)
          from public.aula_progresso ap
          join public.aulas a on a.id = ap.aula_id
          join public.modulos m on m.id = a.modulo_id
          where ap.usuario_id = c.usuario_id and ap.concluida
            and (m.curso_id = c.curso_id
                 or m.curso_id in (select tc.curso_id from public.trilha_cursos_certificado(c.trilha_id) tc))),
         coalesce(t.codigo_cfc, cu.codigo_cfc),
         coalesce(t.titulo_cfc, cu.titulo_cfc)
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

-- Verso da trilha ganha o código do CFC de cada curso (a Bancária lista os seus 6).
drop function if exists public.certificado_conteudo(text);
create function public.certificado_conteudo(p_numero text)
returns table (ordem bigint, titulo text, video_seg bigint, carga_horas numeric, numero_certificado text, codigo_cfc text)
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
      select t.ordem, coalesce(cu.titulo_cfc, t.titulo), null::bigint, public.curso_carga_horas(t.curso_id),
             (select c2.numero from public.certificados c2
              where c2.usuario_id = v_cert.usuario_id and c2.curso_id = t.curso_id and c2.numero is not null),
             cu.codigo_cfc
      from public.trilha_cursos_certificado(v_cert.trilha_id) t
      join public.cursos cu on cu.id = t.curso_id
      order by t.ordem;
  else
    return query
      select row_number() over (order by m.ordem, m.titulo), m.titulo,
             coalesce((select sum(a.duracao_seg) from public.aulas a where a.modulo_id = m.id), 0)::bigint,
             null::numeric, null::text, null::text
      from public.modulos m
      where m.curso_id = v_cert.curso_id
      order by m.ordem, m.titulo;
  end if;
end;
$$;

revoke all on function public.certificado_conteudo(text) from public;
grant execute on function public.certificado_conteudo(text) to anon, authenticated;

-- PJe-Calc volta a emitir certificado próprio (decisão do dono em 01/12/2026):
-- ele é vendido avulso com a promessa de certificado de conclusão (cérebro de
-- vendas do Opera). Não é credenciado no CFC, então a carga é a digitada (9h).
update public.cursos set emite_certificado = true where slug ilike 'pje-calc%';
