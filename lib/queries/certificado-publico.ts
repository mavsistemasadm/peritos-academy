// lib/queries/certificado-publico.ts
// Um certificado pelo número, para a página de verificação e para o PDF.
// Público de propósito (sem login): é o link que o perito manda para um juiz,
// um cliente ou o CRC conferir. A RPC devolve o nome de quem recebeu, o CPF
// MASCARADO e o CRC, e nada mais do perfil. Ver
// supabase/migrations/20261201_certificado_crc_e_trilhas.sql.
import { criarClienteServidor } from '@/lib/supabase/server'

export type ItemConteudo = {
  ordem: number
  titulo: string
  /** Horas do item. Módulo: fatia da carga do curso. Curso da trilha: a carga dele. */
  horas: number | null
  /** Só na trilha: o certificado do curso, se a pessoa tem. */
  numeroCertificado: string | null
  /** Só na trilha: o código do curso no CFC, quando ele é credenciado sozinho (a Bancária). */
  codigoCfc: string | null
}

export type CertificadoPublico = {
  numero: string
  nome: string
  tipo: 'curso' | 'trilha'
  /** Título do curso ou da trilha. */
  cursoTitulo: string
  cursoSlug: string | null
  nota: number | null
  cargaHoras: number | null
  emitidoEm: string
  /** Data por extenso em Brasília: "16 de novembro de 2026". */
  emitidoRotulo: string
  /** Primeira aula concluída; null se não houver registro. */
  inicioEm: string | null
  /** Só quando o perfil é público. */
  peritoSlug: string | null
  /** "***.456.789-**", ou o CPF inteiro quando quem pede é o dono. */
  cpf: string | null
  crc: string | null
  /** Código do curso credenciado no CFC (SC-03148). O título já vem no nome credenciado. */
  codigoCfc: string | null
  conteudo: ItemConteudo[]
}

/**
 * Nome gravado todo em maiúsculas ("SAMARA APARECIDA DA SILVA") vira a forma
 * normal ("Samara Aparecida da Silva"), com as partículas em minúscula. Nome
 * já escrito com maiúsculas e minúsculas fica exatamente como a pessoa digitou.
 */
export function nomeParaCertificado(nome: string) {
  const limpo = nome.trim().replace(/\s+/g, ' ')
  if (limpo !== limpo.toUpperCase() || limpo === limpo.toLowerCase()) return limpo
  const particulas = new Set(['da', 'de', 'do', 'das', 'dos', 'e'])
  return limpo.toLowerCase().split(' ').map((p, i) =>
    i > 0 && particulas.has(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)
  ).join(' ')
}

/** "Trilha de Formação Pericial..." vira "Formação Pericial...", para não sair "a trilha Trilha de". Mesma regra de trilha_nome_curto no banco. */
export function nomeCurtoDaTrilha(nome: string) {
  return nome.replace(/^\s*trilha\s+(de\s+)?/i, '')
}

export function formatarCpf(cpf: string) {
  return cpf.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')
}

/** "20", "1,5": horas sem zero sobrando. */
export function formatarHoras(h: number) {
  return h.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
}

/**
 * Reparte a carga do curso entre os módulos pelo tempo de vídeo de cada um,
 * em meias horas, pelo maior resto: a soma do verso bate EXATAMENTE com a
 * carga da frente. O CRC confere as duas, e 19,5h de módulos num certificado
 * de 20h é o tipo de detalhe que devolve o pedido.
 */
export function repartirCarga(total: number, pesos: number[]): number[] {
  if (!pesos.length) return []
  const totalUnidades = Math.round(total * 2)
  // Todo módulo leva ao menos meia hora quando a carga dá para isso: módulo de
  // prova tem quase nenhum vídeo, e "0h" no verso parece módulo que não conta.
  const piso = totalUnidades >= pesos.length ? 1 : 0
  const unidades = totalUnidades - piso * pesos.length
  const soma = pesos.reduce((a, b) => a + b, 0)
  const base = soma > 0 ? pesos : pesos.map(() => 1)
  const somaBase = soma > 0 ? soma : pesos.length
  const exatos = base.map(p => (p / somaBase) * unidades)
  const inteiros = exatos.map(v => Math.floor(v) + piso)
  let sobra = totalUnidades - inteiros.reduce((a, b) => a + b, 0)
  const ordemResto = exatos.map((v, i) => ({ i, r: v - Math.floor(v) })).sort((a, b) => b.r - a.r)
  for (const { i } of ordemResto) {
    if (sobra <= 0) break
    inteiros[i]++
    sobra--
  }
  return inteiros.map(u => u / 2)
}

const FORMATO_NUMERO = /^PA-\d{4}-\d{5}$/

export async function carregarCertificadoPublico(numeroBruto: string): Promise<CertificadoPublico | null> {
  const numero = decodeURIComponent(numeroBruto ?? '').trim().toUpperCase()
  if (!FORMATO_NUMERO.test(numero)) return null

  const supabase = await criarClienteServidor()
  const [{ data, error }, { data: itens }] = await Promise.all([
    supabase.rpc('certificado_publico', { p_numero: numero }),
    supabase.rpc('certificado_conteudo', { p_numero: numero }),
  ])
  if (error) {
    console.error('[certificado-publico]', error)
    return null
  }
  const c = Array.isArray(data) ? data[0] : data
  if (!c) return null

  const cargaHoras = c.carga_horas == null || Number(c.carga_horas) <= 0 ? null : Number(c.carga_horas)
  const tipo: 'curso' | 'trilha' = c.tipo === 'trilha' ? 'trilha' : 'curso'
  const linhas = (itens ?? []) as { ordem: number; titulo: string; video_seg: number | null; carga_horas: number | null; numero_certificado: string | null; codigo_cfc: string | null }[]

  let conteudo: ItemConteudo[]
  if (tipo === 'trilha') {
    conteudo = linhas.map(l => ({
      ordem: Number(l.ordem), titulo: l.titulo,
      horas: l.carga_horas == null ? null : Number(l.carga_horas),
      numeroCertificado: l.numero_certificado,
      codigoCfc: l.codigo_cfc,
    }))
    // Trilha credenciada com carga própria (60h) e cursos que somam outra coisa
    // (58h): o verso reparte os 60 pelo peso de cada curso, para a soma bater.
    const soma = conteudo.reduce((a, i) => a + (i.horas ?? 0), 0)
    if (cargaHoras && conteudo.length && Math.abs(soma - cargaHoras) > 0.01) {
      const novas = repartirCarga(cargaHoras, conteudo.map(i => i.horas ?? 0))
      conteudo = conteudo.map((i, k) => ({ ...i, horas: novas[k] || null }))
    }
  } else {
    const horas = cargaHoras ? repartirCarga(cargaHoras, linhas.map(l => Number(l.video_seg ?? 0))) : []
    conteudo = linhas.map((l, i) => ({
      ordem: Number(l.ordem), titulo: l.titulo, horas: horas[i] || null, numeroCertificado: null, codigoCfc: null,
    }))
  }

  return {
    numero: c.numero,
    nome: nomeParaCertificado(c.nome ?? '') || 'Aluno Peritos Academy',
    tipo,
    // Credenciado: sai o nome do credenciamento, que é o que o CRC casa com o código.
    cursoTitulo: c.titulo_cfc ?? (tipo === 'trilha' ? nomeCurtoDaTrilha(c.curso_titulo ?? '') : (c.curso_titulo ?? '')),
    cursoSlug: c.curso_slug ?? null,
    nota: c.nota == null ? null : Number(c.nota),
    cargaHoras,
    emitidoEm: c.emitido_em,
    emitidoRotulo: new Date(c.emitido_em).toLocaleDateString('pt-BR', {
      day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo',
    }),
    inicioEm: c.inicio_em ?? null,
    peritoSlug: c.perito_slug ?? null,
    cpf: c.cpf_mascarado ?? null,
    crc: c.crc ?? null,
    codigoCfc: c.codigo_cfc ?? null,
    conteudo,
  }
}

/**
 * Troca o CPF mascarado pelo inteiro quando quem pede é o dono do certificado.
 * Lido pela sessão dele, com a RLS de perfil_documentos (só o dono lê). Quem
 * não é o dono continua com o mascarado, sem erro.
 */
export async function comCpfDoDono(c: CertificadoPublico): Promise<CertificadoPublico> {
  try {
    const supabase = await criarClienteServidor()
    const { data: auth } = await supabase.auth.getUser()
    if (!auth?.user) return c
    const { data: dono } = await supabase.from('certificados')
      .select('id').eq('numero', c.numero).eq('usuario_id', auth.user.id).maybeSingle()
    if (!dono) return c
    const { data: doc } = await supabase.from('perfil_documentos')
      .select('cpf, crc').eq('usuario_id', auth.user.id).maybeSingle()
    return { ...c, cpf: doc?.cpf ? formatarCpf(doc.cpf) : c.cpf, crc: doc?.crc ?? c.crc }
  } catch {
    return c
  }
}

/** "Carga horária de 8h · Nota final 9,5": só o que existe, nada em branco. */
export function detalhesDoCertificado(c: Pick<CertificadoPublico, 'cargaHoras' | 'nota'>): string[] {
  const partes: string[] = []
  if (c.cargaHoras) partes.push(`Carga horária de ${formatarHoras(c.cargaHoras)}h`)
  if (c.nota != null) partes.push(`Nota final ${c.nota.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`)
  return partes
}
