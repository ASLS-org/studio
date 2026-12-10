## 1. Engine

- [x] 1.1 `Chase`: work out each item's `loopsIn` / `loopsOut` (Loop trigger, same cue at tick 0 and
      at the end) when items, length or trigger change; runtime only
- [x] 1.2 `Chase.update` / `Cue.playItem`: across a wrap, a continuing item keeps its claim and
      carries time; the first pass enters normally; nothing allocated per tick
- [x] 1.3 `Cue.itemFades`: no Fade In past the first pass on `loopsIn`, no Fade Out on `loopsOut`
- [x] 1.4 `src/models/DMX/CLAUDE.md` § Chase items: continuation across a loop

## 2. Views

- [x] 2.1 `chase.outcome.js` and the timeline widget: continuing edges flat, tokens run on

## 3. Verify and document

- [x] 3.1 App check scenario: a whole-loop item holds its level over three loops; an override on
      a whole-loop colour stays on top and hands back; a stepping chase takes Colour back
- [x] 3.2 Manual `programming/chases`: an item that runs to the end continues into the next loop;
      `npm run docs:manual:check`
- [x] 3.3 `npm run app:check -- --only demo` and `--only rows` pass; touched files lint clean
