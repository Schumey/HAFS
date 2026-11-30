import 'package:flutter/material.dart';

/// Einfaches Säulendiagramm (Beschriftung unten, Wert über der Säule).
class BarChart extends StatelessWidget {
  const BarChart({super.key, required this.bars, this.height = 120, this.highlightLast = true});

  final List<(String, num)> bars;
  final double height;
  final bool highlightLast;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return SizedBox(
      height: height,
      child: CustomPaint(
        size: Size.infinite,
        painter: _BarPainter(bars, theme.colorScheme.primary, theme.colorScheme.primary.withValues(alpha: 0.45), theme.textTheme.labelSmall!.color ?? Colors.grey, highlightLast),
      ),
    );
  }
}

class _BarPainter extends CustomPainter {
  _BarPainter(this.bars, this.color, this.softColor, this.textColor, this.highlightLast);

  final List<(String, num)> bars;
  final Color color;
  final Color softColor;
  final Color textColor;
  final bool highlightLast;

  @override
  void paint(Canvas canvas, Size size) {
    if (bars.isEmpty) return;
    final maxValue = bars.map((b) => b.$2).fold<num>(1, (a, b) => a > b ? a : b).toDouble();
    const labelH = 16.0, valueH = 14.0;
    final plotH = size.height - labelH - valueH;
    final slot = size.width / bars.length;
    final barW = slot * 0.6;
    for (var i = 0; i < bars.length; i++) {
      final h = plotH * bars[i].$2 / maxValue;
      final x = i * slot + (slot - barW) / 2;
      final isLast = highlightLast && i == bars.length - 1;
      final rect = RRect.fromRectAndRadius(Rect.fromLTWH(x, valueH + plotH - h, barW, h), const Radius.circular(3));
      canvas.drawRRect(rect, Paint()..color = isLast ? color : softColor);
      _text(canvas, bars[i].$2 == 0 ? '' : _fmt(bars[i].$2), Offset(i * slot + slot / 2, valueH + plotH - h - 12), slot);
      if (bars.length <= 14 || i % 2 == 0 || i == bars.length - 1) _text(canvas, bars[i].$1, Offset(i * slot + slot / 2, size.height - labelH + 2), slot);
    }
  }

  String _fmt(num v) => v == v.roundToDouble() ? v.toStringAsFixed(0) : v.toStringAsFixed(1);

  void _text(Canvas canvas, String text, Offset centerTop, double width) {
    final tp = TextPainter(
      text: TextSpan(text: text, style: TextStyle(fontSize: 10, color: textColor)),
      textDirection: TextDirection.ltr,
      maxLines: 1,
    )..layout(maxWidth: width * 1.6);
    tp.paint(canvas, Offset(centerTop.dx - tp.width / 2, centerTop.dy));
  }

  @override
  bool shouldRepaint(_BarPainter old) => old.bars != bars || old.color != color;
}

/// Markierung eines Punkts im Liniendiagramm.
enum PointMark { none, record, open }

/// Farben der Ernährungsphasen (Hintergrund im Verlauf).
const phaseColors = {'cut': Color(0xFFC0392B), 'bulk': Color(0xFF2E86DE), 'maintain': Color(0xFF27AE60)};
const recordColor = Color(0xFFE0A100);

/// Liniendiagramm über der Zeit. Punkte sind (Zeitpunkt, Wert), die Achsen passen sich an. Mit [labels] zeigt ein
/// Antippen, Ziehen oder Darüberfahren (Maus) den Text des nächsten Punkts. [marks] hebt Punkte hervor (Rekord, Plan
/// nicht geschafft), [bands] färbt Zeiträume im Hintergrund (von, bis, Farbe).
class LineChart extends StatefulWidget {
  const LineChart({super.key, required this.points, this.height = 180, this.unit = '', this.labels, this.marks, this.bands = const []});

  final List<(DateTime, double)> points;
  final double height;
  final String unit;
  final List<String>? labels;
  final List<PointMark>? marks;
  final List<(DateTime, DateTime, Color)> bands;

  @override
  State<LineChart> createState() => _LineChartState();
}

class _LineChartState extends State<LineChart> {
  int? _selected;

  void _pick(Offset at, double width) {
    if (widget.labels == null || widget.points.isEmpty) return;
    final xs = _LinePainter.xs(widget.points, width);
    var best = 0;
    for (var i = 1; i < xs.length; i++) {
      if ((xs[i] - at.dx).abs() < (xs[best] - at.dx).abs()) best = i;
    }
    if (best != _selected) setState(() => _selected = best);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    return SizedBox(
      height: widget.height,
      child: LayoutBuilder(
        builder: (context, c) => MouseRegion(
          onHover: (e) => _pick(e.localPosition, c.maxWidth),
          onExit: (_) => setState(() => _selected = null),
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTapDown: (e) => _pick(e.localPosition, c.maxWidth),
            onHorizontalDragUpdate: widget.labels == null ? null : (e) => _pick(e.localPosition, c.maxWidth),
            child: CustomPaint(
              size: Size.infinite,
              painter: _LinePainter(widget.points, scheme.primary, scheme.outlineVariant, theme.textTheme.labelSmall!.color ?? Colors.grey, widget.unit,
                  marks: widget.marks,
                  bands: widget.bands,
                  selected: _selected,
                  label: _selected == null || widget.labels == null ? null : widget.labels![_selected!],
                  bubble: scheme.inverseSurface,
                  bubbleText: scheme.onInverseSurface,
                  openColor: scheme.error),
            ),
          ),
        ),
      ),
    );
  }
}

class _LinePainter extends CustomPainter {
  _LinePainter(this.points, this.color, this.gridColor, this.textColor, this.unit,
      {this.marks, this.bands = const [], this.selected, this.label, this.bubble = Colors.black, this.bubbleText = Colors.white, this.openColor = Colors.red});

  final List<(DateTime, double)> points;
  final Color color;
  final Color gridColor;
  final Color textColor;
  final String unit;
  final List<PointMark>? marks;
  final List<(DateTime, DateTime, Color)> bands;
  final int? selected;
  final String? label;
  final Color bubble;
  final Color bubbleText;
  final Color openColor;

  static const left = 40.0, bottom = 18.0, top = 8.0, right = 8.0;

  /// x-Positionen der Punkte bei der Breite [width] (für das Antippen).
  static List<double> xs(List<(DateTime, double)> points, double width) {
    final plotW = width - left - right;
    final t0 = points.first.$1.millisecondsSinceEpoch.toDouble();
    final span = (points.last.$1.millisecondsSinceEpoch - points.first.$1.millisecondsSinceEpoch).toDouble();
    return [for (final p in points) left + (span == 0 ? plotW / 2 : (p.$1.millisecondsSinceEpoch - t0) / span * plotW)];
  }

  @override
  void paint(Canvas canvas, Size size) {
    if (points.isEmpty) return;
    final plot = Rect.fromLTWH(left, top, size.width - left - right, size.height - top - bottom);
    var lo = points.map((p) => p.$2).reduce((a, b) => a < b ? a : b);
    var hi = points.map((p) => p.$2).reduce((a, b) => a > b ? a : b);
    if (hi - lo < 1e-9) {
      lo -= 1;
      hi += 1;
    }
    final pad = (hi - lo) * 0.1;
    lo -= pad;
    hi += pad;
    final t0 = points.first.$1.millisecondsSinceEpoch.toDouble();
    final span = (points.last.$1.millisecondsSinceEpoch - points.first.$1.millisecondsSinceEpoch).toDouble();
    double xOf(DateTime t) => plot.left + (span == 0 ? plot.width / 2 : (t.millisecondsSinceEpoch - t0) / span * plot.width);
    Offset at(DateTime t, double v) => Offset(xOf(t), plot.bottom - (v - lo) / (hi - lo) * plot.height);
    for (final b in bands) {
      final a = xOf(b.$1).clamp(plot.left, plot.right), z = xOf(b.$2).clamp(plot.left, plot.right);
      if (z > a) canvas.drawRect(Rect.fromLTRB(a, plot.top, z, plot.bottom), Paint()..color = b.$3.withValues(alpha: 0.13));
    }
    final grid = Paint()
      ..color = gridColor
      ..strokeWidth = 1;
    for (var i = 0; i <= 3; i++) {
      final v = lo + (hi - lo) * i / 3;
      final y = plot.bottom - plot.height * i / 3;
      canvas.drawLine(Offset(plot.left, y), Offset(plot.right, y), grid);
      _text(canvas, v.toStringAsFixed(v.abs() >= 100 ? 0 : 1), Offset(0, y - 6), left - 4, TextAlign.right);
    }
    _text(canvas, _date(points.first.$1), Offset(plot.left, size.height - bottom + 3), 80, TextAlign.left);
    _text(canvas, _date(points.last.$1), Offset(plot.right - 80, size.height - bottom + 3), 80, TextAlign.right);
    final path = Path();
    for (var i = 0; i < points.length; i++) {
      final o = at(points[i].$1, points[i].$2);
      i == 0 ? path.moveTo(o.dx, o.dy) : path.lineTo(o.dx, o.dy);
    }
    canvas.drawPath(
        path,
        Paint()
          ..color = color
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2
          ..strokeJoin = StrokeJoin.round);
    final dot = Paint()..color = color;
    for (var i = 0; i < points.length; i++) {
      final mark = marks == null || i >= marks!.length ? PointMark.none : marks![i];
      final o = at(points[i].$1, points[i].$2);
      if (mark == PointMark.record) {
        canvas.drawCircle(o, 4.5, Paint()..color = recordColor);
      } else if (mark == PointMark.open) {
        canvas.drawCircle(o, 4, Paint()..color = bubbleText);
        canvas.drawCircle(
            o,
            4,
            Paint()
              ..color = openColor
              ..style = PaintingStyle.stroke
              ..strokeWidth = 2);
      } else if (points.length <= 60) {
        canvas.drawCircle(o, 3, dot);
      }
    }
    if (selected == null && (marks == null || marks!.last == PointMark.none)) canvas.drawCircle(at(points.last.$1, points.last.$2), 5, dot);
    final sel = selected;
    if (sel != null && sel < points.length) {
      final o = at(points[sel].$1, points[sel].$2);
      canvas.drawLine(Offset(o.dx, plot.top), Offset(o.dx, plot.bottom), Paint()..color = textColor.withValues(alpha: 0.6));
      canvas.drawCircle(
          o,
          6,
          Paint()
            ..color = color
            ..style = PaintingStyle.stroke
            ..strokeWidth = 2);
      if (label != null && label!.isNotEmpty) {
        final tp = TextPainter(
          text: TextSpan(text: label, style: TextStyle(fontSize: 11, color: bubbleText, height: 1.3)),
          textDirection: TextDirection.ltr,
          maxLines: 3,
        )..layout(maxWidth: (size.width * 0.7).clamp(80, 260));
        final w = tp.width + 12, h = tp.height + 8;
        final x = (o.dx + 8 + w > size.width ? o.dx - 8 - w : o.dx + 8).clamp(0.0, size.width - w);
        final box = RRect.fromRectAndRadius(Rect.fromLTWH(x, plot.top, w, h), const Radius.circular(6));
        canvas.drawRRect(box, Paint()..color = bubble);
        tp.paint(canvas, Offset(x + 6, plot.top + 4));
      }
    }
  }

  String _date(DateTime d) => '${d.day}.${d.month}.${(d.year % 100).toString().padLeft(2, '0')}';

  void _text(Canvas canvas, String text, Offset o, double width, TextAlign align) {
    final tp = TextPainter(
      text: TextSpan(text: text, style: TextStyle(fontSize: 10, color: textColor)),
      textDirection: TextDirection.ltr,
      textAlign: align,
    )..layout(minWidth: width, maxWidth: width);
    tp.paint(canvas, o);
  }

  @override
  bool shouldRepaint(_LinePainter old) => old.points != points || old.color != color || old.selected != selected || old.label != label || old.bands != bands;
}

/// Workouts je Tag als Jahresraster (Spalten = Wochen ab Montag, Zeilen = Wochentage). Antippen zeigt den Tag.
class Heatmap extends StatefulWidget {
  const Heatmap({super.key, required this.days, required this.start, required this.today, required this.tip});

  final Map<DateTime, int> days; // Tag (ohne Uhrzeit) → Workouts
  final DateTime start; // Montag der ersten Woche
  final DateTime today;
  final String Function(DateTime day, int n) tip;

  @override
  State<Heatmap> createState() => _HeatmapState();
}

class _HeatmapState extends State<Heatmap> {
  DateTime? _picked;

  int get _weeks => (DateTime(widget.today.year, widget.today.month, widget.today.day).difference(widget.start).inHours / (24 * 7)).floor() + 1;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      LayoutBuilder(builder: (context, c) {
        final cell = ((c.maxWidth) / _weeks).clamp(4.0, 16.0);
        return GestureDetector(
          onTapDown: (e) {
            final col = (e.localPosition.dx / cell).floor(), row = (e.localPosition.dy / cell).floor();
            final d = DateTime(widget.start.year, widget.start.month, widget.start.day + col * 7 + row);
            if (row < 7 && !d.isAfter(widget.today)) setState(() => _picked = d);
          },
          child: CustomPaint(
            size: Size(cell * _weeks, cell * 7),
            painter: _HeatPainter(widget.days, widget.start, widget.today, cell, scheme.surfaceContainerHighest, scheme.primary, _picked, scheme.onSurface),
          ),
        );
      }),
      const SizedBox(height: 4),
      Text(_picked == null ? '' : widget.tip(_picked!, widget.days[_picked] ?? 0), style: Theme.of(context).textTheme.bodySmall),
    ]);
  }
}

class _HeatPainter extends CustomPainter {
  _HeatPainter(this.days, this.start, this.today, this.cell, this.empty, this.color, this.picked, this.mark);

  final Map<DateTime, int> days;
  final DateTime start;
  final DateTime today;
  final double cell;
  final Color empty;
  final Color color;
  final DateTime? picked;
  final Color mark;

  @override
  void paint(Canvas canvas, Size size) {
    for (var i = 0;; i++) {
      final d = DateTime(start.year, start.month, start.day + i);
      if (d.isAfter(today)) break;
      final n = days[d] ?? 0;
      final r = RRect.fromRectAndRadius(Rect.fromLTWH((i ~/ 7) * cell + 1, (i % 7) * cell + 1, cell - 2, cell - 2), const Radius.circular(2));
      canvas.drawRRect(r, Paint()..color = n == 0 ? empty : (n == 1 ? color.withValues(alpha: 0.55) : color));
      if (d == picked) {
        canvas.drawRRect(
            r,
            Paint()
              ..color = mark
              ..style = PaintingStyle.stroke
              ..strokeWidth = 1.5);
      }
    }
  }

  @override
  bool shouldRepaint(_HeatPainter old) => old.picked != picked || old.days != days || old.cell != cell;
}
