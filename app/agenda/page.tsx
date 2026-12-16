// app/agenda/page.tsx
// A Agenda virou a seção "Ao vivo" em 16/12/2026. O endereço antigo continua
// valendo: está em email já enviado, favorito e link de grupo.
import { redirect } from 'next/navigation'

export default function PaginaAgenda() {
  redirect('/ao-vivo')
}
