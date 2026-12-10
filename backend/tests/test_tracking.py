import json

import pytest


def example():
    return {
        "version": 1,
        "metadata": {
            "name": "Tracking test", "kind": "synthetic", "source": "Test fixture", "license": "Test fixture",
            "units": "m", "coordinateOrigin": "center",
            "pitch": {"length": 60, "width": 38, "goalWidth": 5},
        },
        "rows": [
            {"timestamp_s": t, "player_id": pid, "team": team, "role": role, "x_m": x + t, "y_m": y}
            for t in (0, .25, .5)
            for pid, team, role, x, y in [("A8", "A", "Midfield", -3, 1), ("B1", "B", "Keeper", 16, 0)]
        ],
    }


def test_center_origin_and_neighbour_velocity_and_json_roundtrip():
    from app.tracking import parse_tracking, tracking_document

    clip = parse_tracking(json.dumps(example()), "json")
    assert clip.metadata.coordinateOrigin == "top-left"
    assert clip.metadata.attackDirection is None
    assert len(clip.frames) == 3
    assert clip.frames[0].ball is None
    player = clip.frames[1].players[0]
    assert (player.x, player.y, player.vx, player.vy) == (27.25, 20.0, 1.0, 0.0)
    again = parse_tracking(json.dumps(tracking_document(clip)), "json")
    assert again.frames == clip.frames
    assert again.metadata == clip.metadata


def test_csv_ball_ownership_and_unknown_possession():
    from app.tracking import parse_tracking

    metadata = json.dumps(example()["metadata"])
    header = "timestamp_s,player_id,team,role,x_m,y_m,owner_id"
    rows = ["0,A8,A,Midfield,-3,1,", "0,B1,B,Keeper,16,0,", "0,ball,,,-3,1,A8",
            "0.2,A8,A,Midfield,-2.8,1,", "0.2,B1,B,Keeper,16,0,", "0.2,ball,,,-2.8,1,"]
    clip = parse_tracking("\n".join(["# " + metadata, header, *rows]), "csv")
    assert clip.frames[0].ball.owner == "A8"
    assert clip.frames[0].ownerKnown
    assert clip.frames[1].ball.owner is None
    assert not clip.frames[1].ownerKnown


@pytest.mark.parametrize("problem", ["duplicate", "missing", "bounds", "order", "units", "keeper", "nonfinite"])
def test_rejects_invalid_tracking_rows(problem):
    from app.tracking import parse_tracking

    document = example()
    rows = document["rows"]
    if problem == "duplicate":
        rows.insert(1, dict(rows[0]))
    if problem == "missing":
        rows.pop()
    if problem == "bounds":
        rows[0]["x_m"] = -40
    if problem == "order":
        rows[0]["timestamp_s"] = 1
    if problem == "units":
        document["metadata"]["units"] = "ft"
    if problem == "keeper":
        for row in rows:
            row["role"] = "Midfield"
    if problem == "nonfinite":
        rows[0]["x_m"] = float("nan")
    with pytest.raises(ValueError):
        parse_tracking(json.dumps(document), "json")


def test_rejects_truncated_and_oversized_file_content():
    from app.tracking import MAX_FILE_BYTES, parse_tracking

    with pytest.raises(ValueError, match="JSON"):
        parse_tracking('{"version":1,"rows":[', "json")
    with pytest.raises(ValueError, match="MiB"):
        parse_tracking(" " * (MAX_FILE_BYTES + 1), "csv")
