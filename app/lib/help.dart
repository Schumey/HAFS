import 'dart:io' show Platform, Process;

import 'package:flutter/material.dart';
import 'package:hafs_live/hafs_live.dart';

import 'l10n.dart';

/// The documentation lives in the repository on GitHub, in German and English.
const docsBase = 'https://github.com/Schumey/HAFS/blob/main/docs';

/// Link to a page of the documentation ([page] without `.md`) in the app's language, optionally at a heading.
/// [anchor] maps the language to the heading's anchor, e.g. `{'de': 'gewichtsvorschläge', 'en': 'weight-suggestions'}`.
String docUrl(String page, [Map<String, String> anchor = const {}]) {
  final lang = L10n.lang == 'de' ? 'de' : 'en';
  final a = anchor[lang];
  return '$docsBase/$lang/$page.md${a == null ? '' : '#$a'}';
}

/// Help for the parts of the app: page and heading of the documentation.
class HelpTopic {
  const HelpTopic(this.page, [this.anchor = const {}]);

  final String page;
  final Map<String, String> anchor;

  String get url => docUrl(page, anchor);

  static const app = HelpTopic('android');
  static const training = HelpTopic('training', {'de': 'im-workout', 'en': 'during-the-workout'});
  static const history = HelpTopic('training', {'de': 'workout-nachträglich-ändern', 'en': 'change-a-workout-afterwards'});
  static const stats = HelpTopic('training', {'de': 'verlauf-je-trainingstag', 'en': 'progress-per-training-day'});
  static const settings = HelpTopic('training', {'de': 'gewichtsvorschläge', 'en': 'weight-suggestions'});
  static const plans = HelpTopic('training', {'de': 'trainingspläne-anlegen', 'en': 'create-training-plans'});
  static const planImport = HelpTopic('training', {'de': 'trainingsplan-importieren', 'en': 'import-a-training-plan'});
  static const gyms = HelpTopic('training', {'de': 'grundgewicht-von-scheiben-maschinen', 'en': 'base-weight-of-plate-loaded-machines'});
  static const warmup = HelpTopic('training', {'de': 'aufwärmsätze', 'en': 'warm-up-sets'});
}

/// Opens a link in the system browser.
Future<void> openLink(String url) async {
  if (Platform.isAndroid) {
    await HafsLive.openUrl(url);
  } else if (Platform.isWindows) {
    await Process.start('rundll32', ['url.dll,FileProtocolHandler', url]);
  } else if (Platform.isMacOS) {
    await Process.start('open', [url]);
  } else {
    await Process.start('xdg-open', [url]);
  }
}

/// The question mark in an app bar or dialog: opens the matching page of the documentation.
class HelpButton extends StatelessWidget {
  const HelpButton(this.topic, {super.key, this.open = openLink});

  final HelpTopic topic;

  /// How the link is opened (tests replace it).
  final Future<void> Function(String url) open;

  @override
  Widget build(BuildContext context) => IconButton(
        tooltip: tr('help'),
        icon: const Icon(Icons.help_outline),
        onPressed: () => open(topic.url).catchError((Object e) {
          if (context.mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(tr('help_failed', [topic.url]))));
        }),
      );
}
