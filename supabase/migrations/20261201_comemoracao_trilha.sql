-- 20261201_comemoracao_trilha.sql
--
-- Concluir uma trilha passa a ter festa, e a festa entrega o certificado.
-- Até aqui só a trilha principal comemorava (o Selo de Excelência); as outras
-- terminavam com o XP da última etapa e nada mais.
--
--  - Nome curto da trilha: "Trilha de Formação Pericial..." vira "Formação
--    Pericial...". Sem isso o sino dizia "certificado da trilha Trilha de...".
--  - Celebração `trilha_concluida` (toast de tela cheia, ConquistaToast) com o
--    número do certificado e a carga, para os botões de baixar e ver.
--    A principal NÃO ganha esta: ela já abre a comemoração do Selo, e duas
--    festas seguidas para a mesma conquista é festa repetida. O certificado
--    dela chega pelo sino.

create or replace function public.trilha_nome_curto(p_nome text)
returns text
language sql
immutable
as $$
  select regexp_replace(coalesce(p_nome, ''), '^\s*trilha\s+(de\s+)?', '', 'i')
$$;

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
  v_numero text;
  v_id uuid;
begin
  if p_usuario is null or p_trilha_id is null then return null; end if;

  select id, nome, slug, emite_certificado, coalesce(principal, false) principal
  into v_trilha from public.trilhas where id = p_trilha_id;
  if not found or not v_trilha.emite_certificado then return null; end if;

  if exists (select 1 from public.certificados where usuario_id = p_usuario and trilha_id = p_trilha_id) then
    return null;
  end if;

  if not public.trilha_completa(p_usuario, p_trilha_id) then return null; end if;

  v_numero := 'PA-' || extract(year from v_local)::int || '-' || lpad(public.nextval_certificado()::text, 5, '0');

  insert into public.certificados
    (usuario_id, curso_id, trilha_id, curso_titulo, curso_slug, numero, nota,
     emitido_em, emitido_rotulo, progresso_pct)
  values
    (p_usuario, null, p_trilha_id, v_trilha.nome, null, v_numero, null, now(),
     v_meses[extract(month from v_local)::int] || ' de ' || extract(year from v_local)::int, 100)
  on conflict do nothing
  returning id into v_id;

  if v_id is not null and not v_trilha.principal then
    perform public.notificar(
      p_usuario, 'trilha_concluida',
      'Você concluiu a trilha ', public.trilha_nome_curto(v_trilha.nome), '. Seu certificado está pronto.',
      '/certificado/' || v_numero, 'certificado',
      jsonb_build_object('trilha_id', p_trilha_id, 'trilha_nome', public.trilha_nome_curto(v_trilha.nome),
                         'numero', v_numero, 'carga_horas', public.trilha_carga_horas(p_trilha_id)),
      true
    );
  end if;

  return v_id;
end;
$$;

revoke execute on function public.emitir_certificado_trilha_interno(uuid, uuid) from public, authenticated, anon;

-- Sino do certificado: nome curto, e o link abre o próprio certificado.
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
      case when new.trilha_id is not null then public.trilha_nome_curto(new.curso_titulo) else coalesce(new.curso_titulo, '') end,
      ' já está disponível',
      case when new.trilha_id is not null then '/certificado/' || new.numero else '/perfil#certificados' end,
      'certificado',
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
