# 11v11 demo

Start the local engine and production preview with the [README commands](../README.md). Check that the preview returns a healthy [engine response](http://127.0.0.1:4173/api/health). Open **Judge mode** and choose **Load 11v11 demo**.

| Time | Action |
|---|---|
| 0–15 s | Show the synthetic 105 × 68 m setup. Turn on **Defensive gaps** or **Pitch control** to point out the space near goal. |
| 15–30 s | Move **4 · S. Morgan** toward the central channel. Use (86, 26) m in the Selection panel for an exact repeatable starting edit. Choose **Compare setups**. |
| 30–50 s | Choose **Optimize defence** with up to two defenders. Open **Candidate ranking**, then read the coach’s evidence and fresh-seed decision. |
| 50–70 s | Choose **Side by side** and play the two trials. Pause and seek an event. Switch to **3D** briefly to show the same replay clock. |
| 70–90 s | Open **Coaching report**, check the paired estimates and recommended shape, and use **Print or save PDF**. |

For the exact numeric edit, leave Judge mode while entering the coordinates, then turn it back on. Direct SVG dragging works in Judge mode. Default full-pitch settings are seed 1107, 256 paired trials and a 10 s horizon. The optimizer screens at 48 trials per policy and checks its leader on a separate bank.

## Fallback

Use **Load 5v5 fallback** in Judge mode or select **Defensive Gap**. Follow the [original demo](DEMO.md) at seed 2718. If WebGL is unavailable, continue in 2D with the same timeline. Use **Reset setup** to restore the selected fixture.

## Rehearsed result

The 11v11 comparison at (86, 26) m returned 43.0% attack goal probability for the original and 42.2% for the edit on seed 1107. The paired difference was −0.8 percentage points, with a 95% interval of −3.3 to +1.7 points. The leading search candidate and the edited setup each returned 48.4% on the fresh seed 3177836818. The optimizer retained the edited setup. In the untouched 5v5 fallback, the optimizer did recommend a move on its independent validation bank.
