// Índices da Planilha Bancária (Kit Bancário), servidos em CSV no mesmo formato
// das planilhas do Google que ela lia até a v2.3.4. Quem lê é a própria planilha,
// ao abrir: o comprador não preenche nada.
//
// As séries e o deslocamento de mês são os do AnyCalc
// (ApiWebCore/Controllers/bancoCentralController.cs, FONTES_INDICADORES e
// FONTES_TAXAS): o índice publicado no mês M vale na linha M+1, exceto a TR e as
// taxas médias, que ficam no próprio mês. Assim a planilha e o AnyCalc usam os
// mesmos números.
//
// ⚠️ A planilha lê os índices POR POSIÇÃO DE LINHA ('Indicadores Calculo'!C10 =
// 'Indicadores WEB'!B255 = 01/1997). Por isso a lista de meses vem da base, com o
// 04/1979 repetido que já existia, e nunca é recalculada: uma linha a mais ou a
// menos desloca todos os índices um mês, sem erro nenhum.
//
// Mês que o Banco Central não tem (antes de a série começar) fica com o valor que
// a planilha já usava. Mês futuro fica vazio, como sempre ficou.

import baseIndicadores from './base-indicadores.json'
import baseTaxaMedia from './base-taxa-media.json'

export type Serie = Map<string, number> // 'MM/AAAA' -> valor em %

type Fonte = { codigo: number; deslocamento: 0 | 1 }

type Base = { meses: string[]; colunas: Record<string, (number | null)[]> }

/** Coluna da planilha -> série do Banco Central. `null` = só a base (a série não existe no BC). */
export const COLUNAS_INDICADORES: [string, Fonte | null, { manterBase: boolean }][] = [
  ['INPC', { codigo: 188, deslocamento: 1 }, { manterBase: true }],
  ['IPCA', { codigo: 433, deslocamento: 1 }, { manterBase: true }],
  ['TR', { codigo: 7811, deslocamento: 0 }, { manterBase: true }],
  ['IPCA-E', { codigo: 7478, deslocamento: 1 }, { manterBase: true }], // IPCA-E mensal = IPCA-15
  ['IGP-M', { codigo: 189, deslocamento: 1 }, { manterBase: true }],
  ['MODULAÇÃO SFT', { codigo: 7478, deslocamento: 1 }, { manterBase: true }], // sempre foi o IPCA-E; a planilha não usa
  // "Justiça Federal - Cond. em Geral". A base tinha o INPC (índice do previdenciário),
  // então ela NÃO é aproveitada: vale só a série do AnyCalc para condenações em geral.
  ['MANUAL JUSTIÇA FEDERAL', { codigo: 7478, deslocamento: 1 }, { manterBase: false }],
]

export const COLUNAS_TAXA_MEDIA: [string, Fonte | null][] = [
  ['CAP. GIRO ATÉ 365 DIAS', { codigo: 25441, deslocamento: 0 }],
  ['CAP. GIRO ACIMA DE 365 DIAS', { codigo: 25442, deslocamento: 0 }],
  ['EMPRÉSTIMO PESSOAL', { codigo: 25464, deslocamento: 0 }],
  ['FINANC. VEÍCULOS', { codigo: 25471, deslocamento: 0 }],
  ['CRED. CONSIG. INSS', { codigo: 25468, deslocamento: 0 }],
  ['CRED. CONSIG. PUBLICO', { codigo: 25467, deslocamento: 0 }],
  ['CRED. CONSIG. PRIVADO', { codigo: 25466, deslocamento: 0 }],
  ['COMPOSIÇÃO DE DÍVIDA', { codigo: 25465, deslocamento: 0 }],
  ['CONTA GARANTIDA', { codigo: 25445, deslocamento: 0 }],
  // Nenhuma série do BC bate com a base nestas duas, e a planilha não as usa em cálculo.
  ['CHEQUE ESPECIAL PJ', null],
  ['CHEQUE ESPECIAL PF', null],
]

/** Taxa legal (Lei 14.905/2024, Res. CMN 5.171/2024): a linha é o mês de referência da taxa. */
export const TAXA_LEGAL: Fonte = { codigo: 29543, deslocamento: 0 }
export const TAXA_LEGAL_DESDE = '08/2024'
export const ULTIMO_MES = '12/2030'

export function chave(ano: number, mes: number): string {
  return `${String(mes).padStart(2, '0')}/${ano}`
}

function somarMes(m: string, n: number): string {
  const [mes, ano] = m.split('/').map(Number)
  const t = ano * 12 + (mes - 1) + n
  return chave(Math.floor(t / 12), (t % 12) + 1)
}

function meses(de: string, ate: string): string[] {
  const out: string[] = []
  for (let m = de; ; m = somarMes(m, 1)) {
    out.push(m)
    if (m === ate) return out
  }
}

/** Série do BC já deslocada para a linha em que a planilha a usa. */
function deslocar(serie: Serie, deslocamento: 0 | 1): Serie {
  if (!deslocamento) return serie
  return new Map([...serie].map(([m, v]) => [somarMes(m, 1), v]))
}

/** "0,4800%" com aspas, como o Google publicava. Vazio fica vazio. */
export function celula(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return ''
  return `"${v.toFixed(4).replace('.', ',')}%"`
}

function linhaCsv(campos: string[]): string {
  return campos.join(',')
}

export type Buscar = (codigo: number) => Promise<Serie>

/** Todas as séries das colunas ao mesmo tempo, já deslocadas. */
async function buscarTodas(colunas: [string, Fonte | null][], buscar: Buscar): Promise<Map<string, Serie>> {
  const pares = await Promise.all(colunas.filter(([, f]) => f).map(async ([nome, f]) =>
    [nome, deslocar(await buscar(f!.codigo), f!.deslocamento)] as const))
  return new Map(pares)
}

export async function csvIndicadores(buscar: Buscar): Promise<string> {
  const base = baseIndicadores as Base
  const series = await buscarTodas(COLUNAS_INDICADORES.map(([n, f]) => [n, f]), buscar)
  const linhas = [linhaCsv(['Mês/ano', ...COLUNAS_INDICADORES.map(([n]) => n)])]
  base.meses.forEach((m, i) => {
    linhas.push(linhaCsv([m, ...COLUNAS_INDICADORES.map(([nome, , op]) => {
      const bc = series.get(nome)?.get(m)
      return celula(bc ?? (op.manterBase ? base.colunas[nome]?.[i] : null))
    })]))
  })
  return linhas.join('\r\n') + '\r\n'
}

export async function csvTaxaMedia(buscar: Buscar): Promise<string> {
  const base = baseTaxaMedia as Base
  const series = await buscarTodas(COLUNAS_TAXA_MEDIA, buscar)
  const linhas = [linhaCsv(['DATA', ...COLUNAS_TAXA_MEDIA.map(([n]) => n)])]
  base.meses.forEach((m, i) => {
    linhas.push(linhaCsv([m, ...COLUNAS_TAXA_MEDIA.map(([nome]) => celula(series.get(nome)?.get(m) ?? base.colunas[nome]?.[i]))]))
  })
  return linhas.join('\r\n') + '\r\n'
}

export async function csvTaxaLegal(buscar: Buscar): Promise<string> {
  const serie = deslocar(await buscar(TAXA_LEGAL.codigo), TAXA_LEGAL.deslocamento)
  const linhas = [linhaCsv(['Mês/ano', '% de juros (a.m.)'])]
  for (const m of meses(TAXA_LEGAL_DESDE, ULTIMO_MES)) linhas.push(linhaCsv([m, celula(serie.get(m))]))
  return linhas.join('\r\n') + '\r\n'
}

// ---------- Banco Central ----------

const SGS = 'https://api.bcb.gov.br/dados/serie/bcdata.sgs'
const TENTATIVAS = 4

/** Ano a partir do qual se pede cada série. A taxa legal só existe desde 2024, e pedida desde 1990 o SGS leva 30 s. */
const DESDE: Record<number, number> = { 29543: 2024 }

/**
 * Série mensal inteira numa chamada só (o SGS aceita o período todo para série
 * mensal). Ele falha de vez em quando com uma página HTML de "requisição
 * inválida" no lugar do JSON: por isso a resposta é conferida e a busca repetida.
 * Esgotadas as tentativas, LANÇA. Quem chama decide: na revalidação, lançar
 * mantém no ar o último CSV bom, que é melhor que um CSV com meses vazios.
 */
export async function buscarSerieBcb(codigo: number): Promise<Serie> {
  const url = `${SGS}.${codigo}/dados?formato=json&dataInicial=01/01/${DESDE[codigo] ?? 1990}&dataFinal=31/12/${new Date().getFullYear()}`
  let ultimoErro: unknown
  for (let t = 1; t <= TENTATIVAS; t++) {
    try {
      const r = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(25000) })
      const texto = await r.text()
      // Série sem dado no período vem como 404 "Value(s) not found": é ausência, não falha.
      if (r.status === 404 && texto.includes('not found')) return new Map()
      if (!r.ok || !texto.trim().startsWith('[')) throw new Error(`SGS ${codigo}: HTTP ${r.status}`)
      const serie: Serie = new Map()
      for (const { data, valor } of JSON.parse(texto) as { data: string; valor: string }[]) {
        const [, mes, ano] = data.split('/')
        const v = Number(valor)
        if (Number.isFinite(v)) serie.set(`${mes}/${ano}`, v)
      }
      return serie
    } catch (e) {
      ultimoErro = e
      if (t < TENTATIVAS) await new Promise((res) => setTimeout(res, 800 * t))
    }
  }
  throw ultimoErro instanceof Error ? ultimoErro : new Error(`SGS ${codigo} indisponível`)
}

/** Busca cada série uma vez só, mesmo quando duas colunas usam a mesma. */
export function buscarComMemoria(buscar: Buscar = buscarSerieBcb): Buscar {
  const memo = new Map<number, Promise<Serie>>()
  return (codigo) => {
    if (!memo.has(codigo)) memo.set(codigo, buscar(codigo))
    return memo.get(codigo)!
  }
}

/**
 * Monta o CSV. No build, o Banco Central fora do ar não pode travar o deploy: sai
 * a base histórica. Em produção o erro sobe, e a Vercel continua servindo o último
 * CSV bom até a próxima revalidação.
 */
export async function montarOuBase(montar: (b: Buscar) => Promise<string>): Promise<string> {
  try {
    return await montar(buscarComMemoria())
  } catch (e) {
    if (process.env.NEXT_PHASE === 'phase-production-build') {
      console.error('[planilha-bancaria] Banco Central indisponível no build, saindo a base:', e)
      return montar(async () => new Map())
    }
    throw e
  }
}

export function respostaCsv(corpo: string, nome: string): Response {
  return new Response(corpo, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `inline; filename="${nome}.csv"`,
    },
  })
}
