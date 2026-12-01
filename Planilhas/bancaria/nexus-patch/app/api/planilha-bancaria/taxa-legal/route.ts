import { csvTaxaLegal, montarOuBase, respostaCsv } from '@/lib/planilha-bancaria/indices'

// Taxa legal (Lei 14.905/2024) da Planilha Bancária. Ver lib/planilha-bancaria/indices.ts.
export const dynamic = 'force-static'
export const revalidate = 21600

export async function GET() {
  return respostaCsv(await montarOuBase(csvTaxaLegal), 'taxa-legal')
}
