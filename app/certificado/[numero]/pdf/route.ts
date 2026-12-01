// app/certificado/[numero]/pdf/route.ts
// O arquivo do certificado: duas páginas A4 deitadas, frente e verso (o
// conteúdo programático que o CRC pede), com a arte de lib/certificados/arte.tsx
// ocupando tudo. Público como a página de verificação: quem tem o número tem o
// certificado. O CPF sai inteiro só quando quem baixa é o próprio aluno;
// para os outros, mascarado como na verificação.
import { PDFDocument, PDFString } from 'pdf-lib'
import { carregarCertificadoPublico, comCpfDoDono } from '@/lib/queries/certificado-publico'
import { gerarFacesCertificado, ARTE_LARGURA, ARTE_ALTURA } from '@/lib/certificados/arte'
import { SITE_URL } from '@/lib/site'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

// A4 deitado, em pontos
const W = 842
const H = 595

export async function GET(request: Request, { params }: { params: Promise<{ numero: string }> }) {
  const { numero } = await params
  const publico = await carregarCertificadoPublico(numero)
  if (!publico) return new Response('Certificado não encontrado.', { status: 404 })
  const c = await comCpfDoDono(publico)

  let frente: ArrayBuffer, verso: ArrayBuffer
  try {
    ;[frente, verso] = await gerarFacesCertificado(c, request.url)
  } catch (e) {
    console.error('[certificado/pdf] arte falhou:', e)
    return new Response('Não foi possível gerar o certificado agora. Tente de novo em instantes.', { status: 503 })
  }

  const pdf = await PDFDocument.create()
  pdf.setTitle(`Certificado ${c.numero}`)
  pdf.setAuthor('Peritos Academy')
  pdf.setSubject(c.cursoTitulo)
  pdf.setCreator('Peritos Academy')

  const page = pdf.addPage([W, H])
  page.drawImage(await pdf.embedPng(frente), { x: 0, y: 0, width: W, height: H })

  // O "verifique em ..." do canto superior direito fica clicável.
  // Coordenadas da arte (1123 × 794, origem no topo) convertidas para pontos.
  const k = W / ARTE_LARGURA
  const [x1, x2, yTopo, yBase] = [660, ARTE_LARGURA - 104, 84, 120]
  const link = pdf.context.register(pdf.context.obj({
    Type: 'Annot', Subtype: 'Link', Border: [0, 0, 0],
    Rect: [x1 * k, H - (yBase * H) / ARTE_ALTURA, x2 * k, H - (yTopo * H) / ARTE_ALTURA],
    A: { Type: 'Action', S: 'URI', URI: PDFString.of(`${SITE_URL}/certificado/${c.numero}`) },
  }))
  page.node.addAnnot(link)

  const paginaVerso = pdf.addPage([W, H])
  paginaVerso.drawImage(await pdf.embedPng(verso), { x: 0, y: 0, width: W, height: H })

  const bytes = await pdf.save()
  return new Response(Buffer.from(bytes), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="Certificado-${c.numero}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
