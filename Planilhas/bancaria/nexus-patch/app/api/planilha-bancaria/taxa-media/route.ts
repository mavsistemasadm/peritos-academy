import { csvTaxaMedia, montarOuBase, respostaCsv } from '@/lib/planilha-bancaria/indices'

// Taxas médias do Banco Central da Planilha Bancária. Ver lib/planilha-bancaria/indices.ts.
export const dynamic = 'force-static'
export const revalidate = 21600

export async function GET() {
  return respostaCsv(await montarOuBase(csvTaxaMedia), 'taxa-media')
}
