// components/ConquistaToast.tsx
// Toasts de celebração (5 tipos) — detecta novas conquistas via polling leve
// (não Realtime, ver CLAUDE.md) na tabela notificacoes, filtrando celebracao=true.
// Fila com prioridade quando várias conquistas chegam juntas; som sintetizado
// (lib/sons) por trás de cada toast, nunca sobreposto.
//
// O Selo de Excelência é a exceção, e a maior comemoração da plataforma
// (components/ComemoracaoSelo.tsx): prioridade acima de tudo, sem fechar
// sozinho, e o ÚNICO tipo que não depende de a notificação nascer com a página
// aberta. O polling só enxerga o que foi criado depois do carregamento; o selo
// pode ser concedido com a pessoa fora, dias antes. Por isso o layout passa
// `seloPendente` (perfis.selo_excelencia_em preenchido e selo_comemorado_em
// vazio) e a comemoração abre na próxima visita. Quem marca "vista" é
// abrirComemoracaoSelo(), no instante em que ela abre.
'use client'

import { useEffect, useRef, useState } from 'react'
import NexusSugestao from '@/components/NexusSugestao'
import { criarClienteBrowser } from '@/lib/supabase/client'
import { tocarSom, type TipoSom } from '@/lib/sons'
import type { Notificacao } from '@/lib/queries/avisos'
import { Trofeu, Certificado, FogoStreak, XP, SeloNivel } from '@/components/Emblemas'
import ComemoracaoSelo from '@/components/ComemoracaoSelo'

const PRIORIDADE: Record<string, number> = {
  selo_excelencia: -1, trilha_concluida: -0.5, nivel_up: 0, curso_concluido: 1, avaliacao_aprovada: 2, streak: 3, primeira_aula: 4,
}

const NIVEL_IMG: Record<number, string> = {
  1: '/niveis/nivel-01-explorador-novato.png',
  2: '/niveis/nivel-02-conhecedor-de-logicas.png',
  3: '/niveis/nivel-03-aspirante-a-perito.png',
  4: '/niveis/nivel-04-decifrador-de-calculos.png',
  5: '/niveis/nivel-05-profissao-perito.png',
  6: '/niveis/nivel-06-autoridade-pericial.png',
  7: '/niveis/nivel-07-desenvolvedor-de-teses.png',
  8: '/niveis/nivel-08-estrategista-expert.png',
  9: '/niveis/nivel-09-mestre-supremo.png',
  10: '/niveis/nivel-10-eu-sou-a-lenda.png',
}

const DURACAO_MS: Record<string, number> = {
  nivel_up: 4000, curso_concluido: 4500, avaliacao_aprovada: 4500, streak: 4200, primeira_aula: 3800,
}

function num(v: unknown): number | undefined { return typeof v === 'number' ? v : undefined }
function str(v: unknown): string | undefined { return typeof v === 'string' ? v : undefined }

export default function ConquistaToast({ logado, sonsConquista, seloPendente = false }: { logado: boolean; sonsConquista: boolean; seloPendente?: boolean }) {
  const [atual, setAtual] = useState<Notificacao | null>(null)
  const [saindo, setSaindo] = useState(false)
  // Sugestão do ecossistema: entra como toast secundário DEPOIS da
  // celebração (o próprio NexusSugestao espera 5s e sai sozinho em 8s).
  // Uma vez ligada, não desliga — o componente já limita a 1x por sessão.
  const [ctaLigado, setCtaLigado] = useState(false)
  const [ctaContexto, setCtaContexto] = useState<string | null>(null)

  const filaRef = useRef<Notificacao[]>([])
  const cursorRef = useRef<string>(new Date().toISOString())
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const fecharTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const emAndamentoRef = useRef(false)
  // O selo abre uma vez por montagem, venha da notificação ou do pendente.
  const seloAbertoRef = useRef(false)
  const sonsRef = useRef(sonsConquista)
  useEffect(() => { sonsRef.current = sonsConquista }, [sonsConquista])

  // Uma celebração apareceu: agenda a sugestão do ecossistema e guarda o
  // curso como contexto (quando a notificação trouxer essa informação).
  useEffect(() => {
    if (!atual || atual.tipo === 'selo_excelencia') return
    setCtaContexto((antes) => antes ?? str(atual.dados?.curso_slug) ?? null)
    setCtaLigado(true)
  }, [atual])

  function fecharAtual() {
    if (fecharTimerRef.current) { clearTimeout(fecharTimerRef.current); fecharTimerRef.current = null }
    setSaindo(true)
    setTimeout(() => {
      setAtual(null)
      setSaindo(false)
      emAndamentoRef.current = false
      avancar()
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, 320)
  }

  async function avancar() {
    if (emAndamentoRef.current) return
    if (filaRef.current.length === 0) return

    filaRef.current.sort((a, b) => (PRIORIDADE[a.tipo] ?? 99) - (PRIORIDADE[b.tipo] ?? 99))
    const proxima = filaRef.current.shift()
    if (!proxima) return

    // Trilha concluída: tela cheia com o certificado. Não fecha sozinha (a
    // pessoa precisa de tempo para clicar em baixar), fecha no X, no fundo ou no ESC.
    if (proxima.tipo === 'trilha_concluida') {
      emAndamentoRef.current = true
      setAtual(proxima)
      setSaindo(false)
      if (sonsRef.current) tocarSom('nivel_up')
      return
    }

    if (proxima.tipo === 'selo_excelencia') {
      if (seloAbertoRef.current) { avancar(); return }
      seloAbertoRef.current = true
      emAndamentoRef.current = true
      // Som e dados ficam com a própria comemoração (que só toca depois de
      // confirmar o selo no servidor). Não fecha sozinha.
      setAtual(proxima)
      setSaindo(false)
      return
    }
    emAndamentoRef.current = true

    // toast de curso_concluido espera o popup de certificado (se estiver aberto) fechar primeiro
    if (proxima.tipo === 'curso_concluido' && typeof window !== 'undefined') {
      let tentativas = 0
      while (sessionStorage.getItem('cert-popup-aberto') && tentativas < 25) {
        await new Promise(r => setTimeout(r, 400))
        tentativas++
      }
    }

    setAtual(proxima)
    setSaindo(false)
    if (sonsRef.current) tocarSom(proxima.tipo as TipoSom)

    fecharTimerRef.current = setTimeout(fecharAtual, DURACAO_MS[proxima.tipo] ?? 4000)
  }

  // Selo concedido com a pessoa fora (há qualquer tempo): abre agora.
  useEffect(() => {
    if (!logado || !seloPendente) return
    filaRef.current.push({
      id: 'selo-pendente', tipo: 'selo_excelencia', prefixo: '', destaque: 'Selo de Excelência', sufixo: '',
      link_url: '/perfil', emblema: 'selo_excelencia', dados: {}, celebracao: true, lida: false, criado_em: new Date().toISOString(),
    })
    avancar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logado, seloPendente])

  // polling — pausa quando a aba está oculta, retoma (com checagem imediata) ao voltar o foco
  useEffect(() => {
    if (!logado) return
    const supabase = criarClienteBrowser()

    async function checar() {
      const { data } = await supabase
        .from('notificacoes')
        .select('*')
        .eq('celebracao', true)
        .gt('criado_em', cursorRef.current)
        .order('criado_em', { ascending: true })

      if (data && data.length > 0) {
        cursorRef.current = data[data.length - 1].criado_em
        filaRef.current.push(...(data as Notificacao[]))
        avancar()
      }
    }

    function iniciar() {
      if (pollRef.current) return
      checar()
      pollRef.current = setInterval(checar, 8000)
    }
    function pausar() {
      if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null }
    }
    function aoMudarVisibilidade() {
      if (document.hidden) pausar()
      else iniciar()
    }

    if (!document.hidden) iniciar()
    document.addEventListener('visibilitychange', aoMudarVisibilidade)
    return () => {
      pausar()
      document.removeEventListener('visibilitychange', aoMudarVisibilidade)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logado])

  if (!logado) return null

  const cta = ctaLigado ? (
    <NexusSugestao
      placement="conquista"
      contexto={ctaContexto}
      variante="toast"
      atrasoMs={5000}
      autoFecharMs={8000}
    />
  ) : null

  if (!atual) return cta

  if (atual.tipo === 'selo_excelencia') {
    return (
      <ComemoracaoSelo
        som={sonsRef.current}
        onFechar={() => { setAtual(null); setSaindo(false); emAndamentoRef.current = false; avancar() }}
      />
    )
  }

  if (atual.tipo === 'trilha_concluida') {
    return <ComemoracaoTrilha n={atual} saindo={saindo} onFechar={fecharAtual} />
  }

  if (atual.tipo === 'nivel_up') {
    return (
      <>
        <ToastNivel n={atual} saindo={saindo} onFechar={fecharAtual} />
        {cta}
      </>
    )
  }

  return (
    <>
      <div className="conquista-toast">
        {atual.tipo === 'avaliacao_aprovada' && <ToastAvaliacao n={atual} saindo={saindo} />}
        {atual.tipo === 'curso_concluido' && <ToastCurso n={atual} saindo={saindo} />}
        {atual.tipo === 'streak' && <ToastStreak key={atual.id} n={atual} saindo={saindo} />}
        {atual.tipo === 'primeira_aula' && <ToastPrimeiraAula n={atual} saindo={saindo} />}
      </div>
      {cta}
    </>
  )
}

function ToastNivel({ n, saindo, onFechar }: { n: Notificacao; saindo: boolean; onFechar: () => void }) {
  const ordemNova = num(n.dados?.nivel_ordem)
  const ordemAntiga = num(n.dados?.nivel_ordem_anterior)
  const xpTotal = num(n.dados?.xp_total)
  const nome = str(n.dados?.nivel_nome) ?? n.destaque ?? ''
  const imgNova = ordemNova ? NIVEL_IMG[ordemNova] : undefined
  const imgAntiga = ordemAntiga ? NIVEL_IMG[ordemAntiga] : undefined

  return (
    <div
      className={`conquista-toast ct-overlay${saindo ? ' ct-saindo' : ''}`}
      role="dialog" aria-modal="true" aria-label={`Você alcançou o nível ${nome}`}
      onClick={onFechar}
    >
      <div className="ct-particulas" aria-hidden="true">
        {Array.from({ length: 22 }).map((_, i) => (
          <span key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 8) * 0.18}s` }} />
        ))}
      </div>
      <div className="ct-nivel-selos">
        {imgAntiga && <img src={imgAntiga} alt="" className="ct-selo-antigo" />}
        {imgNova
          ? <img src={imgNova} alt="" className="ct-selo-novo" />
          : <div className="ct-selo-novo ct-selo-fallback"><SeloNivel nivel={ordemNova} size={120} /></div>}
      </div>
      <p className="ct-nivel-rotulo">Você alcançou o nível</p>
      <h2 className="ct-nivel-nome">{nome}</h2>
      {xpTotal !== undefined && <p className="ct-nivel-xp num">{xpTotal.toLocaleString('pt-BR')} XP</p>}
      <p className="ct-nivel-dica">Toque em qualquer lugar pra continuar</p>
    </div>
  )
}

function ComemoracaoTrilha({ n, saindo, onFechar }: { n: Notificacao; saindo: boolean; onFechar: () => void }) {
  const nome = str(n.dados?.trilha_nome) ?? n.destaque ?? ''
  const numero = str(n.dados?.numero)
  const cargaBruta = n.dados?.carga_horas
  const carga = typeof cargaBruta === 'number' ? cargaBruta : typeof cargaBruta === 'string' ? Number(cargaBruta) : undefined

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar() }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [onFechar])

  return (
    <div
      className={`conquista-toast ct-overlay ct-trilha${saindo ? ' ct-saindo' : ''}`}
      role="dialog" aria-modal="true" aria-label={`Você concluiu a trilha ${nome}`}
      onClick={onFechar}
    >
      <div className="ct-particulas" aria-hidden="true">
        {Array.from({ length: 30 }).map((_, i) => (
          <span key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 10) * 0.16}s` }} />
        ))}
      </div>
      <div className="ct-trilha-cartao" onClick={e => e.stopPropagation()}>
        <button className="ct-trilha-fechar" onClick={onFechar} aria-label="Fechar">×</button>
        <span className="ct-trilha-emblema"><Certificado size={84} /></span>
        <p className="ct-nivel-rotulo">Trilha concluída</p>
        <h2 className="ct-trilha-nome">{nome}</h2>
        <p className="ct-trilha-texto">
          Você terminou todos os cursos da trilha. O certificado já está emitido, com o conteúdo programático no verso
          {carga ? <>, <b className="num">{carga.toLocaleString('pt-BR')} horas</b></> : null}.
        </p>
        {numero && (
          <div className="ct-trilha-acoes">
            <a className="ct-trilha-btn ct-trilha-btn-primario" href={`/certificado/${numero}/pdf`} download>Baixar certificado</a>
            <a className="ct-trilha-btn" href={`/certificado/${numero}`}>Ver certificado</a>
          </div>
        )}
        {numero && <p className="ct-trilha-numero num">Certificado nº {numero}</p>}
      </div>
    </div>
  )
}

function ToastAvaliacao({ n, saindo }: { n: Notificacao; saindo: boolean }) {
  const nota = num(n.dados?.nota)
  const titulo = str(n.dados?.titulo) ?? n.destaque ?? ''
  return (
    <div className={`ct-toast ct-avaliacao${saindo ? ' ct-saindo' : ''}`} role="status">
      <span className="ct-toast-ico"><Trofeu size={26} /></span>
      <div className="ct-toast-corpo">
        <b>Aprovado!</b>
        <span>{titulo}</span>
        {nota !== undefined && <span className="ct-toast-nota num">Nota {nota.toFixed(1).replace('.', ',')}</span>}
      </div>
    </div>
  )
}

function ToastCurso({ n, saindo }: { n: Notificacao; saindo: boolean }) {
  const capa = str(n.dados?.capa_url)
  const titulo = str(n.dados?.curso_titulo) ?? n.destaque ?? ''
  return (
    <div className={`ct-toast ct-curso${saindo ? ' ct-saindo' : ''}`} role="status">
      {capa && <img src={capa} alt="" className="ct-curso-capa" />}
      <span className="ct-toast-ico"><Certificado size={26} /></span>
      <div className="ct-toast-corpo">
        <b>Curso concluído!</b>
        <span>{titulo}</span>
      </div>
    </div>
  )
}

function ToastStreak({ n, saindo }: { n: Notificacao; saindo: boolean }) {
  const alvo = num(n.dados?.streak_dias) ?? 0
  const [contagem, setContagem] = useState(0)

  useEffect(() => {
    setContagem(0)
    if (alvo <= 0) return
    let atual = 0
    const passo = Math.max(1, Math.ceil(alvo / 20))
    const id = setInterval(() => {
      atual = Math.min(alvo, atual + passo)
      setContagem(atual)
      if (atual >= alvo) clearInterval(id)
    }, 45)
    return () => clearInterval(id)
  }, [alvo])

  return (
    <div className={`ct-toast ct-streak${saindo ? ' ct-saindo' : ''}`} role="status">
      <span className="ct-toast-ico ct-streak-fogo"><FogoStreak size={26} /></span>
      <div className="ct-toast-corpo">
        <b>Sequência de {contagem} {contagem === 1 ? 'dia' : 'dias'}!</b>
        <span>Continue estudando todo dia</span>
      </div>
    </div>
  )
}

function ToastPrimeiraAula({ saindo }: { n: Notificacao; saindo: boolean }) {
  return (
    <div className={`ct-toast ct-primeira${saindo ? ' ct-saindo' : ''}`} role="status">
      <span className="ct-toast-ico"><XP size={26} /></span>
      <div className="ct-toast-corpo">
        <b>Sua jornada começou!</b>
        <span>Primeira aula concluída, continue assim</span>
      </div>
    </div>
  )
}
