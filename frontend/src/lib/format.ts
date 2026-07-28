export function toAtto(s: string): bigint {
  const m = s.trim().match(/^(\d+)(?:\.(\d{0,18}))?$/)
  if (!m) return 0n
  return BigInt(m[1]) * 10n ** 18n + BigInt((m[2] ?? '').padEnd(18, '0') || '0')
}

export function fromAtto(v: string | bigint, maxFrac = 4): string {
  const n = typeof v === 'bigint' ? v : BigInt(v || '0')
  const whole = n / 10n ** 18n
  const frac = (n % 10n ** 18n).toString().padStart(18, '0').slice(0, maxFrac).replace(/0+$/, '')
  return frac ? `${whole}.${frac}` : whole.toString()
}

export const shortAddr = (a: string) =>
  a.length > 10 ? `${a.slice(0, 6)}...${a.slice(-4)}` : a

export const copyToClipboard = async (text: string) => {
  try { await navigator.clipboard.writeText(text); return true }
  catch { return false }
}
