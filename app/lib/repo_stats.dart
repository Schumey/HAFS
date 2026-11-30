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

  /// Arbeitssätze abgeschlossener Workouts mit Trainingstag seit [since], für `routineTrend`. Importierte Workouts ohne
  /// routine_id zählen zum Trainingstag gleichen Namens, wenn genau einer so heißt.
  List<TrendSet> trendSets({DateTime? since}) {
    final names = {for (final r in local.rows('SELECT id, name FROM routine WHERE deleted = 0')) r['id'] as String: r['name'] as String};
    String norm(String n) => n.trim().toLowerCase();
    final count = <String, int>{};
    for (final n in names.values) {
      count[norm(n)] = (count[norm(n)] ?? 0) + 1;
    }
    final byName = {for (final e in names.entries) if (count[norm(e.value)] == 1) norm(e.value): e.key};
    return [
      for (final r in local.rows(
          'SELECT w.id wid, w.started_at, w.routine_id rid, w.routine_name rname, s.exercise_id, s.weight, s.reps, s.kind '
          'FROM workout w JOIN workout_set s ON s.workout_id = w.id '
          "WHERE w.deleted = 0 AND s.deleted = 0 AND w.ended_at IS NOT NULL AND w.started_at >= ? "
          "AND (COALESCE(w.routine_id, '') != '' OR w.routine_name != '') ORDER BY w.started_at",
          [since == null ? '' : since.toIso8601String()]))
        _trendSet(r, (r['rid'] as String?)?.isNotEmpty == true ? r['rid'] as String : byName[norm(r['rname'] as String)], names),
    ];
  }

  TrendSet _trendSet(Map<String, Object?> r, String? routineId, Map<String, String> names) => TrendSet(
        workoutId: r['wid'] as String,
        day: DateTime.parse(r['started_at'] as String),
        routineKey: routineId ?? 'name:${r['rname']}',
        routineName: names[routineId] ?? r['rname'] as String,
        exerciseId: r['exercise_id'] as String,
        weight: (r['weight'] as num?)?.toDouble(),
        reps: r['reps'] as int?,
        kind: r['kind'] as String,
      );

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
