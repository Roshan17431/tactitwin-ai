# Technical and data reference guide

- OpenCV homography tutorial: https://docs.opencv.org/4.x/d7/dff/tutorial_feature_homography.html — planar point transformation. Verify exact installed Python APIs before implementation. Ground-plane mapping is appropriate to player footpoints, not arbitrary airborne ball positions. Use independent ground landmarks for error checking, not only the four fitting points.
- Metrica Sports sample tracking and event data: https://github.com/metrica-sports/sample-data — reuse V3 adapter and local source manifest. Verify allowed local processing, demonstration and derivation; no redistribution assumed. Additional episodes/matches require verified permissions and consistent coordinate normalization.
- Optional detector runtime: select an available small CPU-friendly local detector only after checking actual model-weight and code licenses, supported arm64/macOS runtime, download size and checksums. Do not assume a repository code license automatically covers weights or its training dataset. Use optional extras/pinned versions; existing app runs without them.

## Video
Prefer a short, consented/owned fixed-camera football clip filmed with stable camera, visible pitch markings and contrasting bibs. No copyrighted broadcast download, biometric identification or face recognition. Record authorization, camera/view, original dimensions/fps, clip timestamps, file hash, calibration points, reprojection diagnostics, detection/model version and manual corrections. No footage included in this ZIP. Do not commit raw video or restricted derivatives; local-only storage with cleanup. Use explicit team/role/ball confirmation; no fabrication of hidden players.

## Model evaluation manifest
For each permitted dataset: match/episode IDs, source revision and hash, acquisition terms/attribution, coordinate transform, frame sampling, quality exclusions, split assignment and preprocessing version. Prevent overlapping windows and same match leaking across fit and test; if only one match/episode exists, label evaluation exploratory and avoid claims of generalization. Do not infer counterfactual ground truth from recorded trajectories.

## Video Desk implementation

The desk decodes local MP4/WebM through the browser and uses the presented frame's media time. It sends only a reviewed canonical annotation document to the loopback engine. The clip is bounded to 40 MiB, 5–30 s and 1920 × 1080 (or portrait equivalent). Unloading releases the object URL and cancels pending work. Codec and rotation support are those of the tested browser. [Presented-frame timestamp API](https://developer.mozilla.org/en-US/docs/Web/API/HTMLVideoElement/requestVideoFrameCallback)

The original bundled synthetic clip was generated at 640 × 360, 10 fps, 6 s with the [Swift geometry generator](../frontend/tools/generate-fixed-camera.swift). It contains no recording of identifiable people. No permissioned fixed-camera match video was supplied, so no detector precision/recall, real-video position error or ID-switch rate has been established.

Fit a planar map using the four corners in clockwise image order. The independent centre check requires error ≤2.5 m and ≤2.5% of the image diagonal. It must pass again for every exported snapshot. A fixed camera and visible corners are operator requirements. A centre check can miss motion that keeps the centre fixed. Annotation IDs remain user-assigned, ghosts from nearby annotated frames are suggestions, and occlusions remain missing. A reviewed frame with at least two players and exactly one keeper per side can initialize a simulation. A full 11v11 snapshot requires 22 recorded positions. The local manifest retains SHA-256, decoded dimensions, duration, corner clicks, centre error and actual presentation time. The reviewed single snapshot starts at zero velocity.

V4 preserves the V3 clip at `.tactitwin-local/metrica-episode.json` and can prefer an enhanced sibling named `metrica-episode-v4.json`. Re-run the V3 local conversion command with the V4 adapter and use that output name to enable source pass positions. The retained Metrica event at frame 5761 advances 22.05 m along X. The adapter does not infer completion from the next event.

## Forecast evaluation protocol

Use anonymized Metrica Sports Sample Game 1 for development checks and Sample Game 2 as a held-out match. Both CSV groups are pinned to revision `e706dd506b360d69d9d123d5b8026e7294b13996`. Analysis is local, with provider attribution and no redistribution of raw tracking. [Provider README and terms](https://github.com/metrica-sports/sample-data/blob/e706dd506b360d69d9d123d5b8026e7294b13996/README.md)

Predeclared `metrica-forecast-1` selects the first 24 eligible Home pass starts per match during the first 15 minutes of period one, stopping after at most 160 candidate events. Selected starts are separated by at least 100 source frames. Each window requires an aligned prior sample at −0.20 s and complete 22-player observations every 0.20 s through +3 s. Out-of-pitch observations are treated as missing. The declared keepers A11 and B25 must be on opposing goal-line sides, and the recorded passer must be within 2.5 m of the observed ball at the start. Source roles outside the keepers and all playing attributes are model assumptions. Observations and projections share a 105 × 68 m pitch. Initial speed uses only the prior sample and the initial frame, capped at 6.5 m/s.

Score player ADE and FDE at 1, 2 and 3 s, with separate ground-projected ball errors on observed samples. Predictions share the same initial poses and start with the ball at the recorded passer. Constant-position freezes all entities. Constant-velocity uses backward player velocities and the initial possessor's velocity for the ball, clipped to the pitch. The unchanged default simulator uses seeds 77, 337, 1107 and 2718. Its result is expected Euclidean error across those seeds, holding the last simulated pose after a terminal event and reporting the fraction of evaluation times reached before that hold. There is no best-of-N selection.

One independent holdout match supports a descriptive match-level check. This dataset does not support fitting, calibration of event probabilities, confidence intervals across matches, causal conclusions, or a generalization claim. If either split has no qualifying window, the evaluator labels available results exploratory. Raw source hashes, selection/exclusion counts, seeds and a protocol hash are recorded in the local model card.

Place the permitted raw files in ignored local storage, then create `.tactitwin-local/evaluation-input.json`. The match file paths are relative to this manifest. The same match identifier or reused tracking file digest cannot be used in both groups.

```json
{
  "matches": [
    {
      "id": "Sample_Game_1",
      "split": "development",
      "revision": "e706dd506b360d69d9d123d5b8026e7294b13996",
      "home": "evaluation-sources/Sample_Game_1/RawTrackingData_Home_Team.csv",
      "away": "evaluation-sources/Sample_Game_1/RawTrackingData_Away_Team.csv",
      "events": "evaluation-sources/Sample_Game_1/RawEventsData.csv",
      "homeKeeper": "A11",
      "awayKeeper": "B25"
    },
    {
      "id": "Sample_Game_2",
      "split": "holdout",
      "revision": "e706dd506b360d69d9d123d5b8026e7294b13996",
      "home": "evaluation-sources/Sample_Game_2/RawTrackingData_Home_Team.csv",
      "away": "evaluation-sources/Sample_Game_2/RawTrackingData_Away_Team.csv",
      "events": "evaluation-sources/Sample_Game_2/RawEventsData.csv",
      "homeKeeper": "A11",
      "awayKeeper": "B25"
    }
  ]
}
```

Rename the downloaded provider CSVs to match these local paths or edit the manifest paths. From the repository root run:

```sh
.venv/bin/python backend/evaluate.py .tactitwin-local/evaluation-input.json
```

The loopback Model Card serves the bounded aggregate artifact under `.tactitwin-local/model-card.json`. It has no route for raw CSVs. The existing Metrica tracking replay uses a separate 9.12 s normalized clip.
