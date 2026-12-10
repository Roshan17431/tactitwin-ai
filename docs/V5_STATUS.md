# V5 final release status

Phase 23 is developed on `v5-final`, directly based on the verified `v4-upgrade` commit `b1a89c0a2bace0a9602b135d3f46852e55b86327`. The original engine, scenario editor, replay, local V4 data and branches are preserved.

| Gate | Status | Evidence |
|---|---|---|
| V4 verification / branch | Passed | Clean V4 checkpoint. 57 Pytest, 23 Vitest, typecheck and 29 production Chrome scenarios passed again with external connections blocked. |
| Phase 23 A — protocol | Passed | Frozen typed rules, SHA-256 commit/reveal, geometry and authorization tests, separate banks, bounded worker, idempotence and cancellation. |
| Phase 23 B — submissions and evaluation | Passed backend verification | V4 Robust Design uses only the design bank. Common held-out trials, three paired contrasts, conservative verdict, exact counts and replay. 67 Pytest checks passed. |
| Phase 23 C — Arena reveal and receipt | Integrated | Dedicated Arena route, gated controls, matched replay, JSON reproduction command, A4 receipt and a labelled recorded backup. Browser regression pending. |
| Phase 23 D — verification and rehearsal | In progress | Three fixed-bank sessions reproduced exactly. Live browser rehearsal and final performance runs pending. |
| Feature freeze | Pending | Freeze after release verification. |

## Protocol

The selected pool is either Standard + Direct or Standard + Direct + Controlled possession. Styles are known before lock. Independent exact test draws are hidden until both submissions are fixed and evaluation completes. Each style uses 256 paired trials over 10 s for the three entries. Common random streams are indexed by trial, simulation tick and channel. A diverging decision can consume the same draw in a different event context.

The same position-only limits apply to both entries. Up to two outfield defenders may move, at most 3 m each, within the pitch and with at least 0.85 m of player separation. The human can inspect starting geometry. The simulator screens V4's feasible shortlist at 40 trials per style and checks the leading move on 128 trials per style on separate design draws. It submits unchanged if the V4 design check has no supported improvement. The human placement cannot influence that search.

The point-estimate ranking uses worst-case goal fraction, equally weighted mean fraction, then total displacement. A winner needs at least a one-percentage-point reduction in worst-case goal risk versus both rivals using the family-adjusted intervals. There are three prespecified contrasts, led by human versus simulator. The aggregate uses 4,000 paired resamples and a Bonferroni correction. Per-style intervals are exploratory. A result can remain tied or inconclusive.

The lock hashes the versioned manifest and a reveal object containing a 256-bit salt and one distinct test seed per style. It is an integrity check for a local round. The browser recomputes it upon reveal. The JSON receipt also records positions, source digest, exact counts and outcomes. `backend/arena_receipt.py` verifies it and deterministically recomputes the evaluation against the original synthetic fixture.

## Fixed-bank rehearsal

These deliberate QA cases are separate from the fresh bank used by the public Arena. Each was run through the production service and independently reproduced from its receipt. Trial 1 was retrieved for every style.

| Fixed bank | Design root | Test seeds in order | Worst risk B / H / M | Verdict | Machine / evaluation worker |
|---|---:|---|---|---|---:|
| One human move · `ce647c23` | 145 | 10101 / 20202 / 30303 | 36.72% / 35.16% / 36.72% | Inconclusive | 1,833 / 721 ms |
| Unchanged human · `f3594cde` | 4100 | 4101 / 4102 / 4103 | 36.33% / 36.33% / 36.33% | Tie | 1,766 / 366 ms |
| Two human moves · `855fc34d` | 5000 | 5001 / 5002 / 5003 | 30.86% / 30.08% / 30.86% | Inconclusive | 1,723 / 776 ms |

The first case is the bundled, explicitly labelled **Recorded result · previous round**. That backup contains only synthetic data and disclosed draws. It opens without executing a live challenge.
