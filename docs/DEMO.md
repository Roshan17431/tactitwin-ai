# Three-minute demo

Start both local processes using [README](../README.md). Use **Defensive Gap**, **Balanced**, seed **2718**, **256** trials and a **10 s** horizon. Turn on **Judge mode** when the audience needs a larger pitch. Leave it off while entering coordinates.

| Time | Action |
|---|---|
| 0:00–0:25 | Introduce the problem of testing a defender's starting position. Run the original setup, play the representative attack, and pause after a pass. |
| 0:25–0:55 | Choose **Edit setup**. Move **4 · S. Morgan** from (43, 12) m to (41.4, 14) m by dragging or using the Selection inputs. Show **Pitch control** or **Pass risk** while in the editor. |
| 0:55–1:20 | Choose **Compare setups**. Discuss the matched trials, the paired goal-rate difference, and its interval. The rehearsal's edit was nearly flat, so the small move alone offered little evidence of improvement. |
| 1:20–1:55 | Choose **Optimize defence**. Open **Candidate ranking** and show how the unchanged setup competed against the feasible movements. Discuss the test on the fresh bank. |
| 1:55–2:25 | Choose **Side by side** and play Original and Optimized together. Seek to an event, then switch to **3D** and select **Broadcast** or **Overhead**. |
| 2:25–3:00 | Try **Low block**, rerun, then **Reset setup**. Explain synthetic data, simulated probabilities, and the shot-quality proxy. |

## Rehearsed numbers

| Evaluation | Original goal probability | Edited goal probability | Optimized goal probability |
|---|---:|---:|---:|
| Matched comparison seed 2718 | 32.4% | 32.8% | — |
| Fresh validation seed 350399645 | 39.5% | 40.2% | 31.6% |

- The paired edit increased the simulated goal probability by 0.4 percentage points. Its 95% paired interval ran from −3.3 to +4.1 points.
- The optimizer simulated 13 of 65 feasible candidates at 96 trials per policy and retained a 3 m move to approximately (39.3, 16.1) m. On 256 new paired trials the optimized setup reduced the simulated goal rate by 8.6 points versus the edit. The paired interval ran from −14.5 to −2.6 points.
- Switching that edit to Low block on seed 2718 produced 84 goals, 157 turnovers and 15 timeouts in 256 trials.

These values come from the rehearsed settings. Use the live numbers if the judge edits another position or uses another seed. The representative replay is one draw, and the aggregate estimates carry sampling uncertainty.

## Fallbacks

If 3D fails to start, continue with **2D**, **Side by side** and the same replay clock. If the engine process stops, restart the backend with the command in [README](../README.md) and retry. **Reset setup** returns to the scenario's original positions and default run settings.
