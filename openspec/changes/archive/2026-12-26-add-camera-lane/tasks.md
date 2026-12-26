# Tasks

## 1. Engine (models)

- [x] 1.1 `CameraShot` and `Timeline.shots` (design § 2): add, split, move, trim, duplicate,
  delete, saved and reloaded. Verify: each edit is one undo step; save, reload, same shots; an
  older show opens saved.
- [x] 1.2 `Timeline.cameraAt` (design § 3): holds, eases, cuts, drift, before and after the shots.
  Verify: sampled in the page, a cut jumps, a move is half way at its middle on Smooth, a drift
  ends on its amount.

## 2. Visualizer

- [x] 2.1 `camera_path.js`, its swing shared with `CameraMoves` (design § 4). Verify: Home, Frame
  and the gizmo as before (`app:check --only camera`); opposite views go over the top.
- [x] 2.2 Following in the frame loop, the lens, taking the camera by hand (design § 5, 6).
  Verify: playing, seeking, orbiting, Home, mode switches; the show stays saved; no step over
  twice its neighbours in a steady move.
- [x] 2.3 The path (design § 7). Verify: screenshots of moves, a cut and a drift; fixtures under it
  still selectable; gone while playing.

## 3. UI (views)

- [x] 3.1 The camera lane `timeline.camera.vue` (head, count, **+**, shots, the moves drawn between
  them), selection and keys shared with clips. Verify: every gesture and key, undo after each.
- [x] 3.2 The shot panel `timeline.shot.vue`. Verify: every field, Set from view, Go to.
- [x] 3.3 **Follow** in the camera lane's head. Verify: lit and unlit by each action of the specs.
- [x] 3.4 Show the user the lane, the panel and the path (screenshots) and wait for their OK
  before the full checks. Round 1 done: typed X/Y/Height, header actions, Follow on the lane, no
  notes, fields filling their rows, the scenes' fades, numbered and coloured path; what the selected
  shot doesn't touch dimmed.

## 4. Demo and checks

- [x] 4.1 Shots in the demo show's timeline: a move, a cut, a drift. Verify: `app:check --only
  demo`.
- [x] 4.2 `app:check`: a `shots` scenario (add, split, gestures, panel, follow, take over, save and
  reload). Verify: it passes, with `timeline`, `music`, `undo`, `camera` and `modes` no worse than
  on the base branch.

## 5. Docs

- [x] 5.1 Manual: the camera lane in `programming/timelines`; Follow and the path in
  `interface/visualizer`; `reference/shortcuts`; `reference/glossary` (Shot). Verify in
  `npm run docs:manual:serve`; `docs:manual:check` runs once on `epic/timeline`.
- [x] 5.2 AI context: `models/DMX/CLAUDE.md`, `views/CLAUDE.md`, `plugins/visualizer/CLAUDE.md`
  (the camera's moves), root `app:check` list, `user-manual` coverage map. Verify: every path named
  exists.
- [x] 5.3 Epic doc: unit 4's status and decisions. Verify: `openspec validate add-camera-lane
  --strict` before archiving.
- [x] 5.4 `npx eslint` on all touched files is clean.

## Workflow follow-up

- Archive in `feat/add-camera-lane`, then a PR into `feat/add-timeline-audio` (stacked).
