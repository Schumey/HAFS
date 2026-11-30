import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hafs/app_state.dart';
import 'package:hafs/credentials.dart';
import 'package:hafs/l10n.dart';
import 'package:hafs/plan_import.dart';
import 'package:hafs/repo_gym.dart';
import 'package:hafs/repo_program.dart';

import 'support.dart';

class _Creds implements CredentialStore {
  @override
  Future<({String address, String token})?> load() async => (address: 'ha.local', token: 't');

  @override
  Future<void> save(String address, String token) async {}

  @override
  Future<void> clear() async {}
}

const _t = '2026-11-30T10:00:00+00:00';

void main() {
  late AppState app;
  late FakeServer server;

  setUp(() async {
    L10n.lang = 'de';
    final local = openMemory();
    server = FakeServer(local.schema.syncTables);
    server.put('exercise', {'id': 'e1', 'owner': 'u1', 'updated_at': _t, 'deleted': 0, 'name': 'Flachbankdrücken Langhantel', 'kind': 'strength', 'catalog_key': ''});
    server.importPreview = {
      'plan': {
        'name': 'Push/Pull',
        'weekdays': [1, 4],
        'days': [
          {
            'name': 'Push',
            'exercises': [
              {'name': 'Bankdrücken', 'id': 'e1', 'matched': 'Flachbankdrücken Langhantel', 'sets': 4, 'reps_min': 6, 'reps_max': 8},
              {'name': 'Zottman Curls', 'id': null, 'matched': null, 'sets': 3, 'reps_min': 10, 'reps_max': 12},
            ],
          },
        ],
      },
      'summary': {'days': 1, 'exercises': 2, 'matched': 1, 'new': ['Zottman Curls']},
    };
    server.importRecords = {
      'exercise': [{'id': 'e2', 'updated_at': _t, 'deleted': 0, 'name': 'Zottman Curls', 'kind': 'strength', 'catalog_key': ''}],
      'program': [{'id': 'p1', 'updated_at': _t, 'deleted': 0, 'name': 'Push/Pull', 'rhythm': '', 'origin': 'import'}],
      'routine': [{'id': 'r1', 'updated_at': _t, 'deleted': 0, 'program_id': 'p1', 'name': 'Push', 'position': 0}],
      'routine_exercise': [
        {'id': 'x1', 'updated_at': _t, 'deleted': 0, 'routine_id': 'r1', 'exercise_id': 'e1', 'position': 0, 'target_sets': 4, 'reps_min': 6, 'reps_max': 8, 'superset_group': ''},
        {'id': 'x2', 'updated_at': _t, 'deleted': 0, 'routine_id': 'r1', 'exercise_id': 'e2', 'position': 1, 'target_sets': 3, 'reps_min': 10, 'reps_max': 12, 'superset_group': ''},
      ],
    };
    app = AppState(_Creds(), openDb: () async => local, connector: (a, t) async => server);
    await app.start();
    while (app.syncing) {
      await Future<void>.delayed(const Duration(milliseconds: 1)); // let the sync of the start finish
    }
  });

  Widget host() => MaterialApp(
        home: Builder(
          builder: (context) => Scaffold(body: TextButton(onPressed: () => showPlanImportDialog(context, app), child: const Text('open'))),
        ),
      );

  testWidgets('pasted plan: preview with the matches, then the plan arrives with the sync', (tester) async {
    await tester.pumpWidget(host());
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), '{"days": []}');
    await tester.pump();
    await tester.tap(find.text('Prüfen'));
    await tester.pumpAndSettle();
    expect(server.importRequests.single['dry_run'], true);
    expect(server.importRequests.single['text'], '{"days": []}');
    expect(find.text('Push/Pull'), findsOneWidget);
    expect(find.text('→ Flachbankdrücken Langhantel'), findsOneWidget);
    expect(find.text('neue Übung'), findsOneWidget);
    expect(find.text('1 von 2 Übungen zugeordnet'), findsOneWidget);
    expect(app.repo!.programs(), isEmpty);
    await tester.tap(find.text('Übernehmen'));
    await tester.pumpAndSettle();
    expect(server.importRequests.last['dry_run'], false);
    final p = app.repo!.programs().single;
    expect(p.name, 'Push/Pull');
    final push = app.repo!.routine(p.routineIds.single)!;
    expect([for (final x in push.exercises) x.name], ['Flachbankdrücken Langhantel', 'Zottman Curls']);
  });

  testWidgets('a bad plan shows the server message and creates nothing', (tester) async {
    server.planError = 'the plan has no days';
    await tester.pumpWidget(host());
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'kein Plan');
    await tester.pump();
    await tester.tap(find.text('Prüfen'));
    await tester.pumpAndSettle();
    expect(find.textContaining('the plan has no days'), findsOneWidget);
    expect(app.repo!.programs(), isEmpty);
  });

  testWidgets('the format can be copied for the chat with an AI', (tester) async {
    String? copied;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (call) async {
      if (call.method == 'Clipboard.setData') copied = (call.arguments as Map)['text'] as String;
      return null;
    });
    await tester.pumpWidget(host());
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Format kopieren'));
    await tester.pumpAndSettle();
    expect(copied, contains('"days"'));
    expect(copied, contains('Antworte nur mit JSON'));
  });
}
