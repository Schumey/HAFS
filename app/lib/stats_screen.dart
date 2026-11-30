import 'package:flutter/material.dart';

import 'app_state.dart';
import 'charts.dart';
import 'l10n.dart';
import 'muscles.dart';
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

  /// Training day chart: range in months (0 = everything) and the day shown (null = the most recently trained).
  int _trendMonths = 12;
  String? _trendKey;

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
        ..._trend(context, repo, now),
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

  /// Verlauf je Trainingstag: Gesamtvolumen und Kraftfaktor der Workouts eines Trainingstags.
  List<Widget> _trend(BuildContext context, Repo repo, DateTime now) {
    final theme = Theme.of(context);
    final since = _trendMonths == 0 ? null : DateTime(now.year, now.month, now.day).subtract(Duration(days: (30.44 * _trendMonths).round()));
    final days = routineTrend(repo.trendSets(since: since));
    final day = days.where((d) => d.key == _trendKey).firstOrNull ?? days.firstOrNull;
    final factors = [
      for (final p in day?.points ?? const <TrendPoint>[])
        if (p.factor != null) (p.day, p.factor! * 100),
    ];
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
        day.points.length < 2 ? Text(tr('stats_empty')) : LineChart(points: [for (final p in day.points) (p.day, p.volume)], height: 150),
        const SizedBox(height: 12),
        Text(tr('trend_factor'), style: theme.textTheme.labelLarge),
        factors.length < 2 ? Text(tr('stats_empty')) : LineChart(points: factors, height: 150),
        Text(tr('trend_hint'), style: theme.textTheme.bodySmall),
      ],
    ];
  }


  static String _n(double v) => v == v.roundToDouble() ? v.toStringAsFixed(0) : v.toStringAsFixed(1).replaceAll('.', L10n.lang == 'de' ? ',' : '.');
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
      appBar: AppBar(title: Text(widget.exercise.name)),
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
          points.isEmpty ? Text(tr('stats_empty')) : LineChart(points: points),
          if (metric == '1rm') Text(tr('stats_note_1rm'), style: theme.textTheme.bodySmall),
          const SizedBox(height: 24),
          Text(tr('records'), style: theme.textTheme.titleMedium),
          for (final r in recs)
            ListTile(
              dense: true,
              contentPadding: EdgeInsets.zero,
              title: Text(tr(switch (r.label) { 'oneRepMax' => 'record_1rm', 'weight' => 'record_weight', 'volume' => 'record_volume', _ => 'record_reps' })),
              subtitle: Text(L10n.dayLabel(r.day)),
              trailing: Text(r.label == 'reps' ? '${r.value.round()}' : '${L10n.kg(double.parse(r.value.toStringAsFixed(1)))} kg', style: theme.textTheme.titleMedium),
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
