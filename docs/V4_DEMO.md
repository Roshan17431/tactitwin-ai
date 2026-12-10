# TactiTwin 4.0 · Two-minute judge walkthrough

Start the engine on port 8000 and the built preview on port 4173 using the [local launch commands](../README.md). In **Judge mode**, confirm the local Metrica clip opens and the **Model card** shows both match splits. Keep the 11v11 and 5v5 synthetic fixtures ready as fallbacks.

| Time | Action |
|---|---|
| 0–20 s | Follow **Match library → Import tracking → Load local match**. Select the pass at 230.44 s, recorded frame 5761. Set **Right (+X)** and **A8** as simulated owner and start the continuation. |
| 20–42 s | Toggle **Threat proxy** on the 2D pitch. In **Threat and space**, inspect the **Recorded source interval**. Metrica records a 22.05 m forward pass in this interval and an off-target shot. The ball events and the model's threat score answer different questions. |
| 42–68 s | Open **Robust defence**. Search Standard, Direct and Controlled possession. Point out the pair counts and independent validation seeds, then state the decision shown. The search can keep the current positions. Each policy replay shows the same sampled trial on both sides. |
| 68–86 s | Open **Model card** and use the held-out match. Compare the default simulator with constant velocity. Acknowledge the default engine's higher trajectory error. The policy lab explores assumptions rather than predicting the real attack. |
| 86–115 s | Open **Training Studio**, generate a session drill, nudge one cone or player marker, then open **Drill report**. Show the evidence ID, setup, coaching cues and observable drill outcome. |

## Fallbacks

- **Video Desk → Load synthetic video** demonstrates calibration, ground-point editing and the reviewed partial-lineup import. Mark the four pitch corners, check the centre on the selected frame, add at least two tracks per side including one keeper each, mark visible footpoints, and confirm direction and possession. The [source and quality guide](V4_SOURCES.md) explains the source and bounds.
- **Load 11v11 demo** works without local match files and still exercises threat, the robust matrix, the training drill and synchronized replay.
- **Load 5v5 fallback** preserves the previous optimizer and printable coaching report. Use 2D when WebGL cannot start.
- The Model Card shows a clear state when the local aggregation is absent. The video and the default fixtures remain available.

## Rehearsed evidence

The paced loopback-only rehearsal reached the 5v5 fallback in 112.3 s. From recorded frame 5761, the three-style search kept the original setup. Fresh validation produced 0/256 goals under Standard, 4/256 under Direct, and 0/256 under Controlled possession. Worst-case simulated risk was 1.56% on both sides. Evidence `a0d421b556215f98`.

Training Studio generated **Press on the pass trigger** from the current geometry. The edited cone position carried into the PDF. The 5v5 fallback recommended a one-defender move after an independent comparison estimated a 16.0-point reduction in simulated goal rate. The local reports remain with the source clip.
