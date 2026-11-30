import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hafs/help.dart';
import 'package:hafs/l10n.dart';
import 'package:hafs/nutrition_bridge.dart';

void main() {
  test('help links point at the documentation in the app language', () {
    L10n.lang = 'de';
    expect(HelpTopic.planImport.url, 'https://github.com/Schumey/HAFS/blob/main/docs/de/training.md#trainingsplan-importieren');
    expect(docUrl('android'), 'https://github.com/Schumey/HAFS/blob/main/docs/de/android.md');
    L10n.lang = 'en';
    expect(HelpTopic.plans.url, 'https://github.com/Schumey/HAFS/blob/main/docs/en/training.md#create-training-plans');
    L10n.lang = 'fr';
    expect(HelpTopic.stats.url, endsWith('/docs/en/training.md#progress-per-training-day'));
  });

  testWidgets('the question mark opens the topic', (tester) async {
    L10n.lang = 'de';
    final opened = <String>[];
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(appBar: AppBar(actions: [HelpButton(HelpTopic.gyms, open: (u) async => opened.add(u))])),
    ));
    await tester.tap(find.byTooltip('Hilfe'));
    expect(opened.single, endsWith('/docs/de/training.md#grundgewicht-von-scheiben-maschinen'));
  });

  test('the nutrition page may open only documentation links', () async {
    final opened = <String>[];
    final bridge = NutritionBridge(
      run: (_) async {},
      summary: (_, _, _) async {},
      scan: () async => {},
      health: (_, _) async => ('', ''),
      checkUpdate: () async {},
      openUrl: (u) async => opened.add(u),
    );
    String msg(String url) => jsonEncode({'m': 'openUrl', 'a': [url]});
    await bridge.handle(msg('https://github.com/Schumey/HAFS/blob/main/docs/de/diary.md'));
    await bridge.handle(msg('https://evil.example/phish'));
    await bridge.handle(msg('https://github.com/Schumey/HAFS/blob/main/docsx'));
    expect(opened, ['https://github.com/Schumey/HAFS/blob/main/docs/de/diary.md']);
  });
}
