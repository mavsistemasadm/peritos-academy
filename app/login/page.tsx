// app/login/page.tsx
import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { criarClienteServidor } from '@/lib/supabase/server'
import { carregarConfigPlataforma } from '@/lib/queries/config-plataforma'
import { carregarMetricasComunidade } from '@/lib/queries/comunidade-metricas'
import LoginContent from '@/components/LoginContent'
import { destinoSeguro } from '@/lib/destino'

export const metadata: Metadata = {
  title: 'Entrar · Peritos Academy',
}

export const dynamic = 'force-dynamic'

export default async function PaginaLogin({ searchParams }: {
  searchParams: Promise<{ next?: string }>
}) {
  // `?next=` é para quem chegou por um link direto (o convite de evento
  // compartilhado no WhatsApp é o caso que motivou isto) e precisa voltar
  // para lá depois de entrar, em vez de cair na home. Validado em
  // destinoSeguro: só caminho interno passa.
  const destino = destinoSeguro((await searchParams)?.next)

  const supabase = await criarClienteServidor()

  // Quem já tem sessão (entrou pelo Nexxus, por SSO, sem senha própria) e chega
  // por um link com `?next=` vai direto ao destino. Mostrar o formulário a
  // essa pessoa a faz digitar uma senha que ela nunca definiu: "erro de login
  // e senha" (caso gilsonpro19, convite de evento, 08/12/2026).
  if (destino) {
    const { data: auth } = await supabase.auth.getUser()
    if (auth?.user) redirect(destino)
  }

  const [{ data: etapas }, plataforma, metricas] = await Promise.all([
    supabase.from('jornada_etapas').select('missoes_total'),
    carregarConfigPlataforma(),
    carregarMetricasComunidade(),
  ])

  const selos = {
    membros: metricas.totalPeritos,
    missoes: (etapas ?? []).reduce((s, e) => s + (e.missoes_total ?? 0), 0),
    casos: metricas.casosResolvidosSemana,
  }

  return (
    <LoginContent
      selos={selos}
      nomePlataforma={plataforma.nomePlataforma}
      logoUrl={plataforma.logoUrl}
      paginaInicialPosLogin={destino ?? plataforma.paginaInicialPosLogin}
    />
  )
}