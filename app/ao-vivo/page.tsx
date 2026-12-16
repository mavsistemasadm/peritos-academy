// app/ao-vivo/page.tsx
// A seção "Ao vivo" (16/12/2026): a próxima aula, a dúvida ou caso para ela, e o
// acervo das aulas gravadas. Era a Agenda; `/agenda` redireciona para cá.
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { carregarAgenda } from '@/lib/queries/agenda'
import { carregarNav } from '@/lib/queries/nav'
import AgendaContent from '@/components/AgendaContent'
import { EXIGE_ASSINATURA_COMUNIDADE_E_AGENDA } from '@/lib/acesso/config'
import { verificarAcessoConteudo } from '@/lib/acesso/verificar'
import AssinaturaNecessaria from '@/components/AssinaturaNecessaria'

export const metadata: Metadata = {
  title: 'Aulas ao vivo · Peritos Academy',
  description: 'A próxima aula ao vivo, sua dúvida ou caso para ela, e as aulas gravadas.',
}

export const dynamic = 'force-dynamic'

export default async function PaginaAoVivo() {
  const nav = await carregarNav()
  // Defesa dupla com o toggle de módulo em config_plataforma.
  if (!nav.agendaAtiva) redirect('/')
  if (EXIGE_ASSINATURA_COMUNIDADE_E_AGENDA) {
    const acesso = await verificarAcessoConteudo()
    if (!acesso.permitido) return <AssinaturaNecessaria nav={nav} logado={acesso.logado} />
  }
  const dados = await carregarAgenda()
  return <AgendaContent dados={dados} nav={nav} />
}