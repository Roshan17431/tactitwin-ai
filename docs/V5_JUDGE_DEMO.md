# Explore the Tactical Challenge Arena

[Watch the captioned recording](media/tactitwin-demo.mp4) or follow the steps below in the local app.

## Self-guided walkthrough

Open [Tactical Challenge Arena](http://127.0.0.1:4173/#arena) from the production preview, or use **Challenge Arena** in the workspace navigation. Start the backend and production preview using the [README](../README.md) before the session. The backend health endpoint is `/api/health`.

| Time | What to do and say |
|---|---|
| 0–15 s | Try improving the starting 11v11 defence. Keep the default **Three styles** and click **Lock attack bank**. Find the SHA-256 fingerprint that seals the test draws. |
| 15–35 s | Drag a highlighted defender. To reproduce the recorded move, select B4 and set X to 86.5 and Y to 25.0. The limit is two outfield defenders and 3 m each. Toggle **Threat & pass risk** to show the starting geometry, then click **Lock my defence**. |
| 35–55 s | The simulator designs on its separate bank. When both submissions are locked, click **Evaluate and reveal**. The three setups face the same attackers, 256 trials per style and identical previously unseen draws from the known attack styles. |
| 55–75 s | Check worst-case goal risk and the paired interval. Read the actual verdict and show the most dangerous tested style. An inconclusive result means this sample did not establish a winner. |
| 75–95 s | Select **Direct counterattack** in the replay, press play and pause, and switch between 2D and 3D. The clock and seed stay the same. Swap in **Unchanged** to inspect the third entry. This is trial 1 of the selected style. |
| 95–120 s | Open **Practice your defence** if the setup supports a drill. Show **Download JSON receipt**, **Print receipt** and **Attack-bank lock verified**. Use the receipt to reproduce the result. |

## Fallback and preflight

- Start a fresh round for the judges. Verify backend health, the live pitch, 2D replay, receipt download and **Open Sandbox demo** ahead of the session.
- If WebGL is unavailable, continue in 2D with the same replay clock.
- If the Arena backend fails, use **Open recorded receipt** from the Arena start screen. Introduce it as **Recorded result · previous round**. **Open Sandbox demo** loads the synthetic 11v11 scenario when the backend is available.
- A cancelled run keeps its bank and locked entries for retry. **Start a new round** generates a new bank and represents a separate, exploratory comparison.

The bundled recorded receipt is from an actual 11v11 round and is available as a fallback. Start a fresh bank for the live demo and read its computed verdict. [Verification and benchmark record](V5_STATUS.md)

## Judge questions

- **What is the AI doing?** The V4 optimizer searches feasible defensive moves, separately validates its leading option and submits the unchanged setup if the design evidence is insufficient. Local recorded-data evaluation remains available in V4.
- **Why 256 trials per style?** They limit sampling noise in this model. The goal rates are uncalibrated simulation estimates and the paired intervals describe test-bank uncertainty.
- **How fair is it?** The three setups share starting conditions, movement rules and held-out test draws. The judge places players manually and the simulator can search a bounded shortlist on a separate design bank. The local fingerprint lets someone audit the reveal and the JSON file can reproduce the result.
- **Can the baseline win?** Yes. The unchanged, human and simulator entries are eligible to win. Ties and inconclusive rounds are valid outcomes.
