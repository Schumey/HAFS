import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'app_state.dart';
import 'ha_client.dart';
import 'help.dart';
import 'l10n.dart';

/// The format a plan for the import is written in; copied for the chat with an AI (Claude, ChatGPT) or a coach.
const planImportFormat = '''{
  "name": "Oberkörper/Unterkörper",
  "weekdays": [1, 2, 4, 5],
  "days": [
    {"name": "Oberkörper A", "exercises": [
      {"name": "Flachbankdrücken Langhantel", "sets": 4, "reps": "6-8", "rest": 150},
      {"name": "Rudern am Seilzug (sitzend)", "sets": 3, "reps": "8-12", "superset": "A"},
      {"name": "Facepulls", "sets": 3, "reps": "12-15", "superset": "A"}
    ]}
  ]
}''';

/// Paste a plan (JSON text), check what each exercise was matched to and take it as a new training plan.
/// Returns true when a plan was created.
Future<bool> showPlanImportDialog(BuildContext context, AppState app) async {
  final result = await showDialog<bool>(context: context, builder: (_) => _PlanImportDialog(app: app));
  return result == true;
}

class _PlanImportDialog extends StatefulWidget {
  const _PlanImportDialog({required this.app});

  final AppState app;

  @override
  State<_PlanImportDialog> createState() => _PlanImportDialogState();
}

class _PlanImportDialogState extends State<_PlanImportDialog> {
  final _text = TextEditingController();
  bool _busy = false;
  String? _error;
  Map<String, dynamic>? _preview;

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _paste() async {
    final data = await Clipboard.getData(Clipboard.kTextPlain);
    if (data?.text != null && mounted) setState(() => _text.text = data!.text!);
  }

  Future<void> _copyFormat() async {
    await Clipboard.setData(ClipboardData(text: tr('import_plan_prompt', [planImportFormat])));
    if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(tr('import_plan_copied'))));
  }

  Future<void> _run(bool dryRun) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final r = await widget.app.importPlan(_text.text, dryRun: dryRun);
      if (!mounted) return;
      if (dryRun) {
        setState(() => _preview = r);
      } else {
        Navigator.pop(context, true);
      }
    } on HaException catch (e) {
      if (mounted) setState(() => _error = tr('import_plan_failed', [e.message]));
    } catch (e) {
      if (mounted) setState(() => _error = tr('import_plan_failed', ['$e']));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Widget _previewList(ThemeData theme) {
    final plan = Map<String, dynamic>.from(_preview!['plan'] as Map);
    final summary = Map<String, dynamic>.from(_preview!['summary'] as Map);
    final newNames = (summary['new'] as List).cast<String>();
    final weekdays = (plan['weekdays'] as List).cast<int>();
    final name = (plan['name'] as String?) ?? '';
    return ListView(shrinkWrap: true, children: [
      Text(name.isEmpty ? tr('from_import') : name, style: theme.textTheme.titleMedium),
      if (weekdays.isNotEmpty) Text(weekdays.map((d) => L10n.weekdayLabels[d - 1]).join(', '), style: theme.textTheme.bodySmall),
      const SizedBox(height: 4),
      Text(tr('import_plan_summary', [summary['matched'], summary['exercises']]), style: theme.textTheme.bodySmall),
      if (newNames.isNotEmpty) Text(tr('import_plan_new', [newNames.join(', ')]), style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.tertiary)),
      for (final d in (plan['days'] as List).cast<Map>())
        ExpansionTile(
          tilePadding: EdgeInsets.zero,
          initiallyExpanded: true,
          title: Text(d['name'] as String),
          subtitle: Text(tr('ai_exercises_n', [(d['exercises'] as List).length])),
          children: [
            for (final x in (d['exercises'] as List).cast<Map>())
              ListTile(
                dense: true,
                contentPadding: EdgeInsets.zero,
                title: Text(x['name'] as String),
                subtitle: x['matched'] == null
                    ? Text(tr('import_plan_new_one'), style: TextStyle(color: theme.colorScheme.tertiary))
                    : x['matched'] == x['name']
                        ? null
                        : Text('→ ${x['matched']}'),
                trailing: Text(x['reps_min'] == x['reps_max'] ? '${x['sets']} × ${x['reps_min']}' : '${x['sets']} × ${x['reps_min']}–${x['reps_max']}'),
              ),
          ],
        ),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final preview = _preview;
    return AlertDialog(
      title: Row(children: [
        Expanded(child: Text(preview == null ? tr('import_plan_title') : tr('import_plan_preview'))),
        const HelpButton(HelpTopic.planImport),
      ]),
      content: SizedBox(
        width: double.maxFinite,
        child: preview != null
            ? _previewList(theme)
            : ListView(shrinkWrap: true, children: [
                Text(tr('import_plan_help'), style: theme.textTheme.bodySmall),
                const SizedBox(height: 8),
                Wrap(spacing: 8, children: [
                  TextButton.icon(onPressed: _busy ? null : _paste, icon: const Icon(Icons.content_paste), label: Text(tr('import_plan_paste'))),
                  TextButton.icon(onPressed: _copyFormat, icon: const Icon(Icons.copy), label: Text(tr('import_plan_format'))),
                ]),
                const SizedBox(height: 8),
                TextField(
                  controller: _text,
                  minLines: 6,
                  maxLines: 12,
                  style: const TextStyle(fontFamily: 'monospace', fontSize: 12),
                  decoration: InputDecoration(hintText: tr('import_plan_hint'), border: const OutlineInputBorder()),
                  onChanged: (_) => setState(() {}),
                ),
                if (_busy) ...[const SizedBox(height: 8), const LinearProgressIndicator()],
              ]),
      ),
      actions: [
        if (_error != null)
          Padding(padding: const EdgeInsets.only(bottom: 8), child: Text(_error!, style: TextStyle(color: theme.colorScheme.error))),
        TextButton(
          onPressed: _busy ? null : () => preview == null ? Navigator.pop(context, false) : setState(() => _preview = null),
          child: Text(preview == null ? tr('cancel') : tr('import_plan_back')),
        ),
        if (preview == null)
          FilledButton(onPressed: _busy || _text.text.trim().isEmpty ? null : () => _run(true), child: Text(tr('import_plan_check')))
        else
          FilledButton(onPressed: _busy ? null : () => _run(false), child: Text(tr('ai_take'))),
      ],
    );
  }
}
