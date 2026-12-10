# Phase 3 — Tactical intelligence (65 min)
- Implement common-seed Monte Carlo baseline/edit comparison and outcome fractions, intervals, paired delta.
- Generate constrained defender candidates; geometric shortlist -> simulation ranking; independently evaluate top candidate against original.
- Integrate Compare and Optimize actions, return ranked candidates, counts, model meta, recommended positions and explanatory text.
- Test no-change comparison, max displacement, no improvement case, seed reproducibility and endpoint latency.
Gate: interactive original vs edited vs optimized comparison uses live numbers and valid traces; time optimizer. Fallback: reduce trial count/grid search candidates and disclose exact budget.

## Delivery result

The live comparison and optimizer passed browser and unit tests. At default budget the primary fixture generates 65 feasible candidates and simulates 13, including the unchanged setup.
