## 1. Engine (models/DMX)

- [x] 1.1 `lightColour(channels, wheels, cells, read)` in `cell.access.js` (design.md decision 1),
      JSDoc. Verify: a Node check bundled with esbuild over the bundled profiles: a Sharpy at wheel
      10 gives red, at 2 white, at 96 amber, between slots and spinning white; a MAC Aura with RGB
      at 0 and its macro on "LEE 181 Congo Blue" gives that blue, with red at 255 gives red; a MAC
      600's yellow mix shows through its wheel (its OFL wheel slots carry no colours: white)
- [x] 1.2 `Fixture.getLightColour(cells)` and `FixtureValue.getLightColour(cells)`. Verify: the
      demo's Ring 1 reads red with the "Red" scene's values

## 2. Views (views/utils)

- [x] 2.1 `cue.previews.js` Colour picture and value line, `cue.now.js` Colour NOW,
      `presets.js` `presetColour` use it. Verify in the app (demo show): the Ring's and Floor's
      Colour cues show red, amber, cold white and white tiles; NOW shows the playing colour;
      the colour picker's presets White, Cold, Tungsten and Red show their colours

## 3. Checks

- [x] 3.1 App check: in the `demo` scenario, the Ring's Colour rows "Red" and "Tungsten" show a
      reddish and an amber picture (not black), and the colour preset rows show their colours
- [x] 3.2 `npm run app:check -- --only families --only palettes --only presets` still pass

## 4. Finish

- [x] 4.1 `src/views/CLAUDE.md` (`cue.previews.js`, presets): previews read wheels and macros
      through `lightColour`; epic doc row
- [x] 4.2 Manual n/a (the manual already describes colour previews); `npx eslint` on all touched
      files is clean
