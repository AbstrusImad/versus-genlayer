'use client'
import { useState, useCallback, useEffect, useRef } from 'react'
import { useWallet } from '@/hooks/useWallet'
import { useContractData } from '@/hooks/useContractData'
import { useTransaction } from '@/hooks/useTransaction'
import {
  sendCreateDuel, sendJoinDuel, sendJudgeDuel, sendCancelDuel,
  fetchDuel, EXPLORER, CONTRACT_ADDRESS, DEPLOY_TX, NETWORK_NAME,
  type Duel, type LeaderDraft,
} from '@/lib/contract'
import { toAtto, fromAtto, shortAddr, copyToClipboard } from '@/lib/format'
import {
  Swords, Copy, ExternalLink, X, Plus, Zap, Trophy,
  Clock, AlertTriangle, Check, ChevronRight, Wallet,
} from 'lucide-react'

/* ==================== TOAST SYSTEM ==================== */
interface Toast { id: number; type: string; title: string; message: string }
let toastId = 0

function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([])
  const add = useCallback((type: string, title: string, message: string) => {
    const id = ++toastId
    setToasts((t) => [...t, { id, type, title, message }])
    if (type !== 'error') setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 8000)
  }, [])
  const remove = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])
  return { toasts, add, remove }
}

/* ==================== MAIN PAGE ==================== */
export default function Home() {
  const wallet = useWallet()
  const { toasts, add: addToast, remove: removeToast } = useToasts()
  const [txInProgress, setTxInProgress] = useState(false)
  const { duels, stats, loading, error, refresh } = useContractData(txInProgress)

  const [showCreate, setShowCreate] = useState(false)
  const [selectedDuel, setSelectedDuel] = useState<Duel | null>(null)
  const [showJoin, setShowJoin] = useState(false)
  const [showConfirm, setShowConfirm] = useState<{ action: string; onConfirm: () => void } | null>(null)
  const [consensusStatus, setConsensusStatus] = useState('')
  const [consensusDraft, setConsensusDraft] = useState<LeaderDraft | null>(null)
  const [copied, setCopied] = useState('')

  const onTxSuccess = useCallback(() => {
    setTxInProgress(false)
    refresh()
  }, [refresh])

  const tx = useTransaction(onTxSuccess)

  useEffect(() => {
    if (tx.phase === 'wallet') addToast('loading', 'Wallet', 'Confirm in your wallet...')
    else if (tx.phase === 'submitted') addToast('loading', 'Submitted', `TX: ${shortAddr(tx.hash || '')}`)
    else if (tx.phase === 'confirmed') {
      addToast('success', 'Confirmed', 'Transaction accepted by consensus')
      setConsensusStatus('')
      setConsensusDraft(null)
    } else if (tx.phase === 'error' && tx.error) {
      addToast('error', 'Error', tx.error)
    }
  }, [tx.phase, tx.error])

  useEffect(() => {
    if (tx.phase === 'consensus' && tx.liveStatus) setConsensusStatus(tx.liveStatus)
    if (tx.draft) setConsensusDraft(tx.draft)
  }, [tx.liveStatus, tx.draft, tx.phase])

  const handleCreate = useCallback(async (task: string, prompt: string, stake: string) => {
    if (!wallet.address) return
    setTxInProgress(true)
    const deadline = Math.floor(Date.now() / 1000) + 86400
    const stakeAtto = toAtto(stake)
    await tx.execute(
      (c) => sendCreateDuel(c, task, prompt, deadline, stakeAtto),
      wallet.address as `0x${string}`
    )
  }, [wallet.address, tx])

  const handleJoin = useCallback(async (duelId: string, prompt: string, stake: string) => {
    if (!wallet.address) return
    setTxInProgress(true)
    const stakeAtto = toAtto(stake)
    await tx.execute(
      (c) => sendJoinDuel(c, duelId, prompt, stakeAtto),
      wallet.address as `0x${string}`
    )
  }, [wallet.address, tx])

  const handleJudge = useCallback(async (duelId: string) => {
    if (!wallet.address) return
    setTxInProgress(true)
    await tx.execute(
      (c) => sendJudgeDuel(c, duelId),
      wallet.address as `0x${string}`
    )
  }, [wallet.address, tx])

  const handleCancel = useCallback(async (duelId: string) => {
    if (!wallet.address) return
    setTxInProgress(true)
    await tx.execute(
      (c) => sendCancelDuel(c, duelId),
      wallet.address as `0x${string}`
    )
  }, [wallet.address, tx])

  const handleCopy = async (text: string, label: string) => {
    const ok = await copyToClipboard(text)
    if (ok) { setCopied(label); setTimeout(() => setCopied(''), 2000) }
  }

  const openDuelDetail = async (duel: Duel) => {
    try {
      const full = await fetchDuel(duel.id)
      setSelectedDuel(full)
    } catch {
      setSelectedDuel(duel)
    }
  }

  return (
    <main>
      {/* FLOATING ISLAND HEADER */}
      <header className="floating-island">
        <span className="logo">Versus</span>
        <span className="divider" />
        <span className="network-dot" />
        <span className="network-label">{NETWORK_NAME}</span>
        <span className="divider" />
        {wallet.connected ? (
          <button
            className="wallet-chip connected"
            onClick={() => wallet.disconnect()}
            title={`${wallet.address} - Click to disconnect`}
          >
            {shortAddr(wallet.address || '')}
          </button>
        ) : (
          <button
            className="wallet-chip"
            onClick={wallet.connect}
            disabled={wallet.connecting}
          >
            {wallet.connecting ? 'Connecting...' : 'Connect'}
          </button>
        )}
      </header>

      {/* HERO SECTION */}
      <section className="hero">
        <h1>
          Prompt<br /><span className="accent">Versus</span>
        </h1>
        <p className="subtitle">
          Stake GEN on your prompting skill. Two competitors, one task, AI consensus decides.
        </p>
        <div className="cta-group">
          {wallet.connected ? (
            <button className="btn-primary" onClick={() => setShowCreate(true)}>
              <Plus size={16} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />
              Create Duel
            </button>
          ) : (
            <button className="btn-primary" onClick={wallet.connect}>
              <Wallet size={16} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />
              Connect Wallet
            </button>
          )}
        </div>
        {stats && (
          <div style={{ marginTop: 48, display: 'flex', gap: 40, justifyContent: 'center' }}>
            <div className="stat-block">
              <div className="value">{stats.total_duels}</div>
              <div className="label">Duels</div>
            </div>
            <div className="stat-block">
              <div className="value">{stats.total_active}</div>
              <div className="label">Active</div>
            </div>
            <div className="stat-block">
              <div className="value">{stats.total_judged}</div>
              <div className="label">Judged</div>
            </div>
          </div>
        )}
      </section>

      {/* CONSENSUS STAGE (shown during tx) */}
      {tx.phase === 'consensus' && (
        <section className="container" style={{ paddingTop: 20, paddingBottom: 20 }}>
          <div className="consensus-stage">
            <div className="stage-label">
              <Zap size={16} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />
              Validators Deliberating
            </div>
            <div className="stage-detail">
              Status: {consensusStatus || 'PENDING'}
            </div>
            {consensusDraft && (
              <div style={{ marginTop: 12, padding: '12px 16px', border: '2px solid var(--border)', textAlign: 'left' }}>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>
                  Leader Draft (preview)
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem' }}>
                  Winner: {consensusDraft.winner}
                </div>
                {consensusDraft.note && (
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-2)', marginTop: 4 }}>
                    {consensusDraft.note}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* DUELS LIST */}
      <section className="container" style={{ paddingTop: 40, paddingBottom: 40 }}>
        <h2 className="section-title">Arena</h2>
        {loading ? (
          <div style={{ display: 'grid', gap: 16 }}>
            {[0, 1, 2].map((i) => <div key={i} className="skeleton skeleton-card" />)}
          </div>
        ) : error ? (
          <div className="error-state">
            <div className="title">Could not reach the contract</div>
            <div className="message">{error}</div>
            <button className="btn-secondary" onClick={refresh}>Retry</button>
          </div>
        ) : duels.length === 0 ? (
          <div className="empty-state">
            <Swords size={80} strokeWidth={1.5} />
            <div className="title">No Duels Yet</div>
            <div className="desc">
              Be the first to create a prompt engineering challenge. Stake GEN and see who can craft the best AI output.
            </div>
            {wallet.connected && (
              <button className="btn-primary" onClick={() => setShowCreate(true)}>
                Create First Duel
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 16 }}>
            {duels.map((d) => (
              <div key={d.id} className="duel-card" onClick={() => openDuelDetail(d)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <div className="task">{d.task}</div>
                  <span className={`chip chip-${d.status.toLowerCase()}`}>
                    {d.status}
                  </span>
                </div>
                <div className="meta">
                  <span>ID: {d.id}</span>
                  <span>Stake: {fromAtto(d.stake_atto)} GEN</span>
                  <span>Creator: {shortAddr(d.creator)}</span>
                  {d.challenger && <span>Challenger: {shortAddr(d.challenger)}</span>}
                  {d.winner && d.winner !== 'DRAW' && <span>Winner: {shortAddr(d.winner)}</span>}
                  {d.winner === 'DRAW' && <span>Result: Draw</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* DUEL DETAIL MODAL */}
      {selectedDuel && (
        <div className="modal-overlay" onClick={() => setSelectedDuel(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 640 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h2 style={{ marginBottom: 0 }}>{selectedDuel.id}</h2>
              <button onClick={() => setSelectedDuel(null)} style={{ background: 'none', color: 'var(--text-3)' }}>
                <X size={20} />
              </button>
            </div>

            <span className={`chip chip-${selectedDuel.status.toLowerCase()}`} style={{ marginBottom: 16, display: 'inline-block' }}>
              {selectedDuel.status}
            </span>

            <div style={{ marginTop: 16 }}>
              <label>Task</label>
              <div className="prompt-box" style={{ marginTop: 4 }}>{selectedDuel.task}</div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 16 }}>
              <div>
                <label>Prompt A (Creator)</label>
                <div className="prompt-box" style={{ marginTop: 4, fontSize: '0.8rem' }}>
                  {selectedDuel.prompt_a || 'Not yet submitted'}
                </div>
                <div className="addr" style={{ marginTop: 4 }}>{shortAddr(selectedDuel.creator)}</div>
              </div>
              <div>
                <label>Prompt B (Challenger)</label>
                <div className="prompt-box" style={{ marginTop: 4, fontSize: '0.8rem' }}>
                  {selectedDuel.prompt_b || 'Waiting for challenger...'}
                </div>
                {selectedDuel.challenger && (
                  <div className="addr" style={{ marginTop: 4 }}>{shortAddr(selectedDuel.challenger)}</div>
                )}
              </div>
            </div>

            <div className="meta" style={{ marginTop: 16, gap: 20 }}>
              <span>Stake: {fromAtto(selectedDuel.stake_atto)} GEN</span>
              <span>Pot: {fromAtto(BigInt(selectedDuel.stake_atto) * 2n)} GEN</span>
              <span>Deadline: {new Date(parseInt(selectedDuel.deadline) * 1000).toLocaleDateString()}</span>
            </div>

            {/* VERDICT */}
            {selectedDuel.status === 'JUDGED' && (
              <div className="verdict-display">
                <div className="winner-label">
                  <Trophy size={20} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 8 }} />
                  {selectedDuel.winner === 'DRAW' ? 'Draw' : `Winner: ${shortAddr(selectedDuel.winner)}`}
                </div>
                <div className="scores">
                  <div className="score-item">
                    <div className="score-value">{selectedDuel.winner_score}</div>
                    <div className="score-label">Winner Score</div>
                  </div>
                  <div className="score-item">
                    <div className="score-value">{selectedDuel.loser_score}</div>
                    <div className="score-label">Loser Score</div>
                  </div>
                </div>
                {selectedDuel.verdict && <div className="note">{selectedDuel.verdict}</div>}
              </div>
            )}

            {/* ACTIONS */}
            <div className="actions" style={{ marginTop: 24 }}>
              {selectedDuel.status === 'OPEN' && wallet.connected &&
                wallet.address?.toLowerCase() !== selectedDuel.creator.toLowerCase() && (
                  <button className="btn-primary" onClick={() => { setSelectedDuel(null); setShowJoin(true) }}>
                    Challenge
                  </button>
                )}
              {selectedDuel.status === 'OPEN' && wallet.connected &&
                wallet.address?.toLowerCase() === selectedDuel.creator.toLowerCase() && (
                  <button
                    className="btn-danger"
                    onClick={() => {
                      setShowConfirm({
                        action: 'cancel this duel? Your stake will be refunded.',
                        onConfirm: () => { setShowConfirm(null); handleCancel(selectedDuel.id) }
                      })
                    }}
                  >
                    Cancel Duel
                  </button>
                )}
              {selectedDuel.status === 'JOINED' && wallet.connected && (
                <button
                  className="btn-primary"
                  onClick={() => {
                    setShowConfirm({
                      action: 'submit this duel for AI judgment? Validators will evaluate both prompts.',
                      onConfirm: () => { setShowConfirm(null); handleJudge(selectedDuel.id) }
                    })
                  }}
                >
                  <Zap size={14} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
                  Judge Duel
                </button>
              )}
              <button
                className="btn-secondary"
                onClick={() => handleCopy(selectedDuel.id, 'duel')}
              >
                <Copy size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
                {copied === 'duel' ? 'Copied' : 'Copy ID'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE MODAL */}
      {showCreate && (
        <CreateDuelModal
          onClose={() => setShowCreate(false)}
          onSubmit={handleCreate}
          txPhase={tx.phase}
        />
      )}

      {/* JOIN MODAL */}
      {showJoin && selectedDuel && (
        <JoinDuelModal
          duel={selectedDuel}
          onClose={() => setShowJoin(false)}
          onSubmit={handleJoin}
          txPhase={tx.phase}
        />
      )}

      {/* CONFIRM DIALOG */}
      {showConfirm && (
        <div className="confirm-overlay" onClick={() => setShowConfirm(null)}>
          <div className="confirm-box" onClick={(e) => e.stopPropagation()}>
            <h3>
              <AlertTriangle size={16} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />
              Confirm
            </h3>
            <p>This submits a transaction on {NETWORK_NAME}. Are you sure you want to {showConfirm.action}</p>
            <div className="actions">
              <button className="btn-danger" onClick={showConfirm.onConfirm}>Confirm</button>
              <button className="btn-secondary" onClick={() => setShowConfirm(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* TOASTS */}
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            <div className="toast-icon">
              {t.type === 'success' && <Check size={18} color="var(--success)" />}
              {t.type === 'error' && <AlertTriangle size={18} color="var(--danger)" />}
              {t.type === 'loading' && <Clock size={18} color="var(--warning)" />}
              {t.type === 'info' && <ChevronRight size={18} color="var(--text-2)" />}
            </div>
            <div className="toast-body">
              <div className="title">{t.title}</div>
              <div className="message">{t.message}</div>
            </div>
            <button className="toast-close" onClick={() => removeToast(t.id)}>
              <X size={14} />
            </button>
          </div>
        ))}
      </div>

      {/* CLOSING PANEL */}
      <footer className="closing-panel">
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <h2 className="section-title">Network</h2>
        </div>
        <div className="stats-grid" style={{ marginBottom: 40 }}>
          <div className="stat-block">
            <div className="value">{stats?.total_duels ?? '-'}</div>
            <div className="label">Total Duels</div>
          </div>
          <div className="stat-block">
            <div className="value">{stats?.total_judged ?? '-'}</div>
            <div className="label">Judged</div>
          </div>
          <div className="stat-block">
            <div className="value">{stats?.total_cancelled ?? '-'}</div>
            <div className="label">Cancelled</div>
          </div>
          <div className="stat-block">
            <div className="value">{stats?.total_active ?? '-'}</div>
            <div className="label">Active</div>
          </div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ display: 'flex', gap: 24, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 16 }}>
            <a href={`${EXPLORER}/address/${CONTRACT_ADDRESS}`} target="_blank" rel="noopener noreferrer" className="addr" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              Contract: {shortAddr(CONTRACT_ADDRESS)} <ExternalLink size={12} />
            </a>
            <a href={`${EXPLORER}/tx/${DEPLOY_TX}`} target="_blank" rel="noopener noreferrer" className="addr" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              Deploy TX: {shortAddr(DEPLOY_TX)} <ExternalLink size={12} />
            </a>
          </div>
          <div className="addr" style={{ color: 'var(--text-3)', fontSize: '0.65rem' }}>
            Built on GenLayer {NETWORK_NAME}. Testnet only. Funds are not real.
          </div>
        </div>
      </footer>
    </main>
  )
}

/* ==================== CREATE DUEL MODAL ==================== */
function CreateDuelModal({
  onClose, onSubmit, txPhase,
}: {
  onClose: () => void
  onSubmit: (task: string, prompt: string, stake: string) => void
  txPhase: string
}) {
  const [task, setTask] = useState('')
  const [prompt, setPrompt] = useState('')
  const [stake, setStake] = useState('1')
  const valid = task.trim().length >= 10 && prompt.trim().length >= 10 && parseFloat(stake) > 0

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h2>Create Duel</h2>
          <button onClick={onClose} style={{ background: 'none', color: 'var(--text-3)' }}>
            <X size={20} />
          </button>
        </div>

        <label>
          Task Description
          <span style={{ float: 'right', color: 'var(--text-3)' }}>{task.length}/300</span>
        </label>
        <input
          value={task}
          onChange={(e) => setTask(e.target.value.slice(0, 300))}
          placeholder="What should both prompts accomplish?"
          disabled={txPhase !== 'idle'}
        />

        <label>
          Your Prompt
          <span style={{ float: 'right', color: 'var(--text-3)' }}>{prompt.length}/1000</span>
        </label>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value.slice(0, 1000))}
          placeholder="Write your best prompt for this task..."
          disabled={txPhase !== 'idle'}
          rows={4}
        />

        <label>Stake (GEN)</label>
        <input
          type="number"
          value={stake}
          onChange={(e) => setStake(e.target.value)}
          placeholder="1"
          min="0.001"
          step="0.1"
          disabled={txPhase !== 'idle'}
        />

        <div style={{ marginTop: 12, padding: '10px 14px', border: '2px solid var(--border)', fontSize: '0.8rem', color: 'var(--text-3)' }}>
          The challenger must match this stake exactly. The winner takes the entire pot.
        </div>

        <div className="actions">
          <button
            className="btn-primary"
            disabled={!valid || txPhase !== 'idle'}
            onClick={() => onSubmit(task, prompt, stake)}
          >
            {txPhase === 'idle' ? 'Create Duel' : 'Processing...'}
          </button>
          <button className="btn-secondary" onClick={onClose} disabled={txPhase !== 'idle'}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

/* ==================== JOIN DUEL MODAL ==================== */
function JoinDuelModal({
  duel, onClose, onSubmit, txPhase,
}: {
  duel: Duel
  onClose: () => void
  onSubmit: (duelId: string, prompt: string, stake: string) => void
  txPhase: string
}) {
  const [prompt, setPrompt] = useState('')
  const stakeStr = fromAtto(duel.stake_atto)
  const valid = prompt.trim().length >= 10

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h2>Challenge {duel.id}</h2>
          <button onClick={onClose} style={{ background: 'none', color: 'var(--text-3)' }}>
            <X size={20} />
          </button>
        </div>

        <div style={{ marginBottom: 16, padding: '12px 16px', border: '2px solid var(--border)' }}>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--text-3)', textTransform: 'uppercase', marginBottom: 4 }}>
            Task
          </div>
          <div style={{ fontSize: '0.95rem' }}>{duel.task}</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--text-3)', marginTop: 8 }}>
            Required stake: {stakeStr} GEN
          </div>
        </div>

        <label>
          Your Prompt
          <span style={{ float: 'right', color: 'var(--text-3)' }}>{prompt.length}/1000</span>
        </label>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value.slice(0, 1000))}
          placeholder="Write a better prompt for the same task..."
          disabled={txPhase !== 'idle'}
          rows={4}
        />

        <div className="actions">
          <button
            className="btn-primary"
            disabled={!valid || txPhase !== 'idle'}
            onClick={() => onSubmit(duel.id, prompt, stakeStr)}
          >
            {txPhase === 'idle' ? `Challenge (${stakeStr} GEN)` : 'Processing...'}
          </button>
          <button className="btn-secondary" onClick={onClose} disabled={txPhase !== 'idle'}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}
