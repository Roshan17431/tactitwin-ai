import type { Metrics } from './types'

export function rate(value: number | null | undefined) {
  return value == null ? '—' : `${(100 * value).toFixed(1)}%`
}

export function points(decimal: number) {
  const signed = Math.abs(decimal) < 0.0005 ? 0 : decimal
  return `${signed > 0 ? '+' : signed < 0 ? '−' : ''}${(Math.abs(signed) * 100).toFixed(1)} pp`
}

export const metricRows: { label: string; value: (metric: Metrics) => string }[] = [
  { label: 'Goal probability', value: metric => rate(metric.goalRate) },
  { label: '95% goal interval', value: metric => `${rate(metric.goalInterval[0])}–${rate(metric.goalInterval[1])}` },
  { label: 'Goals / turnovers / timeouts', value: metric => `${metric.outcomes.goal} / ${metric.outcomes.turnover} / ${metric.outcomes.timeout}` },
  { label: 'Turnover rate', value: metric => rate(metric.turnoverRate) },
  { label: 'Pass completion', value: metric => rate(metric.passCompletion) },
  { label: 'Interceptions', value: metric => String(metric.interceptions) },
  { label: 'Shot-quality proxy', value: metric => metric.shotQuality?.toFixed(2) ?? '—' },
]
