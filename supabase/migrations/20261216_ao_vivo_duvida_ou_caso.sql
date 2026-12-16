-- ══════════════════════════════════════════════════════════════════
-- Seção "Ao vivo": dúvida ou caso, e a aula que já nasce recebendo (16/12/2026)
--
-- A Academy fechou para novos assinantes e passou a ter aula ao vivo
-- recorrente. Decisão do dono: a dúvida (ou o caso) só abre quando a próxima
-- aula está marcada, e marcar a aula avisa os alunos para mandarem.
--
-- 1. evento_duvidas.tipo: 'duvida' ou 'caso'. Caso é o processo concreto que o
--    aluno quer ver analisado na aula.
-- 2. evento_duvidas.citar_nome: o aluno diz se o nome pode ser dito ao vivo.
--    Default true para as linhas antigas (era o comportamento de antes).
-- 3. Aula ao vivo e plantão NASCEM recebendo dúvidas (trigger só no INSERT).
--    O editor continua podendo desligar depois.
-- 4. O sino do anúncio convida a mandar dúvida ou caso e leva ao formulário.
-- ══════════════════════════════════════════════════════════════════

alter table public.evento_duvidas
  add column if not exists tipo text not null default 'duvida',
  add column if not exists citar_nome boolean not null default true;

do $$ begin
  alter table public.evento_duvidas
    add constraint evento_duvidas_tipo_chk check (tipo in ('duvida', 'caso'));
exception when duplicate_object then null; end $$;

create or replace function public.evento_nasce_recebendo_duvidas()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.tipo in ('aula_ao_vivo', 'plantao') then
    new.recebe_duvidas := true;
  end if;
  return new;
end $$;

drop trigger if exists trg_evento_nasce_recebendo_duvidas on public.eventos;
create trigger trg_evento_nasce_recebendo_duvidas
  before insert on public.eventos
  for each row execute function public.evento_nasce_recebendo_duvidas();

create or replace function public.notificar_anuncio_evento(p_usuario uuid, p_evento uuid)
returns uuid
language plpgsql
security definer
set search_path to 'public'
as $function$
declare v_ev record; v_quando text;
begin
  select titulo, slug, inicia_em, recebe_duvidas into v_ev from public.eventos where id = p_evento;
  if v_ev is null then return null; end if;

  -- Não repete: anunciar duas vezes é um clique a mais no admin, e o aluno
  -- não deve pagar por isso com duas linhas iguais no sino.
  if exists (
    select 1 from public.notificacoes
    where usuario_id = p_usuario and tipo = 'evento_anuncio'
      and dados->>'evento_id' = p_evento::text
  ) then return null; end if;

  v_quando := to_char(v_ev.inicia_em at time zone 'America/Sao_Paulo', 'DD/MM "às" HH24"h"MI');

  if v_ev.recebe_duvidas then
    return public.notificar(
      p_usuario, 'evento_anuncio',
      'Aula ao vivo marcada: ', v_ev.titulo, '. ' || v_quando || '. Mande sua dúvida ou caso.',
      '/evento/' || coalesce(v_ev.slug, '') || '#duvida', 'ao_vivo',
      jsonb_build_object('evento_id', p_evento), false
    );
  end if;

  return public.notificar(
    p_usuario, 'evento_anuncio',
    'Novo na agenda: ', v_ev.titulo, '. ' || v_quando || '. Reserve seu lugar.',
    '/evento/' || coalesce(v_ev.slug, ''), 'ao_vivo',
    jsonb_build_object('evento_id', p_evento), false
  );
end $function$;
