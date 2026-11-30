from datetime import datetime, timezone

import pytest

from core import db, sync, webview

OWNER = "u1"
T = "2026-11-01T10:00:00+00:00"
NOW = datetime(2026, 11, 11, 12, tzinfo=timezone.utc)   # a Wednesday


@pytest.fixture
def conn():
    c = db.connect(":memory:")
    sync.push(c, OWNER, {
        "exercise": [{"id": "bench", "name": "Bankdrücken", "kind": "strength", "muscles_primary": "chest", "updated_at": T},
                     {"id": "row", "name": "Rudern", "kind": "strength", "muscles_primary": "lats", "updated_at": T}],
        "program": [{"id": "p1", "name": "OK", "rhythm": "1,4", "updated_at": T}],
        "routine": [{"id": "r1", "program_id": "p1", "name": "Push", "position": 0, "updated_at": T},
                    {"id": "r2", "program_id": "p1", "name": "Pull", "position": 1, "updated_at": T}],
        "routine_exercise": [{"id": "x1", "routine_id": "r1", "exercise_id": "bench", "position": 0, "target_sets": 3, "updated_at": T},
                             {"id": "x2", "routine_id": "r1", "exercise_id": "row", "position": 1, "target_sets": 2, "updated_at": T}],
    })
    return c


def workout(conn, wid, day, sets, routine_id="r1", name="Push", phase="", minutes=60):
    sync.push(conn, OWNER, {"workout": [{"id": wid, "started_at": f"{day}T10:00:00", "ended_at": f"{day}T{10 + minutes // 60}:{minutes % 60:02d}:00",
                                         "routine_id": routine_id, "routine_name": name, "phase": phase, "updated_at": T}],
                            "workout_set": [{"id": f"{wid}-{i}", "workout_id": wid, "exercise_id": ex, "set_no": i, "weight": w, "reps": r,
                                             "kind": "work", "done_at": f"{day}T10:{i * 2:02d}:00", "updated_at": T}
                                            for i, (ex, w, r) in enumerate(sets, 1)]})


def run(conn, q, **params):
    return webview.run(conn, OWNER, q, params, NOW, timezone.utc)


FULL = [("bench", 60, 8)] * 3 + [("row", 50, 10)] * 2


def test_completion_counts_the_planned_sets_and_names_what_is_missing(conn):
    workout(conn, "w1", "2026-11-02", FULL + [("bench", 60, 8)])            # an extra set does not count twice
    workout(conn, "w2", "2026-11-05", [("bench", 60, 8)] * 2)               # one bench set short, no rows
    workout(conn, "w3", "2026-11-06", [("row", 50, 10)], routine_id=None, name="Import")
    page = {w["id"]: w for w in run(conn, "workouts")["workouts"]}
    assert page["w1"]["completion"] == {"planned": 5, "done": 5, "missing": []}
    assert page["w2"]["completion"]["done"] == 2
    assert page["w2"]["completion"]["missing"] == [{"exercise": "Bankdrücken", "done": 2, "planned": 3},
                                                   {"exercise": "Rudern", "done": 0, "planned": 2}]
    assert page["w3"]["completion"] is None                                 # the plan of an imported workout is not known
    assert run(conn, "workout", id="w2")["completion"]["planned"] == 5


def test_trend_marks_records_phases_completion_and_stalled_exercises(conn):
    workout(conn, "w1", "2026-09-01", FULL, phase="cut")
    for i, d in enumerate(["2026-09-08", "2026-09-15", "2026-09-22", "2026-09-29"]):
        workout(conn, f"s{i}", d, FULL, phase="cut")                       # bench stays at 60: no new best four times
    workout(conn, "w2", "2026-10-06", [("bench", 62.5, 8)] * 3 + [("row", 50, 10)], phase="bulk")
    day = run(conn, "routine_trend")["routines"][0]
    last = day["sessions"][-1]
    assert last["record"] is True and day["sessions"][1]["record"] is False
    assert (last["phase"], day["sessions"][0]["phase"]) == ("bulk", "cut")
    assert (last["planned"], last["done"]) == (5, 4)
    ex = {e["name"]: e for e in day["exercises"]}
    assert ex["Bankdrücken"]["factor"] == pytest.approx(62.5 / 60, abs=0.001) and ex["Bankdrücken"]["stalled"] == 0
    assert ex["Rudern"]["stalled"] == 5 and ex["Rudern"]["sets"] == 1
    assert run(conn, "routine_trend")["stall_after"] == 4


def test_trend_range_keeps_records_and_stalls_from_before(conn):
    workout(conn, "w1", "2026-01-05", [("bench", 80, 5)])
    workout(conn, "w2", "2026-11-02", [("bench", 70, 5)])
    day = run(conn, "routine_trend", months=3)["routines"][0]
    assert [s["workout_id"] for s in day["sessions"]] == ["w2"]
    assert day["sessions"][0]["record"] is False                            # 80 kg in January still is the best
    assert day["exercises"][0]["stalled"] == 1


def test_plan_stats_per_program_and_training_day(conn):
    workout(conn, "w1", "2026-10-26", FULL)
    workout(conn, "w2", "2026-11-02", FULL[:4])
    workout(conn, "w3", "2026-11-05", [("row", 50, 10)], routine_id=None, name="pull")   # imported, joins "Pull"
    p = run(conn, "plan_stats", months=1)["programs"][0]
    assert p["name"] == "OK" and p["workouts"] == 3 and p["planned_per_week"] == 2
    push, pull = p["routines"]
    assert (push["workouts"], push["complete"], push["rated"], push["completion"]) == (2, 1, 2, 0.9)
    assert (pull["workouts"], pull["last"], pull["completion"]) == (1, "2026-11-05", None)
    assert p["completion"] == 0.9


def test_durations_and_rest(conn):
    workout(conn, "w1", "2026-11-02", FULL, minutes=75)
    workout(conn, "w2", "2026-11-03", FULL, minutes=0)                      # no length: left out
    d = run(conn, "durations", months=0)
    assert [(w["workout_id"], w["minutes"], w["rest_s"]) for w in d["workouts"]] == [("w1", 75, 120)]
    assert d["rest_default"] == 90


def test_calendar_and_week_streaks(conn):
    for d in ["2026-10-19", "2026-10-26", "2026-10-28", "2026-11-02", "2025-06-02", "2025-06-09", "2025-06-16", "2025-06-23"]:
        workout(conn, "w" + d, d, [("bench", 60, 8)])
    c = run(conn, "calendar")
    assert c["start"] == "2025-11-10" and c["today"] == "2026-11-11"
    assert c["days"]["2026-10-26"] == 1 and "2025-06-02" not in c["days"]
    assert (c["current"], c["longest"]) == (3, 4)                             # this week has none yet: up to last week


def test_insights_bundles_everything(conn):
    workout(conn, "w1", "2026-11-02", FULL)
    r = run(conn, "insights", months=12)
    assert {"routines", "programs", "durations", "calendar", "stall_after"} <= r.keys()
