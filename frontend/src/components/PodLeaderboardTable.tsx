import React, { useMemo, useState } from 'react'
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from '@tanstack/react-table'
import { ArrowUpDown, ChevronDown, ChevronRight, Copy, Flame, Radar } from 'lucide-react'
import type { Lang, PodItem } from '../types'

const colHelper = createColumnHelper<PodItem>()

export const PodLeaderboardTable: React.FC<{
  pods: PodItem[]
  lang: Lang
  onFollowPod: (leaderPodId: string, mode: 'COPY' | 'FADE') => void
  onDecodePod: (podId: string) => void
}> = ({ pods, lang, onFollowPod, onDecodePod }) => {
  const [sorting, setSorting] = useState<SortingState>([{ id: 'return_pct', desc: true }])
  const [expandedPod, setExpandedPod] = useState<string | null>(null)

  const columns = useMemo(
    () => [
      colHelper.accessor('name', {
        header: lang === 'zh' ? '自营 Pod / 策略流派' : 'Pod / Strategy Mandate',
        cell: (info) => {
          const p = info.row.original
          const isOpen = expandedPod === p.pod_id
          return (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                className="btn btn-sm"
                style={{ padding: '3px 5px', border: 0, background: 'transparent' }}
                onClick={() => setExpandedPod(isOpen ? null : p.pod_id)}
                title="Inspect open leg positions"
              >
                {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              </button>
              <div>
                <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                  {p.name}
                  {p.source_kind === 'external_agent' && <span className="badge badge-indigo">External Agent</span>}
                  {p.source_kind === 'human_cio' && <span className="badge badge-blue">CIO</span>}
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>{p.strategy_style}</div>
              </div>
            </div>
          )
        },
      }),
      colHelper.accessor('equity_usd', {
        header: lang === 'zh' ? '净值 / 分配额度' : 'Pod Equity / Quota',
        cell: (info) => {
          const p = info.row.original
          return (
            <div className="mono">
              <div style={{ fontWeight: 700 }}>${p.equity_usd.toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                Quota ${p.allocated_capital.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </div>
            </div>
          )
        },
      }),
      colHelper.accessor('return_pct', {
        header: lang === 'zh' ? '净值收益率' : 'Return %',
        cell: (info) => {
          const v = info.getValue()
          return (
            <span className={`mono ${v >= 0 ? 'text-up' : 'text-down'}`}>
              {v >= 0 ? '+' : ''}
              {v.toFixed(2)}%
            </span>
          )
        },
      }),
      colHelper.accessor('alpha_vs_rival_pct', {
        header: lang === 'zh' ? 'vs 假想敌超额 Alpha' : 'Alpha vs Rival',
        cell: (info) => {
          const p = info.row.original
          const v = p.alpha_vs_rival_pct
          return (
            <div>
              <span className={`badge mono ${v >= 0 ? 'badge-up' : 'badge-down'}`}>
                {v >= 0 ? 'BEAT +' : ''}
                {v.toFixed(2)}%
              </span>
              <div style={{ fontSize: '0.73rem', color: 'var(--ink-muted)', marginTop: 3 }}>vs {p.target_rival_name}</div>
            </div>
          )
        },
      }),
      colHelper.accessor('internal_saved_usd', {
        header: lang === 'zh' ? '暗池省滑点' : 'Dark-Pool Saved',
        cell: (info) => (
          <span className="mono" style={{ color: 'var(--accent)', fontWeight: 600 }}>
            +${info.getValue().toFixed(2)}
          </span>
        ),
      }),
      colHelper.display({
        id: 'actions',
        header: lang === 'zh' ? '博弈操作' : 'Pod Actions',
        cell: (info) => {
          const p = info.row.original
          return (
            <div style={{ display: 'flex', gap: 6 }}>
              {p.pod_id !== 'pod-cio-manual' && (
                <>
                  <button className="btn btn-sm" onClick={() => onFollowPod(p.pod_id, 'COPY')} title="Auto-copy future Combos">
                    <Copy size={12} /> {lang === 'zh' ? '跟单' : 'Copy'}
                  </button>
                  <button className="btn btn-sm btn-rose" onClick={() => onFollowPod(p.pod_id, 'FADE')} title="Auto-invert future Combos">
                    <Flame size={12} /> {lang === 'zh' ? '反买' : 'Fade'}
                  </button>
                </>
              )}
              {p.positions.length > 0 && (
                <button className="btn btn-sm" onClick={() => onDecodePod(p.pod_id)} title="Decode Pod live positions">
                  <Radar size={12} /> {lang === 'zh' ? '解码' : 'Intent'}
                </button>
              )}
            </div>
          )
        },
      }),
    ],
    [lang, expandedPod, onFollowPod, onDecodePod]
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
    <div className="data-table-wrap">
      <table className="data-table">
        <thead>
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {hg.headers.map((header) => (
                <th key={header.id} onClick={header.column.getToggleSortingHandler()}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {flexRender(header.column.columnDef.header, header.getContext())}
                    {header.column.getCanSort() && <ArrowUpDown size={11} />}
                  </span>
                </th>
              ))}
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
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                  ))}
                </tr>
                {isOpen && (
                  <tr>
                    <td colSpan={columns.length} style={{ background: 'var(--bg-subtle)', padding: '12px 18px' }}>
                      <div style={{ fontSize: '0.79rem', color: 'var(--ink-secondary)', marginBottom: 8 }}>{p.description}</div>
                      {p.positions.length === 0 ? (
                        <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>No open leg inventory.</div>
                      ) : (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                          {p.positions.map((pos, idx) => (
                            <div
                              key={`${pos.symbol}-${idx}`}
                              className="mono"
                              style={{
                                background: 'var(--bg-card)',
                                border: '1px solid var(--border-hairline)',
                                borderRadius: 8,
                                padding: '6px 10px',
                                fontSize: '0.76rem',
                              }}
                            >
                              <span className={`badge ${pos.side === 'LONG' ? 'badge-up' : 'badge-down'}`} style={{ marginRight: 6 }}>
                                {pos.side} {pos.leverage}x
                              </span>
                              <strong>{pos.symbol}</strong> · ${pos.notional_usd.toLocaleString(undefined, { maximumFractionDigits: 0 })} ·{' '}
                              <span className={pos.unrealized_pnl >= 0 ? 'text-up' : 'text-down'}>
                                {pos.unrealized_pnl >= 0 ? '+' : ''}${pos.unrealized_pnl.toFixed(2)}
                              </span>
                            </div>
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
    </div>
  )
}
