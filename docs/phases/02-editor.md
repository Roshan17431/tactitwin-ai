# Phase 2 — 2D vertical slice (55 min)
- Build dark sports UI with central SVG pitch, toolbar, selected player details and result panel.
- Interactive drag/drop and ball edit, scenario selector/reset, immutable baseline, dirty-state indicator.
- Wire simulate call, real progress state, errors, event list and metric cards. Playback trace with slider, pause, seek, restart.
- Ensure screen fits common MacBook viewport.
Gate: judge can load, edit and run scenario entirely in browser; metrics reflect returned state. Test selection and dragging. Preserve working fallback.

## Delivery result

Chrome verified pointer editing, an API-derived metric, playback controls and reset. The original fixture retains a separate state from the edited setup.
