import React, { useMemo, useState } from 'react'
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from '@tanstack/react-table'
import type { Lang, PodItem } from '../types'

const colHelper = createColumnHelper<PodItem>()

export function fmtSignedPct(v: number, digits = 2): string {
  const abs = Math.abs(v).toFixed(digits)
  return v > 0 ? `+${abs}%` : v < 0 ? `−${abs}%` : `0.00%`
}

export function fmtSignedUsd(v: number, digits = 0): string {
  const abs = Math.abs(v).toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits })
  return v > 0 ? `+$${abs}` : v < 0 ? `−$${abs}` : `$0`
}

export const PodLeaderboardTable: React.FC<{
  pods: PodItem[]
  totalNav: number
  lang: Lang
  onFollowPod: (leaderPodId: string, mode: 'COPY' | 'FADE') => void
  onDecodePod: (podId: string) => void
}> = ({ pods, totalNav, lang, onFollowPod, onDecodePod }) => {
  const [sorting, setSorting] = useState<SortingState>([{ id: 'equity_usd', desc: true }])
  const [expandedPod, setExpandedPod] = useState<string | null>(null)

  const columns = useMemo(
    () => [
      colHelper.accessor('name', {
        header: lang === 'zh' ? '策略席位 (Pod)' : 'Pod / Mandate',
        cell: (info) => {
          const p = info.row.original
          const isOpen = expandedPod === p.pod_id
          return (
            <div
              style={{ cursor: 'pointer' }}
              onClick={() => setExpandedPod(isOpen ? null : p.pod_id)}
            >
              <div style={{ fontWeight: 620, display: 'flex', alignItems: 'center', gap: 7 }}>
                <span className="mono muted" style={{ fontSize: '0.72rem' }}>
                  {isOpen ? '▾' : '▸'}
                </span>
                <span>{p.name}</span>
                {p.source_kind === 'external_agent' && (
                  <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--signal)' }}>
                    [EXT]
                  </span>
                )}
              </div>
              <div className="muted" style={{ fontSize: '0.74rem', paddingLeft: 15 }}>
                {p.strategy_style}
              </div>
            </div>
          )
        },
      }),
      colHelper.accessor('equity_usd', {
        meta: { isNum: true },
        header: lang === 'zh' ? '席位净值 / 权重' : 'Capital / Share',
        cell: (info) => {
          const p = info.row.original
          const share = totalNav > 0 ? Math.min(100, (p.equity_usd / totalNav) * 100) : 0
          return (
            <div className="mono" style={{ minWidth: 108 }}>
              <div style={{ fontWeight: 600 }}>${p.equity_usd.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
              <div className="rail" style={{ marginTop: 4, marginBottom: 2 }}>
                <i style={{ width: `${share}%` }} />
              </div>
              <div className="muted" style={{ fontSize: '0.69rem' }}>
                {share.toFixed(1)}% of fund
              </div>
            </div>
          )
        },
      }),
      colHelper.accessor('return_pct', {
        meta: { isNum: true },
        header: lang === 'zh' ? '净值收益' : 'Return',
        cell: (info) => {
          const v = info.getValue()
          return <span className={`mono ${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}`}>{fmtSignedPct(v)}</span>
        },
      }),
      colHelper.accessor('alpha_vs_rival_pct', {
        meta: { isNum: true },
        header: lang === 'zh' ? '相对基准利差' : 'Spread vs Benchmark',
        cell: (info) => {
          const p = info.row.original
          const v = p.alpha_vs_rival_pct
          return (
            <div style={{ textAlign: 'right' }}>
              <div className={`mono ${v >= 0 ? 'pos' : 'neg'}`} style={{ fontWeight: 600 }}>
                {fmtSignedPct(v)}
              </div>
              <div className="muted" style={{ fontSize: '0.71rem' }}>
                {p.target_rival_name}
              </div>
            </div>
          )
        },
      }),
      colHelper.accessor('internal_saved_usd', {
        meta: { isNum: true },
        header: lang === 'zh' ? '内部撮合节余' : 'Cross Saved',
        cell: (info) => (
          <span className="mono" style={{ color: info.getValue() > 0 ? 'var(--signal)' : 'var(--muted)' }}>
            ${info.getValue().toFixed(2)}
          </span>
        ),
      }),
      colHelper.display({
        id: 'actions',
        meta: { isNum: true },
        header: lang === 'zh' ? '指令' : 'Execution',
        cell: (info) => {
          const p = info.row.original
          return (
            <div style={{ display: 'inline-flex', gap: 5, justifyContent: 'flex-end' }}>
              {p.pod_id !== 'pod-cio-manual' && (
                <>
                  <button className="ctl ctl-xs" onClick={() => onFollowPod(p.pod_id, 'COPY')}>
                    {lang === 'zh' ? '跟单' : 'Mirror'}
                  </button>
                  <button className="ctl ctl-xs ctl-neg" onClick={() => onFollowPod(p.pod_id, 'FADE')}>
                    {lang === 'zh' ? '反向' : 'Invert'}
                  </button>
                </>
              )}
              {p.positions.length > 0 && (
                <button className="ctl ctl-xs" onClick={() => onDecodePod(p.pod_id)}>
                  {lang === 'zh' ? '透视' : 'Inspect'}
                </button>
              )}
            </div>
          )
        },
      }),
    ],
    [lang, expandedPod, totalNav, onFollowPod, onDecodePod]
  )

  const table = useReactTable({
    data: pods,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })

  return (
    <table className="ledger-table">
      <thead>
        {table.getHeaderGroups().map((hg) => (
          <tr key={hg.id}>
            {hg.headers.map((header) => {
              const isNum = (header.column.columnDef.meta as any)?.isNum
              return (
                <th key={header.id} className={isNum ? 'num' : ''} onClick={header.column.getToggleSortingHandler()}>
                  {flexRender(header.column.columnDef.header, header.getContext())}
                  {header.column.getIsSorted() === 'asc' ? ' ↑' : header.column.getIsSorted() === 'desc' ? ' ↓' : ''}
                </th>
              )
            })}
          </tr>
        ))}
      </thead>
      <tbody>
        {table.getRowModel().rows.map((row) => {
          const p = row.original
          const isOpen = expandedPod === p.pod_id
          return (
            <React.Fragment key={row.id}>
              <tr>
                {row.getVisibleCells().map((cell) => {
                  const isNum = (cell.column.columnDef.meta as any)?.isNum
                  return (
                    <td key={cell.id} className={isNum ? 'num' : ''}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  )
                })}
              </tr>
              {isOpen && (
                <tr>
                  <td colSpan={columns.length} style={{ background: 'var(--surface)', padding: '12px 18px' }}>
                    <div className="muted" style={{ fontSize: '0.78rem', marginBottom: 8 }}>
                      {p.description}
                    </div>
                    {p.positions.length === 0 ? (
                      <div className="muted mono" style={{ fontSize: '0.75rem' }}>
                        Flat inventory.
                      </div>
                    ) : (
                      <div className="leg-matrix mono">
                        {p.positions.map((pos, idx) => (
                          <span key={`${pos.symbol}-${idx}`} className={`leg-token ${pos.side === 'LONG' ? 'long' : 'short'}`}>
                            <strong>{pos.side === 'LONG' ? '+' : '−'}{pos.symbol}</strong>
                            <span className="muted">{pos.leverage}x</span>
                            <span>${pos.notional_usd.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                            <span className={pos.unrealized_pnl >= 0 ? 'pos' : 'neg'}>{fmtSignedUsd(pos.unrealized_pnl, 2)}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              )}
            </React.Fragment>
          )
        })}
      </tbody>
    </table>
  )
}
