import { createClient } from 'genlayer-js'

export const CONTRACT_ADDRESS = '0xDF496cc675A3EE0b150cea828Ce5728dcF3b616E' as const
export const DEPLOY_TX = '0x92a689dd9bc03f2f000114d69053c0eecd2231f8ea8223353dd8059388bc85d2' as const
export const NETWORK_NAME = 'StudioNet'
export const CHAIN_ID = 61999
export const RPC_URL = 'https://studio.genlayer.com/api'
export const EXPLORER = 'https://genlayer-explorer.vercel.app'

export const CHAIN_PARAMS = {
  chainId: '0xF22F',
  chainName: 'GenLayer StudioNet',
  nativeCurrency: { name: 'GEN', symbol: 'GEN', decimals: 18 },
  rpcUrls: [RPC_URL],
  blockExplorerUrls: [EXPLORER],
}

const chain: any = {
  id: CHAIN_ID,
  name: 'GenLayer StudioNet',
  nativeCurrency: { name: 'GEN', symbol: 'GEN', decimals: 18 },
  rpcUrls: { default: { http: [RPC_URL] } },
}

export const readClient = createClient({ chain })

export const makeWalletClient = (account: `0x${string}`) =>
  createClient({ chain, account })

export async function withRetry<T>(fn: () => Promise<T>, tries = 4): Promise<T> {
  let last: unknown
  for (let i = 0; i < tries; i++) {
    try { return await fn() }
    catch (e) {
      last = e
      if (!/rate limit|429|timeout|network|fetch/i.test(String(e))) throw e
      await new Promise((r) => setTimeout(r, 2500 * 2 ** i))
    }
  }
  throw last
}

export interface Duel {
  id: string
  task: string
  prompt_a?: string
  prompt_b?: string
  creator: string
  challenger: string
  stake_atto: string
  status: string
  winner: string
  winner_score: number
  loser_score: number
  verdict: string
  deadline: string
  created_at: string
}

export interface Stats {
  total_duels: number
  total_judged: number
  total_cancelled: number
  total_active: number
}

export const fetchPage = (start = 0): Promise<Duel[]> =>
  withRetry(() =>
    readClient.readContract({
      address: CONTRACT_ADDRESS,
      functionName: 'get_duels',
      args: [start],
    }).then((r) => r as unknown as Duel[])
  )

export const fetchDuel = (id: string): Promise<Duel> =>
  withRetry(() =>
    readClient.readContract({
      address: CONTRACT_ADDRESS,
      functionName: 'get_duel',
      args: [id],
    }).then((r) => r as unknown as Duel)
  )

export const fetchStats = (): Promise<Stats> =>
  withRetry(() =>
    readClient.readContract({
      address: CONTRACT_ADDRESS,
      functionName: 'get_stats',
      args: [],
    }).then((r) => r as unknown as Stats)
  )

export const sendCreateDuel = (
  client: ReturnType<typeof makeWalletClient>,
  task: string, prompt: string, deadline: number, stakeAtto: bigint
) =>
  client.writeContract({
    address: CONTRACT_ADDRESS,
    functionName: 'create_duel',
    args: [task, prompt, deadline, Number(stakeAtto)],
    value: 0n,
  })

export const sendJoinDuel = (
  client: ReturnType<typeof makeWalletClient>,
  duelId: string, prompt: string, stakeAtto: bigint
) =>
  client.writeContract({
    address: CONTRACT_ADDRESS,
    functionName: 'join_duel',
    args: [duelId, prompt, Number(stakeAtto)],
    value: 0n,
  })

export const sendJudgeDuel = (
  client: ReturnType<typeof makeWalletClient>,
  duelId: string
) =>
  client.writeContract({
    address: CONTRACT_ADDRESS,
    functionName: 'judge_duel',
    args: [duelId],
    value: 0n,
  })

export const sendCancelDuel = (
  client: ReturnType<typeof makeWalletClient>,
  duelId: string
) =>
  client.writeContract({
    address: CONTRACT_ADDRESS,
    functionName: 'cancel_duel',
    args: [duelId],
    value: 0n,
  })

export interface LeaderDraft {
  winner: string
  score_a?: number
  score_b?: number
  note?: string
}

const STATUS_NAME: Record<string, string> = {
  '1': 'PENDING', '2': 'PROPOSING', '3': 'COMMITTING', '4': 'REVEALING',
  '5': 'ACCEPTED', '6': 'UNDETERMINED', '7': 'FINALIZED', '8': 'CANCELED',
  '12': 'VALIDATORS_TIMEOUT', '13': 'LEADER_TIMEOUT',
}

export const statusName = (s: unknown) => STATUS_NAME[String(s)] ?? String(s).toUpperCase()

const TERMINAL = new Set(['ACCEPTED', 'FINALIZED', 'UNDETERMINED', 'CANCELED'])

function pick(obj: unknown, key: string): unknown {
  if (obj instanceof Map) return obj.get(key)
  if (obj && typeof obj === 'object') return (obj as Record<string, unknown>)[key]
  return undefined
}

export function extractLeaderDraft(tx: unknown): LeaderDraft | null {
  try {
    const receipts = pick(pick(tx, 'consensus_data'), 'leader_receipt')
    const arr = Array.isArray(receipts) ? receipts : receipts ? [receipts] : []
    for (const first of arr) {
      const b64 = pick(pick(first, 'eq_outputs'), '0')
      if (typeof b64 !== 'string' || b64.length === 0) continue
      const text = atob(b64)
      for (let i = text.length - 1; i >= 0; i--) {
        if (text[i] !== '{') continue
        try {
          const obj = JSON.parse(text.slice(i))
          if (obj && typeof obj === 'object' && 'winner' in obj) return obj as LeaderDraft
        } catch { /* keep scanning */ }
      }
    }
    return null
  } catch { return null }
}

export async function pollUntilDecided(
  client: ReturnType<typeof makeWalletClient>,
  hash: `0x${string}`,
  onUpdate?: (status: string, draft: LeaderDraft | null) => void,
): Promise<{ status: string; draft: LeaderDraft | null }> {
  let draft: LeaderDraft | null = null
  for (let i = 0; i < 150; i++) {
    const tx = await (client as any).getTransaction({ hash } as any).catch(() => null)
    const status = statusName(tx ? (tx as { status?: unknown }).status : 'PENDING')
    draft = (tx && extractLeaderDraft(tx)) ?? draft
    onUpdate?.(status, draft)
    if (TERMINAL.has(status)) return { status, draft }
    await new Promise((r) => setTimeout(r, 8000))
  }
  return { status: 'TIMEOUT', draft }
}
