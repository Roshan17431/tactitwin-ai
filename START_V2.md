# TactiTwin 2.0 — Codex upgrade entry point

Copy the files in this upgrade pack into the root of the **completed** TactiTwin repository, keeping its existing AGENTS.md and docs intact. Merge the new phase files only if the paths do not already exist; if there is a collision, have Codex reconcile them before writing.

Start a Codex session in that repository and paste:

> Read AGENTS.md, existing README, architecture, acceptance, status and all existing phase documents, then read START_V2.md and docs/V2_PLAN.md. Inspect the actual implementation, Git status, tests and current performance. Preserve existing work and baseline 5v5 demo. Create a separate non-destructive upgrade branch (if Git is available and branch creation is safe); record baseline verification and any uncommitted changes without discarding them. Reconcile proposed paths and API contracts with actual code, update AGENTS.md and relevant project documentation in place, then implement phase 7. Run its acceptance tests and update docs/V2_STATUS.md. Proceed sequentially through phases 8–12 as time permits, stopping only for a concrete blocker or the final rehearsal buffer. No fabricated results or unsupported accuracy claims. Do not deploy or push unless requested. Prioritize reliable demo over feature count.

Do not replace the working repo with this pack; it contains additional planning documents, not an implemented upgrade.
