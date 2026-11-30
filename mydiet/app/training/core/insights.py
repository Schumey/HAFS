"""Statistics of the training days, plans, durations and the calendar (pure, read only; the panel's statistics tab).

The HAFS app computes the same figures from its local database (app/lib/stats.dart); keep both in step.
"""
from __future__ import annotations

import sqlite3
from collections import Counter
from datetime import date, datetime, timedelta
from statistics import median

from . import status as st
from . import targets

STALL_AFTER = 4          # workouts of a training day without a new best before an exercise counts as stalled
REST_MIN_S, REST_MAX_S = 10, 15 * 60   # gaps between two sets that count as a rest (shorter: same set, longer: a break)


def _since(now: datetime, tz, months: int) -> str:
    if not 0 <= months <= 120:
        raise ValueError("months must be 0 to 120")
    local = now.astimezone(tz) if tz else now
    return (local.date() - timedelta(days=round(months * 30.44))).isoformat() if months else ""


def _parse(text: str | None) -> datetime | None:
    try:
        d = datetime.fromisoformat((text or "").replace("Z", "+00:00"))
    except ValueError:
        return None
    return d.replace(tzinfo=None)


def routine_keys(conn: sqlite3.Connection, owner: str) -> tuple[dict[str, str], dict[str, str]]:
    """(routine id -> name, normalized name -> routine id). Imported workouts carry only the day's name: they join the
    routine of the same name (case and outer spaces do not matter), when exactly one routine has it."""
    names = {r["id"]: r["name"] for r in conn.execute("SELECT id, name FROM routine WHERE owner=? AND deleted=0", (owner,))}
    count = Counter(n.strip().casefold() for n in names.values())
    return names, {n.strip().casefold(): i for i, n in names.items() if count[n.strip().casefold()] == 1}


def day_key(routine_id: str | None, routine_name: str | None, by_name: dict[str, str]) -> str:
    return routine_id or by_name.get((routine_name or "").strip().casefold()) or "name:" + (routine_name or "")


def completion(conn: sqlite3.Connection, owner: str, workout_ids: list[str] | None = None) -> dict[str, dict]:
    """Workout id -> {planned, done, missing}: the sets the plan of the workout's routine asks for (as it is now),
    the ones done of them (sets beyond the plan do not count) and the exercises that fell short. Only workouts
    recorded with a routine whose plan has sets; imported workouts are left out (their plan is not known)."""
    where, args = "", [owner]
    if workout_ids is not None:
        if not workout_ids:
            return {}
        where = f" AND w.id IN ({','.join('?' * len(workout_ids))})"
        args += workout_ids
    out: dict[str, dict] = {}
    for r in conn.execute(
            "SELECT w.id wid, e.name, x.target_sets planned, (SELECT COUNT(*) FROM workout_set s WHERE s.workout_id=w.id "
            "AND s.exercise_id=x.exercise_id AND s.deleted=0 AND s.kind!='warmup') done "
            "FROM workout w JOIN routine_exercise x ON x.routine_id=w.routine_id AND x.deleted=0 AND COALESCE(x.target_sets, 0) > 0 "
            "JOIN exercise e ON e.id=x.exercise_id AND e.deleted=0 "
            f"WHERE w.owner=? AND w.deleted=0 AND COALESCE(w.routine_id, '') != ''{where} ORDER BY x.position", args):
        c = out.setdefault(r["wid"], {"planned": 0, "done": 0, "missing": []})
        c["planned"] += r["planned"]
        c["done"] += min(r["done"], r["planned"])
        if r["done"] < r["planned"]:
            c["missing"].append({"exercise": r["name"], "done": r["done"], "planned": r["planned"]})
    return out


def routine_trend(conn, owner, now, tz, params) -> dict:
    """How each training day developed: one entry per finished workout of the day, oldest first.

    `volume` sums weight × reps of the working sets. `factor` compares the heaviest set of every exercise with the
    same exercise in the first workout of the day in the range (reps for exercises without weight), averaged over the
    exercises weighted by their number of sets: 1.0 = like the start, 1.1 = 10 % more. `record`: an exercise beat its
    heaviest set (reps without weight) of all earlier workouts. `phase` is the nutrition phase of the workout,
    `planned`/`done` its sets against the plan (see `completion`).

    Per day `exercises` lists every exercise of the range with its factor (last against first workout in the range)
    and `stalled`: how many of its latest workouts of this day (all time) brought no new best.
    Days are grouped by the routine; imported workouts without one join the routine of the same name, or else form a
    day of their own. `months` limits the range (0 = everything). Days with at least one workout in the range, the
    most recently trained first."""
    since = _since(now, tz, int(params.get("months", 0)))
    names, by_name = routine_keys(conn, owner)
    ex_names = {r["id"]: r["name"] for r in conn.execute("SELECT id, name FROM exercise WHERE owner=?", (owner,))}
    days: dict[str, dict] = {}
    for r in conn.execute(
            "SELECT w.id wid, w.started_at, w.routine_id rid, w.routine_name rname, w.phase, s.exercise_id ex, s.weight, s.reps "
            "FROM workout w JOIN workout_set s ON s.workout_id=w.id AND s.deleted=0 AND s.kind!='warmup' AND COALESCE(s.reps, 0) > 0 "
            "WHERE w.owner=? AND w.deleted=0 AND w.ended_at IS NOT NULL "
            "AND (COALESCE(w.routine_id, '') != '' OR w.routine_name != '') ORDER BY w.started_at, s.done_at", (owner,)):
        key = day_key(r["rid"], r["rname"], by_name)
        day = days.setdefault(key, {"id": "" if key.startswith("name:") else key, "name": names.get(key) or r["rname"], "workouts": {}})
        w = day["workouts"].setdefault(r["wid"], {"workout_id": r["wid"], "date": (r["started_at"] or "")[:10], "phase": r["phase"] or "",
                                                  "volume": 0.0, "sets": 0, "ex": {}})
        weight, reps = r["weight"] or 0.0, r["reps"]
        w["volume"] += weight * reps
        w["sets"] += 1
        e = w["ex"].setdefault(r["ex"], {"weight": 0.0, "reps": 0, "sets": 0})
        e["weight"] = max(e["weight"], weight)
        e["reps"] = max(e["reps"], reps)
        e["sets"] += 1
    # records go over all training days in the order of the workouts
    best: dict[str, tuple[str, float]] = {}
    record: set[str] = set()
    for w in sorted((w for d in days.values() for w in d["workouts"].values()), key=lambda w: w["date"]):
        for ex, e in w["ex"].items():
            unit, value = ("kg", e["weight"]) if e["weight"] > 0 else ("reps", float(e["reps"]))
            old = best.get(ex)
            if old and old[0] == unit and value > old[1]:
                record.add(w["workout_id"])
            if not old or old[0] != unit or value > old[1]:
                best[ex] = (unit, value)
    done = completion(conn, owner, [w for d in days.values() for w in d["workouts"]])
    out = []
    for day in days.values():
        base: dict[str, tuple[str, float]] = {}   # exercise -> (unit, value) of its first workout in the range
        top: dict[str, dict] = {}                 # exercise -> best so far (all time), workouts since, last value
        sessions = []
        for w in day["workouts"].values():
            num = den = 0.0
            for ex, e in w["ex"].items():
                unit, value = ("kg", e["weight"]) if e["weight"] > 0 else ("reps", float(e["reps"]))
                t = top.get(ex)
                if t is None or t["unit"] != unit or value > t["best"]:
                    top[ex] = {"unit": unit, "best": value, "stalled": 0}
                else:
                    t["stalled"] += 1
                if w["date"] < since:
                    continue
                if ex not in base or base[ex][0] != unit:
                    base[ex] = (unit, value)
                top[ex].update(last=value, sets=e["sets"])
                num += e["sets"] * value / base[ex][1]
                den += e["sets"]
            if w["date"] < since:
                continue
            c = done.get(w["workout_id"])
            sessions.append({"workout_id": w["workout_id"], "date": w["date"], "volume": round(w["volume"], 1), "sets": w["sets"],
                             "factor": round(num / den, 3) if den else None, "phase": w["phase"], "record": w["workout_id"] in record,
                             "planned": c["planned"] if c else None, "done": c["done"] if c else None})
        if not sessions:
            continue
        exercises = [{"exercise_id": ex, "name": ex_names.get(ex, ""), "unit": b[0], "first": b[1], "last": top[ex]["last"],
                      "factor": round(top[ex]["last"] / b[1], 3) if b[1] else None, "sets": top[ex]["sets"],
                      "stalled": top[ex]["stalled"]} for ex, b in base.items()]
        exercises.sort(key=lambda e: (-(e["factor"] or 0), e["name"].casefold()))
        out.append({"id": day["id"], "name": day["name"], "sessions": sessions, "exercises": exercises})
    out.sort(key=lambda d: d["sessions"][-1]["date"], reverse=True)
    return {"routines": out, "stall_after": STALL_AFTER}


def plan_stats(conn, owner, now, tz, params) -> dict:
    """Per program in the range (`months`, 0 = everything): workouts per training day, when last, and how much of the
    plan was done (average of done/planned over the workouts recorded with the plan). `per_week` against
    `planned_per_week` (the days of the program's rhythm, None without one). Programs with a workout in the range first."""
    since = _since(now, tz, int(params.get("months", 0)))
    names, by_name = routine_keys(conn, owner)
    local = (now.astimezone(tz) if tz else now).date()
    routines: dict[str, dict] = {}
    programs: dict[str, dict] = {}
    for p in conn.execute("SELECT id, name, rhythm FROM program WHERE owner=? AND deleted=0 ORDER BY name COLLATE NOCASE", (owner,)):
        programs[p["id"]] = {"id": p["id"], "name": p["name"], "rhythm": p["rhythm"], "routines": []}
    for r in conn.execute("SELECT r.id, r.name, r.program_id FROM routine r WHERE r.owner=? AND r.deleted=0 ORDER BY r.position, r.name COLLATE NOCASE", (owner,)):
        if r["program_id"] in programs:
            row = {"id": r["id"], "name": r["name"], "workouts": 0, "last": None, "complete": 0, "rated": 0, "ratio_sum": 0.0}
            routines[r["id"]] = row
            programs[r["program_id"]]["routines"].append(row)
    rows = conn.execute("SELECT id, started_at, routine_id, routine_name FROM workout WHERE owner=? AND deleted=0 AND ended_at IS NOT NULL "
                        "AND started_at >= ? ORDER BY started_at", (owner, since)).fetchall()
    done = completion(conn, owner, [r["id"] for r in rows])
    first: str | None = None
    for r in rows:
        row = routines.get(day_key(r["routine_id"], r["routine_name"], by_name))
        if row is None:
            continue
        first = first or r["started_at"][:10]
        row["workouts"] += 1
        row["last"] = r["started_at"][:10]
        if (c := done.get(r["id"])) and c["planned"]:
            row["rated"] += 1
            row["ratio_sum"] += c["done"] / c["planned"]
            row["complete"] += c["done"] >= c["planned"]
    out = []
    for p in programs.values():
        total = sum(r["workouts"] for r in p["routines"])
        rated = sum(r["rated"] for r in p["routines"])
        start = date.fromisoformat(since) if since else (date.fromisoformat(first) if first else local)
        weeks = max(1.0, ((local - start).days + 1) / 7)
        rhythm = st.parse_rhythm(p["rhythm"] or "", len(p["routines"]))
        out.append({
            "id": p["id"], "name": p["name"], "workouts": total, "per_week": round(total / weeks, 1),
            "planned_per_week": len(rhythm) or None,
            "completion": round(sum(r["ratio_sum"] for r in p["routines"]) / rated, 3) if rated else None,
            "complete": sum(r["complete"] for r in p["routines"]), "rated": rated,
            "last": max((r["last"] for r in p["routines"] if r["last"]), default=None),
            "routines": [{"id": r["id"], "name": r["name"], "workouts": r["workouts"], "last": r["last"],
                          "completion": round(r["ratio_sum"] / r["rated"], 3) if r["rated"] else None,
                          "complete": r["complete"], "rated": r["rated"]} for r in p["routines"]],
        })
    out.sort(key=lambda p: (p["last"] or ""), reverse=True)
    return {"programs": out}


def rest_seconds(stamps: list[str]) -> list[float]:
    """Rests between the sets of one workout from their done_at stamps (gaps of REST_MIN_S to REST_MAX_S)."""
    ts = sorted(d for d in (_parse(s) for s in stamps) if d)
    gaps = [(b - a).total_seconds() for a, b in zip(ts, ts[1:])]
    return [g for g in gaps if REST_MIN_S <= g <= REST_MAX_S]


def durations(conn, owner, now, tz, params) -> dict:
    """Length of the finished workouts in the range (`months`) and the rest between their sets: per workout the
    minutes and the median rest, plus `rest_default` (the setting) to compare with."""
    since = _since(now, tz, int(params.get("months", 0)))
    sets: dict[str, list[str]] = {}
    for r in conn.execute("SELECT s.workout_id, s.done_at FROM workout_set s JOIN workout w ON w.id=s.workout_id AND w.deleted=0 "
                          "WHERE s.owner=? AND s.deleted=0 AND w.ended_at IS NOT NULL AND w.started_at >= ?", (owner, since)):
        sets.setdefault(r["workout_id"], []).append(r["done_at"])
    out = []
    for r in conn.execute("SELECT id, started_at, ended_at, routine_name FROM workout WHERE owner=? AND deleted=0 AND ended_at IS NOT NULL "
                          "AND started_at >= ? ORDER BY started_at", (owner, since)):
        a, b = _parse(r["started_at"]), _parse(r["ended_at"])
        minutes = round((b - a).total_seconds() / 60) if a and b and b > a else 0
        if not 0 < minutes <= 6 * 60:
            continue      # imported workouts without times, forgotten stops
        rests = rest_seconds(sets.get(r["id"], []))
        out.append({"workout_id": r["id"], "date": r["started_at"][:10], "routine": r["routine_name"], "minutes": minutes,
                    "rest_s": round(median(rests)) if rests else None})
    rest = targets.get_pref(conn, owner, "rest_default")
    return {"workouts": out, "rest_default": int(rest) if rest.isdigit() else 90}


def calendar(conn, owner, now, tz, params) -> dict:
    """Finished workouts per day of the last 53 weeks (Monday of the first week to today) and the streaks of weeks with
    at least one workout: `current` (up to this week, or last week while this one has none yet) and `longest`."""
    local = (now.astimezone(tz) if tz else now).date()
    start = local - timedelta(days=local.weekday()) - timedelta(weeks=52)
    days: Counter[str] = Counter()
    weeks: set[date] = set()
    for r in conn.execute("SELECT started_at FROM workout WHERE owner=? AND deleted=0 AND ended_at IS NOT NULL", (owner,)):
        try:
            d = date.fromisoformat((r["started_at"] or "")[:10])
        except ValueError:
            continue
        weeks.add(d - timedelta(days=d.weekday()))
        if start <= d <= local:
            days[d.isoformat()] += 1
    longest = run = 0
    prev: date | None = None
    for w in sorted(weeks):
        run = run + 1 if prev and (w - prev).days == 7 else 1
        longest = max(longest, run)
        prev = w
    week = local - timedelta(days=local.weekday())
    if week not in weeks:
        week -= timedelta(weeks=1)
    current = 0
    while week in weeks:
        current += 1
        week -= timedelta(weeks=1)
    return {"start": start.isoformat(), "today": local.isoformat(), "days": dict(days), "current": current, "longest": longest}


def insights(conn, owner, now, tz, params) -> dict:
    """Everything of the statistics tab in one go (`months` for the range)."""
    return {**routine_trend(conn, owner, now, tz, params), **plan_stats(conn, owner, now, tz, params),
            "durations": durations(conn, owner, now, tz, params), "calendar": calendar(conn, owner, now, tz, params)}
