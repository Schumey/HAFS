import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hafs/app_state.dart';
import 'package:hafs/charts.dart';
import 'package:hafs/history_screen.dart';
import 'package:hafs/credentials.dart';
import 'package:hafs/l10n.dart';
import 'package:hafs/repo.dart';
import 'package:hafs/repo_stats.dart';
import 'package:hafs/stats.dart';
import 'package:hafs/stats_screen.dart';

import 'support.dart';

class _Creds implements CredentialStore {
  @override
  Future<({String address, String token})?> load() async => null;

  @override
  Future<void> save(String address, String token) async {}

  @override
  Future<void> clear() async {}
}

void main() {
  final today = DateTime(2026, 11, 10, 12);
  late AppState app;

  setUp(() async {
    L10n.lang = 'de';
    app = AppState(_Creds(), openDb: () async => openMemory());
    await app.start();
    final local = app.local!;
    for (final e in [
      ('bench', 'Bankdrücken', 'chest', 'triceps shoulders'),
      ('row', 'Rudern', 'lats', 'biceps'),
    ]) {
      local.upsert('exercise', {
        'id': e.$1, 'owner': 'u1', 'updated_at': '2026-01-01T00:00:00+00:00', 'name': e.$2, 'kind': 'strength',
        'muscles_primary': e.$3, 'muscles_secondary': e.$4,
      }, dirty: false);
    }
  });

  /// A finished workout on [day] with the given sets of one exercise.
  void workout(DateTime day, String exercise, List<(double, int)> sets) {
    final r = Repo(app.local!, clock: () => day);
    final w = r.startWorkout();
    for (final s in sets) {
      r.addSet(workoutId: w, exerciseId: exercise, weight: s.$1, reps: s.$2);
    }
    r.finishWorkout(w);
  }

  Widget host(Widget child) => MaterialApp(home: Scaffold(body: child));

  testWidgets('empty state', (tester) async {
    await tester.pumpWidget(host(StatsTab(app: app, today: today)));
    expect(find.text('Noch keine Daten'), findsOneWidget);
  });

  testWidgets('muscle sets this week vs. average, exercise list', (tester) async {
    // last week: 4 sets bench; two weeks ago: 4 sets bench; this week: 3 sets rows
    workout(DateTime(2026, 11, 3, 18), 'bench', [(60, 8), (60, 8), (60, 8), (60, 8)]);
    workout(DateTime(2026, 10, 27, 18), 'bench', [(57.5, 8), (57.5, 8), (57.5, 8), (57.5, 8)]);
    workout(DateTime(2026, 11, 9, 18), 'row', [(50, 10), (50, 10), (50, 10)]);
    tester.view.physicalSize = const Size(800, 5000); // tall enough that the lazy list builds every row
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(host(StatsTab(app: app, today: today)));
    expect(find.text('Workouts pro Woche'), findsOneWidget);
    expect(find.text('Brust'), findsOneWidget);
    expect(find.text('Latissimus'), findsOneWidget);
    expect(find.text('Trizeps'), findsOneWidget); // secondary muscle of the bench
    // bench: not this week (0), average over 4 weeks = (4 + 4) / 4 = 2
    expect(find.text('0 · 2'), findsWidgets);
    // rows: 3 sets this week, no history before
    expect(find.text('3 · 0'), findsOneWidget);
    // the exercises are listed, most used first
    final tiles = tester.widgetList<ListTile>(find.byType(ListTile)).map((t) => (t.title as Text).data).toList();
    expect(tiles, ['Bankdrücken', 'Rudern']);
  });

  testWidgets('muscle average range can be widened', (tester) async {
    // 4 sets bench 6 weeks ago: outside 4 weeks, inside 12 weeks (avg 4 / 12 = 0.3)
    workout(DateTime(2026, 9, 29, 18), 'bench', [(60, 8), (60, 8), (60, 8), (60, 8)]);
    workout(DateTime(2026, 11, 9, 18), 'row', [(50, 10)]);
    tester.view.physicalSize = const Size(800, 5000); // tall enough that the lazy list builds every section
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(host(StatsTab(app: app, today: today)));
    expect(find.text('Brust'), findsNothing);
    await tester.tap(find.text('12 Wo.'));
    await tester.pump();
    expect(find.text('Brust'), findsOneWidget);
    expect(find.text('0 · 0,3'), findsOneWidget);
  });

  testWidgets('exercise screen: records, metric switch, recent workouts', (tester) async {
    workout(DateTime(2026, 11, 3, 18), 'bench', [(60, 8), (60, 8)]);
    workout(DateTime(2026, 11, 9, 18), 'bench', [(70, 3), (65, 6)]);
    tester.view.physicalSize = const Size(800, 5000); // tall enough that the lazy list builds every row
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final e = app.repo!.exercise('bench')!;
    await tester.pumpWidget(host(ExerciseStatsScreen(app: app, exercise: e)));
    expect(find.text('Bankdrücken'), findsOneWidget);
    expect(find.text('Geschätztes 1RM'), findsWidgets);
    expect(find.text('Schwerstes Gewicht'), findsOneWidget);
    expect(find.text('70 kg'), findsOneWidget);
    expect(find.text('Größtes Volumen'), findsOneWidget);
    expect(find.text('1-RM'), findsNothing);
    expect(find.textContaining('1RM nach Epley'), findsOneWidget);
    await tester.tap(find.text('Gewicht'));
    await tester.pump();
    expect(find.textContaining('1RM nach Epley'), findsNothing);
    // two sessions listed, newest first
    final recent = tester.widgetList<ListTile>(find.byType(ListTile)).map((t) => (t.title as Text).data).toList();
    expect(recent.where((t) => t != null && t.contains('Nov.')).length, greaterThanOrEqualTo(2));
  });

  testWidgets('exercise screen: range and equipment filters', (tester) async {
    final local = app.local!;
    for (final q in [('q1', 'Maschine A'), ('q2', 'Maschine B')]) {
      local.upsert('equipment', {
        'id': q.$1, 'owner': 'u1', 'updated_at': '2026-01-01T00:00:00+00:00', 'gym_id': 'g', 'name': q.$2, 'type': 'machine',
      }, dirty: false);
    }
    final old = DateTime.now().subtract(const Duration(days: 400));
    final recent = DateTime.now().subtract(const Duration(days: 5));
    for (final w in [(old, 'q1', 40.0), (recent, 'q1', 50.0), (recent, 'q2', 90.0)]) {
      final r = Repo(app.local!, clock: () => w.$1);
      final id = r.startWorkout();
      r.addSet(workoutId: id, exerciseId: 'bench', equipmentId: w.$2, weight: w.$3, reps: 8);
      r.finishWorkout(id);
    }
    tester.view.physicalSize = const Size(800, 5000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    final e = app.repo!.exercise('bench')!;
    await tester.pumpWidget(host(ExerciseStatsScreen(app: app, exercise: e)));
    expect(find.text('Maschine A'), findsOneWidget);
    expect(find.text('Alle Geräte'), findsOneWidget);
    final before = find.byType(ListTile).evaluate().length;
    await tester.tap(find.text('3 Monate'));
    await tester.pump();
    expect(find.byType(ListTile).evaluate().length, before - 1); // the 400-day-old session drops out
    await tester.tap(find.text('Maschine B'));
    await tester.pump();
    expect(find.text('90 kg'), findsWidgets); // heaviest weight record is per selected equipment
  });

  test('queries: trained exercises, workout days, muscle sets', () {
    workout(DateTime(2026, 11, 3, 18), 'bench', [(60, 8)]);
    final repo = app.repo!;
    expect(repo.trainedExercises().single.id, 'bench');
    expect(repo.workoutDays(), hasLength(1));
    expect(repo.workoutDays(since: DateTime(2026, 11, 4)), isEmpty);
    final m = repo.muscleSets(DateTime(2026, 11, 1)).single;
    expect(m.primary, ['chest']);
    expect(m.secondary, ['triceps', 'shoulders']);
    expect(repo.statSets('bench').single.weight, 60);
    expect(repo.statSets('bench', equipmentId: 'x'), isEmpty);
  });

  testWidgets('exercises not done for 90 days fold away below the list', (tester) async {
    workout(DateTime(2026, 11, 3, 18), 'bench', [(60, 8)]);
    workout(DateTime(2026, 6, 1, 18), 'row', [(50, 10)]); // more than 90 days before today
    tester.view.physicalSize = const Size(800, 5000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(host(StatsTab(app: app, today: today)));
    List<String?> tiles() => tester.widgetList<ListTile>(find.byType(ListTile)).map((t) => (t.title as Text).data).toList();
    expect(tiles(), ['Bankdrücken']);
    await tester.tap(find.text('Ältere Übungen anzeigen (1)'));
    await tester.pump();
    expect(tiles(), ['Bankdrücken', 'Rudern']);
    expect(find.text('Ältere Übungen ausblenden'), findsOneWidget);
  });

  testWidgets('progress per training day: one chart for the volume, one for the strength factor', (tester) async {
    app.local!.upsert('routine', {'id': 'r1', 'owner': 'u1', 'updated_at': '2026-01-01T00:00:00+00:00', 'name': 'Push A'}, dirty: false);
    for (final w in [(DateTime(2026, 10, 20, 18), 60.0), (DateTime(2026, 11, 3, 18), 65.0)]) {
      final r = Repo(app.local!, clock: () => w.$1);
      final id = r.startWorkout(routineName: 'Push', routineId: 'r1');
      r.addSet(workoutId: id, exerciseId: 'bench', weight: w.$2, reps: 8);
      r.finishWorkout(id);
    }
    tester.view.physicalSize = const Size(800, 5000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(host(StatsTab(app: app, today: today)));
    expect(find.text('Verlauf je Trainingstag'), findsOneWidget);
    expect(find.text('Push A (2)'), findsOneWidget); // the routine's current name
    expect(find.text('Gesamtvolumen'), findsOneWidget);
    expect(find.text('Kraftfaktor (%)'), findsOneWidget);
    expect(find.byType(LineChart), findsNWidgets(2));
    // three months back from 10 Nov still holds both workouts; a range without them shows the hint
    final points = app.repo!.trendSets(since: DateTime(2026, 11, 1));
    expect(points.single.routineName, 'Push A');
    // an imported workout without routine id joins the routine of the same name
    final r = Repo(app.local!, clock: () => DateTime(2026, 9, 1, 18));
    final id = r.startWorkout(routineName: ' push a');
    r.addSet(workoutId: id, exerciseId: 'bench', weight: 55, reps: 8);
    r.finishWorkout(id);
    expect(app.repo!.trendSets().map((s) => s.routineKey).toSet(), {'r1'});
  });

  /// Program "PPL" with the training day "Push A" (bench 3 sets, rows 2 sets) and its workouts.
  void plan() {
    final local = app.local!;
    local.upsert('program', {'id': 'p1', 'owner': 'u1', 'updated_at': '2026-01-01T00:00:00+00:00', 'name': 'PPL', 'rhythm': '1'}, dirty: false);
    local.upsert('routine', {'id': 'r1', 'owner': 'u1', 'updated_at': '2026-01-01T00:00:00+00:00', 'name': 'Push A', 'program_id': 'p1'}, dirty: false);
    for (final x in [('x1', 'bench', 3, 0), ('x2', 'row', 2, 1)]) {
      local.upsert('routine_exercise', {
        'id': x.$1, 'owner': 'u1', 'updated_at': '2026-01-01T00:00:00+00:00', 'routine_id': 'r1', 'exercise_id': x.$2,
        'target_sets': x.$3, 'position': x.$4,
      }, dirty: false);
    }
  }

  String planned(DateTime day, List<(String, double, int)> sets, {String phase = ''}) {
    final r = Repo(app.local!, clock: () => day);
    final id = r.startWorkout(routineName: 'Push A', routineId: 'r1');
    for (final s in sets) {
      r.addSet(workoutId: id, exerciseId: s.$1, weight: s.$2, reps: s.$3);
    }
    r.finishWorkout(id);
    if (phase.isNotEmpty) app.local!.db.execute('UPDATE workout SET phase = ? WHERE id = ?', [phase, id]);
    return id;
  }

  testWidgets('a workout short of its plan is marked in the history and its detail names what is missing', (tester) async {
    plan();
    planned(DateTime(2026, 11, 2, 18), [('bench', 60, 8), ('bench', 60, 8), ('bench', 60, 8), ('row', 50, 10), ('row', 50, 10)]);
    planned(DateTime(2026, 11, 5, 18), [('bench', 60, 8), ('bench', 60, 8)]);
    final c = app.repo!.completion();
    expect(c.values.map((x) => (x.planned, x.done)).toSet(), {(5, 5), (5, 2)});
    await tester.pumpWidget(host(HistoryTab(app: app)));
    expect(find.text('2/5 Sätze'), findsOneWidget);
    await tester.tap(find.text('2/5 Sätze'));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('missing-sets')), findsOneWidget);
    expect(find.text('Bankdrücken: 2 von 3 Sätzen'), findsOneWidget);
    expect(find.text('Rudern: 0 von 2 Sätzen'), findsOneWidget);
  });

  testWidgets('statistics: plan, records, stalled exercises, durations, calendar and balance', (tester) async {
    plan();
    planned(DateTime(2026, 9, 7, 18), [('bench', 60, 8), ('row', 50, 10)], phase: 'cut');
    for (final d in [14, 21, 28]) {
      planned(DateTime(2026, 9, d, 18), [('bench', 60, 8), ('row', 50, 10)], phase: 'cut');
    }
    planned(DateTime(2026, 10, 5, 18), [('bench', 60, 8), ('bench', 60, 8), ('bench', 62.5, 8), ('row', 50, 10), ('row', 50, 10)], phase: 'bulk');
    tester.view.physicalSize = const Size(800, 5000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(host(StatsTab(app: app, today: today)));
    // the trend: the last workout set a record; rows stalled for four workouts
    final days = routineTrend(app.repo!.trendSets(), completion: app.repo!.completion());
    expect(days.single.points.last.record, isTrue);
    expect(days.single.points.first.completion!.short, isTrue);
    expect(days.single.exercises.firstWhere((e) => e.name == 'Rudern').stalled, 4);
    expect(find.textContaining('seit 4 Workouts kein Bestwert'), findsOneWidget);
    expect(find.text('Rekord'), findsOneWidget);
    expect(find.text('Diät'), findsWidgets);
    // the plan: 5 workouts, one complete
    expect(find.text('Trainingsplan'), findsOneWidget);
    expect(find.text('1 von 5 komplett'), findsOneWidget);
    // durations, calendar and balance are there
    expect(find.text('Dauer & Pausen'), findsOneWidget);
    expect(find.byKey(const Key('heatmap')), findsOneWidget);
    await tester.tap(find.text('12 Wo.')); // the workouts are older than the last four weeks
    await tester.pump();
    expect(find.text('Drücken : Ziehen'), findsOneWidget);
    // tapping the volume chart shows the workout under the finger
    await tester.tapAt(tester.getBottomRight(find.byKey(const Key('trend-volume'))) - const Offset(10, 40));
    await tester.pump();
    expect(find.byKey(const Key('trend-volume')), findsOneWidget);
  });

  testWidgets('the exercise screen offers its records as a card to share', (tester) async {
    workout(DateTime(2026, 11, 3, 18), 'bench', [(60, 8)]);
    workout(DateTime(2026, 11, 9, 18), 'bench', [(70, 5)]);
    tester.view.physicalSize = const Size(800, 3000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(host(ExerciseStatsScreen(app: app, exercise: app.repo!.exercise('bench')!)));
    await tester.tap(find.byKey(const Key('share-record')));
    await tester.pumpAndSettle();
    expect(find.text('Meine Rekorde'), findsOneWidget);
    expect(find.byKey(const Key('share-record-go')), findsOneWidget);
  });
}
