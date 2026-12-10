import json

import pytest

from app.arena_protocol import (
    Target, apply_moves, canonical, commitment, design_seeds, make_challenge, source_scenario,
    validate_moves, verify_reveal,
)


def test_arena_canonical_commitment_and_private_disjoint_bank():
    source, manifest, reveal = make_challenge("full", used=set(), random_seed=iter([7, 7, 8, 9, 10]).__next__)
    assert manifest.scenarioId == "full-pitch-channel"
    assert len(source.players) == 22
    assert tuple(draw.seed for draw in reveal.evaluation) == (8, 9, 10)
    assert not design_seeds(manifest.design) & {8, 9, 10}
    value = commitment(manifest, reveal)
    verify_reveal(source, manifest, reveal, value)
    assert canonical({"b": 1, "a": ["£", 2]}) == '{"a":["£",2],"b":1}'.encode()
    assert commitment(type(manifest).model_validate(json.loads(manifest.model_dump_json())), reveal) == value
    with pytest.raises(ValueError, match="commitment"):
        verify_reveal(source, manifest, reveal.model_copy(update={"salt": "0" * 64}), value)
    with pytest.raises(ValueError, match="banks"):
        bad = reveal.evaluation[0].model_copy(update={"seed": manifest.design.seed})
        verify_reveal(source, manifest, reveal.model_copy(update={"evaluation": (bad, *reveal.evaluation[1:])}), value)


def test_arena_frozen_geometry_and_move_caps():
    source = source_scenario()
    defenders = {p.id: p for p in source.players if p.team == "B" and p.role != "Keeper"}
    p = defenders["B4"]
    move = Target(id=p.id, x=p.x-1.2, y=p.y)
    assert validate_moves(source, (move,)) == (move,)
    changed = apply_moves(source, (move,))
    assert changed.ball == source.ball
    assert [p for p in changed.players if p.id != move.id] == [p for p in source.players if p.id != move.id]
    assert p.x == 88
    assert validate_moves(source, ()) == ()
    with pytest.raises(ValueError, match="two defenders"):
        validate_moves(source, (move, move, move))
    with pytest.raises(ValueError, match="once"):
        validate_moves(source, (move, move))
    with pytest.raises(ValueError, match="3 m"):
        validate_moves(source, (Target(id=p.id, x=p.x+3.01, y=p.y),))
    with pytest.raises(ValueError, match="eligible"):
        validate_moves(source, (Target(id="A7", x=1, y=1),))
    # Adapt synthetic positions only to isolate the existing spacing and boundary rules.
    b = defenders["B3"] if "B3" in defenders else next(player for player in defenders.values() if player.id != p.id)
    beside = apply_moves(source, (Target(id=b.id, x=p.x+1.8, y=p.y),))
    with pytest.raises(ValueError, match="0.85"):
        validate_moves(beside, (Target(id=p.id, x=p.x+1.8, y=p.y),))
    edge = apply_moves(source, (Target(id=p.id, x=.2, y=p.y),))
    with pytest.raises(ValueError, match="inside"):
        validate_moves(edge, (Target(id=p.id, x=-.2, y=p.y),))
