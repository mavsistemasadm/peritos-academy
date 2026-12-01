-- 20261201_trilha_oculta: ocultar uma trilha sem excluir (pedido do dono, 01/12/2026).
--
-- Excluir apaga as etapas e as missões da trilha, e não tem volta. Ocultar tira
-- a trilha do que o aluno vê e deixa tudo guardado: "Mostrar" traz de volta.
--
-- O que muda com `oculta = true`:
--   - a jornada e a lista de trilhas não a mostram (filtro no código);
--   - a biblioteca não tem a seção dela, e os cursos dela não ganham o chip
--     dela (a view curso_trilha deixa a trilha de fora; curso que está também
--     numa trilha visível continua aparecendo por ela);
--   - a Rota do Perito deixa de recomendá-la (a votação e a âncora de
--     especialidade ignoram trilha oculta).
-- O que NÃO muda: os cursos continuam publicados, quem já tem a trilha no plano
-- continua com ela, e o link direto da trilha continua abrindo.
--
-- ⚠️ A trilha principal (slug 'principal') entra no plano do iniciante por regra
-- própria, e esta migração não mexe nisso: ocultar a principal tira ela das
-- listas, mas não do plano novo do iniciante.

alter table public.trilhas add column if not exists oculta boolean not null default false;

create or replace view public.curso_trilha as
 SELECT DISTINCT ON (em.curso_id) em.curso_id,
    t.nome AS trilha_nome,
    t.slug AS trilha_slug,
    e.nome AS etapa_nome,
    em.ordem_biblioteca AS ordem
   FROM ((etapa_missoes em
     JOIN etapas e ON ((e.id = em.etapa_id)))
     JOIN trilhas t ON ((t.id = e.trilha_id)))
  WHERE NOT t.oculta
  ORDER BY em.curso_id, (em.ordem_biblioteca > 0) DESC, e.ordem;

-- A Rota do Perito: troca cirúrgica dentro da função viva, com conferência.
-- Reescrever a função inteira aqui arriscaria voltar a uma versão antiga dela
-- (ela já tem cinco migrações).
do $$
declare
  d text := pg_get_functiondef('public.anamnese_gerar_prescricao'::regproc);
  velho1 text := '  join public.anamnese_opcao_trilhas ot on ot.questao_ordem = r.questao_ordem and ot.opcao_ordem = r.opcao_ordem
  where r.usuario_id = v_usuario
  group by ot.trilha_id;';
  novo1 text := '  join public.anamnese_opcao_trilhas ot on ot.questao_ordem = r.questao_ordem and ot.opcao_ordem = r.opcao_ordem
  join public.trilhas t_vis on t_vis.id = ot.trilha_id and not t_vis.oculta
  where r.usuario_id = v_usuario
  group by ot.trilha_id;';
  velho2 text := '    where questao_ordem = 4 and opcao_ordem = v_q5_ordem and peso = 3;';
  novo2 text := '    where questao_ordem = 4 and opcao_ordem = v_q5_ordem and peso = 3
      and trilha_id in (select id from public.trilhas where not oculta);';
begin
  if position('t_vis.oculta' in d) > 0 then
    return; -- já aplicada
  end if;
  if position(velho1 in d) = 0 or position(velho2 in d) = 0 then
    raise exception 'anamnese_gerar_prescricao mudou: a troca da trilha oculta não casou';
  end if;
  d := replace(replace(d, velho1, novo1), velho2, novo2);
  execute d;
end $$;
