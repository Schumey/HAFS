import 'package:flutter_test/flutter_test.dart';
import 'package:hafs/stats.dart';

StatSet s(String w, DateTime day, double? weight, int? reps, [String kind = 'work']) =>
    StatSet(workoutId: w, day: day, weight: weight, reps: reps, kind: kind);

void main() {
  final d1 = DateTime(2026, 11, 2, 18); // Montag
  final d2 = DateTime(2026, 11, 5, 18);
  final d3 = DateTime(2026, 11, 10, 18);

  test('estimated 1RM (Epley) and its limits', () {
    expect(estimatedOneRepMax(100, 1), 100);
    expect(estimatedOneRepMax(100, 10), closeTo(133.33, 0.01));
    expect(estimatedOneRepMax(60, 5), closeTo(70, 0.01));
    expect(estimatedOneRepMax(100, 13), isNull); // too many reps to estimate
    expect(estimatedOneRepMax(0, 8), isNull);
    expect(estimatedOneRepMax(null, 8), isNull);
    expect(estimatedOneRepMax(100, 0), isNull);
  });

  test('sessions: top weight, volume, 1RM; warm-ups and empty sets do not count; sorted by date', () {
    final sessions = exerciseSessions([
      s('b', d2, 60, 8), s('b', d2, 62.5, 6), s('b', d2, 40, 12, 'warmup'), s('b', d2, 70, 0),
      s('a', d1, 55, 10),
    ]);
    expect(sessions.map((x) => x.workoutId), ['a', 'b']);
    final b = sessions[1];
    expect(b.topWeight, 62.5);
    expect(b.volume, 60 * 8 + 62.5 * 6);
    expect(b.sets, 2);
    expect(b.oneRepMax, closeTo(76, 0.01)); // 62.5 × (1 + 6/30) = 75; 60 × (1 + 8/30) = 76 → the larger
    expect(b.bestSetReps, 8);
  });

  test('1RM picks the best estimate, not the heaviest set', () {
    final x = exerciseSessions([s('a', d1, 60, 8), s('a', d1, 62.5, 6)]).single;
    expect(x.oneRepMax, closeTo(76, 0.01));
  });

  test('bodyweight exercises: weight 0, volume 0, reps count', () {
    final sessions = exerciseSessions([s('a', d1, null, 12), s('a', d1, null, 10), s('b', d2, null, 14)]);
    expect(sessions.first.topWeight, 0);
    expect(sessions.first.volume, 0);
    expect(sessions.first.bestSetReps, 12);
    final r = records(sessions);
    expect([for (final x in r) x.label], ['reps']);
    expect(r.single.value, 14);
    expect(r.single.day, d2);
  });

  test('records: heaviest weight, best 1RM, biggest volume with their dates', () {
    final sessions = exerciseSessions([
      s('a', d1, 60, 8), s('a', d1, 60, 8),
      s('b', d2, 70, 3),
      s('c', d3, 50, 12), s('c', d3, 50, 12), s('c', d3, 50, 12),
    ]);
    final r = {for (final x in records(sessions)) x.label: x};
    expect(r['weight']!.value, 70);
    expect(r['weight']!.day, d2);
    expect(r['oneRepMax']!.day, d2); // 70 × 1.1 = 77 beats 60 × 1.267 = 76
    expect(r['volume']!.value, 1800);
    expect(r['volume']!.day, d3);
    expect(r.containsKey('reps'), isFalse);
    expect(records([]), isEmpty);
  });

  test('weekStart is the Monday', () {
    expect(weekStart(DateTime(2026, 11, 10, 15)), DateTime(2026, 11, 9));
    expect(weekStart(DateTime(2026, 11, 8)), DateTime(2026, 11, 2)); // Sunday
    expect(weekStart(DateTime(2026, 11, 9)), DateTime(2026, 11, 9));
  });

  test('workouts per week: fixed window, zeros included, oldest first', () {
    final today = DateTime(2026, 11, 10);
    final out = workoutsPerWeek([d1, d2, d3, DateTime(2026, 10, 20), DateTime(2025, 1, 1)], today: today, weeks: 4);
    expect(out.map((e) => e.$1), [DateTime(2026, 10, 19), DateTime(2026, 10, 26), DateTime(2026, 11, 2), DateTime(2026, 11, 9)]);
    expect(out.map((e) => e.$2), [1, 0, 2, 1]);
  });

  test('sets per muscle and week: primary full, secondary half, no double count', () {
    final r = setsPerMuscleAndWeek([
      MuscleSet(d1, ['chest'], ['triceps', 'shoulders']),
      MuscleSet(d1, ['chest'], ['triceps']),
      MuscleSet(d2, ['triceps'], ['triceps']), // listed as both: counts once as primary
      MuscleSet(d3, ['lats'], []),
    ]);
    final w1 = r[DateTime(2026, 11, 2)]!;
    expect(w1['chest'], 2);
    expect(w1['triceps'], 1 + 1); // 0.5 + 0.5 + 1 (d2 is in the same week)
    expect(w1['shoulders'], 0.5);
    expect(r[DateTime(2026, 11, 9)]!['lats'], 1);
  });

  test('average sets per week ignores the current week', () {
    final perWeek = {
      DateTime(2026, 11, 9): {'chest': 100.0}, // current week: not counted
      DateTime(2026, 11, 2): {'chest': 8.0, 'lats': 4.0},
      DateTime(2026, 10, 26): {'chest': 12.0},
      DateTime(2026, 10, 5): {'chest': 99.0}, // outside the window
    };
    final avg = averageSetsPerWeek(perWeek, today: DateTime(2026, 11, 10), weeks: 4);
    expect(avg['chest'], 5); // (8 + 12) / 4
    expect(avg['lats'], 1);
    expect(avg.containsKey('legs'), isFalse);
  });

  test('routine trend: volume and strength factor per training day, same numbers as the server', () {
    TrendSet t(String w, DateTime day, String ex, double weight, int reps, {String key = 'r1', String name = 'Push A', String kind = 'work'}) =>
        TrendSet(workoutId: w, day: day, routineKey: key, routineName: name, exerciseId: ex, weight: weight, reps: reps, kind: kind);
    final oct = DateTime(2026, 10, 1, 10), nov = DateTime(2026, 11, 1, 10), later = DateTime(2026, 11, 5, 10);
    final days = routineTrend([
      t('w1', oct, 'bench', 40, 10, kind: 'warmup'),
      for (var i = 0; i < 3; i++) t('w1', oct, 'bench', 60, 8),
      t('w1', oct, 'row', 50, 10),
      t('w2', nov, 'bench', 66, 8), t('w2', nov, 'bench', 63, 8), t('w2', nov, 'bench', 60, 8), t('w2', nov, 'row', 50, 10),
      t('w3', later, 'row', 40, 10, key: 'name:Rücken', name: 'Rücken'),
    ]);
    expect(days.map((d) => d.name), ['Rücken', 'Push A']); // most recently trained first
    final push = days[1];
    expect(push.points.map((p) => p.volume), [1940, 2012]);
    expect(push.points.map((p) => p.sets), [4, 4]);
    expect(push.points[0].factor, 1.0);
    expect(push.points[1].factor, closeTo(1.075, 1e-9)); // (3 × 1.1 + 1 × 1.0) / 4
  });

  test('routine trend: exercises without weight compare their reps', () {
    TrendSet t(String w, DateTime day, int reps) => TrendSet(workoutId: w, day: day, routineKey: 'r', routineName: 'Pull', exerciseId: 'pullup', weight: 0, reps: reps);
    final p = routineTrend([t('a', d1, 8), t('b', d2, 10)]).single.points;
    expect(p.map((x) => x.factor), [1.0, 1.25]);
    expect(p.map((x) => x.volume), [0, 0]);
  });

  test('completions cap extra sets and name what is short', () {
    final c = completions([('w', 'Bank', 3, 4), ('w', 'Rudern', 2, 1), ('v', 'Bank', 3, 3)]);
    expect((c['w']!.planned, c['w']!.done, c['w']!.short), (5, 4, true));
    expect(c['w']!.missing, [('Rudern', 1, 2)]);
    expect(c['v']!.short, isFalse);
  });

  test('plan stats per program: per week against the rhythm, completion of the rated workouts', () {
    final c = completions([('a', 'Bank', 3, 3), ('b', 'Bank', 3, 2)]);
    final p = planStats([
      ('p', 'PPL', '1,4', [('r1', 'Push'), ('r2', 'Pull')]),
    ], [
      ('a', DateTime(2026, 11, 2), 'r1'),
      ('b', DateTime(2026, 11, 5), 'r1'),
      ('c', DateTime(2026, 11, 6), 'r2'), // imported: no plan known
      ('z', DateTime(2026, 1, 1), 'r1'), // before the range
    ], c, since: DateTime(2026, 10, 30), today: DateTime(2026, 11, 12)).single;
    expect((p.workouts, p.plannedPerWeek, p.complete, p.rated), (3, 2, 1, 2));
    expect(p.completion, closeTo((1 + 2 / 3) / 2, 1e-9));
    expect(p.perWeek, closeTo(3 / 2, 1e-9));
    expect(p.routines[1].completion, isNull);
    expect(parseRhythm('1,4', 3), isEmpty);
  });

  test('rest between sets and week streaks', () {
    final t = DateTime(2026, 11, 2, 18);
    expect(restSeconds([t, t.add(const Duration(seconds: 5)), t.add(const Duration(seconds: 125)), t.add(const Duration(hours: 1))]), [120]);
    expect(median([3, 1, 2, 10]), 2.5);
    final days = [DateTime(2026, 10, 19), DateTime(2026, 10, 26), DateTime(2026, 11, 2), DateTime(2025, 6, 2), DateTime(2025, 6, 9), DateTime(2025, 6, 16), DateTime(2025, 6, 23)];
    expect(weekStreaks(days, DateTime(2026, 11, 11)), (3, 4));
    expect(weekStreaks(days, DateTime(2026, 11, 20)), (0, 4));
  });

  test('records and stalled exercises go over everything, the range only cuts the points', () {
    TrendSet t(String w, DateTime day, double kg) =>
        TrendSet(workoutId: w, day: day, routineKey: 'r', routineName: 'Push', exerciseId: 'bench', exerciseName: 'Bank', weight: kg, reps: 5);
    final d = routineTrend([t('a', DateTime(2026, 1, 5), 80), t('b', DateTime(2026, 11, 2), 70), t('c', DateTime(2026, 11, 9), 82.5)],
            since: DateTime(2026, 10, 1))
        .single;
    expect([for (final p in d.points) p.workoutId], ['b', 'c']);
    expect([for (final p in d.points) p.record], [false, true]);
    expect(d.exercises.single.factor, closeTo(82.5 / 70, 1e-9));
    expect(d.exercises.single.stalled, 0);
    expect(balance({'chest': 6, 'lats': 3, 'quads': 2}, balancePush, balancePull), (6.0, 3.0));
  });
}
