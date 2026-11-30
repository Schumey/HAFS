import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:hafs_live/hafs_live.dart';
import 'package:path_provider/path_provider.dart';

import 'charts.dart';
import 'l10n.dart';
import 'stats.dart';

/// Text eines Rekords, wie die Übungsstatistik ihn zeigt.
String recordLabel(Record r) => tr(switch (r.label) { 'oneRepMax' => 'record_1rm', 'weight' => 'record_weight', 'volume' => 'record_volume', _ => 'record_reps' });

String recordValue(Record r) => r.label == 'reps' ? '${r.value.round()}' : '${L10n.kg(double.parse(r.value.toStringAsFixed(1)))} kg';

/// Die Rekorde einer Übung als Karte zum Teilen (feste Größe und Farben, damit das Bild überall gleich aussieht).
class RecordCard extends StatelessWidget {
  const RecordCard({super.key, required this.exercise, required this.records, required this.points});

  final String exercise;
  final List<Record> records;
  final List<(DateTime, double)> points;

  @override
  Widget build(BuildContext context) {
    const ink = Color(0xFF1B1F24), accent = Color(0xFF2E86DE);
    final theme = ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: accent), useMaterial3: true);
    return Theme(
      data: theme,
      child: Container(
        width: 360,
        padding: const EdgeInsets.all(20),
        decoration: const BoxDecoration(
          gradient: LinearGradient(colors: [Color(0xFFF4F8FC), Color(0xFFE3EEF9)], begin: Alignment.topLeft, end: Alignment.bottomRight),
        ),
        child: DefaultTextStyle(
          style: const TextStyle(color: ink, fontSize: 14),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
            Row(children: [
              const Icon(Icons.emoji_events, color: recordColor, size: 28),
              const SizedBox(width: 8),
              Expanded(child: Text(tr('share_record_title'), style: const TextStyle(fontSize: 13, color: Color(0xFF5B6570)))),
              const Text('HAFS', style: TextStyle(fontWeight: FontWeight.w800, letterSpacing: 1.5, color: accent)),
            ]),
            const SizedBox(height: 6),
            Text(exercise, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
            const SizedBox(height: 12),
            for (final r in records)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 3),
                child: Row(children: [
                  Expanded(child: Text(recordLabel(r))),
                  Text(recordValue(r), style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
                  const SizedBox(width: 10),
                  SizedBox(width: 80, child: Text(L10n.dayLabel(r.day), textAlign: TextAlign.right, style: const TextStyle(fontSize: 11, color: Color(0xFF5B6570)))),
                ]),
              ),
            if (points.length >= 2) ...[
              const SizedBox(height: 12),
              LineChart(points: points, height: 110),
            ],
          ]),
        ),
      ),
    );
  }
}

/// Zeigt die Karte und teilt sie als PNG über das Teilen-Menü von Android.
Future<void> shareRecordCard(BuildContext context, {required String exercise, required List<Record> records, required List<(DateTime, double)> points}) async {
  final key = GlobalKey();
  final messenger = ScaffoldMessenger.of(context);
  final path = await showDialog<String>(
    context: context,
    builder: (context) => AlertDialog(
      contentPadding: const EdgeInsets.all(12),
      content: SingleChildScrollView(
        child: FittedBox(child: RepaintBoundary(key: key, child: RecordCard(exercise: exercise, records: records, points: points))),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: Text(tr('cancel'))),
        FilledButton.icon(
          key: const Key('share-record-go'),
          icon: const Icon(Icons.share),
          label: Text(tr('share_record')),
          // the picture is taken while the card is still shown
          onPressed: () async {
            try {
              final path = await _capture(key);
              if (context.mounted) Navigator.pop(context, path);
            } catch (e) {
              messenger.showSnackBar(SnackBar(content: Text(tr('share_failed', [e]))));
            }
          },
        ),
      ],
    ),
  );
  if (path == null) return;
  try {
    await HafsLive.shareImage(path, text: '$exercise · ${[for (final r in records) '${recordLabel(r)} ${recordValue(r)}'].join(' · ')}', title: tr('share_record'));
  } catch (e) {
    messenger.showSnackBar(SnackBar(content: Text(tr('share_failed', [e]))));
  }
}

/// Die Karte als PNG unter cache/share (dort teilt der FileProvider von hafs_live).
Future<String> _capture(GlobalKey key) async {
  final boundary = key.currentContext?.findRenderObject() as RenderRepaintBoundary?;
  if (boundary == null) throw StateError('card gone');
  final image = await boundary.toImage(pixelRatio: 3);
  final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
  image.dispose();
  final dir = Directory('${(await getTemporaryDirectory()).path}/share');
  await dir.create(recursive: true);
  final file = File('${dir.path}/hafs_record.png');
  await file.writeAsBytes(bytes!.buffer.asUint8List(), flush: true);
  return file.path;
}
