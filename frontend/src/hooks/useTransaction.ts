'use client'
import { useState, useRef, useCallback } from 'react'
import { makeWalletClient, pollUntilDecided, type LeaderDraft } from '@/lib/contract'

export type TxPhase = 'idle' | 'wallet' | 'submitted' | 'consensus' | 'confirmed' | 'error'

interface TxState {
  phase: TxPhase
  hash: string | null
  liveStatus: string
  draft: LeaderDraft | null
  error: string | null
}

export function useTransaction(onSuccess?: () => void) {
  const [tx, setTx] = useState<TxState>({
    phase: 'idle', hash: null, liveStatus: '', draft: null, error: null,
  })
  const submitting = useRef(false)

  const execute = useCallback(async (
    action: (client: ReturnType<typeof makeWalletClient>) => Promise<any>,
    account: `0x${string}`,
  ) => {
    if (submitting.current) return
    submitting.current = true
    setTx({ phase: 'wallet', hash: null, liveStatus: '', draft: null, error: null })
    try {
      const client = makeWalletClient(account)
      const hash = await action(client) as `0x${string}`
      setTx((s) => ({ ...s, phase: 'submitted', hash }))
      setTx((s) => ({ ...s, phase: 'consensus' }))
      const result = await pollUntilDecided(client, hash, (status, draft) => {
        setTx((s) => ({ ...s, liveStatus: status, draft }))
      })
      if (['ACCEPTED', 'FINALIZED'].includes(result.status)) {
        setTx((s) => ({ ...s, phase: 'confirmed' }))
        onSuccess?.()
      } else if (result.status === 'UNDETERMINED') {
        setTx((s) => ({
          ...s, phase: 'error',
          error: 'Validators could not reach consensus. Try again.',
        }))
      } else {
        setTx((s) => ({
          ...s, phase: 'error',
          error: `Transaction ended with status: ${result.status}`,
        }))
      }
    } catch (e: any) {
      const msg = String(e?.message || e)
      let friendly = msg
      if (/user rejected|rejected the request/i.test(msg))
        friendly = 'You cancelled the signature'
      else if (/LackOfFundForMaxFee/i.test(msg))
        friendly = 'Wallet below the fee reserve. Top up at the faucet.'
      else if (/rate limit|429/i.test(msg))
        friendly = 'Network rate-limited. Wait a moment and try again.'
      setTx((s) => ({ ...s, phase: 'error', error: friendly }))
    } finally {
      submitting.current = false
    }
  }, [onSuccess])

  const reset = useCallback(() => {
    setTx({ phase: 'idle', hash: null, liveStatus: '', draft: null, error: null })
    submitting.current = false
  }, [])

  return { ...tx, execute, reset }
}
