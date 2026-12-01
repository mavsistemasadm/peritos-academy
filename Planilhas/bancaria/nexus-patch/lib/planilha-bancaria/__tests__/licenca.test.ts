import { describe, expect, it } from 'vitest'
import { ativar, emTexto, hash, LIMITE_COMPUTADORES, pedirCodigo, validar, type Acesso, type Deps } from '../licenca'

// Banco de mentira: só o pedaço da API do supabase-js que a licença usa.
function bancoFalso() {
  const tabelas: Record<string, any[]> = { planilha_licenca_codigos: [], planilha_licenca_aparelhos: [] }
  let seq = 0
  function from(nome: string) {
    const filtros: ((r: any) => boolean)[] = []
    let op: 'select' | 'update' | 'insert' = 'select'
    let patch: any, linha: any, contar = false, ordem: [string, boolean] | null = null, limite = Infinity
    const b: any = {
      select: (_c?: string, o?: any) => { contar = !!o?.count; return b },
      insert: (o: any) => { op = 'insert'; linha = o; return b },
      update: (o: any) => { op = 'update'; patch = o; return b },
      eq: (k: string, v: any) => { filtros.push((r) => r[k] === v); return b },
      gte: (k: string, v: any) => { filtros.push((r) => r[k] >= v); return b },
      is: (k: string, v: any) => { filtros.push((r) => (r[k] ?? null) === v); return b },
      order: (k: string, o: any) => { ordem = [k, o?.ascending !== false]; return b },
      limit: (n: number) => { limite = n; return b },
      then: (res: any) => {
        const t = tabelas[nome]
        if (op === 'insert') {
          t.push({ id: `id${++seq}`, criado_em: new Date(Date.now() + seq).toISOString(), tentativas: 0, revogado_em: null, usado_em: null, ultimo_uso: new Date().toISOString(), ...linha })
          return res({ error: null })
        }
        let rows = t.filter((r) => filtros.every((f) => f(r)))
        if (op === 'update') { rows.forEach((r) => Object.assign(r, patch)); return res({ error: null }) }
        if (ordem) { const [k, asc] = ordem; rows = [...rows].sort((a, z) => (a[k] < z[k] ? -1 : 1) * (asc ? 1 : -1)) }
        return res(contar ? { count: rows.length } : { data: rows.slice(0, limite) })
      },
    }
    return b
  }
  return { from, tabelas }
}

function cenario(acesso: Partial<Acesso> = {}) {
  const db = bancoFalso()
  const enviados: string[] = []
  const deps: Deps = {
    db,
    acesso: async () => ({ conclusivo: true, liberado: true, academyUserId: 'u1', ...acesso }),
    enviarCodigo: async (_e, c) => { enviados.push(c) },
  }
  return { db, deps, enviados }
}

async function ativado(deps: Deps, enviados: string[], maquina = 'mac-1') {
  await pedirCodigo(deps, { email: 'Ana@Exemplo.com ' })
  return ativar(deps, { email: 'ana@exemplo.com', codigo: enviados.at(-1), maquina, nome: maquina })
}

describe('licença da Planilha Bancária', () => {
  it('sem acesso ao kit, não sai código', async () => {
    const { deps, enviados } = cenario({ liberado: false })
    const r = await pedirCodigo(deps, { email: 'ana@exemplo.com' })
    expect(r.ok).toBe(0)
    expect(enviados).toHaveLength(0)
  })

  it('código guardado só como hash, e o e-mail normalizado', async () => {
    const { deps, db, enviados } = cenario()
    await pedirCodigo(deps, { email: ' ANA@exemplo.com' })
    const linha = db.tabelas.planilha_licenca_codigos[0]
    expect(linha.email).toBe('ana@exemplo.com')
    expect(linha.codigo_hash).toBe(hash(`ana@exemplo.com:${enviados[0]}`))
    expect(JSON.stringify(linha)).not.toContain(enviados[0])
  })

  it('ativa, devolve token, e o token valida no mesmo computador', async () => {
    const { deps, enviados } = cenario()
    const r = await ativado(deps, enviados)
    expect(r.ok).toBe(1)
    const v = await validar(deps, { token: r.token, maquina: 'mac-1' })
    expect(v.ok).toBe(1)
    expect(v.ate).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('código errado conta tentativa e não ativa; código usado não serve de novo', async () => {
    const { deps, enviados } = cenario()
    await pedirCodigo(deps, { email: 'ana@exemplo.com' })
    const errado = enviados[0] === '000000' ? '111111' : '000000'
    expect((await ativar(deps, { email: 'ana@exemplo.com', codigo: errado, maquina: 'mac-1' })).ok).toBe(0)
    expect((await ativar(deps, { email: 'ana@exemplo.com', codigo: enviados[0], maquina: 'mac-1' })).ok).toBe(1)
    expect((await ativar(deps, { email: 'ana@exemplo.com', codigo: enviados[0], maquina: 'mac-2' })).ok).toBe(0)
  })

  it(`no ${LIMITE_COMPUTADORES + 1}º computador pede para liberar um, e liberando ativa`, async () => {
    const { deps, enviados } = cenario()
    await ativado(deps, enviados, 'mac-1')
    await ativado(deps, enviados, 'pc-2')
    await pedirCodigo(deps, { email: 'ana@exemplo.com' })
    const r = await ativar(deps, { email: 'ana@exemplo.com', codigo: enviados.at(-1), maquina: 'pc-3' })
    expect(r.limite).toBe(1)
    const ids = String(r.computadores).split(';').map((c) => c.split('|')[0])
    expect(ids).toHaveLength(2)
    const r2 = await ativar(deps, { email: 'ana@exemplo.com', codigo: enviados.at(-1), maquina: 'pc-3', liberar: ids[1] })
    expect(r2.ok).toBe(1)
  })

  it('reativar no mesmo computador não gasta vaga e mata o token antigo', async () => {
    const { deps, enviados } = cenario()
    const a = await ativado(deps, enviados, 'mac-1')
    const b = await ativado(deps, enviados, 'mac-1')
    expect(b.ok).toBe(1)
    expect((await validar(deps, { token: a.token, maquina: 'mac-1' })).ok).toBe(0)
    expect((await validar(deps, { token: b.token, maquina: 'mac-1' })).ok).toBe(1)
  })

  it('arquivo copiado para outro computador: o token não vale lá', async () => {
    const { deps, enviados } = cenario()
    const a = await ativado(deps, enviados, 'mac-1')
    const v = await validar(deps, { token: a.token, maquina: 'outro-pc' })
    expect(v.ok).toBe(0)
    expect(v.ativar).toBe(1)
  })

  it('acesso terminou (assinatura acabou): bloqueia', async () => {
    const c = cenario()
    const a = await ativado(c.deps, c.enviados)
    c.deps.acesso = async () => ({ conclusivo: true, liberado: false, academyUserId: 'u1' })
    const v = await validar(c.deps, { token: a.token, maquina: 'mac-1' })
    expect(v.ok).toBe(0)
    expect(v.bloqueado).toBe(1)
  })

  it('Academy fora do ar: quem já ativou continua, com folga curta; ativar não passa', async () => {
    const c = cenario()
    const a = await ativado(c.deps, c.enviados)
    c.deps.acesso = async () => ({ conclusivo: false, liberado: false, academyUserId: null })
    expect((await validar(c.deps, { token: a.token, maquina: 'mac-1' })).ok).toBe(1)
    expect((await pedirCodigo(c.deps, { email: 'ana@exemplo.com' })).ok).toBe(0)
  })

  it('limite de códigos por hora', async () => {
    const { deps } = cenario()
    for (let i = 0; i < 3; i++) expect((await pedirCodigo(deps, { email: 'ana@exemplo.com' })).ok).toBe(1)
    expect((await pedirCodigo(deps, { email: 'ana@exemplo.com' })).ok).toBe(0)
  })

  it('a resposta é texto chave=valor, sem quebra dentro do valor', () => {
    expect(emTexto({ ok: 1, mensagem: 'a\nb' })).toBe('ok=1\nmensagem=a b\n')
  })
})
