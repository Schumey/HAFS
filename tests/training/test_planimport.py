import json

import pytest

from core import planimport
from core.store import Store

PLAN = {
    "name": "Oberkörper/Unterkörper",
    "weekdays": [1, 4],
    "days": [
        {"name": "Oberkörper", "exercises": [
            {"name": "Flachbankdrücken Langhantel", "sets": 4, "reps": "6-8", "rest": 150},
            {"name": "Seated cable row", "sets": 3, "reps": "8–12", "superset": "A"},     # English catalog name
            {"name": "facepulls", "sets": 3, "reps": 15, "superset": "A"},                # case does not matter
            {"name": "Langhantel Flachbankdrücken", "sets": 2},                           # same exercise again: dropped
            {"name": "Zottman Curls", "sets": 3, "reps_min": 10, "reps_max": 12},       # unknown: new exercise
        ]},
        {"name": "Unterkörper", "exercises": [
            {"name": "Rumaenisches Kreuzheben", "sets": 3, "reps": "8-10", "superset": "B"},  # umlaut spelled out, lone label
            "Zottman Curls",
        ]},
    ],
}


@pytest.fixture
def store(tmp_path):
    s = Store(str(tmp_path / "t.db"))
    s.init()
    return s


def test_preview_matches_names(store):
    text = "Hier ist Dein Plan:\n```json\n" + json.dumps(PLAN, ensure_ascii=False) + "\n```\nViel Erfolg!"
    out = store.import_plan("u1", text, dry_run=True)
    plan = out["plan"]
    assert plan["name"] == "Oberkörper/Unterkörper" and plan["weekdays"] == [1, 4]
    upper, lower = plan["days"]
    assert [x["matched"] for x in upper["exercises"]] == [
        "Flachbankdrücken Langhantel", "Rudern am Seilzug (sitzend)", "Facepulls", None]
    bench, row, face, zottman = upper["exercises"]
    assert (bench["sets"], bench["reps_min"], bench["reps_max"], bench["rest_s"]) == (4, 6, 8, 150)
    assert (row["reps_min"], row["reps_max"], row["superset"], face["superset"]) == (8, 12, "A", "A")
    assert (face["reps_min"], face["reps_max"]) == (15, 15)
    assert zottman["id"] is None and (zottman["reps_min"], zottman["reps_max"]) == (10, 12)
    assert lower["exercises"][0]["matched"] == "Rumänisches Kreuzheben" and lower["exercises"][0]["superset"] == ""
    assert out["summary"] == {"days": 2, "exercises": 6, "matched": 4, "new": ["Zottman Curls"]}
    assert "program_id" not in out
    assert store.has_data("u1")["programs"] == 0


def test_import_saves_program_routines_and_new_exercise(store):
    out = store.import_plan("u1", json.dumps(PLAN), dry_run=False)
    with store._conn() as conn:
        program = conn.execute("SELECT * FROM program WHERE id=?", (out["program_id"],)).fetchone()
        assert (program["name"], program["rhythm"], program["origin"]) == ("Oberkörper/Unterkörper", "1,4", "import")
        routines = conn.execute("SELECT id, name, position FROM routine WHERE program_id=? ORDER BY position", (program["id"],)).fetchall()
        assert [r["name"] for r in routines] == ["Oberkörper", "Unterkörper"]
        zottman = conn.execute("SELECT id FROM exercise WHERE owner='u1' AND name='Zottman Curls'").fetchall()
        assert len(zottman) == 1    # used on two days, created once
        rows = conn.execute("SELECT * FROM routine_exercise WHERE routine_id=? ORDER BY position", (routines[0]["id"],)).fetchall()
        assert [r["target_sets"] for r in rows] == [4, 3, 3, 3]
        assert rows[3]["exercise_id"] == zottman[0]["id"] and rows[1]["superset_group"] == "A"
    # the client sees everything with its next pull
    pulled = store.pull("u1", None, 10000)["records"]
    assert len(pulled["routine_exercise"]) == 6 and pulled["program"][0]["origin"] == "import"


def test_weekdays_only_with_one_per_day(store):
    plan = {"weekdays": [1, 3, 5], "days": [{"name": "A", "exercises": ["Dips"]}]}
    out = store.import_plan("u1", json.dumps(plan), dry_run=False, fallback_name="Mein Import")
    assert out["plan"]["weekdays"] == []
    with store._conn() as conn:
        assert conn.execute("SELECT name, rhythm FROM program").fetchone()[:] == ("Mein Import", "")


@pytest.mark.parametrize("bad", ["", "kein json", '{"days": 5}', '{"days": [{"name": "A", "exercises": []}]}', "{broken", "[1, 2]"])
def test_rejects_unusable_text(store, bad):
    with pytest.raises(ValueError):
        store.import_plan("u1", bad, dry_run=True)


def test_close_spelling_but_not_far_off():
    known = {planimport._fold("Klimmzüge mit Obergriff"): ("e1", "Klimmzüge mit Obergriff")}
    assert planimport.match("Klimmzuege Obergriff", known) == ("e1", "Klimmzüge mit Obergriff")
    assert planimport.match("Klimmzug mit Obergriff", known) == ("e1", "Klimmzüge mit Obergriff")
    assert planimport.match("Kniebeuge", known) is None


def test_everyday_names_mean_the_usual_variant(store):
    """A trained incline press must not win over the flat bench for plain "Bankdrücken"."""
    with store._conn() as conn:
        from core import catalog
        catalog.seed(conn, "u1")
        incline = conn.execute("SELECT id FROM exercise WHERE catalog_key='incline_press_dumbbell'").fetchone()[0]
    t = "2026-11-01T10:00:00+00:00"
    store.push("u1", {"workout": [{"id": "w", "started_at": "2026-11-01T10:00:00", "updated_at": t}],
                      "workout_set": [{"id": f"s{i}", "workout_id": "w", "exercise_id": incline, "set_no": i, "weight": 20,
                                       "reps": 10, "kind": "work", "updated_at": t} for i in range(1, 6)]})
    plan = {"days": [{"name": "A", "exercises": [
        "Kurzhantel-Bankdrücken", "Bankdrücken (Kurzhantel)", "Bankdrücken", "Kniebeugen", "Squat", "Schrägbankdrücken Kurzhantel"]}]}
    names = [x["matched"] for x in store.import_plan("u1", json.dumps(plan), dry_run=True)["plan"]["days"][0]["exercises"]]
    assert names == ["Flachbankdrücken Kurzhantel", "Flachbankdrücken Langhantel",
                     "Kniebeuge Langhantel Schulterauflage (stehend)", "Schrägbankdrücken Kurzhantel (positiv)"]


def test_rowing_is_not_the_rowing_machine(store):
    plan = {"days": [{"name": "A", "exercises": ["Rudern", "Rudern am Gerät", "Butterfly", "Seitheben", "Rudergerät"]}]}
    names = [x["matched"] for x in store.import_plan("u1", json.dumps(plan), dry_run=True)["plan"]["days"][0]["exercises"]]
    assert names == ["Rudern am Seilzug (sitzend)", "Rudern am Gerät (sitzend)", "Butterflys am Gerät (sitzend)",
                     "Seitheben Kurzhantel (stehend)", "Rudergerät"]
