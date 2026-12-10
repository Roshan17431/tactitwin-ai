# TactiTwin 3.0 · Two-minute judge walkthrough

Start the engine and production preview with the [local launch commands](../README.md). Open the browser on port 4173. The working demo uses one local server pair and no external service.

| Time | Action |
|---|---|
| 0–25 s | Open **Judge mode**, follow **Match library**, choose **Import tracking → Load local match**, then play a few recorded frames. Open the source lineage and recorded event list. Select the pass at 230.44 s to jump to frame 5761. |
| 25–45 s | Choose **Right (+X)** and **A8** as the simulated ball owner, then start the continuation. Show **Defensive gaps** and **Pass risk** to discuss open space and interceptor timing. |
| 45–75 s | In **Strategy Lab**, compare the current shape with **Low block**, then use **Replay variant 1**. Open **Attack paths → Group paired trials** to show the most frequent group and replay a matching pair. |
| 75–95 s | Open **Ask the coach** and ask whether a low block would work better. Show the matched counts, interval and evidence ID. Ask what happened in the recorded clip for the annotated events on the separate source clock. |
| 95–120 s | Use **Compare setups** and **Coaching report → Print or save PDF**. Close the report and switch to 3D or the original 5v5 fallback. |

The recorded segment is **Metrica Sports Sample Game 1**, period 1, frames 5704–5932. It is an anonymized sample retained locally. The model's goalkeeper and outfield roles, possession and direction are declared assumptions for the continuation. [Source, usage terms and local conversion](V3_DATA_SOURCES.md)

## Fallback

**Load 11v11 demo** works without a local recording. **Load 5v5 fallback** preserves the original demo and its reproducible one-defender recommendation. **Load synthetic sample** exercises the same tracking workflow with a clearly labeled synthetic clip. Use the 2D pitch if WebGL is unavailable.

## Rehearsed result

From recorded frame 5761, the balanced setup produced 1 goal in 256 simulated trials (0.4%). The low-block variant produced 81 (31.6%). The paired change was +31.3 percentage points with a 95% interval of +23.2 to +38.1 points, on seed 2718 and a 10 s horizon. Five variant path groups accounted for all 256 trials. The comparison describes the model's response to these inputs. The source event feed separately records an off-target shot at 236.92 s.

On the M2 MacBook Air, the 11v11 synthetic benchmark measured a p95 of 945 ms for two strategy variants, 704 ms for attack paths and 678 ms for the coach's strategy analysis. Each used 256 trials over 10 s. [Full benchmark protocol and results](V3_STATUS.md)

The unchanged 5v5 fallback fixture also ran successfully. Its one-defender recommendation reduced simulated goal frequency by 16.0 percentage points on independent validation, with a 95% interval of −23.0 to −9.1 points.
