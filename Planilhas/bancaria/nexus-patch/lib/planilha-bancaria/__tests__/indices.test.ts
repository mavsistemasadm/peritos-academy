import { afterEach, describe, expect, it, vi } from 'vitest'
import base from '../base-indicadores.json'
import {
  buscarSerieBcb,
  celula,
  csvIndicadores,
  csvTaxaLegal,
  csvTaxaMedia,
  montarOuBase,
  type Buscar,
  type Serie,
} from '../indices'

// O Banco Central de mentira: cada código devolve só o que o teste mandou.
function bc(dados: Record<number, Record<string, number>>): Buscar {
  return async (codigo) => new Map(Object.entries(dados[codigo] ?? {})) as Serie
}

function linhas(csv: string) {
  return csv.trimEnd().split('\r\n').map((l) => l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/))
}

describe('o CSV de índices tem a forma que a planilha lê por posição', () => {
  it('mesmo cabeçalho, mesmos meses, e 01/1997 na linha 255', async () => {
    const l = linhas(await csvIndicadores(bc({})))
    expect(l[0]).toEqual(['Mês/ano', 'INPC', 'IPCA', 'TR', 'IPCA-E', 'IGP-M', 'MODULAÇÃO SFT', 'MANUAL JUSTIÇA FEDERAL'])
    expect(l.slice(1).map((r) => r[0])).toEqual(base.meses)
    // 'Indicadores Calculo'!C10 = 'Indicadores WEB'!B255: a linha 255 do CSV é 01/1997.
    expect(l[254][0]).toBe('01/1997')
    // o 04/1979 repetido que sempre existiu continua lá
    expect(base.meses.filter((m) => m === '04/1979')).toHaveLength(2)
  })

  it('o índice do mês M vai para a linha M+1, e a TR fica no próprio mês', async () => {
    const l = linhas(await csvIndicadores(bc({ 433: { '09/2025': 0.48 }, 7811: { '10/2025': 0.1758 } })))
    const out = l.find((r) => r[0] === '10/2025')!
    expect(out[2]).toBe('"0,4800%"') // IPCA de setembro, na linha de outubro
    expect(out[3]).toBe('"0,1758%"') // TR de outubro, na linha de outubro
  })

  it('mês que o Banco Central não tem fica com o valor que a planilha já usava', async () => {
    const l = linhas(await csvIndicadores(bc({})))
    const i = base.meses.indexOf('01/1997')
    expect(l[i + 1][1]).toBe(celula(base.colunas.INPC[i]))
  })

  it('a Justiça Federal não herda o INPC da base: só a série de condenações em geral', async () => {
    const l = linhas(await csvIndicadores(bc({ 7478: { '09/2025': 0.48 } })))
    expect(l.find((r) => r[0] === '10/2025')![7]).toBe('"0,4800%"')
    // sem série do BC, vazio (antes era o INPC)
    expect(l.find((r) => r[0] === '01/2010')![7]).toBe('')
  })
})

describe('taxa média e taxa legal', () => {
  it('taxa média no próprio mês, com as colunas de antes', async () => {
    const l = linhas(await csvTaxaMedia(bc({ 25464: { '08/2026': 6.5 } })))
    expect(l[0][0]).toBe('DATA')
    expect(l[0]).toHaveLength(12)
    expect(l[1][0]).toBe('03/2011')
    expect(l.find((r) => r[0] === '08/2026')![3]).toBe('"6,5000%"')
  })

  it('taxa legal de 08/2024 a 12/2030, no mês de referência', async () => {
    const l = linhas(await csvTaxaLegal(bc({ 29543: { '08/2024': 0.605306 } })))
    expect(l[0]).toEqual(['Mês/ano', '% de juros (a.m.)'])
    expect(l[1]).toEqual(['08/2024', '"0,6053%"'])
    expect(l.at(-1)![0]).toBe('12/2030')
  })

  it('negativo e vazio no formato pt-BR', () => {
    expect(celula(-0.36)).toBe('"-0,3600%"')
    expect(celula(null)).toBe('')
  })
})

describe('Banco Central fora do ar', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    delete process.env.NEXT_PHASE
  })

  it('repete quando o SGS devolve a página de erro em HTML no lugar do JSON', async () => {
    const f = vi.fn()
      .mockResolvedValueOnce(new Response('<!doctype html>Requisição inválida', { status: 200 }))
      .mockResolvedValueOnce(new Response('[{"data":"01/09/2025","valor":"0.48"}]', { status: 200 }))
    vi.stubGlobal('fetch', f)
    const s = await buscarSerieBcb(433)
    expect(s.get('09/2025')).toBe(0.48)
    expect(f).toHaveBeenCalledTimes(2)
  })

  it('"Value(s) not found" é série vazia, não falha', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"erro":{"detail":"Value(s) not found"}}', { status: 404 })))
    expect((await buscarSerieBcb(29543)).size).toBe(0)
  })

  it('esgotadas as tentativas, LANÇA (a Vercel segura o último CSV bom)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('erro', { status: 500 })))
    await expect(buscarSerieBcb(433)).rejects.toThrow('SGS 433')
  }, 20000)

  it('no build, Banco Central fora do ar sai a base em vez de travar o deploy', async () => {
    process.env.NEXT_PHASE = 'phase-production-build'
    vi.stubGlobal('fetch', vi.fn(async () => new Response('erro', { status: 500 })))
    const csv = await montarOuBase(csvIndicadores)
    expect(linhas(csv)).toHaveLength(base.meses.length + 1)
  }, 120000)

  it('fora do build, a falha sobe', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('erro', { status: 500 })))
    await expect(montarOuBase(csvTaxaLegal)).rejects.toThrow()
  }, 20000)
})
