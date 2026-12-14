// lib/progresso/percentual.ts
//
// Quanto do curso foi feito, contando AULAS E PROVAS. Puro, com teste.
//
// Caso Solange (14/12/2026): ela tinha as 17 aulas do curso bancário e 4 das 5
// avaliações. A home e a biblioteca contavam só aulas, davam 100%, e o curso
// saía do "Continuar de onde parei" faltando a prova final.
//
// ⚠️ 100 só quando não falta nada: curso incompleto para em 99, porque quem
// filtra "em andamento" usa `< 100`.
export function percentualDoCurso(p: {
  aulas: number; aulasFeitas: number; provas: number; provasAprovadas: number
}): number {
  const total = p.aulas + p.provas
  if (p.aulas === 0) return 0
  const feitos = Math.min(p.aulasFeitas, p.aulas) + Math.min(p.provasAprovadas, p.provas)
  if (feitos >= total) return 100
  if (feitos === 0) return 0
  return Math.min(99, Math.max(1, Math.round((feitos / total) * 100)))
}

/**
 * Os cursos da etapa na ordem em que a Jornada os oferece: obrigatórios
 * primeiro, opcionais só depois. `trilha_completa` (o banco) já conta só os
 * obrigatórios; a tela mandava para o opcional "Excel Básico ao Avançado".
 */
export function soObrigatorios<T extends { obrigatorio?: boolean | null }>(missoes: T[]): T[] {
  const obrig = missoes.filter(m => m.obrigatorio !== false)
  return obrig.length > 0 ? obrig : missoes
}
