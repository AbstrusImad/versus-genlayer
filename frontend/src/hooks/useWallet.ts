'use client'
import { useState, useEffect, useCallback, useRef } from 'react'
import { CHAIN_PARAMS } from '@/lib/contract'

interface WalletState {
  address: string | null
  connected: boolean
  connecting: boolean
  chainId: number | null
}

export function useWallet() {
  const [state, setState] = useState<WalletState>({
    address: null, connected: false, connecting: false, chainId: null,
  })
  const alive = useRef(true)

  useEffect(() => () => { alive.current = false }, [])

  const getProvider = useCallback(() => {
    if (typeof window === 'undefined') return null
    return (window as any).ethereum ?? null
  }, [])

  const connect = useCallback(async () => {
    const provider = getProvider()
    if (!provider) return
    setState((s) => ({ ...s, connecting: true }))
    try {
      const accounts: string[] = await provider.request({ method: 'eth_requestAccounts' })
      try {
        await provider.request({
          method: 'wallet_addEthereumChain',
          params: [CHAIN_PARAMS],
        })
      } catch { /* user may already have it */ }
      try {
        await provider.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: CHAIN_PARAMS.chainId }],
        })
      } catch { /* may already be on it */ }
      if (alive.current) {
        setState({
          address: accounts[0], connected: true, connecting: false,
          chainId: parseInt(CHAIN_PARAMS.chainId, 16),
        })
      }
    } catch (e: any) {
      if (alive.current) {
        setState((s) => ({ ...s, connecting: false }))
      }
    }
  }, [getProvider])

  const disconnect = useCallback(() => {
    setState({ address: null, connected: false, connecting: false, chainId: null })
  }, [])

  useEffect(() => {
    const provider = getProvider()
    if (!provider) return
    const onAccounts = (accounts: string[]) => {
      if (!alive.current) return
      if (accounts.length === 0) disconnect()
      else setState((s) => ({ ...s, address: accounts[0] }))
    }
    const onChain = (chainId: string) => {
      if (!alive.current) return
      setState((s) => ({ ...s, chainId: parseInt(chainId, 16) }))
    }
    provider.on('accountsChanged', onAccounts)
    provider.on('chainChanged', onChain)
    return () => {
      provider.removeListener('accountsChanged', onAccounts)
      provider.removeListener('chainChanged', onChain)
    }
  }, [getProvider, disconnect])

  return { ...state, connect, disconnect, getProvider }
}
