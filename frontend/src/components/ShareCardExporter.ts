import type { ComboLeg } from '../types'

export function downloadComboStrategyCardPng(params: {
  title: string
  thesis: string
  legs: ComboLeg[]
  sharpe?: number
  netBeta?: number
  fundingApr?: number
  nakedCrashPct?: number
  hedgedCrashPct?: number
}) {
  const canvas = document.createElement('canvas')
  canvas.width = 1200
  canvas.height = 675
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, 1200, 675)
  grad.addColorStop(0, '#090D16')
  grad.addColorStop(0.6, '#0F172A')
  grad.addColorStop(1, '#16243D')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 1200, 675)

  // Border
  ctx.strokeStyle = '#243452'
  ctx.lineWidth = 3
  ctx.strokeRect(18, 18, 1164, 639)

  // Kicker
  ctx.fillStyle = '#F59E0B'
  ctx.fillRect(56, 54, 12, 12)
  ctx.fillStyle = '#94A3B8'
  ctx.font = '700 15px -apple-system, BlinkMacSystemFont, Inter, sans-serif'
  ctx.fillText('OPENHEDGE · ONE-PERSON AI MULTI-POD HEDGE FUND', 78, 65)

  // Title
  ctx.fillStyle = '#F8FAFC'
  ctx.font = '800 40px -apple-system, BlinkMacSystemFont, Inter, sans-serif'
  ctx.fillText(params.title.slice(0, 44), 56, 132)

  // Thesis
  ctx.fillStyle = '#CBD5E1'
  ctx.font = '400 19px -apple-system, BlinkMacSystemFont, Inter, sans-serif'
  ctx.fillText(params.thesis.slice(0, 92) + (params.thesis.length > 92 ? '...' : ''), 56, 174)

  // Legs Grid
  params.legs.slice(0, 5).forEach((l, idx) => {
    const col = idx % 2
    const row = Math.floor(idx / 2)
    const x = 56 + col * 550
    const y = 216 + row * 72
    const isLong = l.side === 'LONG'

    ctx.fillStyle = isLong ? 'rgba(16, 185, 129, 0.14)' : 'rgba(244, 63, 94, 0.14)'
    ctx.strokeStyle = isLong ? '#10B981' : '#F43F5E'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.roundRect(x, y, 526, 56, 10)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = isLong ? '#34D399' : '#FB7185'
    ctx.font = '700 20px ui-monospace, SFMono-Regular, Menlo, monospace'
    ctx.fillText(`${isLong ? 'LONG ' : 'SHORT'} ${Math.round(l.weight * 100)}%  ${l.symbol} (${l.leverage || 2}x)`, x + 18, y + 35)
  })

  // Crash Protection Comparison Strip
  ctx.fillStyle = '#111A2E'
  ctx.strokeStyle = '#293B5C'
  ctx.beginPath()
  ctx.roundRect(56, 456, 1088, 120, 14)
  ctx.fill()
  ctx.stroke()

  ctx.fillStyle = '#94A3B8'
  ctx.font = '600 15px ui-monospace, SFMono-Regular, monospace'
  ctx.fillText('NET PORTFOLIO BETA', 88, 492)
  ctx.fillText('SHARPE / CARRY APR', 360, 492)
  ctx.fillText('NAKED RETAIL CRASH', 660, 492)
  ctx.fillText('OPENHEDGE SHIELDED', 910, 492)

  ctx.font = '800 30px ui-monospace, SFMono-Regular, monospace'
  ctx.fillStyle = '#60A5FA'
  ctx.fillText(`${(params.netBeta ?? 0).toFixed(2)}x`, 88, 540)

  ctx.fillStyle = '#F8FAFC'
  ctx.fillText(`${(params.sharpe ?? 1.9).toFixed(2)} / ${(params.fundingApr ?? 0) >= 0 ? '+' : ''}${(params.fundingApr ?? 0).toFixed(1)}%`, 360, 540)

  ctx.fillStyle = '#FB7185'
  ctx.fillText(`${(params.nakedCrashPct ?? -15.8).toFixed(1)}%`, 660, 540)

  ctx.fillStyle = '#34D399'
  ctx.fillText(`${(params.hedgedCrashPct ?? -2.1) >= 0 ? '+' : ''}${(params.hedgedCrashPct ?? -2.1).toFixed(1)}%`, 910, 540)

  // Footer
  ctx.fillStyle = '#64748B'
  ctx.font = '600 15px -apple-system, BlinkMacSystemFont, sans-serif'
  ctx.fillText('github.com/vito1820/OpenHedge  ·  24/7 Equity & Crypto Perps · Polymarket · Internal Dark-Pool Crossing', 56, 622)

  const link = document.createElement('a')
  link.download = `openhedge-${params.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28)}.png`
  link.href = canvas.toDataURL('image/png')
  link.click()
}
