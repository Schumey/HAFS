"""Import a training plan written elsewhere (by Claude, ChatGPT, a coach) as JSON text.

The plan names its exercises instead of using ids, so every name is matched against the user's exercises: the exact
name, the catalog's German and English names and aliases, a close spelling, then a known name containing every word.
Names that match nothing become new exercises when the plan is taken. A preview (dry run) shows what each name was matched to before anything is saved.

    {"name": "Oberkörper/Unterkörper", "weekdays": [1, 2, 4, 5],
     "days": [{"name": "Oberkörper A", "exercises": [
        {"name": "Flachbankdrücken Langhantel", "sets": 4, "reps": "6-8", "rest": 150},
        {"name": "Rudern am Seilzug (sitzend)", "sets": 3, "reps": "8-12", "superset": "A"}]}]}

`reps` may be a number, "8-12" or given as `reps_min`/`reps_max`; `rest` (or `rest_s`) is in seconds; `weekdays`
(1 = Monday) is used only with exactly one weekday per day. Prose or code fences around the JSON are ignored.
"""
from __future__ import annotations

import difflib
import json
import re
import sqlite3
import unicodedata
import uuid
from datetime import datetime, timezone
from typing import Any

from . import catalog

MAX_DAYS = 7
MAX_EXERCISES_PER_DAY = 15
MATCH_CUTOFF = 0.86
_KINDS = ("strength", "bodyweight", "time", "cardio")
# Everyday names that mean one usual variant: "Bankdrücken" without more is the flat bench, "Squat" the back squat.
GENERIC = {
    "Bankdrücken": "bench_press_barbell", "Bankdrücken Langhantel": "bench_press_barbell", "Bench press": "bench_press_barbell",
    "Bankdrücken Kurzhantel": "bench_press_dumbbell", "Kurzhantel Bankdrücken": "bench_press_dumbbell",
    "Kniebeuge": "squat_barbell", "Kniebeugen": "squat_barbell", "Kniebeuge Langhantel": "squat_barbell",
    "Squat": "squat_barbell", "Squats": "squat_barbell", "Back squat": "squat_barbell",
    "Kreuzheben": "deadlift_barbell", "Deadlift": "deadlift_barbell",
    "Klimmzüge": "pull_up_overhand", "Klimmzug": "pull_up_overhand", "Pull-ups": "pull_up_overhand",
    "Latziehen": "lat_pulldown_machine", "Latzug": "lat_pulldown_machine", "Lat pulldown": "lat_pulldown_machine",
    "Schulterdrücken": "shoulder_press_barbell", "Military Press": "shoulder_press_barbell",
    "Beinpresse": "leg_press_machine",
    "Butterfly": "pec_fly_machine", "Butterflys": "pec_fly_machine",
    "Crunches": "crunch_floor", "Crunch": "crunch_floor",
    "Rudern": "row_seated_cable", "Seated row": "row_seated_cable", "Rudern Kabel": "row_seated_cable",
    "Seitheben": "lateral_raise_dumbbell", "Lateral raise": "lateral_raise_dumbbell",
}
_STOP = {"am", "an", "mit", "zur", "zum", "der", "die", "das", "und", "the", "with", "on", "a", "im", "in"}


def _fold(name: str) -> str:
    """Lower case, umlauts spelled out, accents and punctuation gone, filler words dropped."""
    s = name.casefold().replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("ß", "ss")
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return " ".join(w for w in re.split(r"[^a-z0-9]+", s) if w and w not in _STOP)


def _bare(name: str) -> str:
    """Without a trailing note in brackets, e.g. 'Bench Press (Barbell)' -> 'Bench Press'."""
    return re.sub(r"\s*\([^)]*\)\s*$", "", name).strip()


def known_names(conn: sqlite3.Connection, owner: str) -> tuple[dict[str, tuple[str, str]], dict[str, int | None]]:
    """Folded name -> (exercise id, its own name) for every way an exercise can be called, and a rank per id for
    loose matches (the most trained first, then the catalog's order, which names the usual variant first)."""
    rows = conn.execute(
        "SELECT e.id, e.name, e.catalog_key, e.kind, (SELECT COUNT(*) FROM workout_set s WHERE s.exercise_id=e.id AND s.deleted=0) n "
        "FROM exercise e WHERE e.owner=? AND e.deleted=0", (owner,)).fetchall()
    names = {r["id"]: r["name"] for r in rows}
    by_key = {r["catalog_key"]: r["id"] for r in rows if r["catalog_key"]}
    order = {e.key: i for i, e in enumerate(catalog.ENTRIES)}
    # cardio is never a loose match for a strength exercise ("Rudern" is not the rowing machine): rank None
    rank = {r["id"]: None if r["kind"] in ("cardio", "time") else -r["n"] * 10_000 + order.get(r["catalog_key"], len(order))
            for r in rows}
    out: dict[str, tuple[str, str]] = {}
    for e in catalog.ENTRIES:            # catalog spellings first, the user's own names win below
        eid = by_key.get(e.key)
        if eid:
            for n in (e.de, e.en, *e.aliases):
                out.setdefault(_fold(n), (eid, names[eid]))
    for n, key in GENERIC.items():
        eid = by_key.get(key)
        if eid:
            out.setdefault(_fold(n), (eid, names[eid]))
    for eid, n in names.items():
        out[_fold(n)] = (eid, n)
    # names without their note in brackets ("Rudern am Gerät" for "Rudern am Gerät (sitzend)"), where still free
    for e in catalog.ENTRIES:
        eid = by_key.get(e.key)
        if eid:
            for n in (e.de, e.en):
                out.setdefault(_fold(_bare(n)), (eid, names[eid]))
    for eid, n in names.items():
        out.setdefault(_fold(_bare(n)), (eid, n))
    return out, rank


def _loose(word: str, joined: str) -> bool:
    """A word of the plan fits a known name written without spaces: its stem (plural endings off) occurs in it,
    so "Kniebeugen" fits "Kniebeuge Langhantel" and "Bankdrücken" fits "Flachbankdrücken"."""
    return word[:max(4, len(word) - 2)] in joined


def match(name: str, known: dict[str, tuple[str, str]], rank: dict[str, int | None] | None = None) -> tuple[str, str] | None:
    """(id, name) of the exercise [name] means, or None. Tries the exact spelling, the same words in another order,
    a close spelling and at last a known name that contains every word of [name] (the fewest extra words, then the
    most trained). The loose steps skip cardio, which [rank] marks with None."""
    for candidate in (name, _bare(name)):
        hit = known.get(_fold(candidate))
        if hit:
            return hit
    folded = _fold(name)
    if not folded:
        return None
    words = sorted(folded.split())
    for k, v in known.items():
        if sorted(k.split()) == words:
            return v
    rank = rank or {}
    loose = {k: v for k, v in known.items() if not (v[0] in rank and rank[v[0]] is None)}
    best = difflib.get_close_matches(folded, list(loose), n=1, cutoff=MATCH_CUTOFF)
    if best:
        return loose[best[0]]
    long_words = [w for w in words if len(w) >= 3]
    if not long_words:
        return None
    # among the known names containing every word, the one with the fewest words beyond them (the plainest variant),
    # then the most trained
    extra: dict[tuple[str, str], int] = {}
    for k, v in loose.items():
        if all(_loose(w, k.replace(" ", "")) for w in long_words):
            n = sum(1 for kw in k.split() if not any(_loose(w, kw) or _loose(kw, w) for w in long_words))
            extra[v] = min(n, extra.get(v, n))
    return min(extra, key=lambda v: (extra[v], rank.get(v[0]) or 0, v[1])) if extra else None


def _int(value: Any) -> int | None:
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return None


def _clamp(value: Any, lo: int, hi: int, default: int) -> int:
    v = _int(value)
    return default if v is None else max(lo, min(hi, v))


def _reps(x: dict) -> tuple[int, int]:
    lo, hi = x.get("reps_min"), x.get("reps_max")
    reps = x.get("reps")
    if isinstance(reps, str):
        nums = re.findall(r"\d+", reps)
        if nums:
            lo, hi = nums[0], nums[1] if len(nums) > 1 else nums[0]
    elif reps is not None:
        lo = hi = reps
    lo_i = _clamp(lo, 1, 50, 8)
    hi_i = max(lo_i, _clamp(hi if hi is not None else lo_i, 1, 60, lo_i if lo is not None else 12))
    return lo_i, hi_i


def _load(text: str) -> dict:
    match_ = re.search(r"\{.*\}", (text or "").strip(), re.S)
    if not match_:
        raise ValueError("no JSON plan in the text")
    try:
        data = json.loads(match_.group(0))
    except json.JSONDecodeError as err:
        raise ValueError(f"invalid JSON: {err}") from err
    if not isinstance(data, dict):
        raise ValueError("the plan must be a JSON object")
    if isinstance(data.get("plan"), dict):        # {"plan": {...}} wrapper
        data = data["plan"]
    if not isinstance(data.get("days"), list):
        raise ValueError("the plan has no days")
    return data


def parse(text: str, known: dict[str, tuple[str, str]], rank: dict[str, int | None] | None = None) -> dict:
    """Validate a plan and match its exercises. Returns {"name", "weekdays", "days": [{"name", "exercises": [...]}]},
    each exercise with `name` (as written), `id` and `matched` (None for a new exercise), sets, reps, rest, superset."""
    data = _load(text)
    days: list[dict] = []
    for day in data["days"][:MAX_DAYS]:
        if not isinstance(day, dict) or not isinstance(day.get("exercises"), list):
            continue
        seen: set[str] = set()
        rows = []
        for x in day["exercises"]:
            if isinstance(x, str):
                x = {"name": x}
            if not isinstance(x, dict) or not isinstance(x.get("name"), str) or not x["name"].strip():
                continue
            name = x["name"].strip()[:80]
            hit = match(name, known, rank)
            key = hit[0] if hit else _fold(name)
            if key in seen:
                continue
            seen.add(key)
            lo, hi = _reps(x)
            rest = _int(x.get("rest", x.get("rest_s")))
            kind = x.get("kind") if x.get("kind") in _KINDS else "strength"
            rows.append({"name": name, "id": hit[0] if hit else None, "matched": hit[1] if hit else None,
                         "sets": _clamp(x.get("sets"), 1, 10, 3), "reps_min": lo, "reps_max": hi,
                         "rest_s": max(0, min(900, rest)) if rest is not None else None,
                         "superset": str(x.get("superset") or "")[:8], "kind": kind})
            if len(rows) >= MAX_EXERCISES_PER_DAY:
                break
        # a superset is a run of neighbouring exercises with the same label; a label on its own means nothing
        labels = [r["superset"] for r in rows]
        for k, r in enumerate(rows):
            if r["superset"] and not ((k and labels[k - 1] == r["superset"]) or (k + 1 < len(rows) and labels[k + 1] == r["superset"])):
                r["superset"] = ""
        if rows:
            days.append({"name": str(day.get("name") or f"Tag {len(days) + 1}").strip()[:40], "exercises": rows})
    if not days:
        raise ValueError("the plan contains no exercises")
    weekdays = data.get("weekdays")
    wd = sorted({_int(d) for d in weekdays}) if isinstance(weekdays, list) else []
    if len(wd) != len(days) or not all(d is not None and 1 <= d <= 7 for d in wd):
        wd = []
    name = str(data.get("name") or "").strip()[:60]
    return {"name": name, "weekdays": wd, "days": days}


def summary(plan: dict) -> dict:
    exercises = [x for d in plan["days"] for x in d["exercises"]]
    return {"days": len(plan["days"]), "exercises": len(exercises),
            "matched": sum(1 for x in exercises if x["id"]), "new": sorted({x["name"] for x in exercises if not x["id"]})}


def records(plan: dict, owner: str, fallback_name: str, now: str | None = None) -> dict[str, list[dict]]:
    """Sync records (new exercises, program, routines, routine exercises) for a parsed plan."""
    now = now or datetime.now(timezone.utc).isoformat(timespec="seconds")
    new_id = lambda: str(uuid.uuid4())  # noqa: E731
    out: dict[str, list[dict]] = {"exercise": [], "program": [], "routine": [], "routine_exercise": []}
    created: dict[str, str] = {}
    pid = new_id()
    out["program"].append({"id": pid, "updated_at": now, "name": plan["name"] or fallback_name,
                           "rhythm": ",".join(map(str, plan["weekdays"])), "origin": "import"})
    for i, day in enumerate(plan["days"]):
        rid = new_id()
        out["routine"].append({"id": rid, "updated_at": now, "program_id": pid, "name": day["name"], "position": i})
        for j, x in enumerate(day["exercises"]):
            eid = x["id"]
            if not eid:
                eid = created.get(_fold(x["name"]))
                if not eid:
                    eid = created[_fold(x["name"])] = new_id()
                    out["exercise"].append({"id": eid, "updated_at": now, "name": x["name"], "kind": x["kind"]})
            out["routine_exercise"].append({
                "id": new_id(), "updated_at": now, "routine_id": rid, "exercise_id": eid, "position": j,
                "target_sets": x["sets"], "reps_min": x["reps_min"], "reps_max": x["reps_max"], "rest_s": x["rest_s"],
                "superset_group": x["superset"]})
    return out
