import { clamp } from '../store'

export function NumberField({ label, value, low, high, step = 1, update }: {
  label: string; value: number; low: number; high: number; step?: number; update: (value: number) => void
}) {
  return <label className="number-label">{label}
    <input key={value} inputMode={step === 1 ? 'numeric' : 'decimal'} type="number" defaultValue={value}
      min={low} max={high} step={step}
      onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur() }}
      onBlur={event => {
        const raw = event.currentTarget.valueAsNumber
        const clean = Number.isFinite(raw) ? clamp(Math.round(raw / step) * step, low, high) : value
        const normalized = Number(clean.toFixed(6))
        event.currentTarget.value = String(normalized)
        if (normalized !== value) update(normalized)
      }} />
  </label>
}

