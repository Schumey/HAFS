/// Statistik als reine Funktionen über die Sätze (keine Datenbank, keine Oberfläche).
library;

/// Ein Satz, wie die Statistik ihn braucht.
class StatSet {
  const StatSet({required this.workoutId, required this.day, this.weight, this.reps, this.kind = 'work'});

  final String workoutId;
  final DateTime day; // Beginn des Workouts
  final double? weight;
  final int? reps;
  final String kind;

  bool get counts => kind != 'warmup' && (reps ?? 0) > 0;
}

/// Geschätztes Einer-Wiederholungs-Maximum nach Epley. Nur für 1 bis 12 Wiederholungen mit Gewicht
/// aussagekräftig, sonst `null`.
double? estimatedOneRepMax(double? weight, int? reps) {
  if (weight == null || weight <= 0 || reps == null || reps < 1 || reps > 12) return null;
  return reps == 1 ? weight : weight * (1 + reps / 30);
}

class SessionStat {
  SessionStat(this.workoutId, this.day, this.topWeight, this.oneRepMax, this.volume, this.sets, this.bestSetReps);

  final String workoutId;
  final DateTime day;
  final double topWeight; // schwerstes Gewicht eines Arbeitssatzes (0 = Körpergewicht)
  final double? oneRepMax;
  final double volume; // Summe Gewicht × Wiederholungen der Arbeitssätze
  final int sets;
  final int bestSetReps; // Wiederholungen des besten Satzes (bei Körpergewicht: die meisten)
}

/// Eine Zeile je Workout, älteste zuerst.
List<SessionStat> exerciseSessions(List<StatSet> sets) {
  final byWorkout = <String, List<StatSet>>{};
  for (final s in sets) {
    if (s.counts) byWorkout.putIfAbsent(s.workoutId, () => []).add(s);
  }
  final out = <SessionStat>[];
  for (final entry in byWorkout.entries) {
    final list = entry.value;
    var top = 0.0, volume = 0.0, bestReps = 0;
    double? rm;
    for (final s in list) {
      final w = s.weight ?? 0;
      if (w > top) top = w;
      volume += w * s.reps!;
      if (s.reps! > bestReps) bestReps = s.reps!;
      final e = estimatedOneRepMax(s.weight, s.reps);
      if (e != null && (rm == null || e > rm)) rm = e;
    }
    out.add(SessionStat(entry.key, list.first.day, top, rm, volume, list.length, bestReps));
  }
  out.sort((a, b) => a.day.compareTo(b.day));
  return out;
}

class Record {
  Record(this.label, this.value, this.day);

  final String label; // 'weight' | 'oneRepMax' | 'volume' | 'reps'
  final double value;
  final DateTime day;
}

/// Bestwerte aus den Sitzungen: schwerstes Gewicht, bestes 1RM, größtes Volumen, meiste Wiederholungen
/// (nur bei Körpergewicht, also ohne Gewicht).
List<Record> records(List<SessionStat> sessions) {
  Record? best(String label, double? Function(SessionStat) pick) {
    Record? r;
    for (final s in sessions) {
      final v = pick(s);
      if (v != null && v > 0 && (r == null || v > r.value)) r = Record(label, v, s.day);
    }
    return r;
  }

  final bodyweight = sessions.isNotEmpty && sessions.every((s) => s.topWeight == 0);
  return [
    ?best('weight', (s) => s.topWeight),
    ?best('oneRepMax', (s) => s.oneRepMax),
    ?best('volume', (s) => s.volume),
    if (bodyweight) ?best('reps', (s) => s.bestSetReps.toDouble()),
  ];
}

/// Montag der Woche (ohne Uhrzeit).
DateTime weekStart(DateTime d) {
  final day = DateTime(d.year, d.month, d.day);
  return day.subtract(Duration(days: day.weekday - 1));
}

/// Workouts je Woche für die letzten [weeks] Wochen bis einschließlich der Woche von [today], älteste zuerst.
List<(DateTime, int)> workoutsPerWeek(List<DateTime> workoutDays, {required DateTime today, int weeks = 12}) {
  final start = weekStart(today);
  final counts = <DateTime, int>{};
  for (final d in workoutDays) {
    final w = weekStart(d);
    counts[w] = (counts[w] ?? 0) + 1;
  }
  return [
    for (var i = weeks - 1; i >= 0; i--) (DateTime(start.year, start.month, start.day - 7 * i), counts[DateTime(start.year, start.month, start.day - 7 * i)] ?? 0),
  ];
}

/// Zeile für die Muskelstatistik: ein Satz mit den Muskeln seiner Übung.
class MuscleSet {
  const MuscleSet(this.day, this.primary, this.secondary);

  final DateTime day;
  final List<String> primary;
  final List<String> secondary;
}

/// Sätze je Muskelgruppe und Woche. Hauptmuskeln zählen voll, Nebenmuskeln halb.
/// Ergebnis: Woche (Montag) → Muskel → Sätze.
Map<DateTime, Map<String, double>> setsPerMuscleAndWeek(List<MuscleSet> sets) {
  final out = <DateTime, Map<String, double>>{};
  for (final s in sets) {
    final week = out.putIfAbsent(weekStart(s.day), () => {});
    for (final m in s.primary) {
      week[m] = (week[m] ?? 0) + 1;
    }
    for (final m in s.secondary) {
      if (s.primary.contains(m)) continue;
      week[m] = (week[m] ?? 0) + 0.5;
    }
  }
  return out;
}

/// Durchschnitt der Sätze je Muskel über die [weeks] Wochen vor der Woche von [today] (diese Woche zählt nicht,
/// sie ist noch nicht voll). Muskeln ohne Sätze fehlen.
Map<String, double> averageSetsPerWeek(Map<DateTime, Map<String, double>> perWeek, {required DateTime today, int weeks = 4}) {
  final start = weekStart(today);
  final sum = <String, double>{};
  for (var i = 1; i <= weeks; i++) {
    final w = DateTime(start.year, start.month, start.day - 7 * i);
    perWeek[w]?.forEach((m, n) => sum[m] = (sum[m] ?? 0) + n);
  }
  return {for (final e in sum.entries) e.key: e.value / weeks};
}

/// Ein Arbeitssatz mit seinem Trainingstag, für [routineTrend].
class TrendSet {
  const TrendSet({
    required this.workoutId,
    required this.day,
    required this.routineKey,
    required this.routineName,
    required this.exerciseId,
    this.exerciseName = '',
    this.weight,
    this.reps,
    this.kind = 'work',
    this.phase = '',
  });

  final String workoutId;
  final DateTime day;
  final String routineKey; // routine_id, ohne sie (Import) 'name:<Name>'
  final String routineName;
  final String exerciseId;
  final String exerciseName;
  final double? weight;
  final int? reps;
  final String kind;
  final String phase; // Ernährungsphase des Workouts: bulk | maintain | cut | ''

  bool get counts => kind != 'warmup' && (reps ?? 0) > 0;
}

/// Wie viel vom Plan ein Workout geschafft hat: geplante Sätze, davon gemacht, und die Übungen, die zu kurz kamen.
class Completion {
  Completion(this.planned, this.done, this.missing);

  final int planned;
  final int done;
  final List<(String, int, int)> missing; // (Übung, gemacht, geplant)

  bool get short => done < planned;
}

/// Zeilen (Workout, Übung, geplante Sätze, gemachte Sätze) → Workout → [Completion]. Mehr Sätze als geplant zählen
/// nicht doppelt (wie `completion` des Servers).
Map<String, Completion> completions(Iterable<(String, String, int, int)> rows) {
  final out = <String, Completion>{};
  for (final r in rows) {
    final c = out[r.$1] ?? Completion(0, 0, const []);
    out[r.$1] = Completion(c.planned + r.$3, c.done + (r.$4 < r.$3 ? r.$4 : r.$3), [...c.missing, if (r.$4 < r.$3) (r.$2, r.$4, r.$3)]);
  }
  return out;
}

/// Ein Workout eines Trainingstags im Verlauf.
class TrendPoint {
  TrendPoint(this.workoutId, this.day, this.volume, this.sets, this.factor, {this.phase = '', this.record = false, this.completion});

  final String workoutId;
  final DateTime day;
  final double volume; // Gewicht × Wiederholungen der Arbeitssätze
  final int sets;
  final double? factor; // Kraftfaktor, 1.0 = wie zu Beginn
  final String phase;
  final bool record; // eine Übung hat ihren schwersten Satz (ohne Gewicht: die meisten Wiederholungen) übertroffen
  final Completion? completion;
}

/// Eine Übung eines Trainingstags im Zeitraum: erstes und letztes Workout und wie lange kein neuer Bestwert kam.
class ExerciseTrend {
  ExerciseTrend(this.exerciseId, this.name, this.kg, this.first, this.last, this.sets, this.stalled);

  final String exerciseId;
  final String name;
  final bool kg; // false: Wiederholungen (ohne Gewicht)
  final double first;
  final double last;
  final int sets; // Sätze im letzten Workout
  final int stalled; // so viele der letzten Workouts dieses Trainingstags (insgesamt) ohne neuen Bestwert

  double? get factor => first > 0 ? last / first : null;
}

class RoutineTrend {
  RoutineTrend(this.key, this.name, this.points, [this.exercises = const []]);

  final String key;
  final String name;
  final List<TrendPoint> points; // älteste zuerst
  final List<ExerciseTrend> exercises;
}

/// Ab so vielen Workouts ohne neuen Bestwert gilt eine Übung als festgefahren.
const stallAfter = 4;

/// Verlauf je Trainingstag (wie die Abfrage `routine_trend` des Servers): je Workout das Gesamtvolumen und der
/// Kraftfaktor. Der Faktor vergleicht den schwersten Satz jeder Übung mit derselben Übung im ersten Workout des
/// Trainingstags ab [since] (bei Übungen ohne Gewicht die Wiederholungen) und mittelt über die Übungen, gewichtet
/// nach ihren Sätzen. [sets] enthält alle Sätze (auch vor [since]): Rekorde und Stillstand zählen über alles.
/// Die zuletzt trainierten Trainingstage zuerst.
List<RoutineTrend> routineTrend(List<TrendSet> sets, {DateTime? since, Map<String, Completion> completion = const {}}) {
  final ordered = [...sets.where((s) => s.counts)]..sort((a, b) => a.day.compareTo(b.day));
  final names = <String, String>{};
  final exNames = <String, String>{};
  // Trainingstag → Workout → Übung → (schwerstes Gewicht, meiste Wiederholungen, Sätze)
  final days = <String, Map<String, Map<String, (double, int, int)>>>{};
  final info = <String, (DateTime, double, int, String)>{}; // Workout → (Tag, Volumen, Sätze, Phase)
  for (final s in ordered) {
    names[s.routineKey] = s.routineName;
    exNames[s.exerciseId] = s.exerciseName;
    final ex = days.putIfAbsent(s.routineKey, () => {}).putIfAbsent(s.workoutId, () => {});
    final w = s.weight ?? 0, r = s.reps!;
    final old = ex[s.exerciseId] ?? (0.0, 0, 0);
    ex[s.exerciseId] = (w > old.$1 ? w : old.$1, r > old.$2 ? r : old.$2, old.$3 + 1);
    final i = info[s.workoutId] ?? (s.day, 0.0, 0, s.phase);
    info[s.workoutId] = (i.$1, i.$2 + w * r, i.$3 + 1, i.$4);
  }
  (bool, double) valueOf((double, int, int) e) => e.$1 > 0 ? (true, e.$1) : (false, e.$2.toDouble());
  // Rekorde über alle Trainingstage in der Reihenfolge der Workouts
  final records = <String>{};
  final best = <String, (bool, double)>{};
  final all = [for (final d in days.values) ...d.entries]..sort((a, b) => info[a.key]!.$1.compareTo(info[b.key]!.$1));
  for (final w in all) {
    w.value.forEach((ex, e) {
      final v = valueOf(e), old = best[ex];
      if (old != null && old.$1 == v.$1 && v.$2 > old.$2) records.add(w.key);
      if (old == null || old.$1 != v.$1 || v.$2 > old.$2) best[ex] = v;
    });
  }
  bool inRange(DateTime d) => since == null || !d.isBefore(since);
  final out = <RoutineTrend>[];
  days.forEach((key, workouts) {
    final base = <String, (bool, double)>{}; // Übung → (mit Gewicht?, Wert im ersten Workout des Zeitraums)
    final top = <String, (bool, double, int)>{}; // Übung → (mit Gewicht?, Bestwert, Workouts seitdem)
    final last = <String, (double, int)>{}; // Übung → (letzter Wert, Sätze)
    final points = <TrendPoint>[];
    workouts.forEach((wid, exercises) {
      final i = info[wid]!;
      var num = 0.0, den = 0;
      exercises.forEach((ex, e) {
        final v = valueOf(e);
        final t = top[ex];
        top[ex] = t == null || t.$1 != v.$1 || v.$2 > t.$2 ? (v.$1, v.$2, 0) : (t.$1, t.$2, t.$3 + 1);
        if (!inRange(i.$1)) return;
        if (base[ex]?.$1 != v.$1) base[ex] = v;
        last[ex] = (v.$2, e.$3);
        num += e.$3 * v.$2 / base[ex]!.$2;
        den += e.$3;
      });
      if (inRange(i.$1)) {
        points.add(TrendPoint(wid, i.$1, i.$2, i.$3, den == 0 ? null : num / den, phase: i.$4, record: records.contains(wid), completion: completion[wid]));
      }
    });
    if (points.isEmpty) return;
    final exercises = [
      for (final e in base.entries) ExerciseTrend(e.key, exNames[e.key] ?? '', e.value.$1, e.value.$2, last[e.key]!.$1, last[e.key]!.$2, top[e.key]!.$3),
    ]..sort((a, b) {
        final c = (b.factor ?? 0).compareTo(a.factor ?? 0);
        return c != 0 ? c : a.name.toLowerCase().compareTo(b.name.toLowerCase());
      });
    out.add(RoutineTrend(key, names[key]!, points, exercises));
  });
  out.sort((a, b) => b.points.last.day.compareTo(a.points.last.day));
  return out;
}

/// Ein Trainingstag eines Plans in der Planstatistik.
class RoutineStat {
  RoutineStat(this.id, this.name);

  final String id;
  final String name;
  int workouts = 0;
  DateTime? last;
  int complete = 0; // Workouts, die den Plan ganz geschafft haben
  int rated = 0; // Workouts mit bekanntem Plan (ohne Importe)
  double ratioSum = 0;

  double? get completion => rated == 0 ? null : ratioSum / rated;
}

class ProgramStat {
  ProgramStat(this.id, this.name, this.routines, this.plannedPerWeek);

  final String id;
  final String name;
  final List<RoutineStat> routines;
  final int? plannedPerWeek; // Tage des Rhythmus, ohne Rhythmus null
  double perWeek = 0;

  int get workouts => routines.fold(0, (a, r) => a + r.workouts);
  int get complete => routines.fold(0, (a, r) => a + r.complete);
  int get rated => routines.fold(0, (a, r) => a + r.rated);
  double? get completion => rated == 0 ? null : routines.fold<double>(0, (a, r) => a + r.ratioSum) / rated;
  DateTime? get last => routines.map((r) => r.last).whereType<DateTime>().fold<DateTime?>(null, (a, b) => a == null || b.isAfter(a) ? b : a);
}

/// Tage eines Rhythmus wie "1,4" (1 = Montag), nur wenn es einen je Trainingstag gibt (wie `parse_rhythm` des Servers).
List<int> parseRhythm(String text, int count) {
  final days = <int>{};
  for (final p in text.split(',')) {
    if (p.trim().isEmpty) continue;
    final d = int.tryParse(p.trim());
    if (d == null) return const [];
    days.add(d);
  }
  return days.length == count && days.every((d) => d >= 1 && d <= 7) ? (days.toList()..sort()) : const [];
}

/// Planstatistik (wie `plan_stats` des Servers): je Plan die Workouts seiner Trainingstage seit [since] (null = alles),
/// Workouts pro Woche und wie viel vom Plan geschafft wurde. [workouts]: (id, Beginn, Trainingstag-Schlüssel).
/// Pläne mit dem jüngsten Workout zuerst.
List<ProgramStat> planStats(
  List<(String, String, String, List<(String, String)>)> programs, // (id, Name, Rhythmus, Trainingstage (id, Name))
  List<(String, DateTime, String)> workouts,
  Map<String, Completion> completion, {
  DateTime? since,
  required DateTime today,
}) {
  final byRoutine = <String, RoutineStat>{};
  final out = <ProgramStat>[];
  for (final p in programs) {
    final routines = [for (final r in p.$4) byRoutine[r.$1] = RoutineStat(r.$1, r.$2)];
    final rhythm = parseRhythm(p.$3, p.$4.length);
    out.add(ProgramStat(p.$1, p.$2, routines, rhythm.isEmpty ? null : rhythm.length));
  }
  DateTime? first;
  for (final w in [...workouts]..sort((a, b) => a.$2.compareTo(b.$2))) {
    if (since != null && w.$2.isBefore(since)) continue;
    final r = byRoutine[w.$3];
    if (r == null) continue;
    first ??= w.$2;
    r.workouts++;
    r.last = w.$2;
    final c = completion[w.$1];
    if (c != null && c.planned > 0) {
      r.rated++;
      r.ratioSum += c.done / c.planned;
      if (!c.short) r.complete++;
    }
  }
  final start = since ?? first ?? today;
  final day0 = DateTime(start.year, start.month, start.day), day1 = DateTime(today.year, today.month, today.day);
  final weeks = ((day1.difference(day0).inDays + 1) / 7).clamp(1.0, double.infinity);
  for (final p in out) {
    p.perWeek = p.workouts / weeks;
  }
  out.sort((a, b) => (b.last ?? DateTime(0)).compareTo(a.last ?? DateTime(0)));
  return out;
}

/// Pausen zwischen den Sätzen eines Workouts (Abstände von 10 Sekunden bis 15 Minuten), wie `rest_seconds` des Servers.
List<double> restSeconds(List<DateTime> doneAt) {
  final ts = [...doneAt]..sort();
  final out = <double>[];
  for (var i = 1; i < ts.length; i++) {
    final gap = ts[i].difference(ts[i - 1]).inSeconds;
    if (gap >= 10 && gap <= 15 * 60) out.add(gap.toDouble());
  }
  return out;
}

double? median(List<double> values) {
  if (values.isEmpty) return null;
  final v = [...values]..sort();
  return v.length.isOdd ? v[v.length ~/ 2] : (v[v.length ~/ 2 - 1] + v[v.length ~/ 2]) / 2;
}

/// Wochen in Folge mit mindestens einem Workout: (aktuelle Serie, längste Serie). Die laufende Woche zählt erst, wenn
/// sie eins hat; bis dahin endet die aktuelle Serie mit der letzten Woche.
(int, int) weekStreaks(List<DateTime> workoutDays, DateTime today) {
  final weeks = {for (final d in workoutDays) weekStart(d)}.toList()..sort();
  var longest = 0, run = 0;
  DateTime? prev;
  for (final w in weeks) {
    final gap = prev == null ? 0 : w.difference(prev).inHours;
    run = prev != null && gap >= 6 * 24 && gap <= 8 * 24 ? run + 1 : 1; // 7 Tage, auch über die Zeitumstellung
    if (run > longest) longest = run;
    prev = w;
  }
  final set = weeks.toSet();
  var week = weekStart(today);
  if (!set.contains(week)) week = DateTime(week.year, week.month, week.day - 7);
  var current = 0;
  while (set.contains(week)) {
    current++;
    week = DateTime(week.year, week.month, week.day - 7);
  }
  return (current, longest);
}

/// Muskelgruppen für die Balance (Nebenmuskeln zählen halb, wie überall).
const balancePush = ['chest', 'shoulders', 'triceps'];
const balancePull = ['lats', 'upper_back', 'rear_delts', 'biceps', 'traps'];
const balanceUpper = ['chest', 'shoulders', 'triceps', 'lats', 'upper_back', 'rear_delts', 'biceps', 'traps', 'forearms'];
const balanceLower = ['quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors', 'hip_flexors'];

/// Sätze pro Woche zweier Gruppen aus dem Wochenschnitt je Muskel: (Gruppe a, Gruppe b).
(double, double) balance(Map<String, double> avgPerWeek, List<String> a, List<String> b) =>
    (a.fold(0.0, (s, k) => s + (avgPerWeek[k] ?? 0)), b.fold(0.0, (s, k) => s + (avgPerWeek[k] ?? 0)));
