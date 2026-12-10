import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { ArrowDownToLine, Printer, ShieldCheck, X } from 'lucide-react'
import { points, rate } from '../format'
import { entries, entryLabels, styleLabels } from './contract'
import type { Entry, Receipt } from './contract'

export type Verification = 'pending' | 'valid' | 'invalid'
const titles = {
  baseline: 'Unchanged defence wins', human: 'Your defence wins', machine: 'Simulator wins',
  tie: 'Tied on this bank', inconclusive: 'Inconclusive on this bank',
}

function interval(bounds: [number, number]) {
  return `${points(bounds[0])} to ${points(bounds[1])}`
}

function download(receipt: Receipt) {
  const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `tactitwin-arena-${receipt.manifest.id.slice(0, 10)}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}

export function Evidence({ receipt, verification, recorded, onPrint }: {
  receipt: Receipt; verification: Verification; recorded?: boolean; onPrint: () => void
}) {
  const { evaluation, machineDesign, manifest } = receipt
  const primary = evaluation.contrasts[0]
  const contrastWithBaseline = (entry: Entry) => evaluation.contrasts.find(item => item.left === entry && item.right === 'baseline')

  return <div className="arena-evidence" aria-labelledby="arena-result-title">
    <section className="arena-verdict">
      <div>
        <p className="arena-kicker">{recorded ? 'Recorded result · previous round' : 'Common evaluation complete'}</p>
        <h2 id="arena-result-title">{titles[evaluation.verdict]}</h2>
        <p>{evaluation.reason}</p>
      </div>
      <div className="arena-verdict-side">
        <span>Your defence vs simulator · Worst-case goal rate</span>
        <strong className="arena-number">{points(primary.worstDelta)}</strong>
        <span>Adjusted interval {interval(primary.worstInterval)}</span>
      </div>
    </section>
    <div className="arena-results">
      {evaluation.rank.map(entry => {
        const result = evaluation.submissions[entry]
        const equals = (other: Entry) => {
          const compared = evaluation.submissions[other]
          return result.worst === compared.worst && result.mean === compared.mean && result.totalDisplacement === compared.totalDisplacement
        }
        const rank = evaluation.rank.findIndex(equals) + 1
        const tied = evaluation.rank.filter(equals).length > 1
        const contrast = contrastWithBaseline(entry)
        const stress = result.perPolicy.find(row => row.style === result.stressStyle)!
        return <article className="arena-panel arena-result" data-entry={entry} key={entry}>
          <div className="arena-result-top">
            <h3>{entryLabels[entry]}</h3>
            <span className="arena-pill">{tied ? 'Tied rank' : 'Rank'} {rank}</span>
          </div>
          <strong className="arena-result-value arena-number">{rate(result.worst)}</strong>
          <p className="arena-muted">Worst-case goal rate</p>
          <div className="arena-meter" aria-hidden="true"><i style={{ width: rate(result.worst) }} /></div>
          <dl className="arena-mini-metrics">
            <div><dt>Mean risk</dt><dd>{rate(result.mean)}</dd></div>
            <div><dt>Distance</dt><dd>{result.totalDisplacement.toFixed(2)} m</dd></div>
            <div><dt>Moves used</dt><dd>{result.moves.length}/{manifest.maxMoves}</dd></div>
          </dl>
          {contrast && <p className="arena-card-note">Vs unchanged {points(contrast.worstDelta)} · {interval(contrast.worstInterval)}</p>}
          <div className="arena-stress">
            <strong>Stress test · {styleLabels[result.stressStyle]}</strong>
            <span>{stress.metrics.outcomes.goal}/{manifest.trials} goals · {stress.metrics.shots} shots · {stress.metrics.interceptions} interceptions</span>
            {result.forwardLane && <span>Setup lane to {result.forwardLane.target} · {result.forwardLane.margin.toFixed(2)} s defender margin</span>}
          </div>
        </article>
      })}
    </div>
    <section className="arena-panel arena-matrix" aria-labelledby="arena-matrix-title">
      <div className="arena-panel-heading"><div>
        <h2 id="arena-matrix-title">Policy scorecard</h2>
        <p>Each setup faced the same {manifest.trials} trials per style. Per-style intervals are exploratory.</p>
      </div></div>
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Scrollable policy scorecard">
        <table className="arena-table" aria-label="Arena policy scorecard">
          <thead><tr><th>Attack style</th>{entries.map(entry => <th key={entry}>{entryLabels[entry]}</th>)}<th>You vs simulator</th></tr></thead>
          <tbody>{manifest.opponents.map(({ style }, index) => <tr key={style}><th scope="row">{styleLabels[style]}</th>
            {entries.map(entry => {
              const metric = evaluation.submissions[entry].perPolicy[index].metrics
              const contrast = contrastWithBaseline(entry)?.perPolicy[index]
              return <td key={entry}><strong className="arena-number">{metric.outcomes.goal}/{manifest.trials}</strong> <span>{rate(metric.goalRate)}</span>
                {contrast && <small>vs unchanged {points(contrast.goalRate)} · {interval(contrast.interval)}</small>}
              </td>
            })}
            <td>{points(primary.perPolicy[index].goalRate)}<small>{interval(primary.perPolicy[index].interval)}</small></td>
          </tr>)}</tbody>
        </table>
      </div>
      <p className="arena-note">{evaluation.supportedVsBaseline.length
        ? `Supported improvement vs unchanged: ${evaluation.supportedVsBaseline.map(entry => entryLabels[entry]).join(', ')}.`
        : 'No supported improvement over the unchanged defence.'}
        {' '}Ranks use worst risk, mean risk and displacement. A win needs a supported reduction of at least one percentage point against both rivals.</p>
      <p className="arena-note"><strong>Simulator design</strong> · {machineDesign.reason} {machineDesign.screened}/{machineDesign.generated} placements screened.
        {' '}Design {(machineDesign.durationMs / 1000).toFixed(2)} s · evaluation {(evaluation.durationMs / 1000).toFixed(2)} s.</p>
    </section>
    <section className="arena-panel arena-proof" aria-labelledby="arena-proof-title">
      <div className="arena-panel-heading">
        <div><h2 id="arena-proof-title">Evidence receipt</h2>
          <p>{verification === 'valid' ? <><ShieldCheck size={16} /> Attack-bank lock verified</>
            : verification === 'invalid' ? 'The attack-bank commitment could not be verified.' : 'Checking the revealed attack bank…'}</p></div>
        <div className="arena-inline">
          <button className="button compact" onClick={() => download(receipt)}><ArrowDownToLine size={15} />Download JSON receipt</button>
          <button className="button compact" onClick={onPrint}><Printer size={15} />Print receipt</button>
        </div>
      </div>
      <details><summary>Inspect committed data and seeds</summary>
        <dl className="arena-proof-details">
          <dt>Protocol and engine</dt><dd>{manifest.protocol} · {manifest.engine}</dd>
          <dt>Scenario SHA-256</dt><dd>{manifest.scenarioHash}</dd>
          <dt>Locked SHA-256</dt><dd data-testid="arena-proof-hash">{receipt.commitment}</dd>
          <dt>Revealed salt</dt><dd>{receipt.reveal.salt}</dd>
          <dt>Test seeds</dt><dd>{receipt.reveal.evaluation.map(entry => `${styleLabels[entry.style]} ${entry.seed}`).join(' · ')}</dd>
          <dt>Design screening</dt><dd>{manifest.design.screening.map(entry => entry.seed).join(', ')} · {manifest.design.screeningTrials} trials per entry/style</dd>
          <dt>Design validation</dt><dd>{manifest.design.validation.map(entry => entry.seed).join(', ')} · {manifest.design.validationTrials} trials per entry/style</dd>
        </dl>
        <p className="arena-note">Recompute a downloaded receipt locally with <code>python backend/arena_receipt.py RECEIPT.json</code> in the installed Python environment.</p>
      </details>
    </section>
  </div>
}

export function PrintReceipt({ receipt, recorded, verified, close }: {
  receipt: Receipt; recorded: boolean; verified: boolean; close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  const { manifest, evaluation } = receipt
  return createPortal(<dialog ref={dialog} className="report-dialog arena-report-dialog" onClose={close} aria-labelledby="arena-print-title">
    <div className="report-actions">
      <button className="button" onClick={() => window.print()}><Printer size={16} />Print or save PDF</button>
      <button className="button" onClick={close} aria-label="Close Arena receipt"><X size={16} /></button>
    </div>
    <article className="report-paper">
      <header className="report-header">
        <div className="report-brand"><img src="/tactitwin.svg" width="19" height="19" alt="" /> TactiTwin AI · Tactical Challenge Arena</div>
        <h2 id="arena-print-title">Arena benchmark receipt</h2>
        <p>{manifest.id} · {manifest.protocol} · {recorded ? 'Recorded previous round' : 'Live round'}</p>
      </header>
      <section className="report-section">
        <h3>{titles[evaluation.verdict]}</h3>
        <p>{evaluation.reason}</p>
        <p>Defensive Channel · 11v11 · {manifest.source} · {manifest.engine} · {manifest.trials} trials/style · {manifest.horizon} s · trial {manifest.representativeTrial} replay.</p>
        <table className="report-table"><thead><tr><th>Entry</th><th>Worst</th><th>Mean</th><th>Locked defender positions</th></tr></thead>
          <tbody>{entries.map(entry => {
            const item = evaluation.submissions[entry]
            return <tr key={entry}><th scope="row">{entryLabels[entry]}</th><td>{rate(item.worst)}</td><td>{rate(item.mean)}</td>
              <td>{item.moves.map(move => `${move.id} (${move.x.toFixed(2)}, ${move.y.toFixed(2)}) m`).join(' · ') || 'Original positions'}</td></tr>
          })}</tbody></table>
      </section>
      <section className="report-section">
        <h3>Paired test outcomes</h3>
        <table className="report-table"><thead><tr><th>Attack style and seed</th>{entries.map(entry => <th key={entry}>{entryLabels[entry]} goals</th>)}</tr></thead>
          <tbody>{receipt.reveal.evaluation.map(({ style, seed }, index) => <tr key={style}>
            <th scope="row">{styleLabels[style]} · {seed}</th>
            {entries.map(entry => <td key={entry}>{evaluation.submissions[entry].perPolicy[index].metrics.outcomes.goal}/{manifest.trials}</td>)}
          </tr>)}</tbody></table>
        {evaluation.contrasts.map(contrast => <p key={contrast.left + contrast.right}>{entryLabels[contrast.left]} vs {entryLabels[contrast.right]} · worst-risk difference {points(contrast.worstDelta)} · adjusted {interval(contrast.worstInterval)}</p>)}
      </section>
      <section className="report-section arena-printed-proof">
        <h3>{verified ? 'Verified attack-bank lock' : 'Attack-bank lock'}</h3>
        <p>SHA-256 {receipt.commitment}</p>
        <p>Source SHA-256 {manifest.scenarioHash}</p>
        <p>Revealed salt {receipt.reveal.salt}</p>
        <p>Design root {manifest.design.seed} · {manifest.design.screeningTrials} screening and {manifest.design.validationTrials} validation trials/style · design {(receipt.machineDesign.durationMs / 1000).toFixed(2)} s · evaluation {(evaluation.durationMs / 1000).toFixed(2)} s.</p>
      </section>
      <footer className="report-footer">Synthetic, uncalibrated simulation. Known styles use hidden test draws. The JSON receipt contains the complete protocol and reproducible evidence.</footer>
    </article>
  </dialog>, document.getElementById('root')!)
}
