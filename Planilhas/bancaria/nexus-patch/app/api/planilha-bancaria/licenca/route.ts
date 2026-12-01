import { Resend } from 'resend'
import { acharAlunoAcademy, academyConfigurada, clienteAcademy } from '@/lib/acesso/academy-db'
import { remetenteConvite } from '@/lib/acesso/convite-senha'
import { enviarPeloResend } from '@/lib/comunicacao/resend-envio'
import { clienteNexus } from '@/lib/conferencia/sessao-servidor'
import { base, escaparHtml, h1, lead } from '@/lib/emails-pos-compra'
import { ativar, CODIGO_VALIDO_MIN, CURSO_KIT, emTexto, pedirCodigo, validar, type Acesso, type Deps } from '@/lib/planilha-bancaria/licenca'

// A licença da Planilha Bancária. Quem chama é a macro da planilha, com um
// formulário simples (curl no Mac, o HTTP do sistema no Windows). Ver
// lib/planilha-bancaria/licenca.ts.

async function acesso(email: string, academyUserId?: string | null): Promise<Acesso> {
  if (!academyConfigurada()) return { conclusivo: false, liberado: false, academyUserId: null }
  try {
    const id = academyUserId || (await acharAlunoAcademy(email))
    if (!id) return { conclusivo: true, liberado: false, academyUserId: null }
    const { data, error } = await clienteAcademy().rpc('tem_acesso_curso', { p_usuario_id: id, p_curso_slug: CURSO_KIT })
    if (error || typeof data !== 'boolean') return { conclusivo: false, liberado: false, academyUserId: id }
    return { conclusivo: true, liberado: data, academyUserId: id }
  } catch (e) {
    console.error('[planilha-bancaria/licenca] Academy:', e)
    return { conclusivo: false, liberado: false, academyUserId: null }
  }
}

async function enviarCodigo(email: string, codigo: string) {
  const html = base('Kit Bancário Profissional',
    h1('Seu código de ativação', 'da Planilha Bancária') +
    lead(`Digite este código na Planilha Bancária para ativá-la neste computador:`) +
    `<p style="font-size:34px;font-weight:700;letter-spacing:8px;text-align:center;margin:24px 0;">${escaparHtml(codigo)}</p>` +
    lead(`Ele vale por ${CODIGO_VALIDO_MIN} minutos. Se não foi você que pediu, pode ignorar este e-mail.`),
    { marca: 'academy', titulo: 'Código de ativação', motivoRecebimento: 'Você recebeu este e-mail porque pediu para ativar a Planilha Bancária do Kit Bancário.' })
  await enviarPeloResend(new Resend(process.env.RESEND_API_KEY), {
    from: remetenteConvite(),
    to: email,
    subject: `Código de ativação da Planilha Bancária: ${codigo}`,
    html,
    text: `Seu código de ativação da Planilha Bancária: ${codigo}\nEle vale por ${CODIGO_VALIDO_MIN} minutos.`,
  }, 'planilha-bancaria/licenca')
}

export async function POST(req: Request) {
  let campos: Record<string, string> = {}
  try {
    campos = Object.fromEntries(new URLSearchParams(await req.text()))
  } catch {
    // corpo ilegível cai no "ação desconhecida"
  }
  const deps: Deps = { db: clienteNexus(), acesso, enviarCodigo }
  try {
    const r = campos.acao === 'codigo' ? await pedirCodigo(deps, campos)
      : campos.acao === 'ativar' ? await ativar(deps, campos)
      : campos.acao === 'validar' ? await validar(deps, campos)
      : { ok: 0, mensagem: 'Ação desconhecida.' }
    return new Response(emTexto(r), { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } })
  } catch (e) {
    console.error('[planilha-bancaria/licenca]', campos.acao, e)
    return new Response(emTexto({ ok: 0, erro: 1, mensagem: 'Não conseguimos falar com o servidor agora. Tente de novo em alguns minutos.' }),
      { status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  }
}
