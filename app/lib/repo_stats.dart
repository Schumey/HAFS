import 'repo.dart';
import 'stats.dart';

/// Datenbankabfragen für die Statistik.
extension StatsRepo on Repo {
  /// Alle Sätze einer Übung, für `exerciseSessions` und `records`.
  List<StatSet> statSets(String exerciseId, {String? equipmentId}) => [
        for (final r in local.rows(
            'SELECT s.workout_id, w.started_at, s.weight, s.reps, s.kind FROM workout_set s JOIN workout w ON w.id = s.workout_id '
            'WHERE s.exercise_id = ? AND s.deleted = 0 AND w.deleted = 0 ${equipmentId == null ? '' : 'AND s.equipment_id = ?'} ORDER BY w.started_at',
            [exerciseId, ?equipmentId]))
          StatSet(
            workoutId: r['workout_id'] as String,
            day: DateTime.parse(r['started_at'] as String),
            weight: (r['weight'] as num?)?.toDouble(),
            reps: r['reps'] as int?,
            kind: r['kind'] as String,
          ),
      ];

  /// Trainingstag-Schlüssel wie beim Server: die routine_id, ohne sie (Import) die Routine gleichen Namens, wenn genau
  /// eine so heißt, sonst `name:<Name>`. Liefert (id → Name, Schlüsselfunktion).
  (Map<String, String>, String Function(String?, String)) _routineKeys() {
    final names = {for (final r in local.rows('SELECT id, name FROM routine WHERE deleted = 0')) r['id'] as String: r['name'] as String};
    String norm(String n) => n.trim().toLowerCase();
    final count = <String, int>{};
    for (final n in names.values) {
      count[norm(n)] = (count[norm(n)] ?? 0) + 1;
    }
    final byName = {for (final e in names.entries) if (count[norm(e.value)] == 1) norm(e.value): e.key};
    return (names, (String? rid, String rname) => rid?.isNotEmpty == true ? rid! : byName[norm(rname)] ?? 'name:$rname');
  }

  /// Arbeitssätze abgeschlossener Workouts mit Trainingstag seit [since], für `routineTrend`. Importierte Workouts ohne
  /// routine_id zählen zum Trainingstag gleichen Namens, wenn genau einer so heißt.
  List<TrendSet> trendSets({DateTime? since}) {
    final (names, keyOf) = _routineKeys();
    return [
      for (final r in local.rows(
          'SELECT w.id wid, w.started_at, w.routine_id rid, w.routine_name rname, w.phase, s.exercise_id, e.name ename, s.weight, s.reps, s.kind '
          'FROM workout w JOIN workout_set s ON s.workout_id = w.id LEFT JOIN exercise e ON e.id = s.exercise_id '
          "WHERE w.deleted = 0 AND s.deleted = 0 AND w.ended_at IS NOT NULL AND w.started_at >= ? "
          "AND (COALESCE(w.routine_id, '') != '' OR w.routine_name != '') ORDER BY w.started_at",
          [since == null ? '' : since.toIso8601String()]))
        _trendSet(r, keyOf(r['rid'] as String?, r['rname'] as String), names),
    ];
  }

  TrendSet _trendSet(Map<String, Object?> r, String key, Map<String, String> names) => TrendSet(
        workoutId: r['wid'] as String,
        day: DateTime.parse(r['started_at'] as String),
        routineKey: key,
        routineName: names[key] ?? r['rname'] as String,
        exerciseId: r['exercise_id'] as String,
        exerciseName: (r['ename'] as String?) ?? '',
        weight: (r['weight'] as num?)?.toDouble(),
        reps: r['reps'] as int?,
        kind: r['kind'] as String,
        phase: (r['phase'] as String?) ?? '',
      );

  /// Wie viel vom Plan die Workouts geschafft haben ([ids] = null: alle), nach dem Plan, wie er heute ist. Nur Workouts
  /// mit Trainingstag, dessen Plan Sätze hat; importierte Workouts ohne routine_id fehlen.
  Map<String, Completion> completion([List<String>? ids]) {
    if (ids != null && ids.isEmpty) return {};
    return completions([
      for (final r in local.rows(
          'SELECT w.id wid, e.name, x.target_sets planned, (SELECT COUNT(*) FROM workout_set s WHERE s.workout_id = w.id '
          "AND s.exercise_id = x.exercise_id AND s.deleted = 0 AND s.kind != 'warmup') done "
          'FROM workout w JOIN routine_exercise x ON x.routine_id = w.routine_id AND x.deleted = 0 AND COALESCE(x.target_sets, 0) > 0 '
          'JOIN exercise e ON e.id = x.exercise_id AND e.deleted = 0 '
          "WHERE w.deleted = 0 AND COALESCE(w.routine_id, '') != '' ${ids == null ? '' : 'AND w.id IN (${List.filled(ids.length, '?').join(',')})'} "
          'ORDER BY x.position',
          [...?ids]))
        (r['wid'] as String, r['name'] as String, r['planned'] as int, r['done'] as int),
    ]);
  }

  /// Pläne mit ihren Trainingstagen: (id, Name, Rhythmus, [(id, Name)]).
  List<(String, String, String, List<(String, String)>)> planPrograms() {
    final routines = <String, List<(String, String)>>{};
    for (final r in local.rows('SELECT id, name, program_id FROM routine WHERE deleted = 0 ORDER BY position, name COLLATE NOCASE')) {
      routines.putIfAbsent((r['program_id'] as String?) ?? '', () => []).add((r['id'] as String, r['name'] as String));
    }
    return [
      for (final p in local.rows('SELECT id, name, rhythm FROM program WHERE deleted = 0 ORDER BY name COLLATE NOCASE'))
        (p['id'] as String, p['name'] as String, (p['rhythm'] as String?) ?? '', routines[p['id']] ?? const []),
    ];
  }

  /// Abgeschlossene Workouts mit ihrem Trainingstag-Schlüssel: (id, Beginn, Schlüssel), für `planStats`.
  List<(String, DateTime, String)> planWorkouts() {
    final (_, keyOf) = _routineKeys();
    return [
      for (final r in local.rows('SELECT id, started_at, routine_id, routine_name FROM workout WHERE deleted = 0 AND ended_at IS NOT NULL'))
        (r['id'] as String, DateTime.parse(r['started_at'] as String), keyOf(r['routine_id'] as String?, r['routine_name'] as String)),
    ];
  }

  /// Abgeschlossene Workouts seit [since] mit Länge und dem Median der Pausen zwischen ihren Sätzen, älteste zuerst.
  /// Workouts ohne Länge oder länger als 6 Stunden (Importe ohne Zeiten, vergessenes Beenden) fehlen.
  List<(DateTime, int, double?, String)> workoutDurations({DateTime? since}) {
    final stamps = <String, List<DateTime>>{};
    for (final r in local.rows(
        'SELECT s.workout_id, s.done_at FROM workout_set s JOIN workout w ON w.id = s.workout_id AND w.deleted = 0 '
        'WHERE s.deleted = 0 AND w.ended_at IS NOT NULL AND w.started_at >= ?',
        [since == null ? '' : since.toIso8601String()])) {
      final d = DateTime.tryParse(r['done_at'] as String);
      if (d != null) stamps.putIfAbsent(r['workout_id'] as String, () => []).add(d);
    }
    final out = <(DateTime, int, double?, String)>[];
    for (final r in local.rows(
        'SELECT id, started_at, ended_at, routine_name FROM workout WHERE deleted = 0 AND ended_at IS NOT NULL AND started_at >= ? ORDER BY started_at',
        [since == null ? '' : since.toIso8601String()])) {
      final a = DateTime.tryParse(r['started_at'] as String), b = DateTime.tryParse(r['ended_at'] as String);
      if (a == null || b == null) continue;
      final minutes = (b.difference(a).inSeconds / 60).round();
      if (minutes <= 0 || minutes > 6 * 60) continue;
      out.add((a, minutes, median(restSeconds(stamps[r['id']] ?? const [])), r['routine_name'] as String));
    }
    return out;
  }

  /// Übungen mit mindestens einem Satz, die meistgenutzten zuerst; `lastUsed` = Beginn des letzten Workouts damit.
  List<ExerciseInfo> trainedExercises() => [
        for (final r in local.rows(
            'SELECT e.id, e.name, e.kind, e.catalog_key, COUNT(s.id) n, MAX(w.started_at) last FROM exercise e JOIN workout_set s ON s.exercise_id = e.id '
            'JOIN workout w ON w.id = s.workout_id AND w.deleted = 0 '
            "WHERE e.deleted = 0 AND s.deleted = 0 AND s.kind != 'warmup' GROUP BY e.id ORDER BY n DESC, e.name COLLATE NOCASE"))
          ExerciseInfo(r['id'] as String, r['name'] as String, r['kind'] as String, r['catalog_key'] as String, r['last'] as String?),
      ];

  List<DateTime> workoutDays({DateTime? since}) => [
        for (final r in local.rows(
            'SELECT w.started_at FROM workout w WHERE w.deleted = 0 AND w.ended_at IS NOT NULL AND w.started_at >= ?',
            [since == null ? '' : since.toIso8601String()]))
          DateTime.parse(r['started_at'] as String),
      ];

  /// Arbeitssätze mit den Muskeln ihrer Übung seit [since].
  List<MuscleSet> muscleSets(DateTime since) => [
        for (final r in local.rows(
            'SELECT w.started_at, e.muscles_primary mp, e.muscles_secondary ms FROM workout_set s '
            'JOIN workout w ON w.id = s.workout_id JOIN exercise e ON e.id = s.exercise_id '
            "WHERE s.deleted = 0 AND w.deleted = 0 AND s.kind != 'warmup' AND COALESCE(s.reps, 0) > 0 AND w.started_at >= ?",
            [since.toIso8601String()]))
          MuscleSet(DateTime.parse(r['started_at'] as String), _split(r['mp'] as String), _split(r['ms'] as String)),
      ];

  static List<String> _split(String s) => s.split(' ').where((p) => p.isNotEmpty).toList();

  /// Geräte, an denen die Übung erfasst wurde (id, Name), die meistgenutzten zuerst.
  List<(String, String)> equipmentUsed(String exerciseId) => [
        for (final r in local.rows(
            'SELECT q.id, q.name, COUNT(*) n FROM workout_set s JOIN equipment q ON q.id = s.equipment_id '
            'WHERE s.exercise_id = ? AND s.deleted = 0 GROUP BY q.id ORDER BY n DESC, q.name COLLATE NOCASE',
            [exerciseId]))
          (r['id'] as String, r['name'] as String),
      ];
}
