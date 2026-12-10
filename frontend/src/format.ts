export function rate(value: number | null | undefined) {
  return value == null ? '—' : `${(100 * value).toFixed(1)}%`
}

export function points(decimal: number) {
  const signed = Math.abs(decimal) < 0.0005 ? 0 : decimal
  return `${signed > 0 ? '+' : signed < 0 ? '−' : ''}${(Math.abs(signed) * 100).toFixed(1)} pp`
}
