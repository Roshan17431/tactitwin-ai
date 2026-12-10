import json

import pytest

from app.tracking import parse_tracking


def team(side, rows):
    return f",,,{side},,Ball,\n,,,,,,\nPeriod,Frame,Time [s],Player1,,Ball,\n" + "\n".join(rows)


def convert(home, away):
    from app.metrica import convert_episode

    return convert_episode(home, away, period=2, first=80, last=84, stride=1, home_keeper="A1",
                           away_keeper="B1", match="sample", revision="test", kind="synthetic")


def test_metrica_joins_period_and_frame_and_keeps_missing_ball_missing():
    home = team("Home", ["1,80,1,.5,.5,.5,.5", "2,80,2,0,0,.5,.5", "2,81,2.04,.5,.5,NaN,NaN",
                         "2,83,2.12,.9,.9,.9,.9", "2,84,2.16,1,1,NaN,NaN"])
    away = team("Away", ["2,80,2,1,1,.5,.5", "2,81,2.04,.5,.5,NaN,NaN", "2,84,2.16,0,0,NaN,NaN"])
    document = convert(home, away)
    clip = parse_tracking(json.dumps(document), "json")
    assert [f.sourceFrame for f in clip.frames] == [80, 81, 84]
    assert [(p.x, p.y) for p in clip.frames[0].players] == [(0, 0), (105, 68)]
    assert [(p.x, p.y) for p in clip.frames[1].players] == [(52.5, 34), (52.5, 34)]
    assert clip.frames[0].ball.x == 52.5
    assert clip.frames[1].ball is None
    assert clip.metadata.lineage.droppedFrames == 2


def test_metrica_rejects_duplicate_rows_and_inconsistent_ball():
    base = ["2,80,2,0,0,.3,.3", "2,81,2.04,0,0,.3,.3"]
    with pytest.raises(ValueError, match="Duplicate"):
        convert(team("Home", [*base, base[1]]), team("Away", base))
    with pytest.raises(ValueError, match="Ball observations disagree"):
        convert(team("Home", base), team("Away", [row.replace(".3", ".7") for row in base]))
