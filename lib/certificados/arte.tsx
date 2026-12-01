// lib/certificados/arte.tsx
// A arte do certificado, como imagem (PNG). É a mesma imagem que vai dentro do
// PDF e que aparece na página de verificação, então as duas nunca divergem.
//
// Modelo "Onda" escolhido pelo dono em 17/11/2026: fundo escuro com luz verde
// no alto, a onda de linhas finas no rodapé (gerada no Higgsfield, sem texto,
// em public/certificado/onda.jpg) e uma linha fina em degradê marcando o
// limite da página. O texto entra por aqui, nunca pela imagem de fundo.
//
// Duas faces desde 01/12/2026, para o CRC validar pontos de EPC:
//   FRENTE: nome, CPF/CRC, curso ou trilha, período, carga horária, nota e a
//           capacitadora com o cadastro no CFC.
//   VERSO:  o conteúdo programático (módulos com horas; na trilha, os cursos
//           com horas e o número do certificado de cada um), somando a mesma
//           carga da frente.
//
// Desenhado em A4 deitado (1123 × 794) e renderizado em dobro para a
// impressão não sair borrada.
import { ImageResponse } from 'next/og'
import type { CertificadoPublico } from '@/lib/queries/certificado-publico'
import { formatarHoras } from '@/lib/queries/certificado-publico'
import { CAPACITADORA } from '@/lib/certificados/capacitadora'
import { SITE_HOST } from '@/lib/site'

export const ARTE_LARGURA = 1123
export const ARTE_ALTURA = 794
const S = 2 // escala de renderização

const CREME = '#F1F2DF'
const VERDE = '#20D9A6'
const CINZA = '#989E99'
const CINZA_CLARO = '#B9BFB8'

const px = (n: number) => n * S

const INTER = 'https://cdn.jsdelivr.net/npm/@fontsource/inter@5.0.18/files/inter-latin-'
const MONO = 'https://cdn.jsdelivr.net/npm/@fontsource/jetbrains-mono@5.0.18/files/jetbrains-mono-latin-500-normal.woff'

async function baixar(url: string): Promise<ArrayBuffer> {
  const r = await fetch(url, { cache: 'force-cache' })
  if (!r.ok) throw new Error(`${r.status} ${url}`)
  return r.arrayBuffer()
}

async function fontes() {
  const pesos = [400, 600, 700] as const
  const [inter, mono] = await Promise.all([
    Promise.all(pesos.map(w => baixar(`${INTER}${w}-normal.woff`))),
    baixar(MONO),
  ])
  return [
    ...pesos.map((weight, i) => ({ name: 'Inter', data: inter[i], weight, style: 'normal' as const })),
    { name: 'Mono', data: mono, weight: 500 as const, style: 'normal' as const },
  ]
}

function dataUri(buf: ArrayBuffer, tipo: string) {
  return `data:${tipo};base64,${Buffer.from(buf).toString('base64')}`
}

/** A linha fina em degradê em volta da página. SVG porque o gerador não faz borda em degradê. */
function moldura() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${px(ARTE_LARGURA)}" height="${px(ARTE_ALTURA)}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#20D9A6"/>
    <stop offset="0.35" stop-color="#36DCD1" stop-opacity="0.4"/>
    <stop offset="0.6" stop-color="#F1F2DF" stop-opacity="0.14"/>
    <stop offset="1" stop-color="#DDF784"/>
  </linearGradient></defs>
  <rect x="${px(28)}" y="${px(28)}" width="${px(ARTE_LARGURA - 56)}" height="${px(ARTE_ALTURA - 56)}" rx="${px(20)}"
    fill="none" stroke="url(#g)" stroke-width="${px(1.3)}"/>
</svg>`
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
}

/** Nome longo encolhe para caber numa linha; muito longo, quebra em duas. */
function tamanhoDoNome(nome: string) {
  const largura = 915
  const porLetra = 0.56
  return Math.max(42, Math.min(66, Math.floor(largura / (nome.length * porLetra))))
}

function formatarNota(n: number) {
  return n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

function dataCurta(iso: string) {
  return new Date(iso).toLocaleDateString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo',
  })
}

/** "03/08/2026 a 16/11/2026", ou só a conclusão quando começo e fim caem no mesmo dia. */
export function periodoDoCertificado(c: Pick<CertificadoPublico, 'inicioEm' | 'emitidoEm'>) {
  const fim = dataCurta(c.emitidoEm)
  if (!c.inicioEm) return fim
  const ini = dataCurta(c.inicioEm)
  return ini === fim ? fim : `${ini} a ${fim}`
}

function horasPorExtenso(h: number) {
  return `${formatarHoras(h)} ${h === 1 ? 'hora' : 'horas'}`
}

type Recursos = { fonts: Awaited<ReturnType<typeof fontes>>; onda: ArrayBuffer; logo: ArrayBuffer }

async function recursos(origem: string): Promise<Recursos> {
  const [fonts, onda, logo] = await Promise.all([
    fontes(),
    baixar(new URL('/certificado/onda.jpg', origem).toString()),
    baixar(new URL('/img/logo.png', origem).toString()),
  ])
  return { fonts, onda, logo }
}

/** Fundo comum às duas faces. A onda entra inteira na frente e apagada no verso, onde há texto até embaixo. */
function Fundo({ r, ondaOpacidade }: { r: Recursos; ondaOpacidade: number }) {
  const ondaAlt = ARTE_ALTURA
  const ondaLarg = Math.round(ondaAlt * (2048 / 1360))
  const ondaX = Math.round((ARTE_LARGURA - ondaLarg) / 2)
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={dataUri(r.onda, 'image/jpeg')} width={px(ondaLarg)} height={px(ondaAlt)}
        style={{ position: 'absolute', left: px(ondaX), top: 0, opacity: ondaOpacidade }} />
      <div style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '60%', display: 'flex',
        backgroundImage: 'linear-gradient(180deg, rgba(14,24,21,0.95) 0%, rgba(7,9,8,0) 100%)' }} />
      <div style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'flex',
        backgroundImage: 'radial-gradient(65% 60% at 12% 0%, rgba(32,217,166,0.17) 0%, rgba(32,217,166,0) 70%)' }} />
      <div style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'flex',
        backgroundImage: 'radial-gradient(55% 50% at 100% 18%, rgba(54,220,209,0.08) 0%, rgba(54,220,209,0) 70%)' }} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={moldura()} width={px(ARTE_LARGURA)} height={px(ARTE_ALTURA)}
        style={{ position: 'absolute', left: 0, top: 0 }} />
    </>
  )
}

function Cabecalho({ r, c }: { r: Recursos; c: CertificadoPublico }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: px(12) }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={dataUri(r.logo, 'image/png')} width={px(34)} height={px(34 * 220 / 216)} />
        <div style={{ display: 'flex', fontSize: px(12), fontWeight: 600, letterSpacing: px(4.8) }}>PERITOS ACADEMY</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: px(6) }}>
        <div style={{ display: 'flex', fontFamily: 'Mono', fontSize: px(13), color: CINZA_CLARO, letterSpacing: px(0.8) }}>
          {`Nº ${c.numero}`}
        </div>
        <div style={{ display: 'flex', fontSize: px(10), color: CINZA }}>
          {`verifique em ${SITE_HOST}/certificado/${c.numero}`}
        </div>
      </div>
    </div>
  )
}

function linhaDocumentos(c: CertificadoPublico) {
  return [c.cpf ? `CPF ${c.cpf}` : null, c.crc ? `CRC ${c.crc}` : null].filter(Boolean).join('   ·   ')
}

function renderizar(conteudo: React.ReactElement, r: Recursos) {
  return new ImageResponse(conteudo, { width: px(ARTE_LARGURA), height: px(ARTE_ALTURA), fonts: r.fonts }).arrayBuffer()
}

// ─────────────────────────────────────────────────────────────────────────────
// FRENTE
// ─────────────────────────────────────────────────────────────────────────────
function Frente({ c, r }: { c: CertificadoPublico; r: Recursos }) {
  const trilha = c.tipo === 'trilha'
  const docs = linhaDocumentos(c)
  const tituloLongo = c.cursoTitulo.length > 70
  const fonteTexto = tituloLongo ? 21 : 24
  const tamNome = tamanhoDoNome(c.nome)

  const dados: { rotulo: string; valor: string }[] = [
    { rotulo: 'PERÍODO', valor: periodoDoCertificado(c) },
    ...(c.cargaHoras ? [{ rotulo: 'CARGA HORÁRIA', valor: horasPorExtenso(c.cargaHoras) }] : []),
    ...(c.nota != null ? [{ rotulo: 'NOTA FINAL', valor: formatarNota(c.nota) }] : []),
    ...(c.codigoCfc ? [{ rotulo: 'CÓDIGO NO CFC', valor: c.codigoCfc }] : []),
    { rotulo: 'ASSINADO POR', valor: CAPACITADORA.responsavel },
  ]

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative',
      background: '#070908', fontFamily: 'Inter', color: CREME }}>
      <Fundo r={r} ondaOpacidade={1} />

      <div style={{ position: 'absolute', left: px(104), top: px(84), right: px(104), display: 'flex', flexDirection: 'column' }}>
        <Cabecalho r={r} c={c} />

        <div style={{ display: 'flex', marginTop: px(50), fontSize: px(13), fontWeight: 600, letterSpacing: px(5.4), color: VERDE }}>
          {trilha ? 'CERTIFICADO DE CONCLUSÃO DE TRILHA' : 'CERTIFICADO DE CONCLUSÃO'}
        </div>

        <div style={{ display: 'flex', marginTop: px(16), fontSize: px(tamNome), fontWeight: 700,
          letterSpacing: px(-0.04 * tamNome), lineHeight: 1.02, maxWidth: px(915) }}>
          {c.nome}
        </div>

        {docs && (
          <div style={{ display: 'flex', marginTop: px(12), fontFamily: 'Mono', fontSize: px(13), color: CINZA_CLARO, letterSpacing: px(0.4) }}>
            {docs}
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', marginTop: px(20), fontSize: px(fonteTexto), lineHeight: 1.35,
          maxWidth: px(880), color: CINZA_CLARO }}>
          <span>{`concluiu com aproveitamento ${trilha ? 'a trilha' : 'o curso'}`}&nbsp;</span>
          {/* A vírgula mora dentro do título: sozinha, ela quebrava para o começo da linha seguinte. */}
          <span style={{ color: CREME, fontWeight: 600 }}>
            {c.cursoTitulo}<span style={{ color: CINZA_CLARO, fontWeight: 400 }}>,</span>&nbsp;
          </span>
          <span>
            {trilha && c.conteudo.length
              ? `composta por ${c.conteudo.length} cursos, na modalidade ${CAPACITADORA.modalidade}.`
              : `na modalidade ${CAPACITADORA.modalidade}.`}
          </span>
        </div>

        <div style={{ display: 'flex', gap: px(48), marginTop: px(32) }}>
          {dados.map(d => (
            <div key={d.rotulo} style={{ display: 'flex', flexDirection: 'column', gap: px(6) }}>
              <div style={{ display: 'flex', fontSize: px(11), letterSpacing: px(2.4), color: CINZA }}>{d.rotulo}</div>
              <div style={{ display: 'flex', fontSize: px(17), fontWeight: 600 }}>{d.valor}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Rodapé: a capacitadora perante o CFC. Faixa escura por baixo para ler sobre a onda. */}
      <div style={{ position: 'absolute', left: px(29), right: px(29), bottom: px(29), height: px(96), display: 'flex',
        borderBottomLeftRadius: px(19), borderBottomRightRadius: px(19),
        backgroundImage: 'linear-gradient(180deg, rgba(7,9,8,0) 0%, rgba(7,9,8,0.82) 55%, rgba(7,9,8,0.9) 100%)' }} />
      <div style={{ position: 'absolute', left: px(104), right: px(104), bottom: px(56), display: 'flex',
        justifyContent: 'space-between', alignItems: 'flex-end', fontSize: px(11), color: CINZA_CLARO }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: px(4) }}>
          <div style={{ display: 'flex', color: CREME, fontWeight: 600 }}>{`Capacitadora ${CAPACITADORA.razaoSocial}`}</div>
          <div style={{ display: 'flex' }}>{`CNPJ ${CAPACITADORA.cnpj}   ·   Cadastro no CFC ${CAPACITADORA.codigoCfc}`}</div>
        </div>
        <div style={{ display: 'flex', color: VERDE, fontWeight: 600, letterSpacing: px(0.4) }}>
          Conteúdo programático no verso
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// VERSO
// ─────────────────────────────────────────────────────────────────────────────
function Verso({ c, r }: { c: CertificadoPublico; r: Recursos }) {
  const trilha = c.tipo === 'trilha'
  const n = c.conteudo.length
  // Cabe entre o título e o bloco de identificação (~350px úteis). Medido na
  // Bancária, 10 cursos: com o tamanho de 6 linhas, a última invadia o rodapé.
  const fonte = n <= 6 ? 15 : n <= 10 ? 13 : n <= 15 ? 11.5 : 10
  const passo = n <= 6 ? 11 : n <= 10 ? 6 : n <= 15 ? 4 : 3
  const compacto = n > 6
  const docs = linhaDocumentos(c)
  const rotulo = trilha ? 'CURSOS DA TRILHA' : 'MÓDULOS'
  // Terceira coluna da trilha: o código do curso no CFC quando algum tem (a
  // Bancária, que é credenciada curso a curso); senão o número do certificado
  // do curso, que só existe para quem concluiu antes de 01/12/2026.
  const colunaCfc = trilha && c.conteudo.some(i => i.codigoCfc)
  const colunaCert = colunaCfc || (trilha && c.conteudo.some(i => i.numeroCertificado))

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', position: 'relative',
      background: '#070908', fontFamily: 'Inter', color: CREME }}>
      <Fundo r={r} ondaOpacidade={0.18} />

      <div style={{ position: 'absolute', left: px(104), top: px(84), right: px(104), display: 'flex', flexDirection: 'column' }}>
        <Cabecalho r={r} c={c} />

        <div style={{ display: 'flex', marginTop: px(compacto ? 28 : 40), fontSize: px(13), fontWeight: 600, letterSpacing: px(5.4), color: VERDE }}>
          CONTEÚDO PROGRAMÁTICO
        </div>
        <div style={{ display: 'flex', marginTop: px(10), fontSize: px(c.cursoTitulo.length > 70 ? 19 : 23), fontWeight: 600,
          lineHeight: 1.25, maxWidth: px(915) }}>
          {c.cursoTitulo}
        </div>

        {/* Cabeçalho da tabela */}
        <div style={{ display: 'flex', marginTop: px(compacto ? 16 : 24), paddingBottom: px(8), borderBottom: `${px(1)}px solid rgba(241,242,223,0.18)`,
          fontSize: px(10.5), letterSpacing: px(2.2), color: CINZA }}>
          <div style={{ display: 'flex', width: px(44) }}>Nº</div>
          <div style={{ display: 'flex', flex: 1 }}>{rotulo}</div>
          {colunaCert && <div style={{ display: 'flex', width: px(150) }}>{colunaCfc ? 'CÓDIGO CFC' : 'CERTIFICADO'}</div>}
          <div style={{ display: 'flex', width: px(80), justifyContent: 'flex-end' }}>HORAS</div>
        </div>

        {n === 0 && (
          <div style={{ display: 'flex', marginTop: px(16), fontSize: px(14), color: CINZA_CLARO }}>
            Conteúdo programático indisponível para este certificado.
          </div>
        )}

        {c.conteudo.map(item => (
          <div key={item.ordem} style={{ display: 'flex', alignItems: 'flex-start', paddingTop: px(passo), paddingBottom: px(passo),
            borderBottom: `${px(1)}px solid rgba(241,242,223,0.07)`, fontSize: px(fonte), lineHeight: 1.3 }}>
            <div style={{ display: 'flex', width: px(44), fontFamily: 'Mono', color: CINZA }}>{String(item.ordem).padStart(2, '0')}</div>
            <div style={{ display: 'flex', flex: 1, paddingRight: px(16) }}>{item.titulo}</div>
            {colunaCert && (
              <div style={{ display: 'flex', width: px(150), fontFamily: 'Mono', fontSize: px(fonte - 2), color: CINZA_CLARO }}>
                {(colunaCfc ? item.codigoCfc : item.numeroCertificado) ?? ''}
              </div>
            )}
            <div style={{ display: 'flex', width: px(80), justifyContent: 'flex-end', fontWeight: 600 }}>
              {item.horas ? `${formatarHoras(item.horas)}h` : ''}
            </div>
          </div>
        ))}

        {c.cargaHoras && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'baseline', gap: px(14), marginTop: px(compacto ? 8 : 14) }}>
            <div style={{ display: 'flex', fontSize: px(11), letterSpacing: px(2.4), color: CINZA }}>CARGA HORÁRIA TOTAL</div>
            <div style={{ display: 'flex', fontSize: px(18), fontWeight: 700, color: VERDE }}>{horasPorExtenso(c.cargaHoras)}</div>
          </div>
        )}
      </div>

      {/* Bloco de identificação: participante à esquerda, capacitadora à direita */}
      <div style={{ position: 'absolute', left: px(104), right: px(104), bottom: px(58), display: 'flex',
        justifyContent: 'space-between', alignItems: 'flex-end', gap: px(40), paddingTop: px(16),
        borderTop: `${px(1)}px solid rgba(241,242,223,0.14)`, fontSize: px(11), lineHeight: 1.55, color: CINZA_CLARO }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', fontSize: px(10), letterSpacing: px(2.2), color: CINZA, marginBottom: px(4) }}>PARTICIPANTE</div>
          <div style={{ display: 'flex', color: CREME, fontWeight: 600 }}>{c.nome}</div>
          {docs && <div style={{ display: 'flex' }}>{docs}</div>}
          <div style={{ display: 'flex' }}>{`Modalidade ${CAPACITADORA.modalidade}   ·   Período ${periodoDoCertificado(c)}`}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', fontSize: px(10), letterSpacing: px(2.2), color: CINZA, marginBottom: px(4) }}>CAPACITADORA</div>
          <div style={{ display: 'flex', color: CREME, fontWeight: 600 }}>{CAPACITADORA.razaoSocial}</div>
          <div style={{ display: 'flex' }}>{`CNPJ ${CAPACITADORA.cnpj}   ·   Cadastro no CFC ${CAPACITADORA.codigoCfc}`}</div>
          {c.codigoCfc && <div style={{ display: 'flex' }}>{`Curso credenciado sob o código ${c.codigoCfc}`}</div>}
          <div style={{ display: 'flex' }}>{`Responsável: ${CAPACITADORA.responsavel}`}</div>
        </div>
      </div>
    </div>
  )
}

/**
 * Gera o PNG de uma face do certificado. `origem` é o endereço da própria
 * aplicação, de onde vêm a onda e a logo (a mesma pasta `public/` que o site serve).
 */
export async function gerarArteCertificado(c: CertificadoPublico, origem: string, lado: 'frente' | 'verso' = 'frente'): Promise<ArrayBuffer> {
  const r = await recursos(origem)
  return renderizar(lado === 'verso' ? <Verso c={c} r={r} /> : <Frente c={c} r={r} />, r)
}

/** As duas faces de uma vez (o PDF), baixando fontes e imagens uma vez só. */
export async function gerarFacesCertificado(c: CertificadoPublico, origem: string): Promise<[ArrayBuffer, ArrayBuffer]> {
  const r = await recursos(origem)
  return Promise.all([renderizar(<Frente c={c} r={r} />, r), renderizar(<Verso c={c} r={r} />, r)])
}
