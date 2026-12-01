// Licença da Planilha Bancária (Kit Bancário), a partir da v2.4.
//
// Quem pode usar: quem tem acesso ao curso do Kit Bancário na Peritos Academy,
// pela MESMA função que a Academy usa para liberar o curso (tem_acesso_curso).
// Isso cobre, sem regra nova: a compra do kit, o vitalício, e o assinante
// Essencial ou Pro do Nexxus enquanto a assinatura durar (a concessão dele na
// Academy acompanha o pagamento). Decisão do dono, 25/10/2026. A lista antiga do
// Google deixa de valer.
//
// O caminho, do lado da planilha:
//   1. "codigo":  a pessoa digita o e-mail; se ele tem acesso, sai um código de 6
//                 dígitos para aquele e-mail. Só quem lê a caixa ativa.
//   2. "ativar":  e-mail + código + computador. Até 2 computadores por e-mail;
//                 no terceiro, a resposta lista os dois para a pessoa liberar um.
//   3. "validar": a cada abertura. Devolve até quando a planilha pode rodar sem
//                 internet.
//   4. "liberar": solta um computador (só com o código válido em mãos).
//
// ⚠️ A RESPOSTA É TEXTO "chave=valor", uma por linha, e não JSON. A macro lê nos
// dois sistemas sem biblioteca nenhuma: o conversor de JSON que existe no projeto
// do VBA usa Dictionary, que não existe no Mac.
//
// ⚠️ ACADEMY FORA DO AR NÃO BLOQUEIA QUEM JÁ ATIVOU. A validação devolve uma
// folga curta e a planilha segue. Uma indisponibilidade nossa não pode parar o
// laudo de quem pagou, a mesma regra de lib/acesso/academy-db.ts. Já a ATIVAÇÃO
// exige resposta conclusiva: liberar um computador novo sem saber é dar de graça.

import { createHash, randomBytes, randomInt } from 'crypto'
import { WHATSAPP_SUPORTE_EXIBICAO } from '@/lib/whatsapp-suporte'

export const CURSO_KIT = 'planilha-de-calculos-revisionais-bancarios-automatica'
export const LIMITE_COMPUTADORES = 2
export const CODIGO_VALIDO_MIN = 20
export const CODIGOS_POR_HORA = 3
export const TENTATIVAS_POR_CODIGO = 5
/** Quantos dias a planilha roda sem conseguir falar com o servidor. */
export const FOLGA_DIAS = 7
/** Folga quando a Academy não respondeu: curta, para revalidar logo. */
export const FOLGA_INCONCLUSIVA_DIAS = 2

export type Acesso = { conclusivo: boolean; liberado: boolean; academyUserId: string | null }

export interface Deps {
  db: any // cliente Supabase do Nexus (service role)
  acesso: (email: string, academyUserId?: string | null) => Promise<Acesso>
  enviarCodigo: (email: string, codigo: string) => Promise<void>
  agora?: () => Date
}

export type Resposta = Record<string, string | number>

export function hash(texto: string): string {
  return createHash('sha256').update(texto).digest('hex')
}

export function normalizarEmail(e: unknown): string {
  return typeof e === 'string' ? e.trim().toLowerCase() : ''
}

const EMAIL_OK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

/** Texto que a macro lê: "chave=valor" por linha. Valor sem quebra de linha. */
export function emTexto(r: Resposta): string {
  return Object.entries(r).map(([k, v]) => `${k}=${String(v).replace(/[\r\n]+/g, ' ')}`).join('\n') + '\n'
}

function dia(d: Date): string {
  return d.toISOString().slice(0, 10)
}

function maisDias(d: Date, n: number): Date {
  return new Date(d.getTime() + n * 86_400_000)
}

const SEM_ACESSO = `Este e-mail não tem acesso ao Kit Bancário. Use o e-mail da compra ou fale com o suporte: ${WHATSAPP_SUPORTE_EXIBICAO}.`

// ---------- 1. código ----------
export async function pedirCodigo(deps: Deps, entrada: { email?: unknown }): Promise<Resposta> {
  const agora = deps.agora?.() ?? new Date()
  const email = normalizarEmail(entrada.email)
  if (!EMAIL_OK.test(email)) return { ok: 0, mensagem: 'Digite um e-mail válido.' }

  const umaHoraAtras = new Date(agora.getTime() - 3_600_000).toISOString()
  const { count } = await deps.db.from('planilha_licenca_codigos')
    .select('id', { count: 'exact', head: true }).eq('email', email).gte('criado_em', umaHoraAtras)
  if ((count ?? 0) >= CODIGOS_POR_HORA) {
    return { ok: 0, mensagem: 'Já enviamos códigos demais para este e-mail na última hora. Use o último que chegou ou tente mais tarde.' }
  }

  const a = await deps.acesso(email)
  if (!a.conclusivo) return { ok: 0, mensagem: 'Não conseguimos confirmar seu acesso agora. Tente de novo em alguns minutos.' }
  if (!a.liberado) return { ok: 0, mensagem: SEM_ACESSO }

  const codigo = String(randomInt(0, 1_000_000)).padStart(6, '0')
  const { error } = await deps.db.from('planilha_licenca_codigos').insert({
    email,
    codigo_hash: hash(`${email}:${codigo}`),
    expira_em: new Date(agora.getTime() + CODIGO_VALIDO_MIN * 60_000).toISOString(),
  })
  if (error) throw new Error(`código: ${error.message}`)
  await deps.enviarCodigo(email, codigo)
  return { ok: 1, mensagem: `Enviamos um código de 6 dígitos para ${email}. Ele vale por ${CODIGO_VALIDO_MIN} minutos.` }
}

/** Confere o código mais recente e conta a tentativa. */
async function conferirCodigo(deps: Deps, email: string, codigo: string, agora: Date): Promise<string | null> {
  const { data } = await deps.db.from('planilha_licenca_codigos')
    .select('id, codigo_hash, expira_em, tentativas, usado_em')
    .eq('email', email).order('criado_em', { ascending: false }).limit(1)
  const c = data?.[0]
  if (!c || c.usado_em) return 'Peça um código novo.'
  if (new Date(c.expira_em) < agora) return 'Este código venceu. Peça um novo.'
  if (c.tentativas >= TENTATIVAS_POR_CODIGO) return 'Tentativas demais com este código. Peça um novo.'
  await deps.db.from('planilha_licenca_codigos').update({ tentativas: c.tentativas + 1 }).eq('id', c.id)
  if (c.codigo_hash !== hash(`${email}:${codigo.trim()}`)) return 'Código incorreto. Confira o e-mail e digite de novo.'
  return null
}

async function marcarCodigoUsado(deps: Deps, email: string, agora: Date) {
  const { data } = await deps.db.from('planilha_licenca_codigos')
    .select('id').eq('email', email).order('criado_em', { ascending: false }).limit(1)
  if (data?.[0]) await deps.db.from('planilha_licenca_codigos').update({ usado_em: agora.toISOString() }).eq('id', data[0].id)
}

function listaDeComputadores(rows: any[]): string {
  return rows.map((r) => `${r.id}|${(r.nome_maquina || 'Computador').replace(/[|;]/g, ' ')}|${dia(new Date(r.ultimo_uso))}`).join(';')
}

// ---------- 2. ativar (e 4. liberar, que vem junto) ----------
export async function ativar(
  deps: Deps,
  entrada: { email?: unknown; codigo?: unknown; maquina?: unknown; nome?: unknown; versao?: unknown; liberar?: unknown },
): Promise<Resposta> {
  const agora = deps.agora?.() ?? new Date()
  const email = normalizarEmail(entrada.email)
  const codigo = typeof entrada.codigo === 'string' ? entrada.codigo : ''
  const maquina = typeof entrada.maquina === 'string' ? entrada.maquina.trim() : ''
  if (!EMAIL_OK.test(email) || !/^\d{6}$/.test(codigo.trim()) || maquina.length < 3) {
    return { ok: 0, mensagem: 'Dados de ativação incompletos.' }
  }

  const erro = await conferirCodigo(deps, email, codigo, agora)
  if (erro) return { ok: 0, mensagem: erro }

  const a = await deps.acesso(email)
  if (!a.conclusivo) return { ok: 0, mensagem: 'Não conseguimos confirmar seu acesso agora. Tente de novo em alguns minutos.' }
  if (!a.liberado) return { ok: 0, mensagem: SEM_ACESSO }

  const maquinaHash = hash(maquina)
  if (typeof entrada.liberar === 'string' && entrada.liberar) {
    await deps.db.from('planilha_licenca_aparelhos').update({ revogado_em: agora.toISOString() })
      .eq('email', email).eq('id', entrada.liberar).is('revogado_em', null)
  }

  const { data: ativos } = await deps.db.from('planilha_licenca_aparelhos')
    .select('id, nome_maquina, ultimo_uso, maquina_hash').eq('email', email).is('revogado_em', null)
    .order('ultimo_uso', { ascending: false })
  const outros = (ativos || []).filter((r: any) => r.maquina_hash !== maquinaHash)
  if (outros.length >= LIMITE_COMPUTADORES) {
    return {
      ok: 0,
      limite: 1,
      mensagem: `Esta compra já está ativa em ${LIMITE_COMPUTADORES} computadores. Libere um deles para ativar neste.`,
      computadores: listaDeComputadores(outros),
    }
  }

  // Mesmo computador ativando de novo: o token antigo morre.
  await deps.db.from('planilha_licenca_aparelhos').update({ revogado_em: agora.toISOString() })
    .eq('email', email).eq('maquina_hash', maquinaHash).is('revogado_em', null)

  const token = randomBytes(32).toString('hex')
  const { error } = await deps.db.from('planilha_licenca_aparelhos').insert({
    email,
    academy_user_id: a.academyUserId,
    maquina_hash: maquinaHash,
    nome_maquina: typeof entrada.nome === 'string' ? entrada.nome.slice(0, 80) : null,
    token_hash: hash(token),
    versao: typeof entrada.versao === 'string' ? entrada.versao.slice(0, 20) : null,
    ultimo_uso: agora.toISOString(),
  })
  if (error) throw new Error(`ativação: ${error.message}`)
  await marcarCodigoUsado(deps, email, agora)
  return { ok: 1, token, email, ate: dia(maisDias(agora, FOLGA_DIAS)), mensagem: 'Planilha ativada neste computador.' }
}

// ---------- 3. validar ----------
export async function validar(deps: Deps, entrada: { token?: unknown; maquina?: unknown }): Promise<Resposta> {
  const agora = deps.agora?.() ?? new Date()
  const token = typeof entrada.token === 'string' ? entrada.token.trim() : ''
  const maquina = typeof entrada.maquina === 'string' ? entrada.maquina.trim() : ''
  if (!/^[0-9a-f]{64}$/.test(token)) return { ok: 0, ativar: 1, mensagem: 'Ative a planilha com o e-mail da compra.' }

  const { data } = await deps.db.from('planilha_licenca_aparelhos')
    .select('id, email, academy_user_id, maquina_hash, revogado_em').eq('token_hash', hash(token)).limit(1)
  const ap = data?.[0]
  if (!ap || ap.revogado_em) return { ok: 0, ativar: 1, mensagem: 'Esta ativação não vale mais neste computador. Ative de novo com o e-mail da compra.' }
  // Arquivo copiado de outro computador: o token veio junto, a máquina não.
  if (ap.maquina_hash !== hash(maquina)) return { ok: 0, ativar: 1, mensagem: 'Esta planilha foi ativada em outro computador. Ative neste com o e-mail da compra.' }

  const a = await deps.acesso(ap.email, ap.academy_user_id)
  await deps.db.from('planilha_licenca_aparelhos').update({ ultimo_uso: agora.toISOString() }).eq('id', ap.id)
  if (!a.conclusivo) return { ok: 1, email: ap.email, ate: dia(maisDias(agora, FOLGA_INCONCLUSIVA_DIAS)), mensagem: '' }
  if (!a.liberado) {
    return { ok: 0, bloqueado: 1, mensagem: `Seu acesso ao Kit Bancário terminou. Para continuar usando a planilha, renove pela Peritos Academy ou fale com o suporte: ${WHATSAPP_SUPORTE_EXIBICAO}.` }
  }
  return { ok: 1, email: ap.email, ate: dia(maisDias(agora, FOLGA_DIAS)), mensagem: '' }
}
