## 1. Engine (models/DMX)

- [x] 1.1 `Master.cueRow`: starting a row detaches the playing chases' end handlers at once
      (they no longer count for any row), starts each group's chase on the row with a start
      callback that stops that group's other chases (as `Group.cueChase`), and stops groups with no
      chase on the row in the first start callback; clicking the playing row stops at once. JSDoc
      on `cueRow`. Verify in the app (demo show): with row 1 playing, clicking row 2 mid-bar keeps
      the stage lit until the bar, then switches

## 2. Checks

- [x] 2.1 App check scenario `rows` (test show and the demo's sections): row 1 playing, row 2
      clicked half a bar before a bar: row 1's chases still run until the bar, row 2's run after
      it, row 1's are stopped; a group with no chase on row 2 stops on the bar; clicking row 2
      again stops it at once; the row ends on its own when One Shot
- [x] 2.2 `npm run app:check -- --only demo --only masters` still pass

## 3. Docs

- [x] 3.1 Manual `programming/playback` § Master Rows: the hand-over on the next start, at once to
      stop. Verify in `npm run docs:manual:serve`

## 4. Finish

- [x] 4.1 Epic doc row for `fix-master-row-handover`
- [x] 4.2 `npx eslint` on all touched files is clean
