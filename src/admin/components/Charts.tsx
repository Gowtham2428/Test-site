import { useEffect, useRef } from 'react'

export interface Series {
  name: string
  color: string
  data: Array<{ date: string; value: number }>
}

export function LineChart({ series, height = 260, showGrid = true }: { series: Series[]; height?: number; showGrid?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !series.length) return

    const dpr = window.devicePixelRatio || 1
    const width = canvas.clientWidth
    canvas.width = width * dpr
    canvas.height = height * dpr
    canvas.style.height = `${height}px`
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.scale(dpr, dpr)
    ctx.clearRect(0, 0, width, height)

    const pad = { top: 20, right: 16, bottom: 36, left: 56 }
    const innerW = width - pad.left - pad.right
    const innerH = height - pad.top - pad.bottom

    const allDates = Array.from(new Set(series.flatMap((s) => s.data.map((d) => d.date)))).sort()
    const allValues = series.flatMap((s) => s.data.map((d) => d.value))
    const maxVal = Math.max(...allValues, 1)
    const minVal = 0

    if (showGrid) {
      ctx.strokeStyle = 'rgba(0,0,0,0.06)'
      ctx.lineWidth = 1
      for (let i = 0; i <= 4; i++) {
        const y = pad.top + (innerH / 4) * i
        ctx.beginPath()
        ctx.moveTo(pad.left, y)
        ctx.lineTo(width - pad.right, y)
        ctx.stroke()
      }
    }

    ctx.font = '10px DM Sans, sans-serif'
    ctx.fillStyle = '#8a9088'
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (innerH / 4) * i
      const val = maxVal - ((maxVal - minVal) / 4) * i
      ctx.textAlign = 'right'
      ctx.fillText(val >= 1000 ? `${(val / 1000).toFixed(1)}k` : Math.round(val).toString(), pad.left - 6, y + 4)
    }

    if (allDates.length) {
      const step = Math.max(1, Math.floor(allDates.length / 6))
      ctx.textAlign = 'center'
      for (let i = 0; i < allDates.length; i += step) {
        const x = pad.left + (innerW / Math.max(1, allDates.length - 1)) * i
        const short = allDates[i].length > 10 ? allDates[i].slice(5) : allDates[i]
        ctx.fillText(short, x, height - pad.bottom + 18)
      }
    }

    for (const s of series) {
      if (!s.data.length) continue
      ctx.strokeStyle = s.color
      ctx.lineWidth = 2
      ctx.beginPath()
      s.data.forEach((d, i) => {
        const x = pad.left + (innerW / Math.max(1, allDates.length - 1)) * allDates.indexOf(d.date)
        const y = pad.top + innerH * (1 - (d.value - minVal) / Math.max(1, maxVal - minVal))
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      })
      ctx.stroke()

      if (series.indexOf(s) === 0) {
        ctx.fillStyle = s.color + '18'
        ctx.beginPath()
        s.data.forEach((d, i) => {
          const x = pad.left + (innerW / Math.max(1, allDates.length - 1)) * allDates.indexOf(d.date)
          const y = pad.top + innerH * (1 - (d.value - minVal) / Math.max(1, maxVal - minVal))
          if (i === 0) ctx.moveTo(x, y)
          else ctx.lineTo(x, y)
        })
        ctx.lineTo(pad.left + innerW, pad.top + innerH)
        ctx.lineTo(pad.left, pad.top + innerH)
        ctx.closePath()
        ctx.fill()
      }
    }
  }, [series, height, showGrid])

  return <canvas ref={canvasRef} style={{ width: '100%', display: 'block' }} />
}

export function BarChart({ data, height = 240, labelKey, valueKey, color = '#244D3B' }: {
  data: Array<Record<string, any>>
  height?: number
  labelKey: string
  valueKey: string
  color?: string
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !data.length) return

    const dpr = window.devicePixelRatio || 1
    const width = canvas.clientWidth
    canvas.width = width * dpr
    canvas.height = height * dpr
    canvas.style.height = `${height}px`
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.scale(dpr, dpr)
    ctx.clearRect(0, 0, width, height)

    const pad = { top: 16, right: 16, bottom: 40, left: 56 }
    const innerW = width - pad.left - pad.right
    const innerH = height - pad.top - pad.bottom

    const values = data.map((d) => Number(d[valueKey]) || 0)
    const maxVal = Math.max(...values, 1)

    const barW = Math.min(48, (innerW / data.length) * 0.65)
    data.forEach((d, i) => {
      const val = Number(d[valueKey]) || 0
      const barH = (val / maxVal) * innerH
      const x = pad.left + (innerW / data.length) * i + (innerW / data.length - barW) / 2
      const y = pad.top + innerH - barH
      ctx.fillStyle = i === 0 ? color : i === 1 ? '#A5B59A' : '#d6d2c8'
      ctx.fillRect(x, y, barW, barH)
      ctx.fillStyle = '#6b7168'
      ctx.font = '9px DM Sans, sans-serif'
      ctx.textAlign = 'center'
      const label = String(d[labelKey])
      const short = label.length > 14 ? label.slice(0, 12) + '…' : label
      ctx.fillText(short, x + barW / 2, height - pad.bottom + 14)
    })

    ctx.fillStyle = '#8a9088'
    ctx.font = '10px DM Sans, sans-serif'
    ctx.textAlign = 'right'
    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (innerH / 4) * i
      const val = maxVal - (maxVal / 4) * i
      ctx.fillText(val >= 1000 ? `${(val / 1000).toFixed(1)}k` : Math.round(val).toString(), pad.left - 6, y + 4)
    }
  }, [data, height, labelKey, valueKey, color])

  return <canvas ref={canvasRef} style={{ width: '100%', display: 'block' }} />
}

export function DonutChart({ segments, centerLabel, centerSublabel }: {
  segments: Array<{ label: string; value: number; color: string }>
  centerLabel?: string
  centerSublabel?: string
}) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1
  let startAngle = -Math.PI / 2

  const arcs = segments.map((s) => {
    const sweep = (s.value / total) * Math.PI * 2
    const x1 = 50 + 45 * Math.cos(startAngle)
    const y1 = 50 + 45 * Math.sin(startAngle)
    const x2 = 50 + 45 * Math.cos(startAngle + sweep)
    const y2 = 50 + 45 * Math.sin(startAngle + sweep)
    const path = `M 50 50 L ${x1} ${y1} A 45 45 0 ${sweep > Math.PI ? 1 : 0} 1 ${x2} ${y2} Z`
    startAngle += sweep
    return { ...s, path, percent: Math.round((s.value / total) * 100) }
  })

  return (
    <div style={{ position: 'relative', display: 'grid', placeItems: 'center' }}>
      <svg viewBox="0 0 100 100" style={{ width: 180, height: 180 }}>
        {arcs.map((a, i) => (
          <path key={i} d={a.path} fill={a.color} opacity={0.88} />
        ))}
        <circle cx="50" cy="50" r="28" fill="#FAF9F5" />
        {centerLabel && (
          <text x="50" y="48" textAnchor="middle" style={{ font: '500 18px "Playfair Display", serif', fill: '#244D3B' }}>{centerLabel}</text>
        )}
        {centerSublabel && (
          <text x="50" y="62" textAnchor="middle" style={{ font: '9px DM Sans, sans-serif', fill: '#8a9088', letterSpacing: '0.1em' }}>{centerSublabel}</text>
        )}
      </svg>
      <div style={{ marginTop: 12, display: 'flex', gap: 16, flexWrap: 'wrap', justifyContent: 'center' }}>
        {segments.map((s, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}>
            <span style={{ width: 10, height: 10, borderRadius: 3, background: s.color, display: 'inline-block' }} />
            <span style={{ color: '#5a6158' }}>{s.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

