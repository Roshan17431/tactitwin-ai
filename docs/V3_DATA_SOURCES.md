# Tracking data sources and acquisition

## Recommended first adapter: Metrica Sports
Official repository: https://github.com/metrica-sports/sample-data
The provider describes anonymized sample games with normalized x/y coordinates (0 to 1, top-left origin), 105 x 68m pitch and event documentation. The standard sample CSV format is a practical first target. Verify the actual source revision, header rows, frame/time fields, team and ball columns, missing values, period alignment and applicable usage terms before coding assumptions or redistributing any data.
- Obtain only a permitted local sample, preferably Game 1 or 2. Parse home/away tracking and optional event file by period/frame, not row index.
- Source README and terms: retain exact URLs, access date, revision, attribution, and what permission applies to local analysis, derived clip distribution and public demo. Public GitHub availability alone is not redistribution permission. If terms are ambiguous, keep source data and derived clips local, do not bundle or publish absent permission; if usage itself is unclear defer real clip and use labeled synthetic fallback.
- Convert x = normalized x * pitch length, y = normalized y * pitch width, then map once to current engine convention. Do not independently flip inconsistent teams, ball or events. Confirm direction per selected period; preserve the transform and original coordinates.
- Player identities are anonymized; use stable source IDs and team aliases. Do not infer real names/clubs, or assign unknown keepers/roles as facts.

## Optional second adapter: SkillCorner
Official repository: https://github.com/SkillCorner/opendata
Provider describes ten broadcast-tracking matches in its current README. Formats and dataset versions may change. Broadcast visibility and inferred tracking can be incomplete; inspect quality flags and source metadata. Verify usage and redistribution rights before acquisition. Only implement this adapter if first adapter and final rehearsal are secure.

## Provenance manifest per imported clip
Source provider, URL, revision/version, source file hashes, license/usage terms reference and attribution, original match/period/frame range, anonymization status, time units, pitch dimensions, coordinate transform, missing-data treatment, sample rate, quality flags, original-vs-derived fields, conversion script/version and permitted distribution status. Store raw input outside git if required; no external requests at runtime. User can import files locally without publishing them.

## Verified local episode

Metrica Sports Sample Game 1, [provider README and usage terms](https://github.com/metrica-sports/sample-data/blob/e706dd506b360d69d9d123d5b8026e7294b13996/README.md), accessed December 10, 2026. The provider offers the anonymized samples for community analysis and requests attribution for public use. Raw and derived records are kept local because redistribution terms are unspecified.

Period 1, frames 5704–5932, every third frame, produced 77 observed samples (9.12 s), 22 player positions per sample and recorded ball in all 77. The source is 25 Hz. The recorded events include a pass at 230.44 s and an off-target shot at 236.92 s. The import converted normalized top-left coordinates to 105 × 68 m with no flip. Model assignments A11 and B25 as keepers were chosen from their positions near the respective goal lines, and remaining players use generic midfield roles. These assignments and the engine skill defaults are assumptions. Frame 5761 was tested with +X attack direction and the recorded passing player A8 manually selected for simulated possession. The real outcome is kept separate from model metrics.

Run the adapter from `backend/` with the three files downloaded from the revision above. Place the derived file outside the repository.

```sh
../.venv/bin/python metrica_clip.py /path/home.csv /path/away.csv /tmp/metrica-episode.json \
  --events /path/events.csv --period 1 --first 5704 --last 5932 \
  --home-keeper A11 --away-keeper B25 --revision e706dd506b360d69d9d123d5b8026e7294b13996
```

Import that JSON through **Import tracking**. Choose the model's keepers with the CLI flags. To specify a different outfield role assumption, set that player's role consistently on every row of the normalized JSON using the [tracking schema](TRACKING.md). Missing team frames or a changed lineup are skipped and counted. Missing or just-outside-pitch ball samples are omitted. Coordinates are never clamped to fabricate a source position. The lineage records source file SHA-256 hashes, frame IDs, cadence and keeper assignments. The continuation estimates velocity from adjacent valid samples and caps it at the model's speed limit.

For the one-click local demo, place the normalized file at `.tactitwin-local/metrica-episode.json` in the repository root. This path is ignored by Git. **Load local match** reads only that file from the loopback engine. The upload workflow also accepts a locally selected converted JSON.
