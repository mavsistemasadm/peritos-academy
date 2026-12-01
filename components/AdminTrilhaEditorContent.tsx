// components/AdminTrilhaEditorContent.tsx
'use client'

import { useState, useTransition } from 'react'
import type { FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import type { TrilhaAdmin, EtapaAdmin, CursoPicker } from '@/lib/queries/admin-trilhas'
import {
  atualizarTrilha, excluirTrilha, ocultarTrilha,
  criarEtapa, atualizarEtapa, excluirEtapa, moverEtapa,
  adicionarCursoNaEtapa, removerCursoDaEtapa, moverMissao,
} from '@/app/admin/trilhas/actions'
import { IconeChevronLeft, IconeArrowUp, IconeArrowDown, IconePencil, IconeTrash } from '@/components/Icones'
import { useAdminToast, AdminToastContainer } from '@/components/AdminToast'

export default function AdminTrilhaEditorContent({ trilha, etapas, cursos }: {
  trilha: TrilhaAdmin; etapas: EtapaAdmin[]; cursos: CursoPicker[]
}) {
  const router = useRouter()
  const toast = useAdminToast()
  const [pendente, startTransition] = useTransition()
  const [etapaExpandida, setEtapaExpandida] = useState<string | null>(etapas[0]?.id ?? null)
  const [novaEtapaNome, setNovaEtapaNome] = useState('')

  function refresh() { router.refresh() }

  function onSalvarDados(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      const r = await atualizarTrilha(trilha.id, fd)
      if (!r.ok) toast.erro(r.erro)
      else { toast.sucesso('Dados gerais salvos com sucesso'); refresh() }
    })
  }

  function onOcultarTrilha() {
    const ocultar = !trilha.oculta
    const aviso = ocultar
      ? `Ocultar a trilha "${trilha.nome}"?\n\nEla some da jornada, da biblioteca e da Rota do Perito. Nada é apagado: etapas, cursos e o plano de quem já tem a trilha continuam. Você pode mostrar de novo quando quiser.`
      : `Mostrar a trilha "${trilha.nome}" de novo para os alunos?`
    if (!confirm(aviso)) return
    startTransition(async () => {
      const r = await ocultarTrilha(trilha.id, ocultar)
      if (!r.ok) toast.erro(r.erro)
      else { toast.sucesso(ocultar ? 'Trilha oculta' : 'Trilha visível de novo'); refresh() }
    })
  }

  function onExcluirTrilha() {
    if (!confirm(`Excluir a trilha "${trilha.nome}"? Isso apaga suas etapas. Essa ação não pode ser desfeita.`)) return
    startTransition(async () => {
      const r = await excluirTrilha(trilha.id)
      if (!r.ok) toast.erro(r.erro)
      else router.push('/admin/trilhas')
    })
  }

  function onCriarEtapa() {
    if (!novaEtapaNome.trim()) return
    const fd = new FormData()
    fd.set('nome', novaEtapaNome)
    startTransition(async () => {
      const r = await criarEtapa(trilha.id, fd)
      if (!r.ok) toast.erro(r.erro)
      else { toast.sucesso('Etapa criada com sucesso'); setNovaEtapaNome(''); refresh() }
    })
  }

  return (
    <div className="pnl-curso-editor">
      <AdminToastContainer toasts={toast.toasts} remover={toast.remover} />
      <a href="/admin/trilhas" className="pnl-voltar"><IconeChevronLeft size={14} /> Trilhas</a>
      <div className="pnl-editor-cab">
        <h1>{trilha.nome ?? 'Trilha sem nome'}</h1>
        <div className="pnl-editor-cab-acoes">
          <button type="button" className="pnl-btn-secundario" disabled={pendente} onClick={onOcultarTrilha}>{trilha.oculta ? 'Mostrar trilha' : 'Ocultar trilha'}</button>
          <button type="button" className="pnl-btn-perigo" disabled={pendente} onClick={onExcluirTrilha}>Excluir trilha</button>
        </div>
      </div>

      <section className="pnl-card pnl-card-dados">
        <h2>Dados gerais</h2>
        <form onSubmit={onSalvarDados} className="pnl-form">
          <label>Nome
            <input name="nome" defaultValue={trilha.nome ?? ''} required minLength={3} />
          </label>
          <label>Descrição
            <textarea name="descricao" defaultValue={trilha.descricao ?? ''} rows={2} />
          </label>
          <div className="pnl-form-linha">
            <label>Horas estimadas
              <input name="horas" type="number" min="0" defaultValue={trilha.horas ?? ''} />
            </label>
            <label>Alunos (vitrine)
              <input name="alunos" type="number" min="0" defaultValue={trilha.alunos ?? ''} />
            </label>
            <label className="pnl-checkbox-linha">
              <input type="checkbox" name="principal" defaultChecked={trilha.principal ?? false} />
              Trilha principal
            </label>
            <label className="pnl-checkbox-linha">
              <input type="checkbox" name="emite_certificado" defaultChecked={trilha.emiteCertificado} />
              Emite certificado de trilha (cursos obrigatórios no verso, com a carga de cada um)
            </label>
          </div>
          <button type="submit" className="pnl-btn-primario" disabled={pendente}>{pendente ? 'Salvando...' : 'Salvar dados gerais'}</button>
        </form>
      </section>

      <section className="pnl-card">
        <h2>Etapas e cursos</h2>
        <div className="pnl-nova-linha">
          <input
            type="text"
            placeholder="Nome da nova etapa"
            value={novaEtapaNome}
            onChange={e => setNovaEtapaNome(e.target.value)}
          />
          <button type="button" className="pnl-btn-primario" disabled={pendente} onClick={onCriarEtapa}>{pendente ? 'Criando...' : '+ Etapa'}</button>
        </div>

        {etapas.length === 0 && <p className="pnl-vazio">Nenhuma etapa cadastrada ainda.</p>}

        <div className="pnl-modulos-lista">
          {etapas.map((e, i) => (
            <EtapaBloco
              key={e.id}
              etapa={e}
              trilhaId={trilha.id}
              indice={i}
              total={etapas.length}
              cursos={cursos}
              expandida={etapaExpandida === e.id}
              onToggle={() => setEtapaExpandida(etapaExpandida === e.id ? null : e.id)}
              onErro={toast.erro}
              onSucesso={toast.sucesso}
              onRefresh={refresh}
            />
          ))}
        </div>
      </section>
    </div>
  )
}

function EtapaBloco({ etapa, trilhaId, indice, total, cursos, expandida, onToggle, onErro, onSucesso, onRefresh }: {
  etapa: EtapaAdmin
  trilhaId: string
  indice: number
  total: number
  cursos: CursoPicker[]
  expandida: boolean
  onToggle: () => void
  onErro: (erro: string) => void
  onSucesso: (mensagem: string) => void
  onRefresh: () => void
}) {
  const [pendente, startTransition] = useTransition()
  const [editando, setEditando] = useState(false)

  function onSalvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    startTransition(async () => {
      const r = await atualizarEtapa(etapa.id, trilhaId, fd)
      if (!r.ok) onErro(r.erro)
      else { onSucesso('Etapa salva com sucesso'); setEditando(false); onRefresh() }
    })
  }

  function onMover(direcao: 'up' | 'down') {
    startTransition(async () => {
      const r = await moverEtapa(trilhaId, etapa.id, direcao)
      if (!r.ok) onErro(r.erro)
      else onRefresh()
    })
  }

  function onExcluir() {
    if (!confirm(`Excluir a etapa "${etapa.nome}"?`)) return
    startTransition(async () => {
      const r = await excluirEtapa(etapa.id, trilhaId)
      if (!r.ok) onErro(r.erro)
      else { onSucesso('Etapa excluída com sucesso'); onRefresh() }
    })
  }

  function onVincularCursos(cursoIds: string[]) {
    startTransition(async () => {
      for (const cursoId of cursoIds) {
        const r = await adicionarCursoNaEtapa(etapa.id, trilhaId, cursoId)
        if (!r.ok) { onErro(r.erro); return }
      }
      onSucesso(cursoIds.length === 1 ? 'Curso vinculado com sucesso' : `${cursoIds.length} cursos vinculados com sucesso`)
      onRefresh()
    })
  }

  function onRemoverCurso(cursoId: string) {
    startTransition(async () => {
      const r = await removerCursoDaEtapa(etapa.id, trilhaId, cursoId)
      if (!r.ok) onErro(r.erro)
      else { onSucesso('Curso removido com sucesso'); onRefresh() }
    })
  }

  function onMoverMissao(cursoId: string, direcao: 'up' | 'down') {
    startTransition(async () => {
      const r = await moverMissao(etapa.id, trilhaId, cursoId, direcao)
      if (!r.ok) onErro(r.erro)
      else onRefresh()
    })
  }

  return (
    <div className="pnl-modulo-bloco">
      <div className="pnl-modulo-cab">
        <button type="button" className="pnl-modulo-toggle" onClick={onToggle}>
          {expandida ? '▾' : '▸'} {etapa.nome}
        </button>
        <div className="pnl-modulo-acoes">
          <span className="pnl-modulo-contagem">{etapa.missoes.length} curso{etapa.missoes.length === 1 ? '' : 's'}</span>
          <button type="button" disabled={pendente || indice === 0} onClick={() => onMover('up')} title="Mover para cima"><IconeArrowUp size={13} /></button>
          <button type="button" disabled={pendente || indice === total - 1} onClick={() => onMover('down')} title="Mover para baixo"><IconeArrowDown size={13} /></button>
          <button type="button" onClick={() => setEditando(v => !v)} title="Editar"><IconePencil size={13} /></button>
          <button type="button" className="pnl-btn-perigo-sm" disabled={pendente} onClick={onExcluir} title="Excluir etapa"><IconeTrash size={13} /></button>
        </div>
      </div>

      {expandida && (
        <div className="pnl-modulo-corpo">
          {editando && (
            <form onSubmit={onSalvar} className="pnl-form">
              <label>Nome
                <input name="nome" defaultValue={etapa.nome} required />
              </label>
              <label>Descrição
                <textarea name="descricao" defaultValue={etapa.descricao ?? ''} rows={2} />
              </label>
              <div className="pnl-form-linha">
                <label>XP de conclusão
                  <input name="xp_conclusao" type="number" min="0" defaultValue={etapa.xpConclusao} />
                </label>
                <label>Insígnia
                  <input name="insignia" defaultValue={etapa.insignia ?? ''} />
                </label>
              </div>
              <button type="submit" className="pnl-btn-primario" disabled={pendente}>{pendente ? 'Salvando...' : 'Salvar etapa'}</button>
            </form>
          )}

          <div className="pnl-sublista">
            <h3>Cursos desta etapa</h3>
            {etapa.missoes.length === 0 && <p className="pnl-vazio-sm">Nenhum curso vinculado.</p>}
            <ul>
              {etapa.missoes.map((m, i) => (
                <li key={m.cursoId}>
                  <span>{m.curso.titulo}</span>
                  <button type="button" disabled={pendente || i === 0} onClick={() => onMoverMissao(m.cursoId, 'up')} title="Mover para cima"><IconeArrowUp size={13} /></button>
                  <button type="button" disabled={pendente || i === etapa.missoes.length - 1} onClick={() => onMoverMissao(m.cursoId, 'down')} title="Mover para baixo"><IconeArrowDown size={13} /></button>
                  <button type="button" className="pnl-btn-perigo-sm" disabled={pendente} onClick={() => onRemoverCurso(m.cursoId)}><IconeTrash size={13} /></button>
                </li>
              ))}
            </ul>
            <CursoPickerMultiplo cursos={cursos} pendente={pendente} onVincular={onVincularCursos} />
          </div>
        </div>
      )}
    </div>
  )
}

function normalizarBusca(texto: string): string {
  // remove acentos (marcas diacríticas combinantes, U+0300-U+036F, depois de normalize('NFD'))
  return Array.from(texto.toLowerCase().normalize('NFD'))
    .filter(ch => { const c = ch.codePointAt(0)!; return c < 0x0300 || c > 0x036f })
    .join('')
}

function CursoPickerMultiplo({ cursos, pendente, onVincular }: {
  cursos: CursoPicker[]
  pendente: boolean
  onVincular: (cursoIds: string[]) => void
}) {
  const [busca, setBusca] = useState('')
  const [selecionados, setSelecionados] = useState<Set<string>>(new Set())

  const buscaNormalizada = normalizarBusca(busca.trim())
  const filtrados = buscaNormalizada
    ? cursos.filter(c => normalizarBusca(c.titulo).includes(buscaNormalizada))
    : cursos

  function alternar(id: string) {
    setSelecionados(prev => {
      const novo = new Set(prev)
      if (novo.has(id)) novo.delete(id)
      else novo.add(id)
      return novo
    })
  }

  function vincular() {
    if (selecionados.size === 0) return
    onVincular([...selecionados])
    setSelecionados(new Set())
  }

  return (
    <div className="pnl-picker">
      {/* ⚠️ ESTA LINHA EXISTE POR CAUSA DE UMA CONFUSÃO REAL (11/08/2026).
          "Salvar dados gerais", lá em cima, grava nome/descrição/horas/alunos/
          principal — e NÃO toca no vínculo de curso, que é uma tabela separada
          (etapa_missoes) gravada por este botão. Quem marca os cursos aqui e vai
          salvar no botão de cima não recebe erro nenhum: o formulário salva o
          que é dele, com sucesso, e a seleção some na volta. Dizer isso na tela
          custa uma frase e economiza a suspeita de que o admin não grava. */}
      <p className="pnl-picker-dica">
        Marque os cursos e clique em <strong>Vincular selecionados</strong>, aqui embaixo.
        O botão <em>Salvar dados gerais</em> não altera esta lista.
      </p>
      <input
        type="text"
        className="pnl-picker-busca"
        placeholder="Buscar curso pelo título..."
        value={busca}
        onChange={e => setBusca(e.target.value)}
      />
      <div className="pnl-picker-lista">
        {cursos.length === 0 && <p className="pnl-vazio-sm">Não há cursos disponíveis pra vincular.</p>}
        {cursos.length > 0 && filtrados.length === 0 && <p className="pnl-vazio-sm">Nenhum curso encontrado pra "{busca}".</p>}
        {filtrados.map(c => (
          <label key={c.id} className="pnl-picker-item">
            <input type="checkbox" checked={selecionados.has(c.id)} onChange={() => alternar(c.id)} />
            <span className="pnl-picker-titulo">{c.titulo}</span>
            {c.outraTrilhaNome && <span className="pnl-picker-badge">também em: {c.outraTrilhaNome}</span>}
          </label>
        ))}
      </div>
      {/* Vira primário assim que existe seleção: com algo marcado, ESTE é o
          botão que conclui a ação, e ele não pode parecer o secundário da tela
          enquanto o "Salvar dados gerais" continua verde lá em cima. */}
      <button
        type="button"
        className={selecionados.size > 0 ? 'pnl-btn-primario' : 'pnl-btn-secundario'}
        disabled={pendente || selecionados.size === 0}
        onClick={vincular}
      >
        {pendente ? 'Vinculando...' : `Vincular selecionados${selecionados.size > 0 ? ` (${selecionados.size})` : ''}`}
      </button>
    </div>
  )
}
