# Local tracking format

Open **Import tracking** in the app, then choose a local CSV or JSON file. The app previews source positions separately from simulated replay. Use the source timeline to select a starting point, confirm which direction Team A attacks, and confirm possession. **Start simulated continuation** copies a complete 11v11 frame into a sandbox setup whose simulation clock starts at zero. Incomplete clips remain available for preview and export where permitted.

## JSON version 1

This short example is for source preview. Load the bundled synthetic CSV to try a complete 11v11 continuation.

```json
{
  "version": 1,
  "metadata": {
    "name": "Practice clip",
    "kind": "synthetic",
    "source": "Original example",
    "license": "Project-generated sample",
    "units": "m",
    "coordinateOrigin": "top-left",
    "attackDirection": 1,
    "pitch": {"length": 60, "width": 38, "goalWidth": 5}
  },
  "rows": [
    {"timestamp_s": 0, "player_id": "A8", "team": "A", "role": "Midfield", "x_m": 24, "y_m": 19},
    {"timestamp_s": 0, "player_id": "B1", "team": "B", "role": "Keeper", "x_m": 57, "y_m": 19},
    {"timestamp_s": 0, "player_id": "ball", "x_m": 24, "y_m": 19, "owner_id": "A8"},
    {"timestamp_s": 0.3, "player_id": "A8", "team": "A", "role": "Midfield", "x_m": 25, "y_m": 19},
    {"timestamp_s": 0.3, "player_id": "B1", "team": "B", "role": "Keeper", "x_m": 57, "y_m": 19}
  ]
}
```

CSV uses the same fields with a first line of `# ` followed by the metadata JSON object. The heading row is `timestamp_s,player_id,team,role,x_m,y_m`, with optional `owner_id,number,name` columns. See [the bundled synthetic sample](../data/tracking/synthetic-channel.csv) for a complete CSV.

- Use `m` for positions and elapsed seconds for timestamps. `top-left` uses the app's coordinates. `center` adds half the declared pitch length to X and half the width to Y. Choose the origin explicitly. Team A attacks right with direction `1`, or left with direction `-1`. Omit direction to choose it in the app.
- Keep the same IDs, teams and roles at every ordered timestamp. Allowed roles are Wing, Midfield, Striker, Keeper, Fullback and Centre Back. Full-pitch lineups require one goalkeeper per side. The clip can have 1–11 players per team and must have at least one keeper.
- Use one optional `ball` row per frame, leaving player fields blank. A player ID indicates confirmed possession; JSON `null` or CSV `-` explicitly means loose ball. A missing owner requires a choice before simulating. With no ball row, choosing an owner places the simulated ball at that player. The source ball positions are preserved during preview and export.
- Velocity uses adjacent samples no more than 1 s apart. The estimate uses both neighbors when available, otherwise one side, otherwise zero. Velocity is capped at each simulated player's speed limit.
- A file can contain up to 1 MiB, 180 timestamps and 4,140 rows. **Export source JSON** produces a normalized top-left file for reimport and is hidden for clips with Metrica lineage. The browser keeps the uploaded clip in the current session.
- Supply accurate source and license fields for any observed clip. The bundled example records one seeded rollout from the synthetic 11v11 fixture. The separate [Metrica adapter](V3_DATA_SOURCES.md) was verified on a local observed episode. The simulated continuation and any comparisons use the model's own outcomes.

The local API accepts `POST /api/tracking` with `format` and text `content`. `GET /api/tracking/sample` returns the same parsed structure for the bundled synthetic CSV. `GET /api/tracking/local-match` serves the locally staged Metrica clip when available.
