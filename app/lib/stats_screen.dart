import 'package:flutter/material.dart';

import 'app_state.dart';
import 'charts.dart';
import 'l10n.dart';
import 'muscles.dart';
import 'record_card.dart';
import 'repo.dart';
import 'repo_stats.dart';
import 'review_card.dart';
import 'stats.dart';

/// Reiter „Statistik“: Trainingshäufigkeit, Sätze je Muskelgruppe, Übungen.
class StatsTab extends StatefulWidget {
  const StatsTab({super.key, required this.app, this.today});

  final AppState app;
  final DateTime? today;

  @override
  State<StatsTab> createState() => _StatsTabState();
}

class _StatsTabState extends State<StatsTab> {
  /// Weeks the muscle average covers.
  int _avgWeeks = 4;

  /// Range in months (0 = everything) of the training day chart, the plan and the durations; the day and the plan
  /// shown (null = the most recently trained).
  int _trendMonths = 12;
  String? _trendKey;
  String? _programId;

  /// Exercises not done for this long fold away below the list.
  static const _recentDays = 90;
  bool _showOlder = false;

  AppState get app => widget.app;

  @override
  Widget build(BuildContext context) {
    final repo = app.repo!;
    final now = widget.today ?? DateTime.now();
    final theme = Theme.of(context);
    final exercises = repo.trainedExercises();
    if (exercises.isEmpty) return Center(child: Text(tr('stats_empty')));

    final weeks = workoutsPerWeek(repo.workoutDays(since: weekStart(now).subtract(const Duration(days: 7 * 11))), today: now);
    final perWeek = setsPerMuscleAndWeek(repo.muscleSets(weekStart(now).subtract(Duration(days: 7 * _avgWeeks))));
    final thisWeek = perWeek[weekStart(now)] ?? const <String, double>{};
    final avg = averageSetsPerWeek(perWeek, today: now, weeks: _avgWeeks);
    final muscles = {...thisWeek.keys, ...avg.keys}.toList()
      ..sort((a, b) => ((avg[b] ?? 0) + (thisWeek[b] ?? 0)).compareTo((avg[a] ?? 0) + (thisWeek[a] ?? 0)));
    final maxSets = muscles.fold<double>(1, (m, k) => [m, thisWeek[k] ?? 0, avg[k] ?? 0].reduce((a, b) => a > b ? a : b));

    final cut = now.subtract(const Duration(days: _recentDays)).toIso8601String();
    final recent = [for (final e in exercises) if ((e.lastUsed ?? '').compareTo(cut) >= 0) e];
    final older = [for (final e in exercises) if ((e.lastUsed ?? '').compareTo(cut) < 0) e]
      ..sort((a, b) => (b.lastUsed ?? '').compareTo(a.lastUsed ?? ''));
    final since = _trendMonths == 0 ? null : DateTime(now.year, now.month, now.day).subtract(Duration(days: (30.44 * _trendMonths).round()));
    final completion = repo.completion();

    Widget exerciseTile(ExerciseInfo e) => ListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(e.name),
          subtitle: older.contains(e) && e.lastUsed != null ? Text(L10n.dayLabel(DateTime.parse(e.lastUsed!))) : null,
          trailing: const Icon(Icons.chevron_right),
          onTap: () => Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => ExerciseStatsScreen(app: app, exercise: e))),
        );

    // the key keeps the scroll position when the tab is left and opened again
    return ListView(
      key: const PageStorageKey('stats-list'),
      padding: const EdgeInsets.all(16),
      children: [
        Text(tr('stats_workouts_week'), style: theme.textTheme.titleMedium),
        const SizedBox(height: 8),
        BarChart(bars: [for (final w in weeks) ('${w.$1.day}.${w.$1.month}.', w.$2)]),
        const SizedBox(height: 24),
        ..._trend(context, repo, since, completion),
        const SizedBox(height: 24),
        ..._plan(context, repo, since, completion, now),
        const SizedBox(height: 24),
        ..._durations(context, repo, since),
        const SizedBox(height: 24),
        ..._calendar(context, repo, now),
        const SizedBox(height: 24),
        Text(tr('stats_muscle_sets'), style: theme.textTheme.titleMedium),
        const SizedBox(height: 4),
        Wrap(spacing: 8, children: [
          for (final w in const [4, 12, 26, 52])
            ChoiceChip(label: Text(tr('weeks_n', [w])), selected: _avgWeeks == w, onSelected: (_) => setState(() => _avgWeeks = w)),
        ]),
        const SizedBox(height: 4),
        Text('${tr('stats_this_week')} · ${tr('stats_avg', [_avgWeeks])}', style: theme.textTheme.bodySmall),
        const SizedBox(height: 8),
        for (final m in muscles)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 4),
            child: Row(children: [
              SizedBox(width: 130, child: Text(muscleLabel(m), style: theme.textTheme.bodyMedium)),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  _Bar(value: (thisWeek[m] ?? 0) / maxSets, color: theme.colorScheme.primary),
                  const SizedBox(height: 2),
                  _Bar(value: (avg[m] ?? 0) / maxSets, color: theme.colorScheme.outline),
                ]),
              ),
              SizedBox(
                width: 70,
                child: Text('${_n(thisWeek[m] ?? 0)} · ${_n(avg[m] ?? 0)}', textAlign: TextAlign.right, style: theme.textTheme.bodySmall),
              ),
            ]),
          ),
        const SizedBox(height: 16),
        ..._balance(context, avg),
        const SizedBox(height: 24),
        Text(tr('stats_exercises'), style: theme.textTheme.titleMedium),
        for (final e in recent) exerciseTile(e),
        if (older.isNotEmpty)
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton.icon(
              key: const Key('stats-older'),
              icon: Icon(_showOlder ? Icons.expand_less : Icons.expand_more),
              label: Text(_showOlder ? tr('stats_older_hide') : tr('stats_older_show', [older.length])),
              onPressed: () => setState(() => _showOlder = !_showOlder),
            ),
          ),
        if (_showOlder)
          for (final e in older) exerciseTile(e),
        const SizedBox(height: 24),
        ReviewCard(app: app),
      ],
    );
  }

  static String _pct(double v) => '${_n((v * 1000).round() / 10)} %';

  /// Verlauf je Trainingstag: Gesamtvolumen und Kraftfaktor der Workouts eines Trainingstags, mit Rekorden, Workouts
  /// unter Plan und der Ernährungsphase im Hintergrund; darunter die Übungen des Tags.
  List<Widget> _trend(BuildContext context, Repo repo, DateTime? since, Map<String, Completion> completion) {
    final theme = Theme.of(context);
    final days = routineTrend(repo.trendSets(), since: since, completion: completion);
    final day = days.where((d) => d.key == _trendKey).firstOrNull ?? days.firstOrNull;
    final pts = day?.points ?? const <TrendPoint>[];
    PointMark mark(TrendPoint p) => p.record ? PointMark.record : (p.completion?.short ?? false) ? PointMark.open : PointMark.none;
    String tip(TrendPoint p, String value) => [
          '${L10n.dayLabel(p.day)}: $value · ${tr('sets_count', [p.sets])}',
          if (p.record) tr('tip_record'),
          if (p.completion?.short ?? false) tr('open_sets', [p.completion!.done, p.completion!.planned]),
          if (p.phase.isNotEmpty) tr('phase_${p.phase}'),
        ].join('\n');
    final withFactor = [for (final p in pts) if (p.factor != null) p];
    // die Phase jedes Workouts reicht bis zur Hälfte zu den Nachbarn
    DateTime mid(DateTime a, DateTime b) => DateTime.fromMillisecondsSinceEpoch((a.millisecondsSinceEpoch + b.millisecondsSinceEpoch) ~/ 2);
    final bands = [
      for (var i = 0; i < pts.length; i++)
        if (phaseColors[pts[i].phase] != null)
          (i == 0 ? pts[i].day : mid(pts[i - 1].day, pts[i].day), i == pts.length - 1 ? pts[i].day : mid(pts[i].day, pts[i + 1].day), phaseColors[pts[i].phase]!),
    ];
    final phases = {for (final p in pts) if (phaseColors[p.phase] != null) p.phase};
    String value(ExerciseTrend e, double v) => e.kg ? '${L10n.kg(v)} kg' : tr('reps_n', [v.round()]);
    return [
      Text(tr('trend_title'), style: theme.textTheme.titleMedium),
      const SizedBox(height: 4),
      Wrap(
        spacing: 8,
        children: [
          for (final m in const [3, 12, 0])
            ChoiceChip(
              visualDensity: VisualDensity.compact,
              label: Text(tr(m == 0 ? 'range_all' : 'range_months', [m])),
              selected: _trendMonths == m,
              onSelected: (_) => setState(() => _trendMonths = m),
            ),
        ],
      ),
      if (day == null)
        Padding(
          padding: const EdgeInsets.only(top: 8),
          child: Text(tr('trend_none'), style: theme.textTheme.bodySmall),
        )
      else ...[
        DropdownButton<String>(
          key: const Key('trend-day'),
          isExpanded: true,
          value: day.key,
          items: [for (final d in days) DropdownMenuItem(value: d.key, child: Text('${d.name} (${d.points.length})'))],
          onChanged: (k) => setState(() => _trendKey = k),
        ),
        const SizedBox(height: 8),
        Text(tr('trend_volume'), style: theme.textTheme.labelLarge),
        pts.length < 2
            ? Text(tr('stats_empty'))
            : LineChart(
                key: const Key('trend-volume'),
                points: [for (final p in pts) (p.day, p.volume)],
                labels: [for (final p in pts) tip(p, '${L10n.kg(p.volume.roundToDouble())} kg')],
                marks: [for (final p in pts) mark(p)],
                bands: bands,
                height: 150),
        const SizedBox(height: 12),
        Text(tr('trend_factor'), style: theme.textTheme.labelLarge),
        withFactor.length < 2
            ? Text(tr('stats_empty'))
            : LineChart(
                points: [for (final p in withFactor) (p.day, p.factor! * 100)],
                labels: [for (final p in withFactor) tip(p, _pct(p.factor!))],
                marks: [for (final p in withFactor) mark(p)],
                bands: bands,
                height: 150),
        const SizedBox(height: 4),
        Wrap(spacing: 12, runSpacing: 4, children: [
          _Legend(color: recordColor, label: tr('legend_record'), dot: true),
          _Legend(color: theme.colorScheme.error, label: tr('legend_open'), dot: true, ring: true),
          for (final p in phases) _Legend(color: phaseColors[p]!, label: tr('phase_$p')),
        ]),
        const SizedBox(height: 12),
        Text(tr('trend_ex_title'), style: theme.textTheme.labelLarge),
        for (final e in day.exercises)
          ListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            title: Text(e.name),
            subtitle: Text([
              '${value(e, e.first)} → ${value(e, e.last)}',
              if (e.stalled >= stallAfter) tr('stalled', [e.stalled]),
            ].join(' · '), style: e.stalled >= stallAfter ? TextStyle(color: theme.colorScheme.error) : null),
            trailing: Text(e.factor == null ? '–' : _pct(e.factor!),
                style: theme.textTheme.titleSmall?.copyWith(
                    color: (e.factor ?? 1) > 1 ? Colors.green.shade700 : (e.factor ?? 1) < 1 ? theme.colorScheme.error : null)),
          ),
        Text('${tr('trend_hint')} ${tr('trend_ex_hint', [stallAfter])}', style: theme.textTheme.bodySmall),
      ],
    ];
  }

  /// Trainingsplan: Workouts pro Woche gegenüber dem Rhythmus und wie viel vom Plan je Trainingstag geschafft wurde.
  List<Widget> _plan(BuildContext context, Repo repo, DateTime? since, Map<String, Completion> completion, DateTime now) {
    final theme = Theme.of(context);
    final programs = planStats(repo.planPrograms(), repo.planWorkouts(), completion, since: since, today: now).where((p) => p.routines.isNotEmpty).toList();
    final head = Text(tr('plan_title'), style: theme.textTheme.titleMedium);
    if (programs.isEmpty) return [head, Text(tr('plan_none'), style: theme.textTheme.bodySmall)];
    final p = programs.where((x) => x.id == _programId).firstOrNull ?? programs.first;
    String pct(double? v) => v == null ? '–' : '${(v * 100).round()} %';
    return [
      head,
      if (programs.length > 1)
        DropdownButton<String>(
          key: const Key('plan-pick'),
          isExpanded: true,
          value: p.id,
          items: [for (final x in programs) DropdownMenuItem(value: x.id, child: Text(x.name))],
          onChanged: (k) => setState(() => _programId = k),
        )
      else
        Text(p.name, style: theme.textTheme.bodySmall),
      const SizedBox(height: 8),
      Row(children: [
        _Fact(label: tr('sessions'), value: '${p.workouts}'),
        _Fact(label: tr('plan_per_week'), value: '${_n(double.parse(p.perWeek.toStringAsFixed(1)))}${p.plannedPerWeek == null ? '' : ' / ${p.plannedPerWeek}'}'),
        _Fact(label: tr('plan_completion'), value: pct(p.completion), sub: p.rated == 0 ? null : tr('plan_complete_tip', [p.complete, p.rated])),
      ]),
      for (final r in p.routines)
        ListTile(
          dense: true,
          contentPadding: EdgeInsets.zero,
          title: Text(r.name),
          subtitle: Text([tr('sessions_n', [r.workouts]), if (r.last != null) L10n.dayLabel(r.last!)].join(' · ')),
          trailing: Text(pct(r.completion), style: theme.textTheme.titleSmall),
        ),
      Text(tr('plan_hint'), style: theme.textTheme.bodySmall),
    ];
  }

  List<Widget> _durations(BuildContext context, Repo repo, DateTime? since) {
    final theme = Theme.of(context);
    final ws = repo.workoutDurations(since: since);
    final head = Text(tr('dur_title'), style: theme.textTheme.titleMedium);
    if (ws.isEmpty) return [head, Text(tr('stats_empty'), style: theme.textTheme.bodySmall)];
    final recent = ws.length > 10 ? ws.sublist(ws.length - 10) : ws;
    final avg = recent.fold<int>(0, (a, w) => a + w.$2) / recent.length;
    final rest = median([for (final w in recent) ?w.$3]);
    final setting = app.restDefault ?? 90;
    String mmss(double s) => '${s ~/ 60}:${(s.round() % 60).toString().padLeft(2, '0')}';
    return [
      head,
      const SizedBox(height: 8),
      Row(children: [
        _Fact(label: tr('dur_avg'), value: tr('duration_min', [avg.round()])),
        _Fact(label: tr('dur_rest'), value: rest == null ? '–' : mmss(rest)),
        _Fact(label: tr('dur_setting'), value: mmss(setting.toDouble())),
      ]),
      if (ws.length >= 2)
        LineChart(
          points: [for (final w in ws) (w.$1, w.$2.toDouble())],
          labels: [
            for (final w in ws)
              [
                '${L10n.dayLabel(w.$1)}: ${tr('duration_min', [w.$2])}${w.$3 == null ? '' : ' · ${tr('dur_rest_tip', [mmss(w.$3!)])}'}',
                if (w.$4.isNotEmpty) w.$4,
              ].join('\n'),
          ],
          height: 130,
        ),
      Text(tr('dur_hint'), style: theme.textTheme.bodySmall),
    ];
  }

  List<Widget> _calendar(BuildContext context, Repo repo, DateTime now) {
    final theme = Theme.of(context);
    final today = DateTime(now.year, now.month, now.day);
    final start = DateTime(weekStart(today).year, weekStart(today).month, weekStart(today).day - 52 * 7);
    final all = repo.workoutDays();
    final days = <DateTime, int>{};
    for (final d in all) {
      final k = DateTime(d.year, d.month, d.day);
      if (!k.isBefore(start) && !k.isAfter(today)) days[k] = (days[k] ?? 0) + 1;
    }
    final (current, longest) = weekStreaks(all, now);
    return [
      Text(tr('cal_title'), style: theme.textTheme.titleMedium),
      const SizedBox(height: 8),
      Row(children: [
        _Fact(label: tr('cal_year'), value: '${days.values.fold(0, (a, b) => a + b)}'),
        _Fact(label: tr('cal_current'), value: tr('weeks_n', [current])),
        _Fact(label: tr('cal_longest'), value: tr('weeks_n', [longest])),
      ]),
      const SizedBox(height: 8),
      Heatmap(
        key: const Key('heatmap'),
        days: days,
        start: start,
        today: today,
        tip: (d, n) => '${L10n.dayLabel(d)}: ${n == 0 ? tr('cal_none') : tr('cal_tip', [n])}',
      ),
      Text(tr('cal_hint'), style: theme.textTheme.bodySmall),
    ];
  }

  /// Drücken gegen Ziehen und Oberkörper gegen Beine aus dem Wochenschnitt der Muskelstatistik.
  List<Widget> _balance(BuildContext context, Map<String, double> avg) {
    final theme = Theme.of(context);
    final rows = [
      ('balance_push_pull', balance(avg, balancePush, balancePull)),
      ('balance_upper_lower', balance(avg, balanceUpper, balanceLower)),
    ].where((r) => r.$2.$1 + r.$2.$2 > 0);
    return [
      Text(tr('balance_title'), style: theme.textTheme.labelLarge),
      if (rows.isEmpty) Text(tr('stats_empty'), style: theme.textTheme.bodySmall),
      for (final r in rows)
        Builder(builder: (context) {
          final (a, b) = r.$2;
          final ratio = b == 0 ? null : a / b;
          final off = ratio == null || ratio > 1.5 || ratio < 1 / 1.5;
          final color = off ? theme.colorScheme.error : theme.colorScheme.primary;
          return Padding(
            padding: const EdgeInsets.symmetric(vertical: 4),
            child: Row(children: [
              SizedBox(width: 130, child: Text(tr(r.$1))),
              Expanded(
                child: Tooltip(
                  message: '${_n(double.parse(a.toStringAsFixed(1)))} : ${_n(double.parse(b.toStringAsFixed(1)))} ${tr('sets_per_week')}',
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(4),
                    child: LinearProgressIndicator(value: a / (a + b), minHeight: 10, color: color, backgroundColor: color.withValues(alpha: 0.25)),
                  ),
                ),
              ),
              SizedBox(width: 60, child: Text(ratio == null ? '–' : '${_n(double.parse(ratio.toStringAsFixed(1)))} : 1', textAlign: TextAlign.right)),
            ]),
          );
        }),
      Text(tr('balance_hint', [_avgWeeks]), style: theme.textTheme.bodySmall),
    ];
  }

  static String _n(double v) => v == v.roundToDouble() ? v.toStringAsFixed(0) : v.toStringAsFixed(1).replaceAll('.', L10n.lang == 'de' ? ',' : '.');
}

/// Eine Kennzahl in einer Reihe: Beschriftung klein, Wert groß.
class _Fact extends StatelessWidget {
  const _Fact({required this.label, required this.value, this.sub});

  final String label;
  final String value;
  final String? sub;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Expanded(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(label, style: theme.textTheme.bodySmall),
        Text(value, style: theme.textTheme.titleLarge),
        if (sub != null) Text(sub!, style: theme.textTheme.bodySmall),
      ]),
    );
  }
}

class _Legend extends StatelessWidget {
  const _Legend({required this.color, required this.label, this.dot = false, this.ring = false});

  final Color color;
  final String label;
  final bool dot;
  final bool ring;

  @override
  Widget build(BuildContext context) => Row(mainAxisSize: MainAxisSize.min, children: [
        Container(
          width: dot ? 10 : 14,
          height: 10,
          decoration: BoxDecoration(
            color: ring ? null : (dot ? color : color.withValues(alpha: 0.35)),
            border: ring ? Border.all(color: color, width: 2) : null,
            shape: dot ? BoxShape.circle : BoxShape.rectangle,
          ),
        ),
        const SizedBox(width: 4),
        Text(label, style: Theme.of(context).textTheme.bodySmall),
      ]);
}

class _Bar extends StatelessWidget {
  const _Bar({required this.value, required this.color});

  final double value;
  final Color color;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
        builder: (context, c) => Container(
          height: 8,
          width: (c.maxWidth * value.clamp(0.0, 1.0)).clamp(2.0, c.maxWidth),
          decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(4)),
        ),
      );
}

/// Verlauf einer Übung: Diagramm, Rekorde und die letzten Workouts.
class ExerciseStatsScreen extends StatefulWidget {
  const ExerciseStatsScreen({super.key, required this.app, required this.exercise});

  final AppState app;
  final ExerciseInfo exercise;

  @override
  State<ExerciseStatsScreen> createState() => _ExerciseStatsScreenState();
}

class _ExerciseStatsScreenState extends State<ExerciseStatsScreen> {
  String _metric = '';
  int _months = 0; // 0 = alles
  String? _equipmentId;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final repo = widget.app.repo!;
    final equipment = repo.equipmentUsed(widget.exercise.id);
    final all = exerciseSessions(repo.statSets(widget.exercise.id, equipmentId: _equipmentId));
    final cutoff = _months == 0 ? null : DateTime.now().subtract(Duration(days: 30 * _months));
    final sessions = cutoff == null ? all : [for (final s in all) if (!s.day.isBefore(cutoff)) s];
    final bodyweight = sessions.isNotEmpty && sessions.every((s) => s.topWeight == 0);
    final metrics = bodyweight ? ['reps'] : ['1rm', 'weight', 'volume'];
    final metric = metrics.contains(_metric) ? _metric : metrics.first;
    double? pick(SessionStat s) => switch (metric) {
          '1rm' => s.oneRepMax,
          'weight' => s.topWeight,
          'volume' => s.volume,
          _ => s.bestSetReps.toDouble(),
        };
    final points = [for (final s in sessions) if (pick(s) != null) (s.day, pick(s)!)];
    final recs = records(all);
    return Scaffold(
      appBar: AppBar(title: Text(widget.exercise.name), actions: [
        if (recs.isNotEmpty)
          IconButton(
            key: const Key('share-record'),
            tooltip: tr('share_record'),
            icon: const Icon(Icons.share_outlined),
            onPressed: () => shareRecordCard(context, exercise: widget.exercise.name, records: recs, points: [
              for (final s in all)
                if ((bodyweight ? s.bestSetReps.toDouble() : s.oneRepMax ?? s.topWeight) > 0) (s.day, bodyweight ? s.bestSetReps.toDouble() : s.oneRepMax ?? s.topWeight),
            ]),
          ),
      ]),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (metrics.length > 1)
            SegmentedButton<String>(
              showSelectedIcon: false,
              segments: [for (final m in metrics) ButtonSegment(value: m, label: Text(tr('metric_${m == '1rm' ? '1rm' : m}')))],
              selected: {metric},
              onSelectionChanged: (s) => setState(() => _metric = s.first),
            )
          else
            Text(tr('metric_reps'), style: theme.textTheme.titleMedium),
          const SizedBox(height: 8),
          Wrap(spacing: 8, children: [
            for (final m in const [3, 12, 0])
              ChoiceChip(
                visualDensity: VisualDensity.compact,
                label: Text(tr(m == 0 ? 'range_all' : 'range_months', [m])),
                selected: _months == m,
                onSelected: (_) => setState(() => _months = m),
              ),
          ]),
          if (equipment.length > 1) ...[
            const SizedBox(height: 4),
            Wrap(spacing: 8, children: [
              ChoiceChip(
                visualDensity: VisualDensity.compact,
                label: Text(tr('all_equipment')),
                selected: _equipmentId == null,
                onSelected: (_) => setState(() => _equipmentId = null),
              ),
              for (final q in equipment)
                ChoiceChip(
                  visualDensity: VisualDensity.compact,
                  label: Text(q.$2),
                  selected: _equipmentId == q.$1,
                  onSelected: (_) => setState(() => _equipmentId = q.$1),
                ),
            ]),
          ],
          const SizedBox(height: 12),
          points.isEmpty
              ? Text(tr('stats_empty'))
              : LineChart(points: points, labels: [for (final p in points) '${L10n.dayLabel(p.$1)}: ${metric == 'reps' ? p.$2.round() : '${L10n.kg(double.parse(p.$2.toStringAsFixed(1)))} kg'}']),
          if (metric == '1rm') Text(tr('stats_note_1rm'), style: theme.textTheme.bodySmall),
          const SizedBox(height: 24),
          Text(tr('records'), style: theme.textTheme.titleMedium),
          for (final r in recs)
            ListTile(
              dense: true,
              contentPadding: EdgeInsets.zero,
              title: Text(recordLabel(r)),
              subtitle: Text(L10n.dayLabel(r.day)),
              trailing: Text(recordValue(r), style: theme.textTheme.titleMedium),
            ),
          const SizedBox(height: 16),
          Text(tr('sessions_recent'), style: theme.textTheme.titleMedium),
          for (final s in sessions.reversed.take(10))
            ListTile(
              dense: true,
              contentPadding: EdgeInsets.zero,
              title: Text(L10n.dayLabel(s.day)),
              subtitle: Text([
                tr('sets_count', [s.sets]),
                if (s.topWeight > 0) '${L10n.kg(s.topWeight)} kg',
                if (s.volume > 0) tr('volume', [L10n.kg(s.volume.roundToDouble())]),
              ].join(' · ')),
            ),
        ],
      ),
    );
  }
}
