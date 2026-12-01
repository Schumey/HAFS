// Shared helpers of the HAFS panel: texts, number/date formats and the two chart types.
// No build step, no dependencies. Kept free of Home Assistant specifics so that other surfaces
// (the stand-alone preview, the app's page) can use it.

export const STRINGS = {
  de: {
    title: "Training", tab_today: "Heute", tab_history: "Verlauf", tab_stats: "Statistik", tab_plans: "Pläne", tab_settings: "Einstellungen",
    loading: "Lade …", retry: "Erneut versuchen", back: "Zurück", more: "Ältere anzeigen",
    not_loaded: "HAFS ist nicht geladen. Ist die Integration eingerichtet?", load_failed: "Konnte nicht laden: {0}",
    sess_warmup: "Aufwärmsatz", sess_save_warm: "Aufwärmsatz speichern", sess_warm_next: "Als Nächstes: Aufwärmsatz mit {0} %", sess_warm_next_kg: "Als Nächstes: Aufwärmsatz mit {0} kg", sess_skip_warm: "Aufwärmen überspringen",
    sess_reps_less: "Eine Wiederholung weniger", sess_reps_more: "Eine Wiederholung mehr",
    sess_rest: "Pause", sess_rest_more: "+30 s", sess_rest_skip: "Beenden", sess_rest_over: "Pause vorbei",
    sess_ss_next: "Supersatz: weiter mit dieser Übung",
    sess_start: "Workout starten", sess_continue: "Workout fortsetzen", sess_other: "Anderes Workout", sess_pick_title: "Workout wählen", sess_pick_hint: "Wähle einen Trainingstag oder starte ohne Plan.",
    sess_no_routines: "Noch keine Trainingstage angelegt (Reiter Pläne). Du kannst trotzdem ein freies Workout starten.", sess_running: "Läuft seit {0}",
    sess_save_set: "Satz speichern", sess_set_n: "Satz {0}", sess_weight: "Gewicht (kg)", sess_reps: "Wdh.", sess_secs: "Sekunden", sess_mins: "Minuten", sess_more: "Mehr", sess_less: "Weniger",
    sess_last: "Letztes Mal: {0}", sess_target: "Ziel: {0}", sess_add_ex: "Übung hinzufügen", sess_finish: "Workout beenden", sess_discard: "Verwerfen", sess_back: "Zurück",
    sess_discard_ask: "Workout verwerfen? Alle bisherigen Sätze gehen verloren.", sess_finished: "Workout gespeichert", sess_discarded: "Workout verworfen",
    sess_remove_set: "Satz löschen", sess_error: "Speichern fehlgeschlagen: {0}", sess_no_sets: "Noch kein Satz.", sess_empty: "Noch keine Übung. Füge unten eine hinzu.", sess_sets_done: "{0} Sätze",
    running_since: "Workout läuft seit {0}", next_up: "Als Nächstes", next_program: "aus „{0}“",
    done_today: "Heute trainiert", done_line: "Heute schon trainiert: {0}", rest_day: "Kein Training geplant", no_plan: "Noch kein Trainingsplan. Lege Trainingstage in der App oder hier unter Pläne an.",
    sets_short: "{0}×{1}", reps_range: "{0}–{1}", superset: "Supersatz {0}",
    workouts_week: "Workouts diese Woche", volume_week: "Volumen diese Woche", last_workout: "Letztes Workout", never: "noch keins",
    phase: "Phase", phase_bulk: "Masse", phase_maintain: "Halten", phase_cut: "Diät", phase_none: "unbekannt",
    phase_auto: "Aus dem Ernährungsziel", phase_manual_label: "Von Hand",
    trend_title: "Verlauf je Trainingstag", trend_day: "Trainingstag", trend_volume: "Gesamtvolumen", trend_factor: "Kraftfaktor",
    trend_none: "Noch keine abgeschlossenen Workouts mit Trainingstag in diesem Zeitraum.",
    trend_hint: "Gesamtvolumen: Gewicht × Wiederholungen aller Arbeitssätze. Kraftfaktor: der schwerste Satz jeder Übung im Vergleich zum ersten Workout des Zeitraums (100 %), gemittelt über alle Sätze; Übungen ohne Gewicht zählen mit ihren Wiederholungen.",
    trend_ex_title: "Übungen des Trainingstags", trend_ex_change: "Erstes → letztes Workout", exercise: "Übung", reps_short: "Wdh.",
    trend_ex_hint: "Die Tabelle zeigt je Übung den schwersten Satz im ersten und im letzten Workout des Zeitraums. Markiert sind Übungen ohne neuen Bestwert in den letzten {0} oder mehr Workouts dieses Trainingstags.",
    stalled: "seit {0} Workouts kein Bestwert", stalled_hint: "Vielleicht Zeit für eine leichtere Woche, andere Wiederholungszahlen oder eine Variante der Übung.",
    tip_record: "Neuer Rekord", legend_record: "Rekord", legend_open: "Plan nicht ganz geschafft",
    open_sets: "{0}/{1} Sätze", missing_title: "Nicht ganz nach Plan", missing_row: "{0}: {1} von {2} Sätzen",
    plan_title: "Trainingsplan", plan_none: "Noch kein Trainingsplan mit Trainingstagen.", plan_program: "Plan", plan_per_week: "Pro Woche",
    plan_completion: "Plan erfüllt", plan_complete_tip: "{0} von {1} Workouts komplett",
    plan_hint: "Plan erfüllt: Anteil der geplanten Sätze, die gemacht wurden (nach dem Plan, wie er heute ist). Importierte Workouts zählen bei den Workouts mit, beim Plan nicht. Pro Woche: Workouts im Zeitraum gegenüber den Tagen des Rhythmus.",
    dur_title: "Dauer & Pausen", dur_avg: "Ø Dauer", dur_rest: "Ø Pause", dur_setting: "Eingestellte Pause", dur_rest_tip: "Pause {0}",
    dur_hint: "Durchschnitt der letzten 10 Workouts. Pause: Median der Abstände zwischen zwei Sätzen (10 Sekunden bis 15 Minuten).",
    cal_title: "Trainingskalender", cal_year: "Workouts im Jahr", cal_current: "Aktuelle Serie", cal_longest: "Längste Serie",
    cal_tip: "{0} Workout(s)", cal_none: "kein Workout", cal_hint: "Serie: Wochen in Folge mit mindestens einem Workout. Die laufende Woche zählt, sobald sie eins hat.",
    balance_title: "Balance", balance_push_pull: "Drücken : Ziehen", balance_upper_lower: "Oberkörper : Beine", sets_per_week: "Sätze pro Woche",
    balance_hint: "Sätze pro Woche im Schnitt der letzten {0} Wochen. Rot: mehr als 1,5 : 1 in eine Richtung.",
    sets_by_muscle: "Sätze je Muskelgruppe", this_week: "Diese Woche", average: "Ø {0} Wochen", no_sets: "In diesem Zeitraum noch keine Sätze.",
    muscle_hint: "Hauptmuskeln zählen voll, Nebenmuskeln halb, Aufwärmsätze nicht.",
    recent: "Zuletzt", workouts_per_week: "Workouts pro Woche", weeks_n: "{0} Wochen", weeks_n_short: "{0} Wo.",
    workout: "Workout", free_workout: "Freies Workout", unfinished: "nicht beendet", imported: "importiert",
    sets: "Sätze", volume: "Volumen", duration: "Dauer", minutes: "{0} min", gym: "Studio", note: "Notiz", set_note: "Notiz",
    warmup: "Aufwärmen", drop: "Drop", failure: "Versagen", target: "Ziel", empty_history: "Noch keine Workouts.",
    muscles: "Muskelgruppen", exercises: "Übungen", search_exercise: "Übung suchen", no_match: "Nichts gefunden.",
    filter_times: "Wie oft trainiert", filter_last: "Zuletzt gemacht", min_times_any: "beliebig oft", min_times_n: "mindestens {0} Workouts", within_any: "irgendwann", within_months: "in den letzten {0} Monaten", shown_of: "{0} von {1} Übungen", times_n: "{0}×",
    sessions: "Workouts", metric_e1rm: "Geschätztes 1RM", metric_weight: "Gewicht", metric_volume: "Volumen", metric_reps: "Wiederholungen", metric_duration: "Dauer",
    range_3: "3 Monate", range_12: "12 Monate", range_all: "Alles", records: "Rekorde", best_weight: "Schwerstes Gewicht", best_e1rm: "Bestes 1RM",
    best_volume: "Meistes Volumen", best_reps: "Meiste Wiederholungen", suggestion: "Vorschlag fürs nächste Mal", last_sessions: "Letzte Workouts",
    intake_low_kcal: "Heute erst {0} kcal gegessen. Vor dem Training etwas essen?", intake_low_carbs: "Heute erst {1} g Kohlenhydrate. Vor dem Training etwas essen?",
    card_exercise_missing: "Übung „{0}“ nicht gefunden.",
    e1rm_hint: "Epley, nur Sätze mit 1 bis 12 Wiederholungen.", no_data: "Zu wenig Daten für ein Diagramm.",
    program: "Trainingsplan", routines: "Trainingstage", loose_routines: "Trainingstage ohne Plan", weekdays: "Wochentage", rotation: "Rotation",
    gyms: "Studios", equipment: "Geräte", out_of_order: "außer Betrieb", steps: "Stufen", no_gyms: "Noch kein Studio angelegt.",
    settings_phase: "Ernährungsphase", settings_phase_hint: "Bestimmt, wie früh das Gewicht steigt oder sinkt. „Automatisch“ nimmt die Phase aus Deinem Ziel unter Ernährung (abnehmen, halten, zunehmen).",
    phase_auto_opt: "Automatisch", hit_fraction: "Gewicht steigern, wenn …", hit_all: "alle Sätze die Obergrenze erreichen", hit_75: "drei Viertel der Sätze sie erreichen", hit_50: "die Hälfte der Sätze sie erreicht",
    cut_drop_set: "Diät: erst einen Satz streichen, dann Gewicht senken", saved: "Gespeichert",
    import_title: "Import", import_hint: "CSV-Export aus GymRun, Strong oder Hevy (das Format wird erkannt). Erst ein Probelauf, dann der Import; Vorhandenes wird übersprungen.",
    import_pick: "CSV wählen", import_dry: "Probelauf", import_run: "Importieren", import_done: "Importiert: {0} Workouts, {1} Sätze.",
    import_too_big: "Die Datei ist größer als 3,5 MB; Home Assistant nimmt sie so nicht an.",
    sum_rows: "Zeilen", sum_sets: "Sätze", sum_workouts: "Workouts", sum_exercises: "Übungen", sum_duplicates: "Doppelte", sum_first: "Erstes", sum_last: "Letztes", sum_warnings: "Hinweise",
    export_title: "Export", export_json: "Alles als JSON herunterladen",
    edit: "Bearbeiten", save: "Speichern", cancel: "Abbrechen", delete: "Löschen", add: "Hinzufügen", remove: "Entfernen", move_up: "Nach oben", move_down: "Nach unten",
    new_program: "Trainingsplan anlegen", new_routine: "Trainingstag anlegen", new_gym: "Studio anlegen", new_equipment: "Gerät hinzufügen",
    edit_program: "Trainingsplan bearbeiten", edit_routine: "Trainingstag bearbeiten", edit_gym: "Studio bearbeiten",
    name: "Name", routine_program: "Trainingsplan", no_program: "Kein Trainingsplan", add_exercise: "Übung hinzufügen", exercise_search: "Übung suchen",
    sets_label: "Sätze", reps_label: "Wiederholungen", reps_from: "von", reps_to: "bis", reps_target: "Ziel-Wiederholungen", use_range: "Bereich statt Ziel", use_target: "Ein Ziel statt Bereich", superset_prev: "Supersatz mit der Übung darüber", no_exercises: "Noch keine Übungen.",
    rhythm: "Wochentage", rhythm_hint: "Leer = Rotation. Sonst genau ein Tag je Trainingstag, der Reihe nach.", add_routine: "Trainingstag hinzufügen", no_free_routines: "Keine freien Trainingstage.",
    equipment_name: "Gerät", equipment_settings: "Einstellungen (z. B. Sitzhöhe)", equipment_settings_hint: "z. B. Sitz 4, Lehne 3", equipment_type: "Art", equipment_steps: "Gewichtsstufen", equipment_steps_hint: "z. B. 5-100/5 (von 5 bis 100 in 5er-Schritten) oder 20 22,5 25",
    out_of_order_check: "außer Betrieb", row_gear: "Geräte", row_gear_none: "keine", row_gear_edit: "Geräte bearbeiten", row_gear_close: "Zuklappen", row_gear_hint: "Einer Übung kannst Du mehrere Geräte zuweisen, z. B. Langhantel an der Flachbank oder die Maschine. Beim Training wählst Du in der App, welches Du benutzt; Verlauf und Vorschläge gelten je Gerät. Die Stufen gelten für alle Übungen, die das Gerät benutzen.", gym_zone: "Zone (Studio-Erkennung)", gym_zone_hint: "Eine Zone aus Home Assistant, z. B. zone.cleverfit. Ist Deine Person in der Zone, wählt die App dieses Studio vor.", no_equipment: "Noch keine Geräte.",
    stack_steps: "Stufen des Blocks", stack_steps_hint: "z. B. 7-98/7 (Stufe 7 kg) oder 5 10 15", stack_extra: "Zusatzgewichte (optional, kg)", stack_extra_hint: "Zuschaltbare Gewichte, z. B. 2,5 oder mehrere: 1,1 2,3 3,4 (Leerzeichen getrennt). Jede Stufe gibt es dann auch plus jedes Zusatzgewicht.",
    plate_base: "Grundgewicht (Schlitten oder Hebel, kg)", plates: "Vorhandene Scheiben (kg)", plates_hint: "Eine Seite genügt, z. B. 25 20 15 10 5 2,5 1,25", plate_max: "Höchstes Gewicht (optional, kg)", plate_both: "Scheiben auf beiden Seiten", plate_hide_base: "Grundgewicht im Training nicht anzeigen", plate_hide_base_hint: "Im Training stehen nur die aufgelegten Scheiben; Verlauf und Statistik zählen das Grundgewicht mit.",
    bar_weight: "Stange (kg)", stock_plates: "Scheiben je Seite (kg)", stock_hint: "10x2 = zwei 10er, z. B. 25 20 15 10x2 5x2 2,5; dann nur noch ladbare Gewichte. Leer: die Stufen unten.", stock_summary: "Stange {0} kg, {1} Scheiben",
    plate_summary: "{0} kg + Scheiben", extra_summary: "+ {0} kg zuschaltbar",
    type_machine: "Maschine (allgemein)", type_machine_stack: "Maschine, Gewichtsblock (Stack)", type_machine_plate: "Maschine, Scheiben (Plate-Loaded)", type_cable: "Kabelzug", type_barbell: "Langhantel", type_dumbbell: "Kurzhanteln", type_bodyweight: "Körpergewicht", type_kettlebell: "Kettlebell", type_band: "Band", type_cardio: "Cardio", type_other: "Sonstiges",
    confirm_delete_program: "Trainingsplan „{0}“ löschen? Die Trainingstage bleiben erhalten.", confirm_delete_routine: "Trainingstag „{0}“ löschen?", confirm_delete_gym: "Studio „{0}“ mit allen Geräten löschen?",
    err_name: "Bitte einen Namen eingeben.", err_numbers: "Sätze und Wiederholungen prüfen ({0}): ganze Zahlen, „von“ höchstens „bis“.", err_rhythm: "Ein Wochentag je Trainingstag nötig: Die Zahl der Wochentage und der Trainingstage stimmt nicht.", err_steps: "Gewichtsstufen von „{0}“ nicht lesbar.", err_plates: "Scheiben von „{0}“ prüfen: Grundgewicht, Scheibengrößen (größer als 0) und ein Höchstgewicht über dem Grundgewicht.", err_extra: "Zusatzgewichte von „{0}“ prüfen: Zahlen größer als 0, zusammen mit Stufen des Blocks.",
    save_failed: "Nicht gespeichert: {0}", saved_edit: "Gespeichert", deleted: "Gelöscht", sync_note: "Die App bekommt die Änderung beim nächsten Abgleich.",
    plans_intro_plan: "Ein Trainingsplan ist die Folge deiner Trainingstage, zum Beispiel „Pull / Legs / Push“, entweder reihum oder mit festen Wochentagen.",
    help: "Hilfe", plan_active: "aktiv", plan_activate: "Aktiv setzen", plan_active_set: "Aktiver Plan gewählt: Seine Trainingstage werden vorgeschlagen.",
    plan_import: "Plan importieren", plan_import_hint: "Füge einen Plan als JSON ein, z. B. von Claude oder ChatGPT. Die Übungen werden Deinen zugeordnet (auch englische oder kurze Namen); was nicht passt, wird neu angelegt. Vor dem Speichern siehst Du die Zuordnung.",
    plan_import_check: "Prüfen", plan_import_take: "Übernehmen", plan_import_back: "Zurück", plan_import_default: "Importierter Plan",
    plan_import_summary: "{0} von {1} Übungen zugeordnet.", plan_import_new: "Neu angelegt: {0}", plan_import_new_one: "neue Übung",
    plan_import_done: "Plan importiert.", plan_import_failed: "Das hat nicht geklappt: {0}",
    plans_intro_day: "Ein Trainingstag ist ein einzelner Tag daraus, zum Beispiel „Pull“, mit seinen Übungen, Sätzen und Wiederholungen.",
    weight_label: "Nächstes Gewicht (kg)",
    weight_hint: "Einmalige Vorgabe für das nächste Training; danach rechnet die Progression wieder selbst.",
    rest_label: "Pause",
    rest_global: "wie global",
    rest_off: "keine",
    rest_s: "{0} s",
    rest_row: "Pause {0} s",
    warmup_label: "Aufwärmen",
    warm_sets: "Sätze",
    warm_reps: "Wdh.",
    warm_pct: "% vom Arbeitsgewicht",
    warm_weight: "oder festes Gewicht (kg)",
    warm_hint: "Leer lassen für keine Aufwärmsätze. Das Gewicht richtet sich nach dem Arbeitsgewicht und folgt der Progression, oder du gibst ein festes Gewicht an (dann zählt nur das). Es wird auf eine Stufe des Geräts gerundet, ohne Zusatzgewichte.",
    warmup_row: "Aufwärmen {0}×{1} mit {2} %",
    warmup_row_kg: "Aufwärmen {0}×{1} mit {2} kg",
    err_warmup: "Aufwärmsätze von „{0}“ prüfen: Sätze (1 bis 6), Wiederholungen und Prozent (10 bis 95) oder ein festes Gewicht angeben.",
    workout_date: "Datum", workout_date_save: "Datum ändern", workout_delete: "Workout löschen",
    workout_delete_ask: "Dieses Workout mit allen Sätzen löschen? Das lässt sich nicht rückgängig machen.",
    workout_deleted: "Workout gelöscht.", workout_moved: "Datum geändert.", workout_date_bad: "Bitte ein Datum wählen.", workout_date_future: "Das Datum liegt in der Zukunft.",
    count_warmups: "Aufwärmsätze in Statistiken mitzählen",
    count_warmups_hint: "Zählt Aufwärmsätze bei Volumen, Satzzahl und Muskelbelastung mit. Rekorde und die Progression ignorieren sie immer.",
    err_weight: "Gewicht von „{0}“ prüfen: eine Zahl von 0 bis 1000.",
    err_rest: "Pause von „{0}“ prüfen (0 bis 600 Sekunden).",
    err_gym: "Bitte ein Studio wählen.",
    gear_title: "Geräte und Stufen",
    edit_exercise: "Übung bearbeiten: {0}",
    gear_none: "Noch kein Gerät verknüpft.",
    gear_station: "Station",
    gear_station_hint: "Rack, Bank: nur der Ort, ohne Gewichtsstufen.",
    gear_weights: "Gewichte",
    gear_weights_hint: "Langhantel, Kurzhanteln, Scheiben oder Maschine: Von hier kommen die Gewichtsstufen.",
    gear_linked: "für diese Übung",
    gear_shared: "Die Stufen gelten für alle Übungen, die dieses Gerät benutzen.",
    gear_new: "Neues Gerät",
    gear_gym: "Studio",
    gear_no_gym: "Lege zuerst unter Pläne ein Studio an.",
    type_rack: "Rack",
    type_bench: "Bank",
    areas_title: "Bereiche",
    areas_hint: "Was HAFS zeigt. Mit „Ernährung und Training“ wechselt der Umschalter in der Reiterleiste zwischen beiden.",
    areas_both: "Ernährung und Training",
    areas_nutrition: "Nur Ernährung",
    areas_training: "Nur Training",
    today_title: "Seite „Heute“",
    today_hint: "Welche Blöcke gezeigt werden.",
    block_next: "Nächster Trainingstag",
    block_facts: "Kennzahlen",
    block_muscles: "Sätze je Muskelgruppe",
    block_recent: "Letzte Workouts",
    block_review: "Rückblick",
    review_title: "Rückblick", review_more: "{0} weitere", review_none: "Nichts Auffälliges: keine stagnierende Übung, keine vernachlässigte Muskelgruppe.",
    review_stag: "{0}: {1} Workouts in {2} Wochen ohne neue Bestleistung (bisher {3} kg).",
    review_stag_kg: "{0}: {1} Workouts in {2} Wochen ohne Steigerung. Zuletzt bis {3} kg und {4} kg Volumen pro Workout, vorher bis {5} kg und {6} kg.",
    review_stag_reps: "{0}: {1} Workouts in {2} Wochen ohne Steigerung. Zuletzt bis {3} Wiederholungen pro Workout, vorher bis {4}.",
    review_muscle: "{0}: zuletzt {1} Sätze pro Woche, vorher {2}.",
    review_ai: "Zusammenfassung von der KI", review_ai_busy: "Die KI schreibt …",
    review_ai_hint: "Gesendet werden nur Namen von Übungen und Muskelgruppen mit Zahlen, an die in Home Assistant eingerichtete KI.",
    today_empty: "Alle Blöcke sind ausgeblendet. Du kannst sie unter Einstellungen wieder einschalten.",
    rest_title: "Pause zwischen Sätzen",
    rest_hint: "Gilt für alle Übungen. Einzelne Übungen bekommen im Trainingstag eine eigene Pause.",
    rest_default_opt: "{0} Sekunden",
    att_rope: "Seil",
    att_straight: "Gerade Stange",
    att_ez: "EZ-Stange",
    att_lat_bar: "Lat-Stange (breit)",
    att_v_bar: "V-Griff (Dreieck)",
    att_single: "Einzelgriff",
    att_ankle: "Knöchelmanschette",
    att_double: "Doppelgriff",
    new_exercise: "Neue Übung",
    exercise_name: "Name",
    exercise_kind: "Art",
    exercise_equipment: "Geräteart",
    none_opt: "–",
    kind_strength: "Kraft",
    kind_bodyweight: "Körpergewicht",
    kind_time: "Zeit",
    kind_cardio: "Cardio",
    unilateral: "Einseitig (links und rechts getrennt)",
    exercise_notes: "Notizen",
    muscles_primary: "Hauptmuskeln",
    muscles_secondary: "Nebenmuskeln (zählen halb)",
    catalog_fixed: "Katalogübung: Name und Art sind fest. Muskeln, Geräteart und Notizen kannst du ändern.",
    err_dup: "Es gibt schon eine Übung „{0}“.",
    exercises_empty: "Noch keine Übungen.",
    own_tag: "eigene",
    new_exercise_btn: "Neue Übung",
    exercise_settings: "Einstellungen",
    tab_training: "Training",
    tab_exercises: "Übungen",
    workouts_mode: "Workouts",
    filter_muscle: "Muskelgruppe",
    muscle_all: "Alle Muskelgruppen",
    muscle_other: "Ohne Muskelgruppe",
    today: "Heute", yesterday: "Gestern",
    move_title: "Übernehmen",
    move_hint: "Daten aus der früheren HAFS-Integration oder aus einem HAFS-Export holen. Das ersetzt die Trainingsdaten des jeweiligen Benutzers in dieser App.",
    legacy_check: "Aus der HAFS-Integration übernehmen",
    legacy_none: "Keine Datenbank der HAFS-Integration gefunden (/config/hafs/hafs.db). Ist die App neu gebaut und die Integration noch installiert?",
    legacy_users: "Gefunden in {0}:",
    legacy_row: "{0} Workouts, {1} Sätze, {2} bis {3}",
    legacy_in_app: "hier schon {0} Workouts, die ersetzt werden",
    legacy_only_you: "Als Nicht-Admin übernimmst Du nur Deine eigenen Daten.",
    legacy_run: "Jetzt übernehmen",
    legacy_confirm: "Trainingsdaten von {0} Benutzer(n) durch die Daten der Integration ersetzen?",
    legacy_done: "Übernommen: {0} Benutzer. Danach die Integration entfernen.",
    restore_pick: "HAFS-Export (JSON) einspielen",
    restore_file: "In der Datei: {0} Workouts, {1} Sätze, {2} Pläne ({3} bis {4}). Jetzt hier: {5} Workouts.",
    restore_run: "Meine Trainingsdaten ersetzen",
    restore_confirm: "Alle Deine Trainingsdaten durch die Datei ersetzen?",
    restore_done: "Eingespielt.",
  },
  en: {
    title: "Training", tab_today: "Today", tab_history: "History", tab_stats: "Statistics", tab_plans: "Plans", tab_settings: "Settings",
    loading: "Loading …", retry: "Try again", back: "Back", more: "Show older",
    not_loaded: "HAFS is not loaded. Is the integration set up?", load_failed: "Could not load: {0}",
    sess_warmup: "Warm-up set", sess_save_warm: "Save warm-up set", sess_warm_next: "Next: warm-up set at {0} %", sess_warm_next_kg: "Next: warm-up set at {0} kg", sess_skip_warm: "Skip warm-up",
    sess_reps_less: "One rep less", sess_reps_more: "One rep more",
    sess_rest: "Rest", sess_rest_more: "+30 s", sess_rest_skip: "Stop", sess_rest_over: "Rest is over",
    sess_ss_next: "Superset: continue with this exercise",
    sess_start: "Start workout", sess_continue: "Continue workout", sess_other: "Another workout", sess_pick_title: "Choose a workout", sess_pick_hint: "Pick a training day or start without a plan.",
    sess_no_routines: "No training days yet (Plans tab). You can still start a free workout.", sess_running: "Running since {0}",
    sess_save_set: "Save set", sess_set_n: "Set {0}", sess_weight: "Weight (kg)", sess_reps: "Reps", sess_secs: "Seconds", sess_mins: "Minutes", sess_more: "More", sess_less: "Less",
    sess_last: "Last time: {0}", sess_target: "Target: {0}", sess_add_ex: "Add exercise", sess_finish: "Finish workout", sess_discard: "Discard", sess_back: "Back",
    sess_discard_ask: "Discard this workout? All sets so far are lost.", sess_finished: "Workout saved", sess_discarded: "Workout discarded",
    sess_remove_set: "Delete set", sess_error: "Saving failed: {0}", sess_no_sets: "No set yet.", sess_empty: "No exercise yet. Add one below.", sess_sets_done: "{0} sets",
    running_since: "Workout running since {0}", next_up: "Up next", next_program: "from “{0}”",
    done_today: "Trained today", done_line: "Already trained today: {0}", rest_day: "No training planned", no_plan: "No training plan yet. Create training days in the app or here under Plans.",
    sets_short: "{0}×{1}", reps_range: "{0}–{1}", superset: "Superset {0}",
    workouts_week: "Workouts this week", volume_week: "Volume this week", last_workout: "Last workout", never: "none yet",
    phase: "Phase", phase_bulk: "Bulk", phase_maintain: "Maintain", phase_cut: "Cut", phase_none: "unknown",
    phase_auto: "From the nutrition goal", phase_manual_label: "Set by hand",
    trend_title: "Progress per training day", trend_day: "Training day", trend_volume: "Total volume", trend_factor: "Strength factor",
    trend_none: "No finished workouts with a training day in this period yet.",
    trend_hint: "Total volume: weight × reps of all working sets. Strength factor: the heaviest set of every exercise compared with the first workout of the period (100 %), averaged over all sets; exercises without weight count with their reps.",
    trend_ex_title: "Exercises of the training day", trend_ex_change: "First → last workout", exercise: "Exercise", reps_short: "reps",
    trend_ex_hint: "The table shows the heaviest set of every exercise in the first and in the last workout of the period. Marked: exercises without a new best in their last {0} or more workouts of this training day.",
    stalled: "no new best for {0} workouts", stalled_hint: "Maybe time for a lighter week, a different rep range or a variation of the exercise.",
    tip_record: "New record", legend_record: "Record", legend_open: "Plan not quite done",
    open_sets: "{0}/{1} sets", missing_title: "Not quite as planned", missing_row: "{0}: {1} of {2} sets",
    plan_title: "Training plan", plan_none: "No training plan with training days yet.", plan_program: "Plan", plan_per_week: "Per week",
    plan_completion: "Plan done", plan_complete_tip: "{0} of {1} workouts complete",
    plan_hint: "Plan done: share of the planned sets that were done (by the plan as it is now). Imported workouts count among the workouts but not for the plan. Per week: workouts in the period against the days of the rhythm.",
    dur_title: "Duration & rest", dur_avg: "Avg. duration", dur_rest: "Avg. rest", dur_setting: "Rest setting", dur_rest_tip: "rest {0}",
    dur_hint: "Average of the last 10 workouts. Rest: median of the gaps between two sets (10 seconds to 15 minutes).",
    cal_title: "Training calendar", cal_year: "Workouts this year", cal_current: "Current streak", cal_longest: "Longest streak",
    cal_tip: "{0} workout(s)", cal_none: "no workout", cal_hint: "Streak: weeks in a row with at least one workout. The running week counts once it has one.",
    balance_title: "Balance", balance_push_pull: "Push : pull", balance_upper_lower: "Upper body : legs", sets_per_week: "sets per week",
    balance_hint: "Sets per week on average over the last {0} weeks. Red: more than 1.5 : 1 one way.",
    sets_by_muscle: "Sets per muscle group", this_week: "This week", average: "Avg {0} weeks", no_sets: "No sets in this period yet.",
    muscle_hint: "Primary muscles count fully, secondary muscles half, warm-up sets not at all.",
    recent: "Recent", workouts_per_week: "Workouts per week", weeks_n: "{0} weeks", weeks_n_short: "{0} wk",
    workout: "Workout", free_workout: "Free workout", unfinished: "not finished", imported: "imported",
    sets: "Sets", volume: "Volume", duration: "Duration", minutes: "{0} min", gym: "Gym", note: "Note", set_note: "Note",
    warmup: "Warm-up", drop: "Drop", failure: "Failure", target: "Target", empty_history: "No workouts yet.",
    muscles: "Muscle groups", exercises: "Exercises", search_exercise: "Search exercise", no_match: "Nothing found.",
    filter_times: "How often trained", filter_last: "Last done", min_times_any: "any number", min_times_n: "at least {0} workouts", within_any: "any time", within_months: "in the last {0} months", shown_of: "{0} of {1} exercises", times_n: "{0}×",
    sessions: "Workouts", metric_e1rm: "Estimated 1RM", metric_weight: "Weight", metric_volume: "Volume", metric_reps: "Reps", metric_duration: "Duration",
    range_3: "3 months", range_12: "12 months", range_all: "All", records: "Records", best_weight: "Heaviest weight", best_e1rm: "Best 1RM",
    best_volume: "Most volume", best_reps: "Most reps", suggestion: "Suggestion for next time", last_sessions: "Last workouts",
    intake_low_kcal: "Only {0} kcal eaten today. Eat something before training?", intake_low_carbs: "Only {1} g carbs today. Eat something before training?",
    card_exercise_missing: "Exercise \"{0}\" not found.",
    e1rm_hint: "Epley, only sets of 1 to 12 reps.", no_data: "Not enough data for a chart.",
    program: "Training plan", routines: "Training days", loose_routines: "Training days without a plan", weekdays: "Weekdays", rotation: "Rotation",
    gyms: "Gyms", equipment: "Equipment", out_of_order: "out of order", steps: "Steps", no_gyms: "No gym yet.",
    settings_phase: "Nutrition phase", settings_phase_hint: "Decides how early the weight goes up or down. “Automatic” takes the phase from your goal under Nutrition (lose, maintain, gain).",
    phase_auto_opt: "Automatic", hit_fraction: "Raise the weight when …", hit_all: "all sets reach the upper limit", hit_75: "three quarters of the sets reach it", hit_50: "half of the sets reach it",
    cut_drop_set: "Cut: drop a set first, then lower the weight", saved: "Saved",
    import_title: "Import", import_hint: "CSV export from GymRun, Strong or Hevy (the format is detected). Dry run first, then import; existing data is skipped.",
    import_pick: "Choose CSV", import_dry: "Dry run", import_run: "Import", import_done: "Imported: {0} workouts, {1} sets.",
    import_too_big: "The file is larger than 3.5 MB; Home Assistant will not accept it like this.",
    sum_rows: "Rows", sum_sets: "Sets", sum_workouts: "Workouts", sum_exercises: "Exercises", sum_duplicates: "Duplicates", sum_first: "First", sum_last: "Last", sum_warnings: "Warnings",
    export_title: "Export", export_json: "Download everything as JSON",
    edit: "Edit", save: "Save", cancel: "Cancel", delete: "Delete", add: "Add", remove: "Remove", move_up: "Move up", move_down: "Move down",
    new_program: "New training plan", new_routine: "New training day", new_gym: "New gym", new_equipment: "Add equipment",
    edit_program: "Edit training plan", edit_routine: "Edit training day", edit_gym: "Edit gym",
    name: "Name", routine_program: "Training plan", no_program: "No training plan", add_exercise: "Add exercise", exercise_search: "Search exercise",
    sets_label: "Sets", reps_label: "Reps", reps_from: "from", reps_to: "to", reps_target: "Target reps", use_range: "Use a range", use_target: "Use one target", superset_prev: "Superset with the exercise above", no_exercises: "No exercises yet.",
    rhythm: "Weekdays", rhythm_hint: "Empty = rotation. Otherwise exactly one day per training day, in order.", add_routine: "Add training day", no_free_routines: "No free training days.",
    equipment_name: "Equipment", equipment_settings: "Settings (e.g. seat height)", equipment_settings_hint: "e.g. seat 4, back 3", equipment_type: "Type", equipment_steps: "Weight steps", equipment_steps_hint: "e.g. 5-100/5 (5 to 100 in steps of 5) or 20 22.5 25",
    out_of_order_check: "out of order", row_gear: "Equipment", row_gear_none: "none", row_gear_edit: "Edit equipment", row_gear_close: "Close", row_gear_hint: "You can assign several pieces of equipment to an exercise, e.g. a barbell at the bench or the machine. In the app you choose which one you use; history and suggestions are kept per piece. The steps apply to every exercise that uses the equipment.", gym_zone: "Zone (gym detection)", gym_zone_hint: "A Home Assistant zone, e.g. zone.cleverfit. While your person is in the zone, the app preselects this gym.", no_equipment: "No equipment yet.",
    stack_steps: "Stack steps", stack_steps_hint: "e.g. 7-98/7 (7 kg per step) or 5 10 15", stack_extra: "Add-on weights (optional, kg)", stack_extra_hint: "Weights you can switch on, e.g. 2.5 or several: 1.1 2.3 3.4 (space separated). Every step then also exists plus each add-on.",
    plate_base: "Base weight (sled or lever, kg)", plates: "Plates you have (kg)", plates_hint: "One side is enough, e.g. 25 20 15 10 5 2.5 1.25", plate_max: "Highest weight (optional, kg)", plate_both: "Plates on both sides", plate_hide_base: "Hide the base weight during the workout", plate_hide_base_hint: "The workout shows only the plates loaded; history and stats count the base weight too.",
    bar_weight: "Bar (kg)", stock_plates: "Plates per side (kg)", stock_hint: "10x2 = two 10s, e.g. 25 20 15 10x2 5x2 2.5; then only weights that can be loaded. Empty: the steps below.", stock_summary: "Bar {0} kg, {1} plates",
    plate_summary: "{0} kg + plates", extra_summary: "+ {0} kg add-on",
    type_machine: "Machine (general)", type_machine_stack: "Machine, weight stack", type_machine_plate: "Machine, plate-loaded", type_cable: "Cable", type_barbell: "Barbell", type_dumbbell: "Dumbbells", type_bodyweight: "Bodyweight", type_kettlebell: "Kettlebell", type_band: "Band", type_cardio: "Cardio", type_other: "Other",
    confirm_delete_program: "Delete training plan “{0}”? Its training days are kept.", confirm_delete_routine: "Delete training day “{0}”?", confirm_delete_gym: "Delete gym “{0}” with all its equipment?",
    err_name: "Please enter a name.", err_numbers: "Check sets and reps ({0}): whole numbers, “from” at most “to”.", err_rhythm: "One weekday per training day needed: the number of weekdays and training days differs.", err_steps: "Cannot read the weight steps of “{0}”.", err_plates: "Check the plates of “{0}”: base weight, plate sizes (above 0) and a highest weight above the base weight.", err_extra: "Check the add-on weight of “{0}”: a number above 0, together with the stack steps.",
    save_failed: "Not saved: {0}", saved_edit: "Saved", deleted: "Deleted", sync_note: "The app gets the change at its next sync.",
    plans_intro_plan: "A training plan is the sequence of your training days, for example “Pull / Legs / Push”, either in rotation or on fixed weekdays.",
    help: "Help", plan_active: "active", plan_activate: "Make active", plan_active_set: "Active plan chosen: its training days are suggested.",
    plan_import: "Import plan", plan_import_hint: "Paste a plan as JSON, e.g. from Claude or ChatGPT. The exercises are matched to yours (English or short names too); anything that does not fit is created. You see the matches before anything is saved.",
    plan_import_check: "Check", plan_import_take: "Use plan", plan_import_back: "Back", plan_import_default: "Imported plan",
    plan_import_summary: "{0} of {1} exercises matched.", plan_import_new: "Created: {0}", plan_import_new_one: "new exercise",
    plan_import_done: "Plan imported.", plan_import_failed: "That did not work: {0}",
    plans_intro_day: "A training day is a single day of it, for example “Pull”, with its exercises, sets and reps.",
    weight_label: "Next weight (kg)",
    weight_hint: "A one-time setting for the next workout; after that the progression takes over again.",
    rest_label: "Rest",
    rest_global: "as global",
    rest_off: "none",
    rest_s: "{0} s",
    rest_row: "Rest {0} s",
    warmup_label: "Warm-up",
    warm_sets: "Sets",
    warm_reps: "Reps",
    warm_pct: "% of working weight",
    warm_weight: "or fixed weight (kg)",
    warm_hint: "Leave empty for no warm-up sets. The weight follows the working weight and so the progression, or enter a fixed weight (then only that counts). It is rounded to a step of the equipment, without add-on weights.",
    warmup_row: "Warm-up {0}×{1} at {2} %",
    warmup_row_kg: "Warm-up {0}×{1} at {2} kg",
    err_warmup: "Check the warm-up of “{0}”: sets (1 to 6), reps and percent (10 to 95) or a fixed weight are needed.",
    workout_date: "Date", workout_date_save: "Change date", workout_delete: "Delete workout",
    workout_delete_ask: "Delete this workout with all its sets? This cannot be undone.",
    workout_deleted: "Workout deleted.", workout_moved: "Date changed.", workout_date_bad: "Please pick a date.", workout_date_future: "The date is in the future.",
    count_warmups: "Count warm-up sets in statistics",
    count_warmups_hint: "Warm-up sets then count in volume, set count and muscle load. Records and the progression always ignore them.",
    err_weight: "Check the weight of “{0}”: a number from 0 to 1000.",
    err_rest: "Check the rest of “{0}” (0 to 600 seconds).",
    err_gym: "Please choose a gym.",
    gear_title: "Equipment and steps",
    edit_exercise: "Edit exercise: {0}",
    gear_none: "No equipment linked yet.",
    gear_station: "Station",
    gear_station_hint: "Rack, bench: only the place, no weight steps.",
    gear_weights: "Weights",
    gear_weights_hint: "Barbell, dumbbells, plates or a machine: the weight steps come from here.",
    gear_linked: "for this exercise",
    gear_shared: "The steps apply to every exercise that uses this equipment.",
    gear_new: "New equipment",
    gear_gym: "Gym",
    gear_no_gym: "Create a gym under Plans first.",
    type_rack: "Rack",
    type_bench: "Bench",
    areas_title: "Areas",
    areas_hint: "What HAFS shows. With “Nutrition and training” the switch in the tab bar changes between the two.",
    areas_both: "Nutrition and training",
    areas_nutrition: "Nutrition only",
    areas_training: "Training only",
    today_title: "“Today” page",
    today_hint: "Which blocks are shown.",
    block_next: "Next training day",
    block_facts: "Key figures",
    block_muscles: "Sets per muscle group",
    block_recent: "Recent workouts",
    block_review: "Review",
    review_title: "Review", review_more: "{0} more", review_none: "Nothing stands out: no stagnating exercise, no neglected muscle group.",
    review_stag: "{0}: {1} workouts in {2} weeks without a new best (so far {3} kg).",
    review_stag_kg: "{0}: {1} workouts in {2} weeks without an increase. Lately up to {3} kg and {4} kg volume per workout, before up to {5} kg and {6} kg.",
    review_stag_reps: "{0}: {1} workouts in {2} weeks without an increase. Lately up to {3} reps per workout, before up to {4}.",
    review_muscle: "{0}: {1} sets per week lately, {2} before.",
    review_ai: "Summary from the AI", review_ai_busy: "The AI is writing …",
    review_ai_hint: "Only names of exercises and muscle groups with numbers are sent, to the AI set up in Home Assistant.",
    today_empty: "All blocks are hidden. You can switch them back on under Settings.",
    rest_title: "Rest between sets",
    rest_hint: "Applies to all exercises. Single exercises can get their own rest in the training day.",
    rest_default_opt: "{0} seconds",
    att_rope: "Rope",
    att_straight: "Straight bar",
    att_ez: "EZ bar",
    att_lat_bar: "Lat bar (wide)",
    att_v_bar: "V-handle",
    att_single: "Single handle",
    att_ankle: "Ankle strap",
    att_double: "Double handle",
    new_exercise: "New exercise",
    exercise_name: "Name",
    exercise_kind: "Type",
    exercise_equipment: "Equipment type",
    none_opt: "–",
    kind_strength: "Strength",
    kind_bodyweight: "Bodyweight",
    kind_time: "Time",
    kind_cardio: "Cardio",
    unilateral: "Unilateral (left and right separately)",
    exercise_notes: "Notes",
    muscles_primary: "Primary muscles",
    muscles_secondary: "Secondary muscles (count half)",
    catalog_fixed: "Catalog exercise: name and type are fixed. You can change muscles, equipment type and notes.",
    err_dup: "There is already an exercise “{0}”.",
    exercises_empty: "No exercises yet.",
    own_tag: "own",
    new_exercise_btn: "New exercise",
    exercise_settings: "Settings",
    tab_training: "Training",
    tab_exercises: "Exercises",
    workouts_mode: "Workouts",
    filter_muscle: "Muscle group",
    muscle_all: "All muscle groups",
    muscle_other: "No muscle group",
    today: "Today", yesterday: "Yesterday",
    move_title: "Take over",
    move_hint: "Fetch data from the former HAFS integration or from a HAFS export. This replaces the training data of that user in this app.",
    legacy_check: "Take over from the HAFS integration",
    legacy_none: "No database of the HAFS integration found (/config/hafs/hafs.db). Has the app been rebuilt, and is the integration still installed?",
    legacy_users: "Found in {0}:",
    legacy_row: "{0} workouts, {1} sets, {2} to {3}",
    legacy_in_app: "{0} workouts here already, they will be replaced",
    legacy_only_you: "As a non-admin you only take over your own data.",
    legacy_run: "Take over now",
    legacy_confirm: "Replace the training data of {0} user(s) with the integration's data?",
    legacy_done: "Taken over: {0} user(s). Remove the integration afterwards.",
    restore_pick: "Load a HAFS export (JSON)",
    restore_file: "In the file: {0} workouts, {1} sets, {2} plans ({3} to {4}). Here now: {5} workouts.",
    restore_run: "Replace my training data",
    restore_confirm: "Replace all your training data with the file?",
    restore_done: "Loaded.",
  },
};

export const language = (code) => ((code || "en").toLowerCase().startsWith("de") ? "de" : "en");

export const makeT = (lang) => {
  const dict = STRINGS[lang] || STRINGS.en;
  return (key, ...args) => {
    let s = dict[key] ?? STRINGS.en[key] ?? key;
    args.forEach((a, i) => { s = s.split(`{${i}}`).join(a); });
    return s;
  };
};

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// ---- Formats ------------------------------------------------------------------------------

export const makeFormat = (locale) => {
  const loc = !locale || locale === "en" ? "en-GB" : locale;
  const nf = (max) => new Intl.NumberFormat(loc, { maximumFractionDigits: max });
  const n0 = nf(0), n1 = nf(1);
  const parse = (s) => (s ? new Date(s) : null);
  return {
    int: (v) => n0.format(v ?? 0),
    num: (v) => n1.format(v ?? 0),
    // Weights are kg: whole numbers stay whole, halves and quarters show their decimals.
    kg: (v) => (v == null ? "–" : new Intl.NumberFormat(loc, { maximumFractionDigits: 2 }).format(v)),
    date: (s) => { const d = parse(s); return d && !isNaN(d) ? d.toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : ""; },
    dayMonth: (s) => { const d = parse(s); return d && !isNaN(d) ? d.toLocaleDateString(loc, { day: "numeric", month: "short" }) : ""; },
    monthYear: (s) => { const d = parse(s); return d && !isNaN(d) ? d.toLocaleDateString(loc, { month: "long", year: "numeric" }) : ""; },
    shortMonth: (s) => { const d = parse(s); return d && !isNaN(d) ? d.toLocaleDateString(loc, { month: "short", year: "2-digit" }) : ""; },
    time: (s) => { const d = parse(s); return d && !isNaN(d) ? d.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" }) : ""; },
    tonnes: (kg) => (kg >= 10000 ? `${n1.format(kg / 1000)} t` : `${n0.format(kg)} kg`),
  };
};

// ---- Charts (inline SVG, colors come from CSS classes of the panel) -------------------------

const niceStep = (range, ticks) => {
  const raw = range / ticks;
  const mag = 10 ** Math.floor(Math.log10(raw || 1));
  const n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag;
};

// points: [{t: ms, y, label, cls?}] (cls "rec" = record, "open" = plan not done); bands: [{t0, t1, cls}] shaded behind
// (e.g. the nutrition phase). Every point gets a hover area with `data-tip` (the panel shows it as a tooltip).
// Returns "" when there is nothing sensible to draw.
export const lineChart = (points, { fmtX, fmtY, ariaLabel, bands = [] }) => {
  if (points.length < 2) return "";
  const W = 640, H = 240, R = 14, T = 14, B = 28;
  let lo = Math.min(...points.map((p) => p.y)), hi = Math.max(...points.map((p) => p.y));
  if (lo === hi) { lo -= 1; hi += 1; }
  const step = niceStep(hi - lo, 4);
  lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const yTicks = [];
  for (let v = lo; v <= hi + step / 2; v += step) yTicks.push(v);
  // room for the longest axis label (11px text, about 6.5px per character)
  const L = Math.max(46, Math.ceil(Math.max(...yTicks.map((v) => String(fmtY(v)).length)) * 6.5) + 10);
  const t0 = points[0].t, t1 = points[points.length - 1].t || t0 + 1;
  const x = (t) => L + ((t - t0) / (t1 - t0 || 1)) * (W - L - R);
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const shade = bands.map((b) => {
    const a = Math.max(L, x(b.t0)), z = Math.min(W - R, x(b.t1));
    return z > a ? `<rect class="band ${esc(b.cls)}" x="${a.toFixed(1)}" y="${T}" width="${(z - a).toFixed(1)}" height="${H - T - B}"/>` : "";
  }).join("");
  let grid = "";
  for (const v of yTicks) {
    grid += `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${esc(fmtY(v))}</text>`;
  }
  let xt = "";
  for (let i = 0; i < 4; i++) {
    const t = t0 + ((t1 - t0) * i) / 3;
    xt += `<text class="tick" x="${x(t)}" y="${H - 8}" text-anchor="${i === 0 ? "start" : i === 3 ? "end" : "middle"}">${esc(fmtX(t))}</text>`;
  }
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)} ${y(p.y).toFixed(1)}`).join("");
  const dot = (p) => `<circle class="pt${p.cls ? " " + esc(p.cls) : ""}" cx="${x(p.t).toFixed(1)}" cy="${y(p.y).toFixed(1)}" r="${p.cls ? 4.5 : 3.2}"/>`;
  const dots = points.filter((p, i, all) => all.length <= 80 || p.cls).map(dot).join("");
  const hits = points.map((p, i) => {
    const px = x(p.t);
    const a = i ? (x(points[i - 1].t) + px) / 2 : L, z = i < points.length - 1 ? (px + x(points[i + 1].t)) / 2 : W - R;
    return `<g class="hit" data-tip="${esc(p.label)}"><rect x="${a.toFixed(1)}" y="${T}" width="${Math.max(1, z - a).toFixed(1)}" height="${H - T - B}"/>`
      + `<line class="guide" x1="${px.toFixed(1)}" x2="${px.toFixed(1)}" y1="${T}" y2="${H - B}"/><circle class="focus" cx="${px.toFixed(1)}" cy="${y(p.y).toFixed(1)}" r="5"/></g>`;
  }).join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(ariaLabel)}">${shade}${grid}${xt}<path class="ln" d="${path}"/>${dots}${hits}</svg>`;
};

// values: [{label, value, short}]; the last bar is the running period and gets the accent. Hovering a bar shows its label.
export const barChart = (values, { ariaLabel }) => {
  const W = 640, H = 150, T = 18, B = 22, gap = 6;
  const max = Math.max(1, ...values.map((v) => v.value));
  const bw = (W - gap * (values.length - 1)) / values.length;
  const bars = values.map((v, i) => {
    const h = (v.value / max) * (H - T - B);
    const x = i * (bw + gap), cls = i === values.length - 1 ? "bar now" : "bar";
    return `<g class="hit" data-tip="${esc(v.label)}: ${v.value}"><rect class="${cls}" x="${x.toFixed(1)}" y="${(H - B - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(h, v.value ? 2 : 0).toFixed(1)}" rx="3"/>`
      + `<rect class="area" x="${x.toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H - B}"/></g>`
      + (v.value ? `<text class="val" x="${(x + bw / 2).toFixed(1)}" y="${(H - B - h - 4).toFixed(1)}" text-anchor="middle">${v.value}</text>` : "")
      + (i % 2 === (values.length - 1) % 2 ? `<text class="tick" x="${(x + bw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">${esc(v.short)}</text>` : "");
  }).join("");
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(ariaLabel)}">${bars}</svg>`;
};

// Workouts per day as a year grid (columns = weeks from Monday, rows = weekdays); days: {"YYYY-MM-DD": n}.
export const heatmap = (days, { start, today, fmtTip, ariaLabel, weekdays }) => {
  const C = 12, G = 3, L = 26, T = 4;
  const first = new Date(start + "T12:00:00"), last = new Date(today + "T12:00:00");
  const weeks = Math.round((last - first) / (7 * 86400000)) + 1;
  let cells = "";
  for (let d = new Date(first), i = 0; d <= last; d.setDate(d.getDate() + 1), i++) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const n = days[key] || 0;
    const x = L + Math.floor(i / 7) * (C + G), y = T + (i % 7) * (C + G);
    cells += `<g class="hit" data-tip="${esc(fmtTip(key, n))}"><rect class="day l${Math.min(n, 2)}" x="${x}" y="${y}" width="${C}" height="${C}" rx="2"/></g>`;
  }
  const labels = (weekdays || []).map((w, i) => (i % 2 === 0 ? `<text class="tick" x="0" y="${T + i * (C + G) + C - 2}">${esc(w)}</text>` : "")).join("");
  const W = L + weeks * (C + G), H = T + 7 * (C + G);
  return `<svg class="chart heat" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(ariaLabel)}">${labels}${cells}</svg>`;
};
