# Phase 4 — 3D visualization (55 min)
- Use R3F/Three/Drei with original procedural geometry: field/lines/goals, simple articulated/capsule player bodies and jersey colors, ball and contact shadows.
- Transform shared trace coordinates, interpolate playback; camera presets overhead/isometric/broadcast, orbit and zoom.
- Use shared clock for comparison replays. Keep 2D editing authoritative; switch renderer without resetting state.
- Avoid remote GLTFs, textures, expensive lighting. Add graceful WebGL fallback.
Gate: computed trace plays in 3D, camera switches, play/pause/seek synchronized, no runtime errors. If fails, protect 2D and report.

## Delivery result

Chrome verified camera changes and new WebGL frames on seek with a shared timestamp. An unavailable WebGL context returns to the SVG renderer. The scene is lazy-loaded.
