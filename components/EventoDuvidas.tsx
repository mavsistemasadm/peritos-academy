'use client'

// ══════════════════════════════════════════════════════════════════
// components/EventoDuvidas.tsx — "MANDE SUA DÚVIDA" NA PÁGINA DO EVENTO
//
// Só aparece em live de tira-dúvidas (`ev.recebeDuvidas`), até o fim da
// transmissão. É para cá que apontam o convite por email e por WhatsApp
// (`/evento/{slug}#duvida`), por isso a seção tem âncora e rola sozinha.
//
// O anexo sobe DIRETO do navegador para o Storage (URL assinada), nunca pela
// server action: ver o cabeçalho de app/evento/[slug]/duvidas.ts.
// ══════════════════════════════════════════════════════════════════
import { useEffect, useRef, useState, useTransition } from 'react'
import { enviarDuvida, prepararAnexoDuvida } from '@/app/evento/[slug]/duvidas'
import { enviarParaSignedUrl } from '@/lib/storage/enviarDireto'
import { IconeCheck, IconePaperclip } from '@/components/Icones'

const MAX_BYTES = 20 * 1024 * 1024
const ACEITA = 'image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt'

const tamanho = (b: number) => b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(b / 1024))} KB`

export default function EventoDuvidas({ eventoId, logado, abertoAoPublico, urlLogin }: {
  eventoId: string
  logado: boolean
  abertoAoPublico: boolean
  urlLogin: string
}) {
  const [tipo, setTipo] = useState<'duvida' | 'caso'>('duvida')
  const [citarNome, setCitarNome] = useState(true)
  const [texto, setTexto] = useState('')
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [erro, setErro] = useState('')
  const [etapa, setEtapa] = useState<string | null>(null)
  const [enviadas, setEnviadas] = useState(0)
  const [pendente, start] = useTransition()
  const secao = useRef<HTMLElement>(null)
  const input = useRef<HTMLInputElement>(null)

  // Chegou pelo link do convite (#duvida): leva direto ao formulário.
  useEffect(() => {
    if (window.location.hash === '#duvida') {
      setTimeout(() => secao.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300)
    }
  }, [])

  const precisaDeConta = !logado && !abertoAoPublico

  function escolher(f: File | null) {
    setErro('')
    if (f && f.size > MAX_BYTES) { setErro('O arquivo passa de 20 MB. Mande uma versão menor ou um print do trecho.'); return }
    setArquivo(f)
  }

  function enviar(e: React.FormEvent) {
    e.preventDefault()
    setErro('')
    start(async () => {
      let anexo: { path: string; nome: string; tipo: string; bytes: number } | null = null
      if (arquivo) {
        setEtapa('Preparando o arquivo…')
        const tipo = arquivo.type || 'application/octet-stream'
        const p = await prepararAnexoDuvida(eventoId, { nome: arquivo.name, tipo, bytes: arquivo.size })
        if (!p.ok) { setErro(p.erro); setEtapa(null); return }
        setEtapa(`Enviando o arquivo (${tamanho(arquivo.size)})…`)
        const up = await enviarParaSignedUrl('evento-duvidas', p.path, p.token, arquivo)
        if (!up.ok) { setErro(up.erro); setEtapa(null); return }
        anexo = { path: p.path, nome: arquivo.name, tipo, bytes: arquivo.size }
      }
      setEtapa(tipo === 'caso' ? 'Enviando o caso…' : 'Enviando a dúvida…')
      const r = await enviarDuvida({ eventoId, texto, tipo, citarNome, nome, email, anexo })
      setEtapa(null)
      if (!r.ok) { setErro(r.erro); return }
      setEnviadas(n => n + 1)
      setTexto('')
      setArquivo(null)
      if (input.current) input.current.value = ''
    })
  }

  return (
    <section id="duvida" ref={secao} className="ev-duvidas">
      <span className="ev-duvidas-eyebrow">Dúvida ou caso para a aula</span>
      <h2>Mande antes, <span className="grad-txt">eu respondo ao vivo.</span></h2>
      <p className="ev-duvidas-sub">
        Escreva com calma a sua dúvida, ou conte o caso que você quer ver analisado na aula. Se ajudar,
        anexe o documento, a planilha ou um print (até 20 MB). Eu leio tudo antes e levo para a live.
      </p>

      {precisaDeConta ? (
        <a className="btn btn-primario" href={urlLogin}>Entrar para mandar</a>
      ) : (
        <>
          {enviadas > 0 && (
            <p className="ev-duvidas-ok" role="status">
              <IconeCheck size={15} strokeWidth={2.6} />
              <span>
                <b>{enviadas === 1 ? 'Recebi.' : `Recebi os seus ${enviadas} envios.`}</b>{' '}
                Entra na pauta da aula. Tem mais alguma coisa? Pode mandar aqui embaixo.
              </span>
            </p>
          )}

          <form className="ev-duvidas-forma" onSubmit={enviar}>
            <div className="ev-duvidas-tipos" role="radiogroup" aria-label="O que você quer mandar">
              <button type="button" role="radio" aria-checked={tipo === 'duvida'} className={tipo === 'duvida' ? 'sel' : ''} onClick={() => setTipo('duvida')}>
                <b>Dúvida</b><span>Uma pergunta sobre cálculo, laudo ou perícia</span>
              </button>
              <button type="button" role="radio" aria-checked={tipo === 'caso'} className={tipo === 'caso' ? 'sel' : ''} onClick={() => setTipo('caso')}>
                <b>Caso para análise</b><span>Um processo real que você quer ver analisado na aula</span>
              </button>
            </div>

            {!logado && (
              <div className="ev-duvidas-dupla">
                <label className="ev-campo">
                  <span>Seu nome</span>
                  <input value={nome} onChange={e => setNome(e.target.value)} required autoComplete="name" placeholder="Como você quer ser chamado" />
                </label>
                <label className="ev-campo">
                  <span>Seu email</span>
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" placeholder="voce@email.com" />
                </label>
              </div>
            )}

            <label className="ev-campo">
              <span>{tipo === 'caso' ? 'O caso' : 'Sua dúvida'}</span>
              <textarea
                value={texto}
                onChange={e => setTexto(e.target.value)}
                required minLength={3} maxLength={4000} rows={5}
                placeholder={tipo === 'caso'
                  ? 'Ex.: Fui nomeado numa revisão de financiamento de veículo. O contrato prevê tarifa de cadastro e seguro embutido, e o juiz pediu para apurar o indébito. Por onde eu começo?'
                  : 'Ex.: No laudo de revisão de contrato bancário, como eu trato a capitalização quando o contrato não fala em taxa anual?'}
              />
            </label>

            <div className="ev-duvidas-anexo">
              <input ref={input} id="ev-duvida-arquivo" type="file" accept={ACEITA} onChange={e => escolher(e.target.files?.[0] ?? null)} />
              <label htmlFor="ev-duvida-arquivo" className="btn btn-fantasma">
                <IconePaperclip size={14} strokeWidth={2} /> {arquivo ? 'Trocar arquivo' : 'Anexar arquivo'}
              </label>
              {arquivo
                ? <span className="ev-duvidas-arq">{arquivo.name} · {tamanho(arquivo.size)}
                    <button type="button" onClick={() => { setArquivo(null); if (input.current) input.current.value = '' }}>remover</button>
                  </span>
                : <small>Opcional. Imagem, PDF, Word, Excel ou texto, até 20 MB.</small>}
            </div>

            <label className="ev-duvidas-citar">
              <input type="checkbox" checked={citarNome} onChange={e => setCitarNome(e.target.checked)} />
              <span>
                <b>Pode dizer o meu nome na aula</b>
                <small>{citarNome ? 'Na live, eu digo quem mandou.' : 'Na live, eu leio sem dizer quem mandou.'}</small>
              </span>
            </label>

            {erro && <p className="ev-erro" role="alert">{erro}</p>}
            <button type="submit" className="btn btn-primario" disabled={pendente}>
              {pendente ? (etapa ?? 'Enviando…') : tipo === 'caso' ? 'Mandar o caso' : enviadas > 0 ? 'Mandar outra dúvida' : 'Mandar minha dúvida'}
            </button>
            <p className="ev-forma-rodape">Só quem conduz a aula vê o que você mandou e o arquivo.</p>
          </form>
        </>
      )}
    </section>
  )
}
