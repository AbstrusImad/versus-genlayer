'use client'
import { useState, useEffect, useRef, useCallback } from 'react'
import { fetchPage, fetchStats, type Duel, type Stats } from '@/lib/contract'

const POLL_INTERVAL = 90000

export function useContractData(txInProgress: boolean) {
  const [duels, setDuels] = useState<Duel[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const alive = useRef(true)
  const timerRef = useRef<ReturnType<typeof setInterval>>()

  useEffect(() => () => { alive.current = false }, [])

  const refresh = useCallback(async () => {
    if (txInProgress) return
    try {
      const [d, s] = await Promise.all([fetchPage(0), fetchStats()])
      if (alive.current) {
        setDuels(d)
        setStats(s)
        setError(null)
      }
    } catch (e: any) {
      if (alive.current) setError(e?.message || 'Failed to fetch data')
    } finally {
      if (alive.current) setLoading(false)
    }
  }, [txInProgress])

  useEffect(() => {
    refresh()
    timerRef.current = setInterval(refresh, POLL_INTERVAL)
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [refresh])

  return { duels, stats, loading, error, refresh }
}
