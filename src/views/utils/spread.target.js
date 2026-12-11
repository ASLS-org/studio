import History from '@/models/DMX/history';
import Programmer from '@/models/DMX/programmer';
import { FAMILY_KEYS, familyAt } from '@/models/DMX/families';

/**
 * Where a widget's Spread popup reads and writes: the stage (the universe view: hand-set values
 * in the programmer) or a scene (the scene editor: the scene's values of its selected fixtures).
 * Both give the same methods, by fixture index, so a popup doesn't know which it writes to:
 * `begin()` when it opens, writes as the operator edits, then `apply(writeAll)` or `cancel()`
 *
 * @module views/utils/spread.target
 */

/**
 * The stage: values go into the programmer as the operator edits (on stage at once); Cancel puts
 * back what the programmer held
 *
 * @param {Array<Fixture>} fixtures in the order they were picked
 * @param {Function} [cellsFor] `(fixture) => ?Array<String>`, the cells edits go to
 * @returns {Object}
 */
export function stageTarget(fixtures, cellsFor = () => null) {
  let snapshot = null;
  const write = (i, fn) => Programmer.run([fixtures[i]], fn);
  return {
    kind: 'stage',
    fixtures,
    getColor: (i) => fixtures[i].getColor(),
    getPanTilt: (i) => fixtures[i].getPanTilt(),
    getChannel(i, row) {
      const accessor = fixtures[i].getQuickAccessor(row);
      return accessor ? fixtures[i].channels[accessor.id - 1].output : null;
    },
    setColor(i, rgb, cells) {
      write(i, (f) => f.setColor(rgb, cells === undefined ? cellsFor(f) : cells));
    },
    setPanTilt(i, value) {
      write(i, (f) => f.setPanTilt(value, cellsFor(f)));
    },
    setChannel(i, row, value) {
      write(i, (f) => f.setQuickAccessor(row, value));
    },
    begin() {
      snapshot = Programmer.snapshot(fixtures);
    },
    cancel() {
      if (snapshot) Programmer.restore(snapshot);
      snapshot = null;
    },
    apply(writeAll) {
      writeAll();
      snapshot = null;
    },
  };
}

/**
 * A scene: values go into the scene's values of its selected fixtures as the operator edits,
 * without undo steps; Cancel puts the scene back, Apply makes the whole spread one undo step. A
 * fixture written leaves the preset it followed for that family
 *
 * @param {Array<FixtureValue>} fixtureValues the scene's values of the selected fixtures, in the
 * order they were picked
 * @param {?Array<String>} [cells] the cells edits go to
 * @param {Function} [saved] called after Apply or Cancel (`Show.refreshSaveState`)
 * @returns {Object}
 */
export function sceneTarget(fixtureValues, cells = null, saved = () => {}) {
  let snapshot = null;
  let paused = false;
  const restore = () => {
    if (!snapshot) return;
    snapshot.forEach(({ value, channelValues, palettes }) => {
      value.channelValues = channelValues;
      value.palettes = palettes;
    });
  };
  const resume = () => {
    if (paused) History.resume();
    paused = false;
  };
  return {
    kind: 'scene',
    fixtures: fixtureValues.map((value) => value.fixture),
    getColor: (i) => fixtureValues[i].getColor(cells),
    getPanTilt: (i) => fixtureValues[i].getPanTilt(cells),
    getChannel(i, row) {
      const accessor = fixtureValues[i].getQuickAccessor(row);
      return accessor ? accessor.value : null;
    },
    setColor(i, rgb, onCells) {
      fixtureValues[i].setColor(rgb, onCells === undefined ? cells : onCells);
      fixtureValues[i].unlink('colour');
    },
    setPanTilt(i, value) {
      fixtureValues[i].setPanTilt(value, cells);
      fixtureValues[i].unlink('position');
    },
    setChannel(i, row, value) {
      const fixtureValue = fixtureValues[i];
      fixtureValue.setQuickAccessor({
        type: row.type, qaIndex: row.qaIndex, value, active: true,
      });
      const accessor = fixtureValue.getQuickAccessor(row);
      if (accessor) {
        const { channels } = fixtureValue.fixture;
        fixtureValue.unlink(FAMILY_KEYS[familyAt(channels, accessor.id - 1)]);
      }
    },
    begin() {
      snapshot = fixtureValues.map((value) => ({
        value,
        channelValues: value.channelValues,
        palettes: { ...value.palettes },
      }));
      // Live edits aren't steps: Apply records the result as one
      if (!paused) History.pause();
      paused = true;
    },
    cancel() {
      restore();
      snapshot = null;
      resume();
      saved();
    },
    apply(writeAll) {
      restore();
      snapshot = null;
      resume();
      History.step('Spread', writeAll);
      saved();
    },
  };
}

/**
 * The note under each Spread popup: what it acts on, and that changes are live
 *
 * @param {Object} target a spread target
 * @returns {String}
 */
export function spreadNote(target) {
  const where = target.kind === 'scene'
    ? 'Changes go into the scene at once: Apply keeps them (one undo step)'
    : 'Changes go on stage at once, set by hand: Apply keeps them';
  return `${target.fixtures.length} fixtures, in the order you picked them. ${where}, Cancel puts`
    + ' back what they had.';
}
