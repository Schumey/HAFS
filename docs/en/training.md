# Training

[← Overview](README.md)

HAFS has two areas: **Nutrition** (the diary as you know it) and **Training** (strength training: plans, exercises, history and weight suggestions). Both run in the same app in Home Assistant and share users, language and look. You record workouts with the [HAFS app](android.md) on your phone, or right here in the browser and in the Home Assistant companion app (**Today → Start workout**); here you also keep plans, gyms and equipment.

**Requirement:** *Settings → Areas* is set to **Nutrition and training** or **Training only**.

**Help in HAFS:** the **?** at the top right (in the HAFS app in the top bar) opens the guide for the tab you are on.

## Switch training on

1. Open HAFS in Home Assistant and go to *Settings*. The first card is **Areas**.
2. Choose **Nutrition and training**. If you only want to train, choose **Training only**; the nutrition tabs are then gone.
3. With both areas the switch **Nutrition | Training** appears in the tab bar, left of **Settings**.

The same choice is under *Training → Settings → Areas*. With **Nutrition only** HAFS looks as before, and the HAFS app gets no training data for you.

## Change between nutrition and training

- Tap **Training** (dumbbell) or **Nutrition** (apple) at the top. The page does not reload.
- Each area has its own tabs. Training: **Today**, **Training**, **Statistics**, **Exercises**, **Plans**, **Settings**.
- HAFS remembers the area and tab you used last on this device.
- While a workout is running, training opens at start.

## The tabs

| Tab | Content |
|---|---|
| **Today** | **Start workout** (a training day or a free workout, log sets with weight and reps, finish), next training day with the suggested weights, figures of the week, sets per muscle group, review, recent workouts |
| **Training** | All workouts by month with sets and weights |
| **Statistics** | Progress per training day (total volume and strength factor, see below), training plan, duration and rest, training calendar, sets per muscle group with balance, workouts per week |
| **Exercises** | All exercises with search and filters; per exercise its history (estimated 1RM, weight, volume), records, suggestion, equipment |
| **Plans** | Create, edit and import training plans and training days, gyms with their equipment and weight steps |
| **Settings** | What **Today** shows, rest between sets, nutrition phase, rules for progression, import, export, take over |

## Create training plans

A **training plan** consists of training days (e.g. "Push", "Pull", "Legs"), each training day of exercises with sets, a rep range, rest and optional warm-up sets. When you start, HAFS always suggests the next training day:

- **Rotation** (no weekdays): the training day after the one trained last, whatever the day.
- **Weekdays:** tick exactly one weekday per training day (in the order of the training days). Then today's training day applies, otherwise the next one.

**Active plan:** if you have several plans (one for holidays, say), choose the one that applies: on the web under *Plans* with **Make active**, in the app with the star in front of the plan. Its training days are suggested (on *Today*, when you start in the app and in the sensor for the next workout); it is listed first and marked "active". Without a choice the first plan by name applies.

Ways to create a plan:

| Way | Where | What happens |
|---|---|---|
| **By hand** | Web: *Plans → New training plan* and *New training day*; app: *Training → Training days → Training plans* | You choose name, training days, exercises and numbers yourself. |
| **From template** | App: *… → Training plans → From template* | Full body (3 days), upper/lower (4 days) or push/pull/legs (3 days), filled with your most trained matching exercises. |
| **From history** | App: *… → Training plans → From history* | Turns the training days you used recently (imported workouts too) into a plan; exercises, sets and reps come from your last workouts. |
| **AI suggestion** | App: *… → Training plans →* head icon | The AI set up in Home Assistant (`ai_task`) builds a plan from your exercises. You choose days per week, minutes and wishes and see a draft first. Only exercise names, muscle groups, your wishes and the nutrition phase are sent. |
| **Import** | Web: *Plans → Import plan*; app: *… → Training plans →* download icon | A plan as JSON, e.g. from Claude or ChatGPT, see [Import a training plan](#import-a-training-plan). |

A training day belongs to at most one plan. If you delete a plan, its training days stay as "Training days without a plan".

## Weight suggestions

HAFS suggests the next weight for every exercise (double progression):

- **Up:** when the working sets reach the top of the rep range, one weight step is added and the reps start at the bottom again.
- **Hold:** reps inside the range keep the weight; the aim is one more rep.
- **Down:** sets below the bottom of the range go one step back.

The nutrition phase shifts this: in a **cut** the top of the range has to be reached twice in a row before the weight goes up, and one weak workout already lowers it. In a **bulk** and when **maintaining**, once at the top is enough, and the weight drops only after two weak workouts. After a break of 14 days with the exercise it goes one step back. The steps come from the equipment in the gym (weight stack, plates, dumbbells); without equipment they are 2.5 kg.

Under *Training → Settings* you choose when to go up (all sets, three quarters or half at the top) and whether a cut drops a set before lowering the weight. In the HAFS app you can also set the next weight of an exercise by hand once.

## During the workout

- **Rest timer:** after every working set the exercise's rest runs, otherwise the default from *Settings → Rest between sets*. At the end there is a sound and vibration; **+30 s** extends it. In the HAFS app the rest is also shown in the notification, where you enter the next set.
- **Supersets:** exercises marked as *Superset with the exercise above* in the training day share a letter. After a set you go on to the next exercise of the group without rest; the rest runs only after the last one.
- **Equipment busy:** in the HAFS app **Swap** replaces an exercise with another one for the same muscle group; exercises with equipment in the current gym come first.
- **Finished exercises** fold into one line; a tap opens them again.

## Progress per training day

Under **Statistics** pick a training day (e.g. "Push") and a period (3 months, 12 months, all). Two charts show every workout of that day:

- **Total volume:** weight × reps of all working sets (without warm-ups).
- **Strength factor:** for every exercise the heaviest set counts, compared with the same exercise in the first workout of the period (= 100 %). The values are averaged over all sets, so an exercise with 4 sets weighs twice as much as one with 2. 110 % means on average 10 % more weight than at the start. Exercises without weight (e.g. pull-ups) count with their reps; a newly added exercise starts at its first workout.

Workouts without a training day (free workouts) are left out; imported workouts count to the training day of the same name (case does not matter); if there is none or more than one, they stand on their own under their name. The [HAFS app](android.md) has the same chart under **Statistics**.

Hover over a chart (in the app: tap or swipe across it) to see the workout with its date, value and sets. Also:

- **Records** are yellow: an exercise beat its heaviest set of all earlier workouts (without weight: the most reps).
- **Red rings** mark workouts that did not do all the sets of their plan (see [Not quite as planned](#not-quite-as-planned)).
- **The background** shows the nutrition phase of the workout: cut red, maintain green, bulk blue. So you see whether you kept your strength during a cut.

Below the charts every exercise of the training day is listed with its heaviest set in the first and in the last workout of the period and its share of the strength factor. An exercise without a new best in its last 4 or more workouts of this training day is marked red ("no new best for 5 workouts"). A lighter week, a different rep range or a variation of the exercise often helps then.

## Not quite as planned

A workout with a training day counts against that day's plan as it is now: per exercise the working sets count up to the planned number. When something is missing, **Training** shows a red badge like "7/9 sets"; the workout lists which exercise had how many sets too few. Imported workouts without a link to the plan are not rated.

## More statistics

- **Training plan:** per plan the workouts in the period, workouts per week (with a rhythm against its days) and **Plan done**, the share of the planned sets that were done. Below the same per training day.
- **Duration & rest:** average of the last 10 workouts and the actual rest between two sets (median of the gaps of 10 seconds to 15 minutes) against the rest setting. The chart shows the length of every workout.
- **Training calendar:** the last 53 weeks day by day, with the current and the longest streak of weeks with at least one workout.
- **Balance:** sets per week for push (chest, shoulders, triceps) against pull (lats, upper back, rear delts, biceps, traps) and upper body against legs, averaged over the weeks chosen for the muscle groups. It turns red from 1.5 : 1 one way.

In the [HAFS app](android.md) you share the records of an exercise as a picture: open the exercise, then **Share** at the top.

## Warm-up sets

1. Open **Plans**, then the training day, and enter **Sets**, **Reps** and either **% of working weight** or a **fixed weight (kg)** for the exercise. With a fixed weight only that counts.
2. During the workout the warm-up sets come first. The weight is rounded to the nearest step of the equipment, without add-on weights. **Skip warm-up** drops the rest. The plans show the calculated weight in brackets.
3. Warm-up sets do not count for records and progression. With **Settings → Count warm-up sets in statistics** they also count in volume, set count and muscle load.

## Base weight of plate-loaded machines

On a plate-loaded machine the **base weight** (sled or lever) is part of the weight. To see only the plates you load during the workout, turn on **Hide the base weight during the workout** at the equipment (*Plans → gym → equipment*, in the HAFS app under *Gyms and equipment*).

Example: a hack squat with a 40.8 kg sled. The workout shows and takes **100 kg** (the plates), the set is stored as **140.8 kg**. History, stats, 1RM, records, weight suggestions and the Home Assistant sensors use 140.8 kg. On such a machine a fixed warm-up weight counts as plates too.

## Change a workout afterwards

Open a workout under **Training**. At the bottom you can **Change date** (the sets keep their times, so past workouts can be added later) or **Delete workout**. In the HAFS app the buttons are at the top of the workout.

## Nutrition phase

The suggested weights depend on whether you are losing, maintaining or gaining. *Training → Settings → Nutrition phase* is **Automatic** by default: your goal from *Nutrition → Settings* applies (lose = cut, maintain, gain = bulk). Choose a phase by hand when it should differ.

## Import a training plan

A plan written for you by an AI (Claude, ChatGPT) or a coach is taken over as JSON text:

1. Open *Training → Plans* and tap **Import plan** (in the app the download icon at the top of the training plans).
2. Paste the text. Text around it and code fences do no harm. In the app, **Copy format** copies ready-made instructions with the format that you can paste into the chat with the AI.
3. Tap **Check**. The preview shows every exercise and which of your exercises it was matched to. HAFS recognises the names of the exercise list, English names and common short forms ("Bench press", "Squat", "Lat pulldown"). Anything that does not fit is created as a **new exercise**.
4. Tap **Use plan**. This creates a training plan, its training days and the new exercises.

```json
{
  "name": "Upper/Lower",
  "weekdays": [1, 2, 4, 5],
  "days": [
    {"name": "Upper A", "exercises": [
      {"name": "Barbell bench press", "sets": 4, "reps": "6-8", "rest": 150},
      {"name": "Seated cable row", "sets": 3, "reps": "8-12", "superset": "A"},
      {"name": "Face pull", "sets": 3, "reps": "12-15", "superset": "A"}
    ]}
  ]
}
```

`reps` is a number or a range like `"8-12"`, `rest` the rest in seconds. `weekdays` (1 = Monday) applies only with exactly one weekday per training day, otherwise the plan is a rotation. The same `superset` letter on exercises that follow each other makes a superset. Weights are not part of the plan; HAFS suggests them as usual.

## Import workouts from other apps

1. Export your workouts as CSV from GymRun, Strong or Hevy.
2. Open *Training → Settings → Import* and choose the file.
3. Tap **Dry run**. HAFS shows how many workouts, sets and exercises it found.
4. If everything looks right, tap **Import**. Existing data is skipped.

## Moving over from the HAFS integration

If you used HAFS as an integration (`custom_components/hafs`) so far, take your data over like this:

1. Update HAFS in Home Assistant to version 2.0 and let it rebuild, so the app may read the configuration folder.
2. Switch training on (see above).
3. *Training → Settings → Take over → **Take over from the HAFS integration***. HAFS shows per user what comes along (workouts, sets, period) and what is in HAFS already and will be replaced.
4. Tap **Take over now** and confirm. As an administrator you take over all users, otherwise only yourself. Users taken over get training switched on.
5. Update the [HAFS app](android.md) on your phone and sync once.
6. Remove the integration in Home Assistant afterwards (*Settings → Devices & services → HAFS → Delete*). Only then HAFS creates the entities; otherwise they would get the suffix `_2`.

The integration's database is only read. Alternatively upload an export file under **Load a HAFS export (JSON)** (from the integration's export or from **Download everything as JSON**). That replaces only your own training data.

## Backup and export

- **Download everything as JSON** (*Training → Settings → Export*) downloads your training data.
- The backup of HAFS (*Nutrition → Settings*, and the automatic one under `/backup/mydiet/`) includes training as soon as it is switched on. When restoring, the preview shows the number of **Workouts**; a backup without training (from version 1.x) leaves your training data as it is.

## Home Assistant

Entities, events, Assist and automations are described under [Training in Home Assistant](training-ha.md).
