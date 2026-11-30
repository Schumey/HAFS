# Training

[← Übersicht](README.md)

HAFS hat zwei Bereiche: **Ernährung** (das Tagebuch, wie Du es kennst) und **Training** (Krafttraining: Pläne, Übungen, Verlauf und Gewichtsvorschläge). Beide laufen in derselben App in Home Assistant und teilen sich Benutzer, Sprache und Darstellung. Workouts zeichnest Du mit der [HAFS-App](android.md) auf dem Handy auf oder direkt hier im Browser und in der Home-Assistant-Companion-App (Reiter **Heute → Workout starten**); außerdem pflegst Du hier Pläne, Studios und Geräte.

**Voraussetzung:** unter *Einstellungen → Bereiche* ist **Ernährung und Training** oder **Nur Training** gewählt.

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
| **Training** | Alle Workouts nach Monat, mit Sätzen und Gewichten |
| **Statistik** | Verlauf je Trainingstag (Gesamtvolumen und Kraftfaktor, siehe unten), Sätze je Muskelgruppe über mehrere Wochen, Workouts pro Woche |
| **Übungen** | Alle Übungen mit Suche und Filtern; je Übung Verlauf (geschätztes 1RM, Gewicht, Volumen), Rekorde, Vorschlag, Geräte |
| **Pläne** | Trainingspläne und Trainingstage anlegen und bearbeiten, Studios mit ihren Geräten und Gewichtsstufen |
| **Einstellungen** | Bereiche, was **Heute** zeigt, Pause zwischen Sätzen, Ernährungsphase, Regeln für die Steigerung, Import, Export, Übernehmen |

## Verlauf je Trainingstag

Unter **Statistik** wählst Du einen Trainingstag (z. B. „Push“) und einen Zeitraum (3 Monate, 12 Monate, alles). Zwei Diagramme zeigen jedes Workout dieses Tages:

- **Gesamtvolumen:** Gewicht × Wiederholungen aller Arbeitssätze (ohne Aufwärmsätze).
- **Kraftfaktor:** Für jede Übung zählt der schwerste Satz, verglichen mit derselben Übung im ersten Workout des Zeitraums (= 100 %). Die Werte werden über alle Sätze gemittelt, eine Übung mit 4 Sätzen zählt also doppelt so viel wie eine mit 2. 110 % heißt: im Schnitt 10 % mehr Gewicht als zu Beginn. Übungen ohne Gewicht (z. B. Klimmzüge) zählen mit ihren Wiederholungen; kommt eine Übung neu dazu, ist ihr erstes Workout ihr Startwert.

Workouts ohne Trainingstag (freie Workouts) fehlen hier; importierte Workouts zählen zum Trainingstag mit demselben Namen (Groß-/Kleinschreibung egal), gibt es keinen oder mehrere davon, stehen sie unter ihrem Namen für sich. Dasselbe Diagramm hat die [HAFS-App](android.md) unter **Statistik**.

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
