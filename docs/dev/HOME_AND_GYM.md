# Home and gym workouts

Light sets at home and a session at the gym are not the same kind of work. In one history the
home sets bend the gym's volume, its frequency and its "last time". So every workout has a
kind, `gym` or `home`, and the two are kept apart: shown together in their own colours, counted
separately, never compared.

## Data

Three optional fields. Data without them is valid and reads as gym.

| Where | Field | Meaning |
| --- | --- | --- |
| `equipProfiles[i]` (a place) | `kind`, `tint` | The kind of the workouts started there, and the colour it shows in |
| `routines[i]` | `kind` | The kind its workouts start as. Absent, it follows the active place |
| `workouts[i]`, `active` | `kind` | A snapshot of the kind the session ran as |

The kind is a plain string, so a third one can follow without a rewrite. All three sync with
their entry, field by field. An older app keeps them as it keeps any key it does not know.

## Rules, all in `frontend/src/lib/workout-kind.js`

- `kindOf(w, S)`: the workout's own kind, else its place's, else gym. A name is never enough.
- `suggestedKind` and `kindReview`: the guess from a name ("Дом · …", "Home …") or a house icon.
  Only the review card on Home uses it, and it writes `kind` once you confirmed.
- `kindView(S, kind)`: S with only that kind's workouts. `lastEntryFor`, `nextPrescription`,
  `sessionHistory` and the finish records read through it, next to the per-gym split.
- A session's kind: the one picked at the start, else the routine's, else the active place's.
- With no home place, routine or workout, every view is S itself and nothing changes.

## Statistics, `lib/stats-scope.js`

Stats has a scope: Gym, Home, All. Gym and Home are the whole of Stats over that kind only.
Home adds a card in reps. All shows counters only (workouts, sets, minutes, days a week): no
volume, record, 1RM or progress. The scope is applied once, where the screen takes its state.
The activity map is the exception: it is a calendar of the days trained, so on every scope it
shows home and gym days, each in its colour and shaded on its own scale (`lib/heatmap-days.js`).

## Outside the app

- CSV: `kind` and `place` are the last two columns. A file from before them reads as before.
- MCP: `log_workout` takes `kind`; `list_workouts` and `get_workout` return it, and the list
  filters by it.
- Calendar feed: a home session says "Home:" in its title. A calendar has no colour of ours.
- Scoped tokens read places like a setting and cannot change them. A workouts token sets a
  workout's `kind`, a plans token a routine's.

## Not in this version

The watches and widgets show nothing about kinds (the field passes through). There is no third
kind in the interface yet.
