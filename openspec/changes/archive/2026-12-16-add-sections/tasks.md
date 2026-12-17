# Tasks

## 1. Engine (models/DMX)

- [x] 1.1 `sections.model.js` (`Sections`, `Section`: name, colour, keep, saved accessors, `section`,
  `nameOf`, `keeps`, `setKeep`, `moveRow`, `showData`, `load`, `reset`); `Show.sections`, saved and
  loaded, reset on clear. Verify: in the running app, rename a section, save, reload: the name is
  back; Undo removes it.
- [x] 1.2 `master.model.js`: keep in `cueRow`; `go`, `back`, `nextRow`, `previousRow`, `lastRow`; a
  move keeps the playing row. Verify: a kept group plays on when its section starts; GO steps through
  the rows holding chases; `moveSection` moves a section as a list's row, in one undo step.
- [x] 1.3 `targets.js`: rows named by their sections; GO and Back targets; the category named
  Sections (`views/utils/target.tree.js`); a row key's legend "Section". Verify: `app:check --only
  targets`.

## 2. UI (views)

- [x] 2.1 Master column: header Sections; colour mark and name (unnamed muted); a click or a
  right-click → `popup.section.vue` (Name, Colour, OK/Cancel); the number's grip drags a section
  as a list's row. Verify: screenshots shown to the user before the checks.
- [x] 2.2 Group columns: dashed square on kept empty cells; right-click switches stop/keep. **◀ GO**
  in the master column, dimmed when they can't move. Verify: screenshots.
- [x] 2.3 `app:check` scenario `sections`: the popup (name, colour, undo, unsaved), keep through a
  section change, GO/Back order and dimming, a move by the grip (chases and names, one step), save
  and reload, an older show opens saved; targets GO and Back. Verify: `npm run app:check -- --only sections`.

## 3. Demo and docs

- [x] 3.1 The demo show's sections named and coloured (Intro, Verse, Build, Crowd, Breakdown,
  Drop, Bridge, Peak, Outro, Fade out), its chases on Automatic, Blinders kept on Bridge; the
  manual's show unchanged. Colour rule (design 7): `chase.colour.js`, Automatic chase colour,
  pre-coloured sections; `colours`, `loops` (steps under a later press), `undo` and `recovery`
  (a neutral click off the sections) updated. Verify: `app:check --only demo`.
- [x] 3.2 Manual: `programming/playback` (Master Rows → Sections: names, colours, stop/keep, GO
  and Back, moving), `concepts/index` (Master → Sections), `getting-started/interface#group-pool`,
  `interface/console` (Section keys, GO and Back targets), `reference/glossary` (Section, GO),
  `rig/showfiles` (the demo's sections). Verify: `docs:manual:check` runs on the epic branch.
- [x] 3.3 AI context: `src/models/DMX/CLAUDE.md` (sections in the map), `src/views/CLAUDE.md`
  (the master column). Verify: every symbol named exists.
- [x] 3.4 `npx eslint` on all touched files is clean.
