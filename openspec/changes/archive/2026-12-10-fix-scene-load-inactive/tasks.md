## 1. Engine

- [x] 1.1 `FixtureValue` channel values setter (`scene.model.js`): set each saved entry's value and
      activity, and write it onto the fixture only when the entry is used; `setQuickAccessor`
      keeps writing for edits
- [x] 1.2 `src/models/DMX/CLAUDE.md` § Fixture profiles: loading writes only used entries
- [x] 1.3 Effect channels (`effect.model.js`): work out values but write nothing onto fixtures
      until built, so opening a show or adding a channel leaves the stage alone

## 2. Verify

- [x] 2.1 App check scenario (test show): a fixture whose scene lists an unused tilt at 0 (and a
      Pan/Tilt effect) opens centred; a used entry still places it; saving changes nothing
- [x] 2.2 `npm run app:check -- --only demo` passes; the demo's Strobes open with tilt centred
      without their Front scene
- [x] 2.3 Touched files lint clean
