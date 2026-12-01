# Training

[← Übersicht](README.md)

HAFS hat zwei Bereiche: **Ernährung** (das Tagebuch, wie Du es kennst) und **Training** (Krafttraining: Pläne, Übungen, Verlauf und Gewichtsvorschläge). Beide laufen in derselben App in Home Assistant und teilen sich Benutzer, Sprache und Darstellung. Workouts zeichnest Du mit der [HAFS-App](android.md) auf dem Handy auf oder direkt hier im Browser und in der Home-Assistant-Companion-App (Reiter **Heute → Workout starten**); außerdem pflegst Du hier Pläne, Studios und Geräte.

**Voraussetzung:** unter *Einstellungen → Bereiche* ist **Ernährung und Training** oder **Nur Training** gewählt.

**Hilfe in HAFS:** Das **?** oben rechts (in der HAFS-App oben in der Leiste) öffnet die Anleitung zu dem Reiter, auf dem Du gerade bist.

## Training einschalten

1. Öffne HAFS in Home Assistant und gehe auf *Einstellungen*. Die erste Karte heißt **Bereiche**.
2. Wähle **Ernährung und Training**. Wer nur trainieren will, wählt **Nur Training**; dann fehlen die Reiter der Ernährung.
3. Mit beiden Bereichen erscheint in der Reiterleiste links von **Einstellungen** der Umschalter **Ernährung | Training**.

Dieselbe Auswahl steht auch unter *Training → Einstellungen → Bereiche*. Mit **Nur Ernährung** sieht HAFS aus wie vorher, und die HAFS-App bekommt für Dich keine Trainingsdaten.

## Zwischen Ernährung und Training wechseln

- Tippe in der Reiterleiste auf **Training** (Hantel) oder **Ernährung** (Apfel). Die Seite lädt dabei nicht neu.
- Jeder Bereich hat eigene Reiter. Training: **Heute**, **Training**, **Statistik**, **Übungen**, **Pläne**, **Einstellungen**.
- HAFS merkt sich auf diesem Gerät den zuletzt benutzten Bereich und Reiter.
- Läuft gerade ein Workout, öffnet sich beim Start Training.

## Die Reiter

| Reiter | Inhalt |
|---|---|
| **Heute** | **Workout starten** (Trainingstag oder freies Workout, Sätze mit Gewicht und Wiederholungen eintragen, beenden), nächster Trainingstag mit den vorgeschlagenen Gewichten, Kennzahlen der Woche, Sätze je Muskelgruppe, Rückblick, letzte Workouts |
| **Training** | Alle Workouts nach Monat, mit Sätzen und Gewichten; Workouts, die nicht alle Sätze ihres Plans geschafft haben, sind markiert |
| **Statistik** | Verlauf je Trainingstag (Gesamtvolumen und Kraftfaktor, siehe unten), Trainingsplan, Dauer und Pausen, Trainingskalender, Sätze je Muskelgruppe mit Balance, Workouts pro Woche |
| **Übungen** | Alle Übungen mit Suche und Filtern; je Übung Verlauf (geschätztes 1RM, Gewicht, Volumen), Rekorde, Vorschlag, Geräte |
| **Pläne** | Trainingspläne und Trainingstage anlegen, bearbeiten und importieren, Studios mit ihren Geräten und Gewichtsstufen |
| **Einstellungen** | Bereiche, was **Heute** zeigt, Pause zwischen Sätzen, Ernährungsphase, Regeln für die Steigerung, Import, Export, Übernehmen |

## Trainingspläne anlegen

Ein **Trainingsplan** besteht aus Trainingstagen (z. B. „Push“, „Pull“, „Beine“), jeder Trainingstag aus Übungen mit Sätzen, Wiederholungsbereich, Pause und optional Aufwärmsätzen. HAFS schlägt beim Start immer den nächsten Trainingstag vor:

- **Rotation** (ohne Wochentage): der Trainingstag nach dem zuletzt trainierten, egal an welchem Tag.
- **Wochentage:** Kreuze genau einen Wochentag je Trainingstag an (in der Reihenfolge der Trainingstage). Dann gilt der Trainingstag des heutigen Wochentags, sonst der nächste.

**Aktiver Plan:** Hast Du mehrere Pläne (z. B. einen für den Urlaub), wähle den, der gilt: im Web unter *Pläne* mit **Aktiv setzen**, in der App mit dem Stern vor dem Plan. Seine Trainingstage werden vorgeschlagen (auf *Heute*, beim Start in der App und im Sensor für das nächste Training); er steht in der Liste oben und ist als „aktiv“ markiert. Ohne Wahl gilt der erste Plan nach dem Alphabet.

So entsteht ein Plan:

| Weg | Wo | Was passiert |
|---|---|---|
| **Von Hand** | Web: *Pläne → Trainingsplan anlegen* und *Trainingstag anlegen*; App: *Training → Trainingstage → Trainingspläne* | Du wählst Name, Trainingstage, Übungen und Zahlen selbst. |
| **Aus Vorlage** | App: *… → Trainingspläne → Aus Vorlage* | Ganzkörper (3 Tage), Ober-/Unterkörper (4 Tage) oder Push/Pull/Beine (3 Tage), gefüllt mit Deinen am meisten trainierten passenden Übungen. |
| **Aus Verlauf** | App: *… → Trainingspläne → Aus Verlauf* | Macht aus den zuletzt benutzten Trainingstagen (auch importierten Workouts) einen Plan; Übungen, Sätze und Wiederholungen kommen aus Deinen letzten Workouts. |
| **KI-Vorschlag** | App: *… → Trainingspläne →* Symbol mit dem Kopf | Die in Home Assistant eingerichtete KI (`ai_task`) baut einen Plan aus Deinen Übungen. Du wählst Tage pro Woche, Minuten und Wünsche und siehst erst einen Entwurf. Gesendet werden nur Übungsnamen, Muskelgruppen, Deine Wünsche und die Ernährungsphase. |
| **Importieren** | Web: *Pläne → Plan importieren*; App: *… → Trainingspläne →* Download-Symbol | Ein Plan als JSON, z. B. von Claude oder ChatGPT, siehe [Trainingsplan importieren](#trainingsplan-importieren). |

Ein Trainingstag gehört zu höchstens einem Plan. Löschst Du einen Plan, bleiben seine Trainingstage als „Trainingstage ohne Plan“ erhalten.

## Gewichtsvorschläge

HAFS schlägt für jede Übung das nächste Gewicht vor (doppelte Progression):

- **Steigern:** Erreichen die Arbeitssätze die Obergrenze des Wiederholungsbereichs, kommt eine Gewichtsstufe dazu, und die Wiederholungen beginnen wieder unten.
- **Halten:** Liegen die Wiederholungen im Bereich, bleibt das Gewicht; Ziel ist eine Wiederholung mehr.
- **Senken:** Fallen die Sätze unter die Untergrenze, geht es eine Stufe zurück.

Die Ernährungsphase verschiebt das: In der **Diät** muss die Obergrenze zweimal hintereinander erreicht werden, bevor es mehr wird, und schon ein schwaches Workout senkt das Gewicht. Im **Aufbau** und beim **Halten** reicht einmal Obergrenze, gesenkt wird erst nach zwei schwachen Workouts. Nach 14 Tagen Pause mit der Übung geht es eine Stufe zurück. Die Stufen kommen vom Gerät im Studio (Gewichtsblock, Scheiben, Kurzhanteln), ohne Gerät sind es 2,5 kg.

Unter *Training → Einstellungen* stellst Du ein, wann gesteigert wird (alle Sätze, drei Viertel oder die Hälfte an der Obergrenze) und ob in der Diät erst ein Satz gestrichen wird, bevor das Gewicht sinkt. In der HAFS-App lässt sich das nächste Gewicht einer Übung auch einmalig von Hand setzen.

## Im Workout

- **Pausen-Timer:** Nach jedem Arbeitssatz läuft die Pause der Übung, sonst die Standardpause aus *Einstellungen → Pause zwischen Sätzen*. Am Ende gibt es Ton und Vibration; **+30 s** verlängert. In der HAFS-App steht die Pause auch in der Benachrichtigung, dort trägst Du den nächsten Satz ein.
- **Supersätze:** Übungen, die im Trainingstag als *Supersatz mit Übung darüber* markiert sind, tragen einen gemeinsamen Buchstaben. Nach einem Satz geht es ohne Pause zur nächsten Übung der Gruppe; erst nach der letzten läuft die Pause.
- **Gerät besetzt:** In der HAFS-App tauscht **Austauschen** eine Übung gegen eine andere für dieselbe Muskelgruppe; Übungen mit Gerät im aktuellen Studio stehen oben.
- **Fertige Übungen** klappen zu einer Zeile ein, ein Tipp öffnet sie wieder.

## Verlauf je Trainingstag

Unter **Statistik** wählst Du einen Trainingstag (z. B. „Push“) und einen Zeitraum (3 Monate, 12 Monate, alles). Zwei Diagramme zeigen jedes Workout dieses Tages:

- **Gesamtvolumen:** Gewicht × Wiederholungen aller Arbeitssätze (ohne Aufwärmsätze).
- **Kraftfaktor:** Für jede Übung zählt der schwerste Satz, verglichen mit derselben Übung im ersten Workout des Zeitraums (= 100 %). Die Werte werden über alle Sätze gemittelt, eine Übung mit 4 Sätzen zählt also doppelt so viel wie eine mit 2. 110 % heißt: im Schnitt 10 % mehr Gewicht als zu Beginn. Übungen ohne Gewicht (z. B. Klimmzüge) zählen mit ihren Wiederholungen; kommt eine Übung neu dazu, ist ihr erstes Workout ihr Startwert.

Workouts ohne Trainingstag (freie Workouts) fehlen hier; importierte Workouts zählen zum Trainingstag mit demselben Namen (Groß-/Kleinschreibung egal), gibt es keinen oder mehrere davon, stehen sie unter ihrem Namen für sich. Dasselbe Diagramm hat die [HAFS-App](android.md) unter **Statistik**.

Fährst Du mit der Maus über ein Diagramm (in der App: antippen oder darüberwischen), zeigt es das Workout mit Datum, Wert und Sätzen. Außerdem:

- **Rekorde** sind gelb markiert: Eine Übung hat ihren schwersten Satz aller früheren Workouts übertroffen (ohne Gewicht: die meisten Wiederholungen).
- **Rot umrandet** sind Workouts, die nicht alle Sätze ihres Plans geschafft haben (siehe [Nicht ganz nach Plan](#nicht-ganz-nach-plan)).
- **Der Hintergrund** zeigt die Ernährungsphase des Workouts: Diät rot, Halten grün, Masse blau. So siehst Du, ob Du die Kraft in einer Diät gehalten hast.

Unter den Diagrammen steht jede Übung des Trainingstags mit dem schwersten Satz im ersten und im letzten Workout des Zeitraums und ihrem Anteil am Kraftfaktor. Kam bei einer Übung in den letzten 4 oder mehr Workouts dieses Trainingstags kein neuer Bestwert, ist sie rot markiert („seit 5 Workouts kein Bestwert“). Dann hilft oft eine leichtere Woche, eine andere Wiederholungszahl oder eine Variante der Übung.

## Nicht ganz nach Plan

Ein Workout mit Trainingstag zählt gegen dessen Plan, wie er heute ist: Je Übung zählen die Arbeitssätze bis zur geplanten Zahl. Fehlt etwas, zeigt **Training** ein rotes Schild wie „7/9 Sätze“; im Workout steht, welche Übung wie viele Sätze zu wenig hatte. Importierte Workouts ohne Verbindung zum Plan werden nicht bewertet.

## Weitere Statistiken

- **Trainingsplan:** je Plan die Workouts im Zeitraum, Workouts pro Woche (mit Rhythmus gegenüber dessen Tagen) und **Plan erfüllt**, der Anteil der geplanten Sätze, die gemacht wurden. Darunter dasselbe je Trainingstag.
- **Dauer & Pausen:** Durchschnitt der letzten 10 Workouts und die echte Pause zwischen zwei Sätzen (Median der Abstände von 10 Sekunden bis 15 Minuten) gegenüber der eingestellten Pause. Das Diagramm zeigt die Länge jedes Workouts.
- **Trainingskalender:** die letzten 53 Wochen Tag für Tag, dazu die aktuelle und die längste Serie von Wochen mit mindestens einem Workout.
- **Balance:** Sätze pro Woche für Drücken (Brust, Schultern, Trizeps) gegen Ziehen (Latissimus, oberer Rücken, hintere Schulter, Bizeps, Trapez) und Oberkörper gegen Beine, im Schnitt der Wochen, die bei den Muskelgruppen gewählt sind. Rot wird es ab 1,5 : 1 in eine Richtung.

In der [HAFS-App](android.md) teilst Du die Rekorde einer Übung als Bild: Übung öffnen, oben auf **Teilen**.

## Aufwärmsätze

1. Öffne **Pläne**, dann den Trainingstag, und trage bei der Übung **Sätze**, **Wdh.** und entweder **% vom Arbeitsgewicht** oder ein **festes Gewicht (kg)** ein. Ist ein festes Gewicht gesetzt, gilt nur das.
2. Beim Workout kommen die Aufwärmsätze zuerst. Das Gewicht wird auf die nächstliegende Stufe des Geräts gerundet, ohne Zusatzgewichte. Mit **Aufwärmen überspringen** fällt der Rest weg. Die Pläne zeigen das errechnete Gewicht in Klammern.
3. Aufwärmsätze zählen nicht bei Rekorden und Progression. Unter **Einstellungen → Aufwärmsätze in Statistiken mitzählen** zählen sie zusätzlich bei Volumen, Satzzahl und Muskelbelastung mit.

## Grundgewicht von Scheiben-Maschinen

Bei einer Maschine mit Scheiben (Plate-Loaded) zählt das **Grundgewicht** (Schlitten oder Hebel) zum Gewicht. Wer im Training lieber nur die aufgelegten Scheiben sehen will, schaltet beim Gerät **Grundgewicht im Training nicht anzeigen** ein (*Pläne → Studio → Gerät*, in der HAFS-App unter *Studios und Geräte*).

Beispiel Hackenschmidt mit 40,8 kg Grundgewicht: Im Workout stehen und tippst Du **100 kg** (die Scheiben), gespeichert wird der Satz mit **140,8 kg**. Verlauf, Statistik, 1RM, Rekorde, Gewichtsvorschläge und die Sensoren in Home Assistant rechnen mit 140,8 kg. Ein festes Aufwärmgewicht zählt an so einem Gerät ebenfalls als Scheiben.

## Workout nachträglich ändern

Öffne unter **Training** ein Workout. Unten kannst du das **Datum ändern** (die Sätze behalten ihre Uhrzeit, so lassen sich vergangene Workouts nachtragen) oder das Workout **löschen**. In der HAFS-App stehen dafür die Knöpfe oben im Workout.

## Ernährungsphase

Die vorgeschlagenen Gewichte hängen davon ab, ob Du gerade abnimmst, hältst oder zunimmst. Unter *Training → Einstellungen → Ernährungsphase* steht standardmäßig **Automatisch**: Dann gilt Dein Ziel aus *Ernährung → Einstellungen* (abnehmen = Diät, halten, zunehmen = Aufbau). Wähle eine Phase von Hand, wenn sie davon abweichen soll.

## Trainingsplan importieren

Einen Plan, den Dir eine KI (Claude, ChatGPT) oder ein Trainer geschrieben hat, übernimmst Du als JSON-Text:

1. Öffne *Training → Pläne* und tippe auf **Plan importieren** (in der App das Download-Symbol oben bei den Trainingsplänen).
2. Füge den Text ein. Text drumherum und Code-Blöcke stören nicht. In der App kopiert **Format kopieren** eine fertige Anleitung samt Format, die Du im Chat mit der KI einfügen kannst.
3. Tippe auf **Prüfen**. Die Vorschau zeigt jede Übung und, welcher Deiner Übungen sie zugeordnet wurde. Erkannt werden die Namen der Übungsliste, englische Namen und übliche Kurzformen („Bankdrücken“, „Kniebeugen“, „Lat Pulldown“). Was nicht passt, wird als **neue Übung** angelegt.
4. Tippe auf **Übernehmen**. Es entstehen ein Trainingsplan, seine Trainingstage und die neuen Übungen.

```json
{
  "name": "Oberkörper/Unterkörper",
  "weekdays": [1, 2, 4, 5],
  "days": [
    {"name": "Oberkörper A", "exercises": [
      {"name": "Flachbankdrücken Langhantel", "sets": 4, "reps": "6-8", "rest": 150},
      {"name": "Rudern am Seilzug (sitzend)", "sets": 3, "reps": "8-12", "superset": "A"},
      {"name": "Facepulls", "sets": 3, "reps": "12-15", "superset": "A"}
    ]}
  ]
}
```

`reps` ist eine Zahl oder ein Bereich wie `"8-12"`, `rest` die Pause in Sekunden. `weekdays` (1 = Montag) gilt nur mit genau einem Wochentag je Trainingstag, sonst wird der Plan als Rotation angelegt. Gleiche `superset`-Buchstaben bei direkt aufeinanderfolgenden Übungen ergeben einen Supersatz. Gewichte stehen nicht im Plan, die schlägt HAFS wie gewohnt vor.

## Workouts aus anderen Apps importieren

1. Exportiere Deine Workouts als CSV aus GymRun, Strong oder Hevy.
2. Öffne *Training → Einstellungen → Import* und wähle die Datei.
3. Tippe auf **Probelauf**. HAFS zeigt, wie viele Workouts, Sätze und Übungen es gefunden hat.
4. Stimmt alles, tippe auf **Importieren**. Vorhandenes wird übersprungen.

## Umstieg von der HAFS-Integration

Wer HAFS bisher als Integration (`custom_components/hafs`) benutzt hat, übernimmt die Daten so:

1. HAFS in Home Assistant auf Version 2.0 aktualisieren und neu bauen lassen, damit die App den Konfigurationsordner lesen darf.
2. Training einschalten (siehe oben).
3. *Training → Einstellungen → Übernehmen → **Aus der HAFS-Integration übernehmen***. HAFS zeigt je Benutzer, was mitkommt (Workouts, Sätze, Zeitraum) und was in HAFS schon steht und ersetzt wird.
4. Tippe auf **Jetzt übernehmen** und bestätige. Als Administrator übernimmst Du alle Benutzer, sonst nur Dich selbst. Übernommene Benutzer bekommen Training eingeschaltet.
5. Aktualisiere die [HAFS-App](android.md) auf dem Handy und gleiche einmal ab.
6. Entferne danach die Integration in Home Assistant (*Einstellungen → Geräte & Dienste → HAFS → Löschen*). Erst dann legt HAFS die Entitäten an; sonst bekämen sie den Zusatz `_2`.

Die Datenbank der Integration wird dabei nur gelesen. Alternativ lädst Du unter **HAFS-Export (JSON) einspielen** eine Exportdatei hoch (aus dem Export der Integration oder von **Alles als JSON herunterladen**). Das ersetzt nur Deine eigenen Trainingsdaten.

## Sicherung und Export

- **Alles als JSON herunterladen** (*Training → Einstellungen → Export*) lädt Deine Trainingsdaten herunter.
- Die Sicherung von HAFS (*Ernährung → Einstellungen*, und die automatische unter `/backup/mydiet/`) enthält Training mit, sobald es eingeschaltet ist. Beim Wiederherstellen zeigt die Vorschau die Zahl der **Workouts**; eine Sicherung ohne Training (aus Version 1.x) lässt Deine Trainingsdaten unverändert.

## Home Assistant

Entitäten, Events, Assist und Automationen stehen unter [Training in Home Assistant](training-ha.md).
