# Phase 0 — Foundation (15 min)
- Read AGENTS and every root doc; inspect workspace, git status, Python/Node versions.
- Scaffold frontend/backend; install only essential dependencies; lock versions.
- Create sample JSON with pitch and valid player IDs, /api/health, Vite API proxy. Define typed API contracts and coordinate conventions.
- Add .gitignore, requirements, test harness, minimal launch README. Do not stall on optional design libs.
Gate: backend health + frontend reachable. Update STATUS. If setup blocks, use existing supported packages and plain CSS.

## Delivery result

The locked React/Vite and FastAPI environments booted on Mac14,2. Direct and proxied health returned 200 and the fixture validated.
