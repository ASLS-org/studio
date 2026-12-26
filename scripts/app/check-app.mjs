/**
 * Checks the app's navigation, selection, focus, keys and popups end to end in headless Chrome.
 *
 * Starts the app's dev server, loads the test show (check.showfile.json, served as the demo show)
 * fresh for every scenario, then drives it with real clicks and keys and reads only what the
 * operator can observe: which panel is shown, which rows and tiles are selected, which popups are
 * open, what the 3D view highlights, and whether the main thread blocked. Prints PASS/FAIL per
 * check and exits non-zero on any failure.
 *
 * Usage: npm run app:check [-- --url http://localhost:5173] [--only <scenario> ...]
 *   --url    use a running dev server instead of starting one
 *   --only   run only these scenarios (repeatable): panels, playing, textscroll, select, resize,
 *            widgets, curves, position, scopes, repatch, presets, fxfades, families, memory,
 *            shared, highlight, deletes, keys, popups, masters, programmer, record, palettes,
 *            spread, outputs, recovery, saving, opening, undo, rows, brightness, snap, load, loops,
 *            defaults, colours, camera, outline, settings, labels, modes, timeline, export, music,
 *            shots, tempo, targets, timing, smooth, fuzz, rules, sections, console, demo. From
 *            rows on, most open the real demo show, the others the test show
 * Chrome: CHROME_PATH, else the usual install path for the system.
 */
/* eslint-disable no-console -- a command-line report */
/* eslint-disable no-await-in-loop, no-restricted-syntax -- scenario steps run in order */
/* eslint import/no-extraneous-dependencies: ['error', { devDependencies: true }] */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  strFromU8, strToU8, unzipSync, zipSync,
} from 'fflate';
import puppeteer from 'puppeteer-core';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
/** Longest main-thread block allowed while navigating, after the show is loaded (ms) */
const MAX_BLOCK_MS = 50;
/** Time given to the app to load the demo show and the visualizer (ms) */
const BOOT_MS = 30000;
/** Pause after a click or key, for Vue and the visualizer to settle (ms) */
const SETTLE_MS = 250;
/**
 * The key shortcuts written Ctrl take on this system: ⌘ on a Mac (views/utils/platform.js reads
 * the same platform from the browser), Ctrl elsewhere
 */
const MOD_KEY = process.platform === 'darwin' ? 'Meta' : 'Control';

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

/**
 * Parses the command line
 * @returns {{url: ?String, only: Array<String>}} options
 */
function parseArgs() {
  const args = process.argv.slice(2);
  const options = { url: null, only: [] };
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--url') {
      i += 1;
      options.url = args[i].replace(/\/$/, '');
    } else if (args[i] === '--only') {
      i += 1;
      options.only.push(args[i]);
    } else {
      throw new Error(`unknown argument: ${args[i]}`);
    }
  }
  return options;
}

/**
 * Finds Chrome or Chromium
 * @returns {String} executable path
 */
function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/snap/bin/chromium',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean);
  const found = candidates.find((file) => fs.existsSync(file));
  if (!found) {
    throw new Error('Chrome not found: set CHROME_PATH to a Chrome or Chromium executable.');
  }
  return found;
}

/**
 * Finds a free local port
 * @returns {Promise<Number>} port
 */
function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

/**
 * Starts the app's Vite dev server and waits until it answers
 * @returns {Promise<{url: String, stop: Function}>} the server
 */
async function startApp() {
  const port = await freePort();
  const child = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', '--port', String(port), '--strictPort'],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32' },
  );
  let output = '';
  child.stdout.on('data', (chunk) => { output += chunk; });
  child.stderr.on('data', (chunk) => { output += chunk; });
  const stop = () => {
    if (child.exitCode !== null) return;
    try {
      if (process.platform === 'win32') child.kill();
      else process.kill(-child.pid);
    } catch { /* already gone */ }
  };
  const url = `http://localhost:${port}`;
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`vite exited:\n${output}`);
    try {
      const res = await fetch(`${url}/`);
      if (res.ok) return { url, stop };
    } catch { /* not up yet */ }
    await wait(500);
  }
  stop();
  throw new Error(`vite didn't answer on ${url}:\n${output}`);
}

/* ------------------------------------------------------------------------------------------ */
/* In-page probes: functions passed to page.evaluate, reading what the operator can observe     */
/* ------------------------------------------------------------------------------------------ */

/**
 * Installs the page-side helpers (window.__check): the show, long tasks, errors, and readers for
 * panels, lists, tiles, popups and the 3D highlight
 */
function installProbes() {
  const app = document.querySelector('#app').__vue_app__;
  const show = app.config.globalProperties.$show;
  const visible = (el) => !!el && !!el.offsetParent;
  const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const longTasks = [];
  new PerformanceObserver((list) => {
    list.getEntries().forEach((e) => {
      longTasks.push({ at: e.startTime, ms: Math.round(e.duration) });
    });
  }).observe({ type: 'longtask' });
  const errors = [];
  window.addEventListener('error', (e) => errors.push(e.message));
  window.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason?.message || e.reason)));
  const panelOf = () => {
    const panels = {
      universe: '.universe_modifier', group: '.group_modifier', chase: '.chase_modifier',
    };
    return Object.keys(panels).filter((k) => visible(document.querySelector(panels[k])));
  };
  const panelEl = () => {
    const [panel] = panelOf();
    return panel ? document.querySelector(`.${panel}_modifier`) : null;
  };
  const rowIds = (rows, cls) => rows
    .filter((r) => cls.some((c) => r.classList.contains(c)))
    .map((r) => Number((r.dataset.key || '').replace(/^id:/, '').replace(/#.*$/, '')))
    .filter((n) => !Number.isNaN(n))
    .sort((a, b) => a - b);
  const listState = (root) => {
    const rows = root ? [...root.querySelectorAll('.uikit_list_item[data-key]')] : [];
    return {
      selected: rowIds(rows, ['selected', 'highlighted']),
      focused: rowIds(rows, ['focused']).length > 0
        && rows.some((r) => r.classList.contains('focused') && (r.classList.contains('selected') || r.classList.contains('highlighted'))),
    };
  };
  const steps = [];
  // Input events: a long task that contains one is the app reacting to it (a visualizer frame
  // or a garbage collection between inputs isn't, and is measured separately)
  const inputs = [];
  ['pointerdown', 'click', 'keydown'].forEach((type) => {
    window.addEventListener(type, () => inputs.push(performance.now()), true);
  });
  window.__check = {
    show,
    // An app module, the instance the app runs (the URL it was loaded from: a module edited
    // while the dev server runs is served with a version query, another URL is another instance)
    module(modulePath) {
      const url = performance.getEntriesByType('resource').map((e) => e.name)
        .find((n) => n.split('?')[0].endsWith(modulePath));
      return import(url || modulePath);
    },
    errors,
    longTasks,
    // Spans of work a long task may contain that isn't the app's (the visualizer's canvas
    // resize under software GL): blocks() leaves their time out
    spans: [],
    resetLongTasks() {
      longTasks.length = 0; steps.length = 0; inputs.length = 0; window.__check.spans.length = 0;
    },
    programs() { return show.visualizerHandle?.renderer?.info?.programs?.length ?? 0; },
    step(label) { steps.push({ at: performance.now(), label }); },
    maxBlock() { return longTasks.reduce((m, t) => Math.max(m, t.ms), 0); },
    blocks(limit) {
      const { spans } = window.__check;
      const spent = (t) => spans.filter((sp) => sp.at >= t.at && sp.at < t.at + t.ms)
        .reduce((sum, sp) => sum + sp.ms, 0);
      return longTasks.filter((t) => t.ms - spent(t) > limit)
        .filter((t) => inputs.some((at) => at >= t.at - 1 && at <= t.at + t.ms))
        .map((t) => {
          const step = steps.filter((st) => st.at <= t.at).pop();
          const left = Math.round(spent(t));
          return `${t.ms - left} ms after "${step ? step.label : 'start'}"`
            + `${left ? ` (+${left} ms 3D view)` : ''}`;
        });
    },
    panels: panelOf,
    selectedGroup() {
      const el = document.querySelector('.group_pool .uikit_cue_container.selected:not(.master) .uikit_cue_container_header h4');
      return text(el);
    },
    selectedChase() {
      return [...document.querySelectorAll('.group_pool .uikit_chase.selected:not(.master)')].length;
    },
    fixturePool() { return listState(panelEl()?.querySelector('.modifier_widget_fixture_pool')); },
    sceneList() { return listState(panelEl()?.querySelector('.scene_fixtures')); },
    selectedCue() {
      const tile = panelEl()?.querySelector('.cuepool_widget .cue_chip.selected .cue_chip_name');
      return text(tile);
    },
    groupName() {
      const input = panelEl()?.querySelector('input');
      return input ? input.value : '';
    },
    popups() {
      return [...document.querySelectorAll('.popup')].filter(visible)
        .map((p) => text(p.querySelector('.header h3')));
    },
    highlighted() {
      const ids = [];
      show.visualizerHandle?.fixtureRenderer?.instances?.forEach((instance, id) => {
        if (instance.model.highlighted) ids.push(Number(id));
      });
      return ids.sort((a, b) => a - b);
    },
    fixtureCount() { return show.fixturePool.fixtures.length; },
  };
}

/* ------------------------------------------------------------------------------------------ */
/* Node-side driver                                                                            */
/* ------------------------------------------------------------------------------------------ */

let failures = 0;
let passes = 0;
/**
 * Reports one check
 * @param {String} label what is checked
 * @param {Boolean} ok whether it holds
 * @param {*} [detail] what was seen, shown on failure
 */
function check(label, ok, detail) {
  if (ok) passes += 1;
  else failures += 1;
  const extra = !ok && detail !== undefined ? `  (${typeof detail === 'string' ? detail : JSON.stringify(detail)})` : '';
  console.log(`  ${ok ? 'PASS' : 'FAIL'} ${label}${extra}`);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The checks' own show, served in place of the demo show (keep it matching the scenarios) */
const TEST_SHOW = fs.readFileSync(path.join(ROOT, 'scripts/app/check.showfile.json')).toString('base64');

/**
 * Serves the test show for the demo show's request (only that one is intercepted). The real demo
 * stays reachable with a query string (`demo.showfile.json?demo`), for the `demo` scenario
 * @param {import('puppeteer-core').Page} page page
 */
async function serveTestShow(page) {
  const cdp = await page.createCDPSession();
  cdp.on('Fetch.requestPaused', ({ requestId }) => cdp.send('Fetch.fulfillRequest', {
    requestId,
    responseCode: 200,
    responseHeaders: [{ name: 'Content-Type', value: 'application/json' }],
    body: TEST_SHOW,
  }).catch(() => {}));
  await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*/demo/showfiles/demo.showfile.json' }] });
}

/**
 * Installed in every page before the app: reads and writes the saved show where Studio keeps it
 * (models/DMX/show.store.js), counts the requests for persistent storage, and on a scenario's
 * demand has writes fail as on a full disk (`__saved.full`) or refuses the shows' database
 * (`check.refuse`)
 */
function installSaved() {
  const { open } = indexedDB;
  const run = (mode, fn) => new Promise((resolve, reject) => {
    const req = open.call(indexedDB, 'asls-shows');
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const t = db.transaction('recovery', mode);
      const asked = fn(t.objectStore('recovery'));
      t.oncomplete = () => { db.close(); resolve(asked.result); };
      t.onabort = () => { db.close(); reject(t.error); };
    };
  });
  window.__saved = {
    read: async () => (await run('readonly', (s) => s.get('saved')))?.data || '',
    write: (data, key = 'saved', more = {}) => run('readwrite', (s) => s.put({ at: Date.now(), data, ...more }, key)),
    clear: () => run('readwrite', (s) => s.clear()),
  };
  // On a full disk the browser takes the write, then aborts its transaction with this error (its
  // DevTools quota override has no effect in headless Chrome)
  const { put } = IDBObjectStore.prototype;
  IDBObjectStore.prototype.put = function full(...args) {
    const req = put.apply(this, args);
    if (window.__saved.full) {
      Object.defineProperty(this.transaction, 'error', {
        value: new DOMException('Full, for the check', 'QuotaExceededError'),
      });
      this.transaction.abort();
    }
    return req;
  };
  window.__persistAsked = 0;
  if (window.StorageManager) {
    StorageManager.prototype.persist = async () => { window.__persistAsked += 1; return true; };
  }
  if (sessionStorage.getItem('check.refuse')) {
    IDBFactory.prototype.open = function refuse(name, ...rest) {
      if (name === 'asls-shows') throw new DOMException('Refused by the check', 'SecurityError');
      return open.call(this, name, ...rest);
    };
  }
}

/**
 * A fresh page with the test show loaded and the probes installed
 * @param {import('puppeteer-core').Browser} browser browser
 * @param {String} url app url
 * @returns {Promise<import('puppeteer-core').Page>} page
 */
async function freshPage(browser, url) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 1000 });
  await serveTestShow(page);
  await page.evaluateOnNewDocument(installSaved);
  await page.goto(url, { waitUntil: 'networkidle2' });
  // The show's copies on this device too: a scenario's unsaved edits would be offered for
  // recovery in the next one (cleared once Studio has opened its database)
  await page.waitForFunction(() => document.querySelector('#app')?.__vue_app__?.config.globalProperties.$show?.ready, { timeout: BOOT_MS, polling: 250 });
  await page.evaluate(() => new Promise((resolve) => {
    localStorage.removeItem('ASLS_STUDIO_SHOWFILE');
    const req = indexedDB.open('asls-shows');
    req.onsuccess = () => {
      const db = req.result;
      const names = [...db.objectStoreNames];
      if (!names.length) { db.close(); resolve(); return; }
      const t = db.transaction(names, 'readwrite');
      names.forEach((n) => t.objectStore(n).clear());
      t.oncomplete = () => { db.close(); resolve(); };
      t.onerror = () => { db.close(); resolve(); };
    };
    req.onerror = () => resolve();
  }));
  await page.reload({ waitUntil: 'networkidle2' });
  await page.waitForFunction(() => {
    const app = document.querySelector('#app')?.__vue_app__;
    const show = app?.config.globalProperties.$show;
    return show?.ready && show.visualizerHandle?.fixtureRenderer?.instances?.size > 0
      && ![...document.querySelectorAll('.splash_popup')].some((e) => e.offsetParent);
  }, { timeout: BOOT_MS, polling: 250 });
  await wait(1500);
  await page.evaluate(installProbes);
  await page.mouse.move(2, 2);
  return page;
}

/**
 * Clicks the centre of the last visible element matching a selector (and a text, when given)
 * @param {import('puppeteer-core').Page} page page
 * @param {String} selector CSS selector
 * @param {?String|RegExp} [match] text the element must have (exact string, or a pattern)
 * @param {Object} [options] { modifiers: ['Meta'|'Shift'], within: selector of a container }
 * @returns {Promise<Boolean>} whether something was clicked
 */
async function click(page, selector, match = null, options = {}) {
  await page.evaluate((label) => window.__check?.step(label), `${selector} ${match || ''}`.trim());
  const handle = await page.evaluateHandle((sel, m, within) => {
    const root = within
      ? [...document.querySelectorAll(within)].find((e) => e.offsetParent)
      : document;
    if (!root) return null;
    const re = m && m.startsWith('/') ? new RegExp(m.slice(1, -1)) : null;
    return [...root.querySelectorAll(sel)].filter((e) => e.offsetParent).filter((e) => {
      if (!m) return true;
      const t = e.textContent.replace(/\s+/g, ' ').trim();
      return re ? re.test(t) : t === m;
    }).pop() || null;
  }, selector, match instanceof RegExp ? `/${match.source}/` : match, options.within || null);
  const el = handle.asElement();
  if (!el) return false;
  await el.evaluate((e) => e.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
  const box = await el.boundingBox();
  if (!box) return false;
  const mods = options.modifiers || [];
  for (const key of mods) await page.keyboard.down(key);
  const x = box.x + Math.min(box.width / 2, options.x ?? box.width / 2);
  await page.mouse.click(x, box.y + box.height / 2);
  for (const key of mods) await page.keyboard.up(key);
  await page.mouse.move(2, 2);
  await wait(SETTLE_MS);
  return true;
}

const probe = (page, name, ...args) => page.evaluate((n, a) => window.__check[n](...a), name, args);

/**
 * The popups on screen once closing ones are gone: waits (up to 2 s) until at most `count` show,
 * since a closing popup stays until its leave animation ends (late when the CPU is busy)
 * @param {import('puppeteer-core').Page} page page
 * @param {Number} count popups expected at most
 * @returns {Promise<Array<String>>} titles of the popups on screen
 */
async function popupsAfterClosing(page, count) {
  try {
    await page.waitForFunction(
      (n) => window.__check.popups().length <= n,
      { timeout: 2000, polling: 50 },
      count,
    );
  } catch { /* still more: the check reports them */ }
  return probe(page, 'popups');
}

/** Opens a group from the group pool by its name */
const openGroup = (page, name) => click(page, '.group_pool .uikit_cue_container:not(.master) .uikit_cue_container_header', name);
/** Opens a universe from the patch bay */
const openUniverse = (page, id) => click(page, '.patch_bay .uikit_list_group > .uikit_list_item', `Universe ${id}`);
/** Unfolds a universe in the patch bay, unless it already is (a click would fold it) */
async function unfoldUniverse(page, id) {
  const open = await page.evaluate((u) => [...document.querySelectorAll('.patch_bay .uikit_list_group')]
    .some((g) => g.classList.contains('open') && g.querySelector(':scope > .uikit_list_item')
      ?.textContent.trim() === `Universe ${u}`), id);
  if (!open) await openUniverse(page, id);
  // the unfold animates rows into place: measure them once it's done
  await wait(400);
}
/** Clicks a fixture row (by fixture id) in a list of the panel in view */
const clickRow = (page, list, id, modifiers) => click(page, `${list} .uikit_list_item[data-key="id:${id}"]`, null, { modifiers, within: '.universe_modifier, .group_modifier', x: 40 });
/** Selects a cue (its name strip) in the group's cue pool */
/**
 * Clicks a cue's row in the cue pool: by its id (a cue `{ id }` or an id: names repeat once older
 * cues are split per family), else by its name
 */
const selectCueTile = (page, cue) => (typeof cue === 'string'
  ? click(page, '.cuepool_widget .cue_chip .cue_chip_name', cue)
  : click(page, `.cuepool_widget .cue_chip[data-cue="${cue.id ?? cue}"] .cue_chip_name`));
/** Presses a key, with modifiers */
async function press(page, key, modifiers = []) {
  for (const m of modifiers) await page.keyboard.down(m);
  await page.keyboard.press(key);
  for (const m of modifiers) await page.keyboard.up(m);
  await wait(SETTLE_MS);
}
/** Submits (OK) the top visible popup */
const submitTopPopup = (page) => click(page, '.popup .popup_validation .uikit_button, .popup .popup_validation button', /^(ok|OK|Ok|Delete|Submit|Confirm)$/i);

/** App modules the scenarios import in the page (served by the dev server) */
const PAGE_MODULES = {
  icons: '/src/views/utils/channel.icons.js',
  library: '/src/models/fixtures/fixture.library.js',
  placement: '/src/views/utils/placement.js',
  palette: '/src/views/utils/palette.js',
  scope: '/src/views/utils/effect.scope.js',
  live: '/src/models/DMX/live.model.js',
  claims: '/src/models/DMX/claims.js',
  programmer: '/src/models/DMX/programmer.js',
  record: '/src/models/DMX/record.js',
  palettes: '/src/models/DMX/palettes.js',
  cells: '/src/models/DMX/cell.access.js',
  previews: '/src/views/utils/cue.previews.js',
  presets: '/src/views/utils/presets.js',
};
/** Text of a channel preset option: its span and label */
const presetText = (r) => `${r.label} ${r.start === r.end ? r.start : `${r.start}–${r.end}`}`;
/** Same text, whitespace removed (a row's name and span may touch in its text) */
const squash = (t) => String(t).replace(/\s+/g, '');
/** Picks a range in the open channel preset menu */
const pickPreset = (page, r) => click(
  page,
  '.uikit_select_option_list.with_trigger .uikit_list_item',
  new RegExp(`^${presetText(r).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(' ', '\\s*')}$`),
);

/** Facts about the test show used by the scenarios */
const demo = (page) => page.evaluate(() => {
  const { show } = window.__check;
  const groups = show.groupPool.groups.map((g) => ({
    id: g.id,
    name: g.name,
    fixtures: g.fixturePool.fixtures.map((f) => f.id),
    cues: g.cuePool.cues.map((c) => ({ id: c.id, name: c.name || `Cue${c.id}`, type: c.type })),
    chases: g.chasePool.chases.map((c) => c.id),
  }));
  const universes = show.universePool.universes.map((u) => ({
    id: u.id, fixtures: u.fixturePool.fixtures.map((f) => f.id),
  }));
  return { groups, universes };
});

/* ------------------------------------------------------------------------------------------ */
/* Scenarios                                                                                   */
/* ------------------------------------------------------------------------------------------ */

const SCENARIOS = {
  /** One panel in view, everyone agrees, no main-thread block while switching */
  async panels(page) {
    const d = await demo(page);
    const [g0, g1] = d.groups;
    await page.evaluate(() => window.__check.resetLongTasks());
    const programs = await probe(page, 'programs');
    await openGroup(page, g1.name);
    check('group pool opens group 1: the group panel only is shown', same(await probe(page, 'panels'), ['group']), await probe(page, 'panels'));
    check('group pool marks group 1', (await probe(page, 'selectedGroup')) === g1.name, await probe(page, 'selectedGroup'));
    check('the panel shows group 1', (await probe(page, 'groupName')) === g1.name, await probe(page, 'groupName'));
    await openUniverse(page, d.universes[0].id);
    check('patch bay opens universe 0: the universe panel only is shown', same(await probe(page, 'panels'), ['universe']), await probe(page, 'panels'));
    check('group pool no longer marks a group', (await probe(page, 'selectedGroup')) === '', await probe(page, 'selectedGroup'));
    if (g0.chases.length) {
      await click(page, '.group_pool .uikit_cue_container:not(.master) .uikit_chase_title');
      check('a chase cell opens the chase panel only', same(await probe(page, 'panels'), ['chase']), await probe(page, 'panels'));
      check('the chase cell is marked', (await probe(page, 'selectedChase')) === 1, await probe(page, 'selectedChase'));
    }
    // The same switches three times: a step that blocks in two cycles out of three blocks for
    // real; a single slow task is noise (a CPU-rendered frame or a garbage collection nearby)
    const CYCLES = 3;
    for (let cycle = 0; cycle < CYCLES; cycle += 1) {
      for (const step of [g0.name, g1.name, g0.name]) await openGroup(page, step);
      await openUniverse(page, d.universes[cycle % d.universes.length].id);
      await openGroup(page, g0.name);
      const [first, , third] = g0.fixtures;
      if (first !== undefined) await clickRow(page, '.modifier_widget_fixture_pool', first);
      if (third !== undefined) await clickRow(page, '.modifier_widget_fixture_pool', third, ['Meta']);
    }
    const blocks = await page.evaluate((limit) => window.__check.blocks(limit), MAX_BLOCK_MS);
    const perStep = {};
    blocks.forEach((b) => {
      const step = b.replace(/^\d+ ms after /, '');
      perStep[step] = (perStep[step] || 0) + 1;
    });
    const repeated = Object.entries(perStep).filter(([, n]) => n >= 2).map(([step]) => step);
    check(
      `no click or key blocks the main thread over ${MAX_BLOCK_MS} ms while switching panels`,
      !repeated.length,
      `blocked in ${CYCLES} cycles: ${blocks.join('; ')}`,
    );
    if (blocks.length && !repeated.length) console.log(`  note: isolated slow tasks, not repeated: ${blocks.join('; ')}`);
    const compiled = (await probe(page, 'programs')) - programs;
    check('no shader compiles while switching panels and selecting', compiled === 0, `${compiled} new WebGL program(s)`);
  },

  /** The same switches while two cues of group 0 play: playback must not make them block */
  async playing(page) {
    const started = await page.evaluate(() => {
      const group = window.__check.show.groupPool.groups[0];
      const cues = group.cuePool.cues.slice(0, 2);
      cues.forEach((cue) => { if (cue.animationId == null) cue.cue(true); });
      return cues.filter((cue) => cue.animationId != null).length;
    });
    check('two cues play', started === 2, `${started} playing`);
    await wait(500);
    await SCENARIOS.panels(page);
  },

  /** Cut text scrolls to its end on hover and comes back when the pointer leaves */
  async textscroll(page) {
    // the patch bay's fixture names (h4) that are cut, and one that fits
    const names = await page.evaluate(() => {
      const all = [...document.querySelectorAll('.patch_bay .uikit_list_item h4')]
        .filter((h) => h.offsetParent);
      const cut = all.find((h) => h.scrollWidth > h.clientWidth + 1);
      const fits = all.find((h) => h.scrollWidth <= h.clientWidth);
      if (cut) cut.dataset.check = 'cut';
      if (fits) fits.dataset.check = 'fits';
      return { cut: !!cut, fits: !!fits };
    });
    check('the patch bay has a cut name and one that fits', names.cut && names.fits, names);
    if (!names.cut) return;
    const state = (which) => page.evaluate((w) => {
      const h = document.querySelector(`[data-check="${w}"]`);
      return {
        left: Math.round(h.scrollLeft),
        end: h.scrollWidth - h.clientWidth,
        overflow: h.style.textOverflow,
      };
    }, which);
    const hover = async (which) => {
      const box = await (await page.$(`[data-check="${which}"]`)).boundingBox();
      await page.mouse.move(box.x + 10, box.y + box.height / 2);
    };
    await hover('cut');
    await wait(300);
    const early = await state('cut');
    const { end } = early;
    await wait(400 + (end / 40) * 1000 + 300);
    const atEnd = await state('cut');
    check('a cut name stays still for a moment, then scrolls to its end', early.left === 0
      && atEnd.left >= end - 1, { early, atEnd });
    await page.mouse.move(2, 2);
    await wait(100);
    const left = await state('cut');
    check('leaving puts it back at its start, ellipsised', left.left === 0 && left.overflow === '', left);
    if (names.fits) {
      await hover('fits');
      await wait(1200);
      check('a name that fits stays still', (await state('fits')).left === 0);
      await page.mouse.move(2, 2);
    }
    // UI that clips its content never scrolls. In a smaller window, panels and rows clip (the
    // container of the patch bay and the group pool, the colour picker's channel rows): rest on
    // each element that holds other elements and is cut, near one of its children. 900 px: the
    // 3D view shrinks with its panel, so at 1100 px every panel still fits
    await page.setViewport({ width: 900, height: 600 });
    await wait(500);
    // points whose element is within 3 levels of a cut UI element (where hovering could reach it)
    const uiPoints = await page.evaluate(() => {
      const cut = [...document.querySelectorAll('body *')].filter((e) => e.offsetParent
        && e.childElementCount > 0 && e.scrollWidth > e.clientWidth + 1
        && ['hidden', 'clip'].includes(getComputedStyle(e).overflowX));
      const points = [];
      cut.forEach((e) => {
        const r = e.getBoundingClientRect();
        for (let gy = 0.1; gy < 1 && points.length < 6; gy += 0.2) {
          for (let gx = 0.05; gx < 1; gx += 0.1) {
            const x = r.x + r.width * gx;
            const y = r.y + r.height * gy;
            let node = document.elementFromPoint(x, y);
            let depth = 0;
            while (node && node !== e && depth < 4) { node = node.parentElement; depth += 1; }
            if (node === e) {
              points.push([x, y]);
              return;
            }
          }
        }
      });
      return points;
    });
    const scrolledUi = [];
    for (const [x, y] of uiPoints) {
      await page.mouse.move(x, y);
      await wait(1500);
      scrolledUi.push(...await page.evaluate(() => [...document.querySelectorAll('body *')]
        .filter((e) => e.childElementCount > 0 && e.scrollLeft > 0
          && getComputedStyle(e).overflowX !== 'auto' && getComputedStyle(e).overflowX !== 'scroll')
        .map((e) => `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}`)));
    }
    await page.mouse.move(2, 2);
    await page.setViewport({ width: 1600, height: 1000 });
    check(`resting on UI (${uiPoints.length} places) scrolls no UI, only text`, uiPoints.length > 0
      && !scrolledUi.length, scrolledUi);
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await hover('cut');
    await wait(1500);
    check('with reduced motion, nothing scrolls', (await state('cut')).left === 0);
    await page.emulateMediaFeatures([]);
  },

  /** Select inputs: the current value is marked, arrows move, Enter picks, Escape cancels */
  async select(page) {
    await click(page, '.group_pool .uikit_cue_container:not(.master) .uikit_chase_title');
    const read = () => page.evaluate(() => {
      const box = [...document.querySelectorAll('.chase_modifier .uikit_select')]
        .find((el) => el.querySelector('.label')?.textContent.trim().startsWith('Quantize'));
      const view = document.querySelector('#app').__vue_app__.config.globalProperties.$view;
      const lists = [...document.querySelectorAll('.uikit_select_option_list')]
        .filter((el) => el.style.display !== 'none');
      const list = lists[0];
      return {
        value: box?.querySelector('.uikit_select_textbox').textContent.trim(),
        model: view.chase?.quantize,
        open: !!list,
        current: list?.querySelector('.current')?.textContent.trim() ?? null,
        marked: list?.querySelector('.marked')?.textContent.trim() ?? null,
      };
    });
    const options = ['None', '1/8', '1/4', '1/2', '1/1'];
    const start = await read();
    check('the chase panel shows its Quantize select', options.includes(start.value), start);
    await click(page, '.chase_modifier .uikit_select_textbox_wrapper', start.value);
    const opened = await read();
    check('opening the list marks the current value', opened.open && opened.current === start.value
      && opened.marked === start.value, opened);
    const currentBg = await page.evaluate(() => {
      const el = [...document.querySelectorAll('.uikit_select_option_list')]
        .find((l) => l.style.display !== 'none')?.querySelector('.current');
      const css = el && getComputedStyle(el);
      return css && { bg: css.backgroundColor, shadow: css.boxShadow };
    });
    const accent = await page.evaluate(() => {
      const swatch = document.createElement('div');
      swatch.style.background = 'var(--accent-blue)';
      document.body.appendChild(swatch);
      const bg = getComputedStyle(swatch).backgroundColor;
      swatch.remove();
      return bg;
    });
    check('the current value has a full accent background, like a selected row', currentBg
      && currentBg.bg === accent && currentBg.shadow === 'none', { currentBg, accent });
    await press(page, 'Escape');
    const escaped = await read();
    check('Escape closes the list and keeps the value', !escaped.open && escaped.value === start.value, escaped);
    await press(page, 'ArrowDown');
    const reopened = await read();
    await press(page, 'ArrowDown');
    await press(page, 'ArrowDown');
    const moved = await read();
    await press(page, 'Enter');
    const picked = await read();
    const expected = options[(options.indexOf(start.value) + 2) % options.length];
    check('Down opens the list, Down Down moves the mark, Enter picks it', reopened.open
      && moved.marked === expected && !picked.open && picked.value === expected
      && picked.model === options.indexOf(expected), {
      reopened, moved, picked, expected,
    });
    await press(page, 'n');
    await press(page, 'Enter');
    const typed = await read();
    check('typing a letter marks the option starting with it', typed.value === 'None' && typed.model === 0, typed);
  },

  /** The modifier strip and the group pool's groups resize from anywhere along their border */
  async resize(page) {
    const size = (sel, dim) => page.evaluate((s, d) => Math.round(document.querySelector(s)
      .getBoundingClientRect()[d]), sel, dim);
    const drag = async (axis, frac, delta) => {
      const r = await page.evaluate((a) => {
        const b = document.querySelector(a).getBoundingClientRect();
        return {
          x: b.x, y: b.y, w: b.width, h: b.height,
        };
      }, axis);
      const vertical = axis.endsWith('.y');
      const x = vertical ? r.x + r.w * frac : r.x;
      const y = vertical ? r.y : r.y + r.h * frac;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(vertical ? x : x + delta, vertical ? y + delta : y, { steps: 6 });
      await page.mouse.up();
      await wait(SETTLE_MS);
    };
    const top = await size('.top_fragments', 'height');
    await drag('.uikit_resize_handle.y', 0.9, -60);
    check(
      'dragging the strip\'s border near its end makes the strip 60 px taller',
      Math.abs(top - 60 - await size('.top_fragments', 'height')) <= 2,
    );
    const groups = await size('.group_pool_groups', 'width');
    await drag('.groups_resize', 0.5, 50);
    check(
      'dragging the groups\' border makes them 50 px wider',
      Math.abs(groups + 50 - await size('.group_pool_groups', 'width')) <= 2,
    );
    // mid-drag, over another element, the cursor stays a resize cursor
    const mid = await page.evaluate(() => {
      const b = document.querySelector('.groups_resize').getBoundingClientRect();
      return { x: b.x, y: b.y + b.height / 2 };
    });
    await page.mouse.move(mid.x, mid.y);
    await page.mouse.down();
    await page.mouse.move(mid.x - 120, mid.y, { steps: 4 });
    const cursor = await page.evaluate(({ x, y }) => getComputedStyle(document
      .elementFromPoint(x, y)).cursor, { x: mid.x - 120, y: mid.y });
    await page.mouse.up();
    await wait(SETTLE_MS);
    const after = await page.evaluate(() => getComputedStyle(document.body).cursor);
    check('the cursor stays col-resize while dragging, then comes back', cursor === 'col-resize'
      && after !== 'col-resize', { cursor, after });
    await drag('.groups_resize', 0.2, -3000);
    check('the groups stop at their minimum width', (await size('.group_pool_groups', 'width')) === 240);
    // the patch bay widens up to twice its width; the groups' limit leaves room for it
    await drag('.patch_bay_resize', 0.5, 120);
    check('dragging the patch bay\'s border makes it 120 px wider', (await size('.patch_bay', 'width')) === 320);
    await drag('.patch_bay_resize', 0.5, 2000);
    check('the patch bay stops at twice its width (400 px)', (await size('.patch_bay', 'width')) === 400);
    await drag('.groups_resize', 0.5, 3000);
    const vw = await page.evaluate(() => window.innerWidth);
    check(
      'the groups\' maximum shrinks by what the patch bay grew',
      (await size('.group_pool_groups', 'width')) === vw - 720 - 400,
    );
  },

  /** Modifier widgets: fixed universe ID, fixture pool width, effect fields, fade play dot */
  async widgets(page) {
    const d = await demo(page);
    const visibleEl = (sel) => `[...document.querySelectorAll('${sel}')].find((e) => e.offsetParent)`;
    // Universe ID: disabled, typing changes nothing
    await openUniverse(page, d.universes[0].id);
    const idField = await page.evaluateHandle(() => [
      ...document.querySelectorAll('.universe_settings_wrapper .uikit_num_input'),
    ].find((e) => e.offsetParent && e.querySelector('.label')?.textContent.trim() === 'ID'));
    const input = await idField.asElement()?.$('input');
    const disabled = input ? await input.evaluate((e) => e.disabled) : null;
    if (input) {
      await input.click({ clickCount: 3 }).catch(() => {});
      await page.keyboard.type('7');
      await page.keyboard.press('Enter');
      await wait(SETTLE_MS);
    }
    const ids = await page.evaluate(() => window.__check.show.universePool.universes
      .map((u) => u.id));
    const shown = input ? await input.evaluate((e) => e.value) : null;
    const unchanged = same(ids, d.universes.map((u) => u.id))
      && shown === String(d.universes[0].id);
    check('the universe ID field is disabled and typing leaves it unchanged', disabled === true
      && unchanged, { disabled, ids, shown });

    // Fixture pool: as wide as its rows, between 250 and 400 px
    const pool = () => page.evaluate((js) => {
      const w = eval(js); // eslint-disable-line no-eval
      const rows = [...w.querySelectorAll('.uikit_list_item')];
      const cut = rows.filter((r) => [...r.querySelectorAll('h4')]
        .some((t) => t.scrollWidth > t.clientWidth + 1)).map((r) => r.querySelector('h4').textContent.trim());
      const more = rows.some((r) => [...r.querySelectorAll('.uikit_list_item_more')]
        .some((t) => t.scrollWidth > t.clientWidth + 1));
      return { width: Math.round(w.getBoundingClientRect().width), cut, more };
    }, visibleEl('.modifier_widget_fixture_pool'));
    const fitted = await pool();
    check('the fixture pool fits the demo rows whole (250 to 400 px)', fitted.width >= 250
      && fitted.width <= 400 && !fitted.cut.length, fitted);
    const long = 'A fixture with a name long enough to need more than four hundred pixels';
    const original = await page.evaluate((n) => {
      const f = window.__check.show.universePool.universes[0].fixturePool.fixtures[0];
      const { name } = f;
      f.name = n;
      return name;
    }, long);
    await wait(SETTLE_MS * 2);
    const wide = await pool();
    check(
      'a long name widens the pool to 400 px, then its name is cut, not its address',
      wide.width === 400 && wide.cut.length === 1 && !wide.more,
      wide,
    );
    await page.evaluate((n) => {
      window.__check.show.universePool.universes[0].fixturePool.fixtures[0].name = n;
    }, original);

    // Effect tool: every field whole and clear of the canvas, with or without PWM's Width
    const effectGroup = d.groups.find((g) => g.cues.some((c) => c.type === 1));
    if (effectGroup) {
      await openGroup(page, effectGroup.name);
      await selectCueTile(page, effectGroup.cues.find((c) => c.type === 1));
      const fields = () => page.evaluate(() => {
        const w = [...document.querySelectorAll('.widget_wave')].find((e) => e.offsetParent);
        if (!w) return null;
        const canvas = w.querySelector('.widget_wave_modifier').getBoundingClientRect();
        const all = [...w.querySelectorAll('.uikit_num_input, .uikit_select')];
        const right = Math.max(...all.map((e) => e.getBoundingClientRect().right));
        const cut = all.map((e) => e.querySelector('.label'))
          .filter((l) => l && l.scrollWidth > l.clientWidth + 1)
          .map((l) => l.textContent.trim());
        return { gap: Math.round(canvas.left - right), cut, count: all.length };
      });
      const plain = await fields();
      // the channel the effect tool shows (dev build: components are reachable from their root)
      const wave = await page.evaluate(() => {
        const w = [...document.querySelectorAll('.widget_wave')].find((e) => e.offsetParent);
        let comp = w?.__vueParentComponent;
        while (comp && !comp.props?.channel) comp = comp.parent;
        const ch = comp?.props.channel;
        if (!ch?.waveOptions) return null;
        const before = ch.waveform;
        ch.waveform = ch.waveOptions.findIndex((o) => /pwm/i.test(o));
        window.__checkWave = { ch, before };
        return before;
      });
      await wait(SETTLE_MS);
      const pwm = await fields();
      check(
        'effect tool fields end at least 8 px before the canvas, labels whole (with PWM too)',
        plain && pwm && plain.gap >= 8 && pwm.gap >= 8 && !plain.cut.length && !pwm.cut.length
        && pwm.count > plain.count,
        { plain, pwm, wave },
      );
      await page.evaluate(() => {
        const { ch, before } = window.__checkWave || {};
        if (ch) ch.waveform = before;
      });
    } else check('the demo has an effect cue', false);

    // Fade editor: the play dot sits on the drawn curve, and at its end once done
    const sceneGroup = d.groups.find((g) => g.cues.some((c) => c.type === 0));
    const scene = sceneGroup.cues.find((c) => c.type === 0);
    await openGroup(page, sceneGroup.name);
    await selectCueTile(page, scene);
    const onCurve = () => page.evaluate(() => {
      const w = [...document.querySelectorAll('.widget_curve')].find((e) => e.offsetParent);
      const canvas = w.querySelector('canvas');
      const dot = w.querySelector('.widget_curve_picker');
      const c = canvas.getBoundingClientRect();
      const r = dot.getBoundingClientRect();
      const cx = ((r.left + r.width / 2) - c.left) * (canvas.width / c.width);
      const cy = ((r.top + r.height / 2) - c.top) * (canvas.height / c.height);
      const ctx = canvas.getContext('2d');
      const px = ctx.getImageData(Math.round(cx) - 3, Math.round(cy) - 3, 7, 7).data;
      let hit = false;
      for (let i = 3; i < px.length; i += 4) if (px[i] > 0) hit = true;
      return {
        hit, x: Math.round(cx), y: Math.round(cy), w: canvas.width, h: canvas.height,
      };
    });
    const bar = await page.evaluate((id) => {
      const group = window.__check.show.groupPool.groups
        .find((g) => g.cuePool.cues.some((c) => c.id === id));
      const cue = group.cuePool.cues.find((c) => c.id === id);
      cue.fadeIn.type = 3; // EASE_IN
      cue.duration = 1;
      if (cue.animationId != null) cue.cue(false);
      cue.cue(true);
      return cue.fadeIn.durationMS;
    }, scene.id);
    const playScene = (on, type) => page.evaluate((id, state, t) => {
      const cue = window.__check.show.groupPool.groups.flatMap((g) => g.cuePool.cues)
        .find((c) => c.id === id);
      if (t != null) cue.fadeIn.type = t;
      if (state !== (cue.animationId != null)) cue.cue(state);
    }, scene.id, on, type);
    await wait(bar * 0.45);
    const mid = await onCurve();
    check('the fade dot is on the drawn curve mid-fade', mid.hit && mid.x > 5 && mid.x < mid.w - 5, mid);
    // stopped halfway, then the curve changes: the dot moves onto the new curve
    await playScene(false, 4); // EASE_OUT
    await wait(SETTLE_MS * 2);
    const edited = await onCurve();
    check('after a curve edit, the fade dot is on the new curve', edited.hit, edited);
    await playScene(true, null);
    await wait(bar + 600);
    const end = await onCurve();
    // the end level (1) sits below the canvas top: the canvas shows -0.25 to 1.25
    const endY = end.h * (0.25 / 1.5);
    check('the fade dot stays at the curve\'s end once done', end.x >= end.w - 3
      && Math.abs(end.y - endY) <= 3, { ...end, endY });
  },

  /** Fade presets: the picker, playback as drawn, overshoot clamped */
  async curves(page) {
    const d = await demo(page);
    const group = d.groups.find((g) => g.cues.some((c) => c.type === 0));
    const scene = group.cues.find((c) => c.type === 0);
    await openGroup(page, group.name);
    await selectCueTile(page, scene);
    const fadeOf = () => page.evaluate((id) => {
      const cue = window.__check.show.groupPool.groups.flatMap((g) => g.cuePool.cues)
        .find((c) => c.id === id);
      return {
        type: cue.fadeIn.type,
        name: cue.fadeIn.presetNames[cue.fadeIn.type],
        points: cue.fadeIn.controlPoints.map((p) => [p.x, p.y]),
      };
    }, scene.id);
    await page.evaluate(() => window.__check.show.refreshSaveState());

    // The picker: a standard select of named presets, each with a picture of its curve
    await click(page, '.scene_fade_in .widget_curve_type .uikit_select_textbox_wrapper');
    const options = await page.evaluate(() => [...document.querySelectorAll(
      '.uikit_select_option_list .uikit_select_option',
    )].map((o) => ({ name: o.textContent.trim(), curve: !!o.querySelector('svg path') })));
    await click(page, '.uikit_select_option_list .uikit_select_option', 'Expo out');
    const picked = await fadeOf();
    const box = await page.evaluate(() => {
      const t = document.querySelector('.scene_fade_in .widget_curve_type .uikit_select_textbox');
      return { text: t?.textContent.trim(), curve: !!t?.querySelector('svg path') };
    });
    const unsaved = await page.evaluate(() => {
      window.__check.show.refreshSaveState();
      return !window.__check.show.isSaved;
    });
    check(
      'the fade type select lists 30 named presets with their curve; picking Expo out sets its points',
      options.length === 30 && options.every((o) => o.curve) && options[0].name === 'Custom'
        && options.some((o) => o.name === 'Back in-out') && picked.name === 'Expo out'
        && same(picked.points, [[0.16, 1], [0.3, 1]]) && box.text === 'Expo out' && box.curve
        && unsaved,
      {
        count: options.length, picked, box, unsaved,
      },
    );

    // Playback follows the drawn curve: Ease in at half time plays its value at time 0.5
    const played = await page.evaluate(async (id, modules) => {
      const Claims = (await window.__check.module(modules.claims)).default;
      const cue = window.__check.show.groupPool.groups.flatMap((g) => g.cuePool.cues)
        .find((c) => c.id === id);
      if (cue.animationId != null) cue.cue(false);
      cue.relative = false;
      const fv = cue.fixtureValues.find((v) => v.channels.some((c) => c.active && !c.isFine));
      const channel = fv.channels.find((c) => c.active && !c.isFine);
      const target = 200;
      channel.value = target;
      // Faded in from what the fixture shows: 0 here
      fv.fixture.getQuickAccessor(channel).value = 0;
      const token = Claims.take(cue);
      const read = () => fv.fixture.getQuickAccessor(channel).value.DMX;
      const at = (type, fraction) => {
        cue.fadeIn.type = type;
        // The scene's own fade-in at that fraction of its time
        cue.fadeIn.duration = 1;
        cue.fadeStart = 0;
        cue.fadeX0 = 0;
        cue.computeFadeFactor(fraction * cue.fadeInMS);
        // Played under a claim, then merged (the merge blends by the fade)
        cue.play(token, 0);
        Claims.settle();
        return read();
      };
      // A play starts at factor 0, from what the stage shows (0 here)
      at(1, 0);
      const easeIn = at(3, 0.5);
      const linear = at(1, 0.5);
      channel.value = 255;
      let max = 0;
      let raw = 0;
      for (let k = 0; k < 100; k += 1) {
        max = Math.max(max, at(28, k / 100));
        raw = Math.max(raw, cue.fadeIn.value);
      }
      Claims.release(token);
      return {
        easeIn, linear, max, raw, back: cue.fadeIn.presetNames[28],
      };
    }, scene.id, PAGE_MODULES);
    check(
      'an Ease in fade to 200 plays about 63 at half time (its curve), Linear 100',
      Math.abs(played.easeIn - 63) <= 2 && Math.round(played.linear) === 100,
      played,
    );
    check(
      `${played.back} overshoots its curve past 1 and the channel never exceeds 255`,
      played.back === 'Back out' && played.raw > 1.05 && played.max <= 255,
      played,
    );
  },

  /** Position Tool on several fixtures, the Arrange popup and its placement maths */
  async position(page) {
    const d = await demo(page);
    const u0 = d.universes[0];
    const [a, b] = u0.fixtures;
    const poses = (ids) => page.evaluate((list) => list.map((id) => {
      const f = window.__check.show.fixturePool.getFromId(id);
      return { ...f.position, rz: Math.round(f.rotation.z), invertPan: f.invertPan };
    }), ids);
    const field = (cls) => page.evaluate((c) => {
      const input = [...document.querySelectorAll(`.${c} input`)].find((e) => e.offsetParent);
      return input ? { value: input.value, placeholder: input.placeholder } : null;
    }, cls);

    await openUniverse(page, u0.id);
    await unfoldUniverse(page, u0.id);
    await clickRow(page, '.modifier_widget_fixture_pool', a);
    await clickRow(page, '.modifier_widget_fixture_pool', b, ['Meta']);
    await page.evaluate((ids) => {
      const { fixturePool } = window.__check.show;
      fixturePool.getFromId(ids[0]).setPose({ x: -2, y: 0, z: 4 }, { x: 180, y: 0, z: 30 });
      fixturePool.getFromId(ids[1]).setPose({ x: 2, y: 0, z: 4 }, { x: 180, y: 0, z: 30 });
    }, [a, b]);
    await wait(SETTLE_MS);
    const mixed = await field('position_tool_position_x');
    const sharedZ = await field('position_tool_position_z');
    const title = await page.evaluate(() => [...document.querySelectorAll('.position_tool .header h3, .position_tool .header')]
      .find((e) => e.offsetParent)?.textContent || '');
    check(
      'two fixtures selected: the Position Tool says so, X (they differ) shows --, Z (shared) shows 4',
      mixed?.value === '' && mixed?.placeholder === '--' && Number(sharedZ?.value) === 4
        && /Position Tool \(2\)/.test(title),
      { mixed, sharedZ, title },
    );

    // Typing sets the axis on both; the arrows nudge each from its own value
    const zInput = await page.evaluateHandle(() => [...document.querySelectorAll('.position_tool_position_z input')].find((e) => e.offsetParent));
    await zInput.asElement().click({ clickCount: 3 });
    await page.keyboard.type('6');
    await page.keyboard.press('Enter');
    await wait(SETTLE_MS);
    const typed = await poses([a, b]);
    await page.evaluate(() => [...document.querySelectorAll('.position_tool_position_x .uikit_num_input_button_section')]
      .find((e) => e.offsetParent).click());
    await wait(SETTLE_MS);
    const nudged = await poses([a, b]);
    check(
      'typing Z 6 sets both fixtures; the X arrow nudges each by 0.1 and keeps their spacing',
      typed.every((p) => p.z === 6) && typed[0].x === -2 && typed[1].x === 2
        && nudged[0].x === -1.9 && nudged[1].x === 2.1,
      { typed, nudged },
    );

    // Arrange: A opens it; Line X spacing 2 around 0 places four fixtures in pool order
    const four = u0.fixtures.slice(0, 4);
    await page.evaluate((ids) => document.querySelector('#app').__vue_app__.config.globalProperties.$view.selectFixtures(ids), four);
    await wait(SETTLE_MS);
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press('a');
    await wait(SETTLE_MS);
    const opened = (await probe(page, 'popups')).includes('Arrange');
    const arrange = (fn, ...args) => page.evaluate((src, list) => {
      let c = document.querySelector('.arrange_popup').__vueParentComponent;
      while (c && !c.proxy?.pickMode) c = c.parent;
      // eslint-disable-next-line no-new-func
      return new Function('p', 'args', src)(c.proxy, list);
    }, fn, args);
    const startPoses = await poses(four);
    // Typing a decimal value keeps every digit, applied on Enter (not after the first key)
    await arrange("p.pickMode([{ id: 'line' }]);");
    await wait(SETTLE_MS);
    const spacingInput = await page.$('.arrange_spacing input');
    await spacingInput.click({ clickCount: 3 });
    await page.keyboard.type('12.5');
    const whileTyping = await arrange('return p.settings.line.spacing;');
    await page.keyboard.press('Enter');
    await wait(SETTLE_MS);
    const typedSpacing = await arrange('return p.settings.line.spacing;');
    check(
      'Arrange fields take a typed decimal value whole, applied on Enter',
      whileTyping === 1 && typedSpacing === 12.5,
      { whileTyping, typedSpacing },
    );
    await arrange("p.set('axis', 'x'); p.set('spacing', 2); p.set('centre', 0);");
    await submitTopPopup(page);
    await wait(SETTLE_MS);
    const lined = await poses(four);
    check(
      'A opens Arrange; Line on X, spacing 2 around 0, OK: four fixtures at −3, −1, 1, 3 in pool order',
      opened && same(lined.map((p) => p.x), [-3, -1, 1, 3]),
      { opened, lined },
    );
    // Circle then Cancel: every fixture back as it was
    await page.keyboard.press('a');
    await wait(SETTLE_MS);
    await arrange("p.pickMode([{ id: 'circle' }]); p.set('radius', 3);");
    const moved = await poses(four);
    await page.keyboard.press('Escape');
    await wait(SETTLE_MS);
    const restored = await poses(four);
    const left = await popupsAfterClosing(page, 0);
    check(
      'Circle moves the fixtures live; Escape (Cancel) puts every one back',
      !same(moved, lined) && same(restored, lined) && left.length === 0,
      {
        moved, restored, lined, left, startPoses,
      },
    );

    // Apply keeps the arrangement and the popup open; it is greyed out until something changes
    await page.keyboard.press('a');
    await wait(SETTLE_MS);
    const applyOff = await page.$eval('.arrange_commit', (e) => e.classList.contains('disabled'));
    await arrange("p.pickMode([{ id: 'line' }]); p.set('axis', 'y'); p.set('spacing', 1);");
    await wait(SETTLE_MS);
    const applyOn = await page.$eval('.arrange_commit', (e) => !e.classList.contains('disabled'));
    await page.click('.arrange_commit');
    await wait(SETTLE_MS);
    const committed = await poses(four);
    await page.keyboard.press('Escape');
    await wait(SETTLE_MS);
    const afterCancel = await poses(four);
    await popupsAfterClosing(page, 0);
    check(
      'Arrange Apply: greyed out until a change, keeps the result; Cancel then comes back to it',
      applyOff && applyOn && same(afterCancel, committed) && !same(committed, lined),
      {
        applyOff, applyOn, committed, afterCancel,
      },
    );

    // Mount buttons: Floor stands every selected fixture up, keeping its turn
    await page.evaluate((ids) => ids.forEach((id) => window.__check.show.fixturePool.getFromId(id)
      .setPose({ x: 0, y: 0, z: 6 }, { x: 180, y: 0, z: 30 })), four);
    await wait(SETTLE_MS);
    const hungLit = await page.$eval('.position_tool_mount_hung', (e) => e.classList.contains('toggled'));
    await page.click('.position_tool_mount_floor');
    await wait(SETTLE_MS);
    const floored = await page.evaluate((ids) => ids.map((id) => {
      const r = window.__check.show.fixturePool.getFromId(id).rotation;
      return [Math.round(r.x), Math.round(r.y), Math.round(r.z)];
    }), four);
    const turn = await field('position_tool_turn');
    check(
      'mounts: Hung lights for hung fixtures; Floor stands them up and keeps their turn (30°)',
      hungLit && floored.every((r) => same(r, [0, 0, 30])) && Number(turn?.value) === 30,
      { hungLit, floored, turn },
    );

    // Stage map: dragging a dot moves the whole selection, snapped to 0.25 m
    await page.evaluate((ids) => ids.forEach((id, i) => window.__check.show.fixturePool
      .getFromId(id).setPose({ x: i - 1.5, y: 0, z: 6 }, { x: 180, y: 0, z: 0 })), four);
    await wait(SETTLE_MS);
    const dot = await page.$(`.stage_map_fixture[data-fixture="${four[0]}"] circle`);
    const box = await dot.boundingBox();
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 20, cy - 20, { steps: 4 });
    await page.mouse.move(cx + 37, cy - 41, { steps: 4 });
    await page.mouse.up();
    await wait(SETTLE_MS);
    const dragged = await poses(four);
    const dx = dragged[0].x - -1.5;
    const dy = dragged[0].y;
    const onGrid = (v) => Math.abs(v * 4 - Math.round(v * 4)) < 1e-6;
    check(
      'stage map: dragging a dot moves every selected fixture by the same step, on a 0.25 m grid',
      dx > 0 && dy > 0 && onGrid(dragged[0].x) && onGrid(dragged[0].y)
        && dragged.every((p, i) => Math.abs(p.x - (i - 1.5 + dx)) < 1e-6
          && Math.abs(p.y - dy) < 1e-6 && p.z === 6),
      { dragged },
    );

    // The placement maths behind each mode
    const maths = await page.evaluate(async (modules) => {
      const P = await import(modules.placement);
      const pose = (x, y = 0, z = 0, rz = 0) => ({
        position: { x, y, z }, rotation: { x: 0, y: 0, z: rz },
      });
      const xy = (list) => list.map((p) => [p.position.x, p.position.y]);
      const xs = (list) => list.map((p) => p.position.x);
      return {
        grid: P.grid([pose(0), pose(0), pose(0), pose(0)], { columns: 2, spacingX: 2, spacingY: 2 })
          .map((p) => [p.position.x, p.position.y]),
        circle: xy(P.circle([pose(0), pose(0), pose(0), pose(0)], { radius: 1 })),
        arc: xy(P.arc([pose(0), pose(0), pose(0)], { radius: 1, start: 0, end: 180 })),
        align: xs(P.align([pose(0), pose(2), pose(6)], { axis: 'x', to: 'max' })),
        distribute: xs(P.distribute([pose(0), pose(5), pose(1), pose(9)], { axis: 'x' })),
        fan: P.fan([pose(0), pose(0), pose(0)], { axis: 'z', angle: 20 }).map((p) => p.rotation.z),
        down: P.aimRotation({ x: 0, y: 0, z: 4 }, { x: 0, y: 0, z: 0 }),
        up: P.aimRotation({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 4 }),
        side: P.aimRotation({ x: 0, y: 0, z: 0 }, { x: 4, y: 0, z: 0 }),
        mount: P.mountOf(P.mountRotation('back', -45, 10)),
      };
    }, PAGE_MODULES);
    check(
      'placement maths: grid, circle, arc, align, distribute, fan, aim and mounts give the expected poses',
      same(maths.grid, [[-1, 1], [1, 1], [-1, -1], [1, -1]])
        && same(maths.circle, [[1, 0], [0, 1], [-1, 0], [0, -1]])
        && same(maths.arc, [[1, 0], [0, 1], [-1, 0]])
        && same(maths.align, [6, 6, 6])
        && same(maths.distribute, [0, 6, 3, 9])
        && same(maths.fan, [-20, 0, 20])
        && same(maths.down, { x: 180, y: 0, z: 0 }) && same(maths.up, { x: 0, y: 0, z: 0 })
        && same(maths.side, { x: 0, y: 90, z: 0 })
        && same(maths.mount, {
          mount: 'back', turn: -45, tilt: 10, exact: true,
        }),
      maths,
    );
  },

  /** Pan/Tilt and Colour scopes: views, drags, keys, fields, shapes, presets and the editor */
  async scopes(page) {
    const d = await demo(page);
    // A Position effect (Pan and Tilt waves), a Colour effect and an Intensity effect (Dimmer)
    const found = await page.evaluate(() => {
      const types = (cue) => (cue.channels || []).map((c) => c.type);
      for (const group of window.__check.show.groupPool.groups) {
        const effects = group.cuePool.cues.filter((c) => c.type === 1);
        const both = effects.find((c) => ['Pan', 'Tilt'].every((t) => types(c).includes(t)));
        const colour = effects.find((c) => !types(c).includes('Pan') && types(c).includes('Red'));
        const dimmer = effects.find((c) => types(c).includes('Dimmer'));
        if (both && colour && dimmer) {
          return {
            group: group.id, both: both.id, colour: colour.id, dimmer: dimmer.id,
          };
        }
      }
      return null;
    });
    if (!found) {
      check('the demo has a Position effect, a Colour effect and an Intensity effect', false, found);
      return;
    }
    const group = d.groups.find((g) => g.id === found.group);
    const waves = (id = found.both) => page.evaluate((gid, cid) => {
      const { cues } = window.__check.show.groupPool.getFromId(gid).cuePool;
      const cue = cues.find((c) => c.id === cid);
      return Object.fromEntries(cue.channels.map((c) => [c.type, {
        min: c.min,
        max: c.max,
        phase: c.phase,
        start: c.fixturePhaseStart,
        stop: c.fixturePhaseStop,
        frequency: c.frequency,
        waveform: c.waveform,
        width: c.width,
        direction: c.direction,
      }]));
    }, found.group, id);
    // A known ellipse: pan 92-164, tilt 104-152, one cycle, the fixtures spread over it
    await page.evaluate((gid, cid) => {
      const { cues } = window.__check.show.groupPool.getFromId(gid).cuePool;
      const cue = cues.find((c) => c.id === cid);
      const set = (type, fields) => Object.assign(
        cue.channels.find((c) => c.type === type),
        fields,
      );
      const wave = {
        waveform: 0, frequency: 1, direction: 0, fixturePhaseStart: 0, fixturePhaseStop: 360,
      };
      set('Pan', {
        ...wave, min: 92, max: 164, phase: 0,
      });
      set('Tilt', {
        ...wave, min: 104, max: 152, phase: 90,
      });
    }, found.group, found.both);
    const shown = () => page.evaluate(() => {
      const all = (sel) => [...document.querySelectorAll(sel)]
        .filter((e) => e.getClientRects().length);
      return {
        pantilt: all('.pantilt_scope').length,
        paths: all('.pantilt_scope_path').length,
        dots: all('.pantilt_scope_dot').map((g) => g.textContent.trim()),
        labels: all('.pantilt_scope_label').length,
        queue: all('.pantilt_scope_queue').length,
        colour: all('.colour_scope').length,
      };
    });
    // The strip scrolls sideways: bring a scope into view before pointing at it
    const reveal = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)]
      .find((e) => e.getClientRects().length)
      .scrollIntoView({ block: 'nearest', inline: 'nearest' }), sel);
    const pickFrom = async (select, option) => {
      await click(page, `${select} .uikit_select_textbox_wrapper`);
      await click(page, '.uikit_select_option_list .uikit_select_option', option);
    };
    const typeIn = async (sel, text) => {
      const input = await page.evaluateHandle((s) => [...document.querySelectorAll(`${s} input`)]
        .find((e) => e.getClientRects().length), sel);
      await input.asElement().click({ clickCount: 3 });
      await page.keyboard.type(text);
      await page.keyboard.press('Enter');
      await wait(SETTLE_MS);
    };

    // A modulated channel picked in the list shows its scope
    const selectChannel = async (type) => {
      await click(page, '.modifier_widget_effect_channels .uikit_list_item', new RegExp(`^${type}`));
      await wait(300);
    };
    await openGroup(page, group.name);
    await selectCueTile(page, found.both);
    await wait(300);
    await selectChannel('Pan');
    const both = await shown();
    const count = group.fixtures.length;
    check(
      'Pan selected: the Pan/Tilt Scope alone, one shared path with its queue, N dots, only the first numbered, no values in the plot',
      both.pantilt === 1 && both.colour === 0 && both.paths === 1 && both.queue === 1
        && both.labels === 0 && both.dots.length === count && both.dots[0] === '1'
        && both.dots.slice(1).every((text) => text === ''),
      both,
    );
    await selectCueTile(page, found.colour);
    await wait(300);
    await selectChannel('Red');
    const red = await shown();
    await selectCueTile(page, found.dimmer);
    await wait(300);
    await selectChannel('Dimmer');
    const dimmer = await shown();
    await selectCueTile(page, found.both);
    await wait(300);
    check(
      'Red selected (a Colour effect): the Colour Scope alone; Dimmer selected (an Intensity effect): no scope',
      red.colour === 1 && red.pantilt === 0 && dimmer.colour === 0 && dimmer.pantilt === 0,
      { red, dimmer },
    );
    // The scope comes before the Effect Tool
    await selectChannel('Pan');
    const order = await page.evaluate(() => {
      const panel = [...document.querySelectorAll('.pantilt_scope')].find((e) => e.offsetParent)
        ?.parentElement;
      const kids = panel ? [...panel.children] : [];
      const at = (cls) => kids.findIndex((k) => k.classList.contains(cls));
      return { pantilt: at('pantilt_scope'), wave: at('widget_wave') };
    });
    check('the scope comes before the Effect Tool', order.pantilt >= 0 && order.pantilt < order.wave, order);

    await selectCueTile(page, found.colour);
    await wait(300);
    await selectChannel('Red');
    const colourOnly = await shown();
    check('a colour-only effect shows the Colour Scope and no Pan/Tilt Scope', colourOnly.pantilt === 0 && colourOnly.colour === 1, colourOnly);
    await selectCueTile(page, found.both);
    await wait(300);
    await selectChannel('Pan');

    // Circle in degrees: as many degrees across as up, from the fixture's own ranges
    const ranges = await page.evaluate(async (gid, cid, modules) => {
      const { rangesOf } = await import(modules.scope);
      const { cues } = window.__check.show.groupPool.getFromId(gid).cuePool;
      const cue = cues.find((c) => c.id === cid);
      return rangesOf(cue.channels.find((c) => c.type === 'Pan').fixtures.map((f) => f.handle));
    }, found.group, found.both, PAGE_MODULES);
    await reveal('.pantilt_scope');
    await pickFrom('.pantilt_scope_shape', 'Circle');
    const circle = await waves();
    const degrees = (w, range) => ((w.max - w.min) * range) / 255;
    check(
      'Circle is round in degrees: the pan and tilt spans cover the same angle (fixture ranges)',
      Math.abs(degrees(circle.Pan, ranges.pan) - degrees(circle.Tilt, ranges.tilt)) < 3,
      { ranges, pan: degrees(circle.Pan, ranges.pan), tilt: degrees(circle.Tilt, ranges.tilt) },
    );
    // Shapes are absolute: Line, then Circle, gives Circle alone
    await pickFrom('.pantilt_scope_shape', 'Line horizontal');
    await pickFrom('.pantilt_scope_shape', 'Pretzel');
    await pickFrom('.pantilt_scope_shape', 'Circle');
    const again = await waves();
    // The selects show what the waves are: Circle, then Custom once the tilt phase moves
    const selectText = (sel) => page.evaluate((q) => [...document.querySelectorAll(`${q} .uikit_select_textbox`)]
      .find((e) => e.offsetParent)?.textContent.trim(), sel);
    const shapeShown = await selectText('.pantilt_scope_shape');
    await page.evaluate((gid, cid) => {
      const { cues } = window.__check.show.groupPool.getFromId(gid).cuePool;
      const tilt = cues.find((c) => c.id === cid).channels.find((c) => c.type === 'Tilt');
      tilt.phase = 45;
    }, found.group, found.both);
    await wait(SETTLE_MS);
    const customShown = await selectText('.pantilt_scope_shape');
    await pickFrom('.pantilt_scope_shape', 'Circle');
    // The form keeps a fixed width on the left, the field is on its right
    const layout = await page.evaluate(() => {
      const scope = [...document.querySelectorAll('.pantilt_scope')].find((e) => e.offsetParent);
      const form = scope.querySelector('.pantilt_scope_controls').getBoundingClientRect();
      const field = scope.querySelector('.pantilt_scope_field').getBoundingClientRect();
      return {
        form: Math.round(form.width),
        left: field.right <= form.left + 1,
        square: Math.abs(field.width - field.height) <= 1,
      };
    });
    check(
      'Shape shows Circle, then Custom after a Tilt phase edit; a square graph sits left of the form (340 px)',
      shapeShown === 'Circle' && customShown === 'Custom' && layout.form === 340 && layout.left
        && layout.square,
      { shapeShown, customShown, layout },
    );
    check(
      'shapes leave no traces: Line, Pretzel, then Circle equals Circle alone',
      JSON.stringify([again.Pan, again.Tilt]) === JSON.stringify([circle.Pan, circle.Tilt]),
      { circle: [circle.Pan, circle.Tilt], again: [again.Pan, again.Tilt] },
    );

    // DMX view: moving the path snaps to the grid step; Shift moves by single steps
    await click(page, '.pantilt_scope_units');
    const geometry = () => page.evaluate(() => {
      const scope = [...document.querySelectorAll('.pantilt_scope')].find((e) => e.getClientRects().length);
      const svg = scope.querySelector('.pantilt_scope_svg');
      const box = scope.querySelector('.pantilt_scope_box').getBoundingClientRect();
      const field = scope.querySelector('.pantilt_scope_field').getBoundingClientRect();
      return {
        step: Number(svg.dataset.step),
        scale: field.width / svg.viewBox.baseVal.width,
        box: { x: box.x + box.width / 2, y: box.y + box.height / 2 },
        units: scope.querySelector('.pantilt_scope_field').dataset.units,
      };
    });
    const g = await geometry();
    const dragFromTo = async (from, to, shift) => {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      if (shift) await page.keyboard.down('Shift');
      await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 3 });
      await page.mouse.move(to.x, to.y, { steps: 3 });
      await page.mouse.up();
      if (shift) await page.keyboard.up('Shift');
      await wait(SETTLE_MS);
    };
    const before = await waves();
    await dragFromTo(g.box, { x: g.box.x + (g.step * 2 + g.step / 3) * g.scale, y: g.box.y });
    const moved = await waves();
    const g2 = await geometry();
    await dragFromTo(g2.box, { x: g2.box.x + 3 * g2.scale, y: g2.box.y }, true);
    const fine = await waves();
    check(
      'DMX view: dragging the path moves Pan Min and Max by grid steps (Shift: single steps); Tilt stays',
      g.units.toUpperCase() === 'DMX' && g.step > 0 && moved.Pan.min - before.Pan.min === g.step * 2
        && moved.Pan.max - before.Pan.max === g.step * 2 && fine.Pan.min - moved.Pan.min === 3
        && moved.Tilt.min === before.Tilt.min,
      {
        g, before: [before.Pan, before.Tilt], moved: [moved.Pan, moved.Tilt], fine: fine.Pan,
      },
    );
    // The top handle (outside the box) moves Tilt's high end only
    const handle = await page.evaluate(() => {
      const el = [...document.querySelectorAll('.pantilt_scope_handle_top')].find((e) => e.getClientRects().length);
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
    const g3 = await geometry();
    const down = fine.Tilt.max > 255 - g3.step * 2;
    await dragFromTo(handle, { x: handle.x, y: handle.y + (down ? 2 : -2) * g3.step * g3.scale });
    const resized = (await waves()).Tilt;
    check(
      'dragging the top handle moves the Tilt high end by grid steps and keeps its low end',
      resized.max === fine.Tilt.max + (down ? -2 : 2) * g3.step && resized.min === fine.Tilt.min,
      { before: fine.Tilt, resized, step: g3.step },
    );
    // Arrow keys with the field focused
    await page.evaluate(() => [...document.querySelectorAll('.pantilt_scope_field')]
      .find((e) => e.getClientRects().length).focus());
    const beforeKeys = await waves();
    await press(page, 'ArrowDown');
    await press(page, 'ArrowLeft', ['Shift']);
    const keyed = await waves();
    check(
      'arrow keys move the path: Down lowers Tilt by 1, Shift+Left lowers Pan by 10',
      keyed.Tilt.min === beforeKeys.Tilt.min - 1 && keyed.Pan.min === beforeKeys.Pan.min - 10
        && keyed.Pan.max === beforeKeys.Pan.max - 10,
      { before: [beforeKeys.Pan, beforeKeys.Tilt], keyed: [keyed.Pan, keyed.Tilt] },
    );
    // Fields (DMX view): Centre pan 128 then Size pan 40 gives 108-148; Speed 3 triples
    await typeIn('.pantilt_scope_centrePan', '128');
    await typeIn('.pantilt_scope_sizePan', '40');
    await typeIn('.pantilt_scope_speed', '3');
    const typed = await waves();
    check(
      'typing Centre pan 128, Size pan 40 and Speed 3 sets Pan to 108-148 and both Freq to 3',
      typed.Pan.min === 108 && typed.Pan.max === 148 && typed.Pan.frequency === 3
        && typed.Tilt.frequency === 3,
      [typed.Pan, typed.Tilt],
    );
    // Spread: Mirror
    await pickFrom('.pantilt_scope_spread', 'Mirror');
    const mirrored = await waves();
    const sym = await page.evaluate((gid, cid) => {
      const { cues } = window.__check.show.groupPool.getFromId(gid).cuePool;
      return cues.find((c) => c.id === cid).channels[0].directionOptions.indexOf('SYM');
    }, found.group, found.both);
    check(
      'Mirror sets both waves to SYM, Phase start 0 and stop 360',
      ['Pan', 'Tilt'].every((t) => mirrored[t].direction === sym && mirrored[t].start === 0 && mirrored[t].stop === 360),
      [mirrored.Pan, mirrored.Tilt],
    );
    // Mirror: the second half plays pan flipped (heads as mirror images); saved and read back
    const mirror = await page.evaluate((gid, cid) => {
      const { cues } = window.__check.show.groupPool.getFromId(gid).cuePool;
      const cue = cues.find((c) => c.id === cid);
      const pan = cue.channels.find((c) => c.type === 'Pan');
      const tilt = cue.channels.find((c) => c.type === 'Tilt');
      const active = (w) => w.fixtures.filter((f) => f.active);
      const n = active(pan).length;
      const pairs = [];
      [0.1, 0.37, 0.8].forEach((t) => {
        pan.update(t);
        tilt.update(t);
        const [p1, pN] = [active(pan)[0].value, active(pan)[n - 1].value];
        const [t1, tN] = [active(tilt)[0].value, active(tilt)[n - 1].value];
        pairs.push({ panSum: Math.round(p1 + pN), tiltSame: Math.abs(t1 - tN) < 0.5 });
      });
      const data = pan.showData;
      const Channel = pan.constructor;
      const back = new Channel(data, cue.fixtures, cue.duration);
      const older = new Channel({ ...data, mirror: undefined }, cue.fixtures, cue.duration);
      return {
        panMirror: pan.mirror,
        tiltMirror: tilt.mirror,
        sum: pan.min + pan.max,
        pairs,
        saved: data.mirror,
        loaded: back.mirror,
        older: older.mirror,
      };
    }, found.group, found.both);
    check(
      'Mirror mirrors Pan only: first and last heads\' pans add up to Min + Max, same tilt; saved, read back, off when missing',
      mirror.panMirror === true && mirror.tiltMirror === false
        && mirror.pairs.every((p) => Math.abs(p.panSum - mirror.sum) <= 1 && p.tiltSame)
        && mirror.saved === true && mirror.loaded === true && mirror.older === false,
      mirror,
    );
    // The Effect Tool's Mirror toggle switches it for the channel it shows
    const toolMirror = async () => page.evaluate((gid, cid) => {
      const { cues } = window.__check.show.groupPool.getFromId(gid).cuePool;
      return cues.find((c) => c.id === cid).channels.find((c) => c.type === 'Pan').mirror;
    }, found.group, found.both);
    await click(page, '.widget_wave .widget_wave_mirror', 'mirror');
    const toolOff = await toolMirror();
    await click(page, '.widget_wave .widget_wave_mirror', 'mirror');
    const toolOn = await toolMirror();
    check('the Effect Tool\'s Mirror toggle switches the channel\'s Mirror', toolOff === false && toolOn === true, { toolOff, toolOn });
    // Hovering the graph reads the pan/tilt under the pointer and the grid step; a dot can't be
    // dragged along the path (a press on it moves the shape, like the box)
    const centre = await page.evaluate(() => {
      const r = [...document.querySelectorAll('.pantilt_scope_field')]
        .find((e) => e.getClientRects().length).getBoundingClientRect();
      return { x: r.x + r.width * 0.9, y: r.y + r.height * 0.9 };
    });
    await page.mouse.move(centre.x, centre.y);
    await wait(SETTLE_MS);
    const hoverText = await page.evaluate(() => [...document.querySelectorAll('.pantilt_scope_readout')]
      .find((e) => e.offsetParent)?.textContent.trim());
    check(
      'hovering the graph reads the pan and tilt under the pointer and the grid step',
      /^Pan -?\d+°? · Tilt -?\d+°? · grid \d+°?$/.test(hoverText || ''),
      hoverText,
    );
    // A corner handle moves one end of each span: bottom-right, the pan high and tilt low ends
    const cornerBefore = await waves();
    const g4 = await geometry();
    const corner = await page.evaluate(() => {
      const r = [...document.querySelectorAll('.pantilt_scope_handle_bottomright')]
        .find((e) => e.getClientRects().length).getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
    const by = g4.step * g4.scale;
    await dragFromTo(corner, { x: corner.x + by, y: corner.y + by });
    const cornerAfter = await waves();
    const panHigh = Math.max(cornerBefore.Pan.min, cornerBefore.Pan.max);
    const tiltLow = Math.min(cornerBefore.Tilt.min, cornerBefore.Tilt.max);
    check(
      'dragging the bottom-right corner handle raises the Pan high end and lowers the Tilt low end',
      Math.max(cornerAfter.Pan.min, cornerAfter.Pan.max) === Math.min(255, panHigh + g4.step)
        && Math.min(cornerAfter.Tilt.min, cornerAfter.Tilt.max) === Math.max(0, tiltLow - g4.step)
        && Math.min(cornerAfter.Pan.min, cornerAfter.Pan.max)
          === Math.min(cornerBefore.Pan.min, cornerBefore.Pan.max),
      {
        before: [cornerBefore.Pan, cornerBefore.Tilt],
        after: [cornerAfter.Pan, cornerAfter.Tilt],
        step: g4.step,
      },
    );

    // The colour channels: on the Colour effect
    await selectCueTile(page, found.colour);
    await wait(300);
    await selectChannel('Red');
    // Colour strip: drags snap to 15°, fields, presets
    await reveal('.colour_scope');
    const strip = await page.evaluate(() => {
      const el = [...document.querySelectorAll('.colour_scope_canvas')].find((e) => e.offsetParent);
      const r = el.getBoundingClientRect();
      const { dataset } = el.parentElement;
      return {
        x: r.x,
        y: r.y,
        width: r.width,
        rows: Number(dataset.rows),
        block: Number(dataset.block),
        band: Number(dataset.band),
      };
    });
    const dragStrip = async (y, dx) => {
      const x = strip.x + strip.width / 3;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + dx, y, { steps: 4 });
      await page.mouse.up();
      await wait(SETTLE_MS);
    };
    const colourBefore = await waves(found.colour);
    const colourTypes = ['Red', 'Green', 'Blue'].filter((t) => colourBefore[t]);
    await dragStrip(strip.y + strip.band / 2, strip.width / 4 + 3);
    const shifted = await waves(found.colour);
    const expectPhase = (t) => {
      const phase = colourBefore[t].phase - 90 * colourBefore[t].frequency;
      return Math.round(((phase % 360) + 360) % 360) % 360;
    };
    check(
      'dragging the colour strip a quarter width right shifts every colour Phase by 90° per cycle (snapped)',
      colourTypes.every((t) => shifted[t].phase === expectPhase(t)),
      colourTypes.map((t) => [t, colourBefore[t].phase, shifted[t].phase, expectPhase(t)]),
    );
    // The last row: scroll the rows to the bottom first (they scroll when there are many)
    const lastRow = await page.evaluate(() => {
      const canvas = [...document.querySelectorAll('.colour_scope_canvas')].find((e) => e.offsetParent);
      const field = canvas.closest('.colour_scope_field');
      field.scrollTop = field.scrollHeight;
      const { dataset } = canvas.parentElement;
      const r = canvas.getBoundingClientRect();
      return r.y + (Number(dataset.rows) - 1) * Number(dataset.block) + Number(dataset.band) / 2;
    });
    await dragStrip(lastRow, strip.width / 8);
    await page.evaluate(() => {
      const canvas = [...document.querySelectorAll('.colour_scope_canvas')].find((e) => e.offsetParent);
      canvas.closest('.colour_scope_field').scrollTop = 0;
    });
    const spread = await waves(found.colour);
    check(
      'dragging the last row changes every colour wave\'s Phase stop',
      colourTypes.every((t) => spread[t].stop !== shifted[t].stop),
      colourTypes.map((t) => [t, shifted[t].stop, spread[t].stop]),
    );
    const colourWaves = await page.evaluate((gid, cid) => {
      const { cues } = window.__check.show.groupPool.getFromId(gid).cuePool;
      return cues.find((c) => c.id === cid).channels.map((c) => c.type)
        .filter((t) => ['Red', 'Green', 'Blue', 'Cyan', 'Magenta', 'Yellow', 'White', 'Amber'].includes(t));
    }, found.group, found.colour);
    // Preset and Spread share the first row half and half, nothing else on it
    const head = await page.evaluate(() => {
      const scope = [...document.querySelectorAll('.colour_scope')].find((e) => e.offsetParent);
      const row = scope.querySelector('.colour_scope_head').getBoundingClientRect();
      const width = (sel) => Math.round(scope.querySelector(sel).getBoundingClientRect().width);
      return {
        preset: width('.colour_scope_preset'),
        spread: width('.colour_scope_spread'),
        row: Math.round(row.width),
        buttons: scope.querySelectorAll('.colour_scope_head .uikit_button').length,
      };
    });
    check(
      'Preset and Spread share the first row of the Colour Scope\'s form half and half',
      Math.abs(head.preset - head.spread) <= 1 && head.buttons === 0
        && head.preset + head.spread >= head.row - 12,
      head,
    );
    // Fields: Phase stop 0 on every colour wave
    await typeIn('.colour_scope_fixturePhaseStop', '0');
    const stopped = await waves(found.colour);
    check('typing Phase stop 0 sets it on every colour wave', colourWaves.every((t) => stopped[t].stop === 0), colourWaves.map((t) => stopped[t].stop));
    // A preset that adds a channel: it shows in Modulated Channels at once
    await page.evaluate((gid, cid) => {
      const { cues } = window.__check.show.groupPool.getFromId(gid).cuePool;
      const cue = cues.find((c) => c.id === cid);
      const blue = cue.channels.find((c) => c.type === 'Blue');
      if (blue) cue.deleteChannel(blue);
    }, found.group, found.colour);
    await wait(SETTLE_MS);
    const channelNames = () => page.evaluate(() => [...document.querySelectorAll(
      '.modifier_widget_effect_channels .uikit_list_item',
    )].filter((e) => e.offsetParent).map((e) => e.textContent.trim()));
    const withoutBlue = await channelNames();
    await pickFrom('.colour_scope_preset', 'Rainbow');
    const withBlue = await channelNames();
    const colourInputs = () => page.evaluate(() => [...document.querySelectorAll(
      '.colour_scope_colour input[type="color"]',
    )].filter((e) => e.offsetParent).map((e) => e.value));
    const rainbowInputs = await colourInputs();
    check(
      'Rainbow adds the missing Blue wave, shown at once in Modulated Channels; A and B read black and white',
      !withoutBlue.some((n) => /Blue/.test(n)) && withBlue.some((n) => /Blue/.test(n))
        && rainbowInputs.join() === '#000000,#ffffff',
      { withoutBlue, withBlue, rainbowInputs },
    );
    // Generic: Colour B on the rainbow sets every channel's Max, the hue offsets stay
    const setColourInput = (end, hex) => page.evaluate((e, h) => {
      const input = [...document.querySelectorAll(`.colour_scope_colour_${e} input[type="color"]`)]
        .find((el) => el.offsetParent);
      input.value = h;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }, end, hex);
    const rainbow = await waves(found.colour);
    await setColourInput('b', '#ff8000');
    await wait(SETTLE_MS);
    const warm = await waves(found.colour);
    check(
      'Colour B #ff8000 on Rainbow sets the Max of red, green, blue to 255, 128, 0 and keeps their phases',
      warm.Red.max === 255 && warm.Green.max === 128 && warm.Blue.max === 0
        && ['Red', 'Green', 'Blue'].every((t) => warm[t].phase === rainbow[t].phase),
      { warm: [warm.Red, warm.Green, warm.Blue] },
    );
    // The colour field takes a typed hex code
    const hexBox = await page.evaluateHandle(() => [...document.querySelectorAll(
      '.colour_scope_colour_a .uikit_color_input_textbox',
    )].find((e) => e.offsetParent));
    await hexBox.asElement().click({ clickCount: 3 });
    await page.keyboard.type('20c0ff');
    await page.keyboard.press('Enter');
    await wait(SETTLE_MS);
    const typedA = await waves(found.colour);
    const shownA = await colourInputs();
    check(
      'typing 20c0ff in Colour A sets every channel\'s Min (32, 192, 255) and the field shows it',
      typedA.Red.min === 32 && typedA.Green.min === 192 && typedA.Blue.min === 255
        && shownA[0] === '#20c0ff',
      { red: typedA.Red, shownA },
    );
    // Add Modulated Channel: the Colour effect's channels (colour, and of no family) with icons, in
    // use marked; OK adds and selects
    await click(page, '.modifier_widget_effect_channels .uikit_button', 'add');
    const offered = await page.evaluate(() => {
      const popup = [...document.querySelectorAll('.popup_fx_channels')].find((e) => e.offsetParent);
      return [...popup.querySelectorAll('.uikit_list_item')].map((e) => ({
        name: e.querySelector('h4')?.textContent.trim() || e.textContent.trim(),
        icon: !!e.querySelector('.uikit_list_item_icon'),
        inUse: /in use/.test(e.textContent),
      }));
    });
    const fresh = offered.find((o) => !o.inUse);
    if (fresh) {
      await click(page, '.popup_fx_channels .uikit_list_item', new RegExp(`^${fresh.name}`));
      await submitTopPopup(page);
    }
    const afterAdd = await page.evaluate((gid, cid) => {
      const { cues } = window.__check.show.groupPool.getFromId(gid).cuePool;
      const types = cues.find((c) => c.id === cid).channels.map((c) => c.type);
      const sel = [...document.querySelectorAll('.modifier_widget_effect_channels .uikit_list_item.selected')]
        .filter((e) => e.offsetParent).map((e) => e.textContent.trim());
      return { types, sel };
    }, found.group, found.colour);
    check(
      'Add Modulated Channel lists a Colour effect\'s channels (colour and of no family) with icons (Red in use, no Pan or Dimmer); OK adds one and selects it',
      offered.length > 4 && offered.every((o) => o.icon) && offered.some((o) => o.inUse && /^Red/.test(o.name))
        && !offered.some((o) => /^(Pan|Tilt|Dimmer)/.test(o.name))
        && fresh && afterAdd.types.includes(fresh.name)
        && afterAdd.sel.some((n) => n.startsWith(fresh.name)),
      { offered: offered.map((o) => `${o.name}${o.inUse ? '*' : ''}`), fresh, afterAdd },
    );
    await selectChannel('Red');
    // Police starts from red and blue (A and B show them); changing B rewrites the waves
    await pickFrom('.colour_scope_preset', 'Police');
    const policeInputs = await colourInputs();
    await setColourInput('b', '#4b0082');
    await wait(SETTLE_MS);
    const police = await waves(found.colour);
    const swatches = await page.evaluate(
      async (modules) => (await import(modules.palette)).default,
      PAGE_MODULES,
    );
    const hexOf = (c) => `#${[c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    const tomato = swatches.find((c) => c.name === 'Tomato Red');
    const blue = swatches.find((c) => c.name === 'Blue');
    check(
      'Police shows A Blue and B Tomato Red; B #4b0082 sets every channel\'s Max from it',
      policeInputs.join() === `${hexOf(blue)},${hexOf(tomato)}`
        && police.Red.max === 0x4b && police.Green.max === 0 && police.Blue.max === 0x82,
      { policeInputs, red: police.Red, blue: police.Blue },
    );
    // Chase: a Width field, setting every PWM colour wave
    await pickFrom('.colour_scope_preset', 'Chase');
    await typeIn('.colour_scope_width', '30');
    const chased = await waves(found.colour);
    check(
      'Chase shows a Width field; typing 30 sets every colour wave\'s PWM width',
      ['Red', 'Green', 'Blue'].every((t) => chased[t].width === 30),
      ['Red', 'Green', 'Blue'].map((t) => chased[t].width),
    );

    // Presets are absolute: Strobe and Police, then Fade, equal Fade alone, from Colour A to B
    await pickFrom('.colour_scope_preset', 'Fade');
    const fadeAlone = await waves(found.colour);
    await pickFrom('.colour_scope_preset', 'Strobe');
    const strobeSpread = await selectText('.colour_scope_spread');
    const strobePreset = await selectText('.colour_scope_preset');
    await page.evaluate((gid, cid) => {
      const { cues } = window.__check.show.groupPool.getFromId(gid).cuePool;
      cues.find((c) => c.id === cid).channels.find((c) => c.type === 'Green').phase = 33;
    }, found.group, found.colour);
    await wait(SETTLE_MS);
    const editedPreset = await selectText('.colour_scope_preset');
    check(
      'picking Strobe shows Strobe and its Together spread; a Green phase edit shows Custom',
      strobePreset === 'Strobe' && strobeSpread === 'Together' && editedPreset === 'Custom',
      { strobePreset, strobeSpread, editedPreset },
    );
    await pickFrom('.colour_scope_preset', 'Police');
    await pickFrom('.colour_scope_preset', 'Fade');
    const fadeAgain = await waves(found.colour);
    const [hexA, hexB] = await colourInputs();
    const rgbOf = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const [a, b] = [rgbOf(hexA), rgbOf(hexB)];
    check(
      'colour presets leave no traces: Strobe, Police, then Fade equals Fade alone, from A to B',
      JSON.stringify(colourWaves.map((t) => fadeAgain[t]))
        === JSON.stringify(colourWaves.map((t) => fadeAlone[t]))
        && fadeAgain.Red.min === a[0] && fadeAgain.Red.max === b[0] && fadeAgain.Blue.max === b[2],
      {
        hexA, hexB, red: fadeAgain.Red, alone: fadeAlone.Red,
      },
    );

    // Playing: the playhead shows, the dots move, no main-thread block over 50 ms
    const dotsNow = () => page.evaluate(() => [...document.querySelectorAll('.pantilt_scope_dot')]
      .filter((e) => e.getClientRects().length).map((e) => `${e.style.left},${e.style.top}`).join(' '));
    await probe(page, 'resetLongTasks');
    // The Colour and Position effects play
    await page.evaluate((gid, ids) => {
      const { cues } = window.__check.show.groupPool.getFromId(gid).cuePool;
      ids.forEach((cid) => {
        const cue = cues.find((c) => c.id === cid);
        if (cue.animationId == null) cue.cue(true);
      });
    }, found.group, [found.colour, found.both]);
    await wait(800);
    const playhead = await page.evaluate(() => [...document.querySelectorAll('.colour_scope_playhead')].some((e) => e.offsetParent));
    await selectCueTile(page, found.both);
    await wait(300);
    await selectChannel('Pan');
    const still = await dotsNow();
    await wait(700);
    const playing = {
      playhead,
      moved: (await dotsNow()) !== still,
      maxBlock: await probe(page, 'maxBlock'),
    };
    check('while the effect plays, the playhead shows, the dots move, no main-thread block over 50 ms', playing.playhead && playing.moved && playing.maxBlock <= 50, playing);
  },

  /** Addresses 1-512, the repatch popup and its map, the patch popup map, invert and swap */
  async repatch(page) {
    const d = await demo(page);
    const u0 = d.universes[0];
    const [first, second] = u0.fixtures;
    const fixtureState = (id) => page.evaluate((fid) => {
      const f = window.__check.show.fixturePool.getFromId(fid);
      return { universe: Number(f.universe), chStart: f.chStart, chCount: f.chCount };
    }, id);
    const canPatch = (uid, start, count) => page.evaluate((u, a, n) => window.__check.show
      .universePool.getFromId(u).canPatchMany(a, n, 1), uid, start, count);

    // Addresses read 1 to 512
    await openUniverse(page, u0.id);
    await unfoldUniverse(page, u0.id);
    await clickRow(page, '.modifier_widget_fixture_pool', first);
    const shown = await page.evaluate((id) => ({
      row: document.querySelector(`.patch_bay .uikit_list_item[data-key$="/id:${id}"] .uikit_list_item_more`)
        ?.textContent.trim(),
      field: [...document.querySelectorAll('.fixture_settings_patch input')].map((i) => i.value).join(','),
    }), first);
    const firstState = await fixtureState(first);
    check(
      'addresses read 1-512: the first fixture (stored 0) shows U0 - CH1, Start 1 and Stop 14',
      firstState.chStart === 0 && shown.row === `U${u0.id} - CH1`
        && shown.field === `1,${firstState.chCount},${firstState.chCount}`,
      { ...shown, firstState },
    );

    // The range of the fixture at address 0 counts as taken
    const free0 = await canPatch(u0.id, 0, 14);
    const past = await canPatch(u0.id, 505, 14);
    check('a range over address 1, or past 512, is not free', free0 === false && past === false, { free0, past });

    // Repatch popup: drag the second fixture to a free row, OK
    await clickRow(page, '.modifier_widget_fixture_pool', second);
    const before = await fixtureState(second);
    const dragTo = async (id, slot) => {
      const points = await page.evaluate((fid, target) => {
        const grid = document.querySelector('.repatch_popup .universe_map_grid').getBoundingClientRect();
        const block = document.querySelector(`.repatch_popup .universe_map_block.first[data-fixture="${fid}"]`)
          .getBoundingClientRect();
        const w = grid.width / 32;
        const h = grid.height / 16;
        return {
          from: { x: block.left + w / 2, y: block.top + block.height / 2 },
          to: {
            x: grid.left + ((target % 32) + 0.5) * w,
            y: grid.top + (Math.floor(target / 32) + 0.5) * h,
          },
          // the block's first slot, from its position
          startSlot: Math.round((block.left - grid.left) / w)
            + Math.round((block.top - grid.top) / h) * 32,
        };
      }, id, slot);
      await page.mouse.move(points.from.x, points.from.y);
      await page.mouse.down();
      await page.mouse.move(points.from.x + 10, points.from.y + 10, { steps: 3 });
      await page.mouse.move(points.to.x, points.to.y, { steps: 6 });
      await page.mouse.up();
      await wait(SETTLE_MS);
    };
    const openRepatch = async () => {
      await click(page, '.fixture_settings .header .uikit_button', 'Edit');
      await wait(SETTLE_MS);
    };
    const okEnabled = () => page.evaluate(() => {
      const ok = [...document.querySelectorAll('.popup .popup_validation .uikit_button, .popup .popup_validation button')]
        .find((b) => /^ok$/i.test(b.textContent.trim()));
      return !!ok && !ok.classList.contains('disabled') && !ok.disabled;
    });
    await openRepatch();
    const blocks = await page.evaluate(() => document.querySelectorAll('.repatch_popup .universe_map_block.first').length);
    await dragTo(second, 320); // row 11, first slot: address 321
    const draftOk = await okEnabled();
    const previewIds = () => page.evaluate(() => {
      const app = document.querySelector('#app').__vue_app__;
      const ids = app.config.globalProperties.$view.previewIds;
      return ids ? [...ids] : null;
    });
    const preview = { open: JSON.stringify(await previewIds()) === JSON.stringify([second]) };
    await submitTopPopup(page);
    preview.closed = (await previewIds()) === null;
    const moved = await fixtureState(second);
    const oldFree = await canPatch(u0.id, before.chStart, before.chCount);
    const shownAfter = await page.evaluate(() => [...document.querySelectorAll('.fixture_settings_patch input')]
      .map((i) => i.value).join(','));
    const unsaved = await page.evaluate(() => {
      window.__check.show.refreshSaveState();
      return !window.__check.show.isSaved;
    });
    check(
      'the map shows each fixture; dragging one to address 321 and OK repatches it there and frees its old range',
      blocks === u0.fixtures.length && draftOk && moved.chStart === 320 && oldFree
        && shownAfter === `321,${320 + moved.chCount},${moved.chCount}` && unsaved && preview.open
        && preview.closed,
      {
        blocks, draftOk, moved, oldFree, shownAfter, unsaved, preview,
      },
    );

    // A drag onto another fixture stops where the block last fitted; Cancel leaves everything
    await openRepatch();
    await dragTo(second, 0);
    const conflict = await page.evaluate(() => document.querySelectorAll('.repatch_popup .universe_map_block.conflict').length);
    const told = await page.evaluate((fid) => {
      let c = document.querySelector('.repatch_popup').__vueParentComponent;
      while (c && !c.proxy?.showUniverse) c = c.parent;
      return {
        errors: document.querySelectorAll('.repatch_popup .universe_message.error').length,
        conflicting: c.proxy.conflicting,
        draft: c.proxy.draft[fid].chStart,
      };
    }, second);
    await click(page, '.popup .popup_validation .uikit_button, .popup .popup_validation button', /^[Cc]ancel$/);
    await popupsAfterClosing(page, 0);
    const kept = await fixtureState(second);
    check(
      'dragging onto another fixture never overlaps it (the block stops where it last fitted); Cancel keeps every address',
      conflict === 0 && told.errors === 0 && !told.conflicting && told.draft !== 0
        && kept.chStart === 320,
      { conflict, kept, told },
    );

    // Dragging past the last row keeps the block inside the universe
    await openRepatch();
    const edge = await page.evaluate((fid) => {
      const grid = document.querySelector('.repatch_popup .universe_map_grid').getBoundingClientRect();
      const block = document.querySelector(`.repatch_popup .universe_map_block.first[data-fixture="${fid}"]`)
        .getBoundingClientRect();
      return {
        x: block.left + 8, y: block.top + 8, right: grid.right + 150, bottom: grid.bottom + 150,
      };
    }, second);
    await page.mouse.move(edge.x, edge.y);
    await page.mouse.down();
    await page.mouse.move(edge.right, edge.bottom, { steps: 8 }); // past the grid's corner
    await page.mouse.up();
    await wait(SETTLE_MS);
    const clamped = await page.evaluate((fid) => {
      let c = document.querySelector('.repatch_popup').__vueParentComponent;
      while (c && !c.proxy?.showUniverse) c = c.parent;
      return c.proxy.draft[fid].chStart;
    }, second);
    await click(page, '.popup .popup_validation .uikit_button, .popup .popup_validation button', /^[Cc]ancel$/);
    await popupsAfterClosing(page, 0);
    check('a block dragged past address 512 stops at the end of the universe', clamped === 512 - kept.chCount, { clamped });

    // Remove gaps packs the universe from address 1, in order
    await openRepatch();
    await click(page, '.repatch_popup .uikit_button', 'Remove gaps');
    await submitTopPopup(page);
    const packed = await page.evaluate((uid) => window.__check.show.universePool.getFromId(uid)
      .fixturePool.fixtures.map((f) => [f.chStart, f.chCount]).sort((a, b) => a[0] - b[0]), u0.id);
    const contiguous = packed.every(([start], i) => (i === 0 ? start === 0
      : start === packed[i - 1][0] + packed[i - 1][1]));
    check('Remove gaps packs the universe from address 1 without gaps', contiguous, packed.slice(0, 4));

    // Another universe: the fixture keeps its groups and scenes
    if (d.universes.length > 1) {
      const u1 = d.universes[1];
      const group = d.groups.find((g) => g.fixtures.includes(second));
      await openRepatch();
      const index = d.universes.findIndex((u) => u.id === u1.id);
      await page.evaluate((i) => {
        let c = document.querySelector('.repatch_popup').__vueParentComponent;
        while (c && !c.proxy?.showUniverse) c = c.parent;
        c.proxy.showUniverse(i);
      }, index);
      await wait(SETTLE_MS);
      await click(page, '.repatch_popup .uikit_button', 'Move to free range');
      await submitTopPopup(page);
      const across = await fixtureState(second);
      const kept2 = await page.evaluate((fid, uid, gid) => {
        const { show } = window.__check;
        const inUniverse = show.universePool.getFromId(uid).fixturePool.fixtures
          .some((f) => f.id === fid);
        const g = gid == null ? null : show.groupPool.groups.find((x) => x.id === gid);
        return {
          inUniverse,
          inGroup: g ? g.fixturePool.fixtures.some((f) => f.id === fid) : null,
        };
      }, second, u1.id, group ? group.id : null);
      check(
        'Move to free range in another universe moves the fixture there; its group keeps it',
        across.universe === Number(u1.id) && kept2.inUniverse && kept2.inGroup !== false,
        { across, ...kept2 },
      );
    }

    // Two fixtures trade places in one repatch; an overlapping one changes nothing
    const traded = await page.evaluate((ids) => {
      const { show } = window.__check;
      const [a, b] = ids.map((id) => show.fixturePool.getFromId(id));
      const pool = show.universePool;
      const at = [[a.universe, a.chStart], [b.universe, b.chStart]];
      pool.repatch([
        { fixture: a, universe: at[1][0], chStart: at[1][1] },
        { fixture: b, universe: at[0][0], chStart: at[0][1] },
      ]);
      const swapped = a.chStart === at[1][1] && b.chStart === at[0][1];
      let refused = false;
      try {
        pool.repatch([{ fixture: a, universe: b.universe, chStart: b.chStart }]);
      } catch {
        refused = a.chStart === at[1][1];
      }
      return { swapped, refused };
    }, [first, u0.fixtures[2]]);
    check('two fixtures trade addresses in one repatch; an overlap is refused unchanged', traded.swapped && traded.refused, traded);

    // Patch popup: the range about to be patched shows red over a fixture
    await openUniverse(page, u0.id);
    const highlight = await page.evaluate(async () => {
      let c = document.querySelector('.universe_modifier').__vueParentComponent;
      while (c && !c.proxy?.displayPatchPopup) c = c.parent;
      c.proxy.displayPatchPopup();
      await new Promise((r) => { setTimeout(r, 400); });
      let p = document.querySelector('.patch_popup').__vueParentComponent;
      while (p && !p.proxy?.loadFixture) p = p.parent;
      const list = await (await fetch('/gdtf/gdtf_list.json')).json();
      const par = list.fixtures.find((f) => /par/i.test(f.file));
      await p.proxy.loadFixture({ source: 'gdtf', manufacturer: par.manufacturer, fixture: par.fixtureTypeId });
      p.proxy.setAddress(1);
      await new Promise((r) => { setTimeout(r, 300); });
      const shownError = {
        red: !!document.querySelector('.patch_popup .universe_map_highlight.error'),
        error: p.proxy.patchError,
        message: document.querySelector('.patch_popup .universe_message.error')?.textContent.trim(),
        rowLabels: document.querySelectorAll('.patch_popup .universe_map_row_label').length,
      };
      // Several identical fixtures are numbered
      p.proxy.amount = 2;
      p.proxy.autoPatch();
      const known = window.__check.show.fixturePool.fixtures.length;
      p.proxy.patchFixtures();
      const added = window.__check.show.fixturePool.fixtures.slice(known);
      shownError.names = added.map((f) => f.name);
      shownError.poses = added.map((f) => [f.position.x, f.position.y, f.position.z, f.rotation.x]);
      shownError.base = p.proxy.fixture.name;
      return shownError;
    });
    await popupsAfterClosing(page, 0);
    check(
      'the patch popup map (no row numbers) shows a taken range in red, says which fixture holds it, and numbers identical fixtures',
      highlight.red && highlight.error && /^Addresses 1–\d+ are taken by /.test(highlight.message || '')
        && highlight.rowLabels === 0
        && JSON.stringify(highlight.names) === JSON.stringify([`${highlight.base} 1`, `${highlight.base} 2`]),
      highlight,
    );
    // New fixtures are hung 4 m up in a line, 1 m apart, on the first free row (demo heads: 11.5 m)
    check(
      'patched fixtures are hung in a line at 4 m, 1 m apart, 3 m in front, not at the origin',
      JSON.stringify(highlight.poses) === JSON.stringify([[-0.5, -3, 4, 180], [0.5, -3, 4, 180]]),
      highlight.poses,
    );

    // Invert and swap pan/tilt change the output, not the programmed values
    const output = await page.evaluate(() => {
      const { show } = window.__check;
      const fixture = show.fixturePool.fixtures.find((f) => f.hasPan && f.hasTilt);
      const universe = show.universePool.getFromId(fixture.universe);
      const pan = fixture.channels.findIndex((c) => c.attribute === 'Pan' && !c.isFine);
      const tilt = fixture.channels.findIndex((c) => c.attribute === 'Tilt' && !c.isFine);
      const panFine = fixture.channels[pan].fineIndexes[0];
      fixture.setChannel(pan, 64);
      if (panFine != null) fixture.setChannel(panFine, 0);
      fixture.setChannel(tilt, 10);
      const frame = () => {
        const f = universe.packFrame();
        return {
          pan: f[fixture.chStart + pan],
          panFine: panFine == null ? null : f[fixture.chStart + panFine],
          tilt: f[fixture.chStart + tilt],
        };
      };
      const plain = frame();
      fixture.invertPan = true;
      const inverted = frame();
      fixture.invertPan = false;
      fixture.swapPanTilt = true;
      const swapped = frame();
      const saved = fixture.showData.swapPanTilt;
      fixture.swapPanTilt = false;
      return {
        plain, inverted, swapped, saved, fader: fixture.channels[pan].value.DMX, panFine,
      };
    });
    check(
      'Invert pan outputs 255 - value (fine too); Swap outputs tilt on pan; the fader keeps 64',
      output.plain.pan === 64 && output.inverted.pan === 191
        && (output.panFine == null || output.inverted.panFine === 255)
        && output.swapped.pan === 10 && output.swapped.tilt === 64 && output.saved === true
        && output.fader === 64,
      output,
    );
  },

  /** Channel icons for every OFL and GDTF channel, range labels, and the preset menu */
  async presets(page) {
    // Every channel of every bundled fixture (OFL and GDTF) names an icon file, never the "x"
    const coverage = await page.evaluate(async (modules) => {
      const { default: channelIcon } = await import(modules.icons);
      const { default: FixtureLibrary } = await import(modules.library);
      const ofl = await (await fetch('/fixtures/fixture_list.json')).json();
      const gdtf = await (await fetch('/gdtf/gdtf_list.json')).json();
      const jobs = [
        ...ofl.flatMap(({ name, fixtures }) => fixtures.map((f) => ['ofl', name, f.replace('.json', '')])),
        ...gdtf.fixtures.map((f) => ['gdtf', f.manufacturer, f.fixtureTypeId]),
      ];
      const used = new Map();
      let channels = 0;
      let generic = 0;
      let profiles = 0;
      let unlabelled = 0;
      const loaded = await Promise.all(jobs.map(([source, manufacturer, model]) => FixtureLibrary
        .getProfile(source, manufacturer, model).catch(() => null)));
      for (const profile of loaded.filter(Boolean)) {
        profiles += 1;
        for (const mode of profile.modes) {
          for (const channel of mode.channels) {
            channels += 1;
            const icon = channelIcon(channel);
            if (icon === 'channel') generic += 1;
            used.set(icon, (used.get(icon) || 0) + 1);
            unlabelled += channel.capabilities.filter((c) => !c.label).length;
          }
        }
      }
      return {
        profiles, channels, generic, unlabelled, icons: [...used.keys()],
      };
    }, PAGE_MODULES);
    const missing = [];
    for (const icon of coverage.icons) {
      const res = await page.evaluate(async (n) => (await fetch(`/src/views/components/uikit/icons/images/${n}.svg`)).status, icon);
      if (res !== 200) missing.push(icon);
    }
    check(
      `every OFL and GDTF channel names an icon file, never "close" (${coverage.channels} channels, ${coverage.profiles} fixtures, ${coverage.generic} generic)`,
      coverage.profiles > 400 && !missing.length && !coverage.icons.includes('close'),
      { missing, profiles: coverage.profiles },
    );
    check('every range of every OFL and GDTF fixture has a label', coverage.unlabelled === 0, coverage.unlabelled);

    // One attribute per GDTF family finds its family's icon
    const families = {
      Dimmer: 'dimmer',
      Pan: 'pan',
      TiltRotate: 'tilt',
      PositionMSpeed: 'speed',
      ColorAdd_RY: 'colorintensityamber',
      ColorAdd_GY: 'colorintensitylime',
      ColorAdd_UV: 'colorintensityuv',
      ColorAdd_WW: 'colorintensitywarmwhite',
      ColorSub_C: 'colorintensitycyan',
      ColorRGB_Red: 'colorintensityred',
      CTO: 'colortemperature',
      HSB_Hue: 'hueshift',
      HSB_Saturation: 'saturation',
      ColorMacro1: 'colorpreset',
      Color2: 'colorwheel',
      Color1WheelSpin: 'colorwheel',
      Gobo2: 'gobowheel',
      Gobo2PosRotate: 'goborotation',
      Gobo1WheelSpin: 'goborotation',
      Gobo1PosShake: 'shake',
      AnimationWheel1: 'animation',
      Shutter1: 'shutter',
      Shutter1StrobeRandom: 'strobe',
      StrobeFrequency: 'strobe',
      Iris: 'iris',
      Frost1: 'frost',
      Prism1: 'prism',
      Prism1PosRotate: 'prismrotation',
      Effects2: 'effect',
      Effects1Rate: 'speed',
      Blade3A: 'shaper',
      Zoom: 'zoom',
      Focus1: 'focus',
      Fog1: 'fog',
      Fan1: 'fan',
      Control1: 'maintenance',
      FixtureGlobalReset: 'maintenance',
      DimmerMode: 'control',
    };
    const wrong = await page.evaluate(async (expected, modules) => {
      const { default: channelIcon } = await import(modules.icons);
      return Object.entries(expected)
        .map(([attribute, icon]) => [
          attribute, icon, channelIcon({ attribute, type: attribute, name: attribute })])
        .filter(([, icon, got]) => icon !== got);
    }, families, PAGE_MODULES);
    check('one attribute of each GDTF family gets its family icon', !wrong.length, wrong);

    // GDTF ranges keep their channel set names
    const gdtfShutter = await page.evaluate(async (modules) => {
      const { default: FixtureLibrary } = await import(modules.library);
      const list = await (await fetch('/gdtf/gdtf_list.json')).json();
      const par = list.fixtures.find((f) => /par/i.test(f.file));
      const profile = await FixtureLibrary.getProfile('gdtf', par.manufacturer, par.fixtureTypeId);
      const shutter = profile.modes[0].channels.find((c) => /^Shutter\d$/.test(c.attribute));
      return shutter ? shutter.capabilities.map((c) => c.label) : null;
    }, PAGE_MODULES);
    check(
      'a GDTF shutter\'s ranges carry their channel set names',
      !!gdtfShutter && ['Closed', 'Open', 'Strobe'].every((l) => gdtfShutter.includes(l)),
      gdtfShutter,
    );

    // Universe: every channel has a menu; the MAC Aura's shutter offers its ranges
    const d = await demo(page);
    await openUniverse(page, d.universes[0].id);
    const columns = () => page.evaluate(() => {
      const w = [...document.querySelectorAll('.channels_widget')].find((e) => e.offsetParent);
      return [...w.querySelectorAll('.channels_channel')].map((c) => ({
        menu: !!c.querySelector('.channel_select .uikit_select_trigger'),
        text: c.querySelector('.channel_select_text')?.textContent.trim() ?? null,
        title: c.querySelector('.channel_select')?.getAttribute('title') ?? null,
      }));
    });
    // the open list (fixed, so no offsetParent: the shown one is the one not hidden)
    const openList = () => page.evaluate(() => {
      const list = [...document.querySelectorAll('.uikit_select_option_list.with_trigger')]
        .find((e) => e.style.display !== 'none');
      if (!list) return null;
      return {
        header: list.querySelector('.uikit_select_header')?.textContent.trim() ?? null,
        search: !!list.querySelector('.uikit_list_searchbox'),
        options: [...list.querySelectorAll('.uikit_list_item')]
          .map((o) => o.textContent.replace(/\s+/g, ' ').trim()),
        current: list.querySelector('.uikit_list_item.selected')?.textContent
          .replace(/\s+/g, ' ').trim() ?? null,
      };
    });
    const target = await page.evaluate(() => {
      const app = document.querySelector('#app').__vue_app__;
      const view = app.config.globalProperties.$view;
      const fixture = view.universeFixtures?.[0] || view.fixtures?.[0];
      const index = fixture.channels.findIndex((c) => /^Shutter\d$/.test(c.attribute)
        && c.capabilities.length > 2);
      const dimmer = fixture.channels.findIndex((c) => c.attribute === 'Dimmer'
        && c.capabilities.length === 1);
      const caps = fixture.channels[index].capabilities;
      const pick = caps.findIndex((c, i) => i > 0 && c.range[0] > caps[0].range[1]);
      return {
        fixtureId: fixture.id,
        index,
        dimmer,
        dimmerName: fixture.channels[dimmer]?.name,
        name: fixture.channels[index].name,
        strobes: caps.filter((c) => /strobe/i.test(c.label)).length,
        pick,
        start: caps[pick].range[0],
        end: caps[pick].range[1],
        label: caps[pick].label,
      };
    });
    const before = await columns();
    const triggerOf = (i) => `.channels_widget .channels_channel:nth-child(${i + 1}) .uikit_select_trigger`;
    await click(page, triggerOf(target.dimmer));
    const dimmerList = await openList();
    await press(page, 'Escape');
    check(
      'every channel has a menu; a dimmer\'s shows its full name, Park first, then its one range',
      before.every((c) => c.menu) && before[target.dimmer]?.text === target.dimmerName
        && dimmerList?.header === target.dimmerName && dimmerList.options.length === 2
        && /^Park at/.test(dimmerList.options[0]),
      { dimmer: before[target.dimmer], dimmerList },
    );
    const triggerSel = triggerOf(target.index);
    await click(page, triggerSel);
    const shutterList = await openList();
    await page.keyboard.type('strobe');
    await wait(SETTLE_MS);
    const searched = await openList();
    await press(page, 'Escape');
    check(
      'a long range list has a search field that filters it, under the channel\'s name',
      shutterList?.header === target.name && shutterList.search
        && searched.options.length === target.strobes
        && searched.options.every((o) => /strobe/i.test(o)),
      { header: shutterList?.header, search: shutterList?.search, searched: searched?.options },
    );
    await click(page, triggerSel);
    await pickPreset(page, target);
    // The universe view writes into the programmer: what is sent is the channel's output
    const picked = await page.evaluate((t) => {
      const fixture = window.__check.show.fixturePool.getFromId(t.fixtureId);
      return fixture.channels[t.index].output;
    }, target);
    await click(page, triggerSel);
    const marked = (await openList())?.current;
    await press(page, 'Escape');
    check(
      'picking a range sets the channel to its start and the menu marks it',
      picked === target.start && squash(marked) === squash(presetText(target)),
      {
        picked, start: target.start, marked, label: target.label,
      },
    );
    const shown = (await columns())[target.index];
    check(
      'the channel\'s box shows the current range, its tooltip the name and range',
      shown.text === target.label && shown.title === `${target.name}: ${target.label} · Programmer`,
      shown,
    );

    // Keys: Down then Enter picks the next range, Escape leaves it
    const expected = await page.evaluate((t) => {
      const ch = window.__check.show.fixturePool.getFromId(t.fixtureId).channels[t.index];
      const at = ch.capabilities.findIndex((c) => ch.output >= c.range[0]
        && ch.output <= c.range[1]);
      return ch.capabilities[(at + 1) % ch.capabilities.length].range[0];
    }, target);
    await click(page, triggerSel);
    await press(page, 'ArrowDown');
    await press(page, 'Enter');
    const next = await page.evaluate((t) => {
      const fixture = window.__check.show.fixturePool.getFromId(t.fixtureId);
      return { value: fixture.channels[t.index].output };
    }, target);
    next.expected = expected;
    await click(page, triggerSel);
    await press(page, 'ArrowDown');
    await press(page, 'Escape');
    const kept = await page.evaluate((t) => window.__check.show.fixturePool
      .getFromId(t.fixtureId).channels[t.index].output, target);
    check(
      'Down and Enter pick the next range; Escape closes the menu unchanged',
      next.value === next.expected && kept === next.value,
      { next, kept },
    );

    // Scene: two fixtures of the same type, an inactive channel: both set, the channel active (an
    // Intensity scene, whose editor shows the shutter)
    const sceneGroup = d.groups.find((g) => g.fixtures.length > 1
      && g.cues.some((c) => c.type === 0));
    const shutterScene = await page.evaluate((gid) => {
      const g = window.__check.show.groupPool.getFromId(gid);
      return g.addCue({ type: 0, name: 'Shutter presets', family: 'intensity' }).id;
    }, sceneGroup.id);
    await openGroup(page, sceneGroup.name);
    await selectCueTile(page, shutterScene);
    const ids = sceneGroup.fixtures.slice(0, 2);
    await page.evaluate((list) => {
      document.querySelector('#app').__vue_app__.config.globalProperties.$view.selectFixtures(list);
    }, ids);
    await wait(SETTLE_MS);
    const row = await page.evaluate(() => {
      const w = [...document.querySelectorAll('.channels_widget')].find((e) => e.offsetParent);
      let comp = w?.__vueParentComponent;
      while (comp && !comp.props?.channels) comp = comp.parent;
      const rows = comp?.props.channels || [];
      const index = rows.findIndex((r) => r.capabilities && r.capabilities.length > 2
        && /^Shutter\d$/.test(r.attribute) && r.targets.length === 2);
      if (index < 0) return null;
      const r = rows[index];
      // make it inactive first, as a fresh scene channel is
      r.targets.forEach((t) => t.fixtureValue.setQuickAccessor({
        type: t.type, qaIndex: t.qaIndex, value: 0, active: false,
      }));
      const pick = r.capabilities.findIndex((c, i) => i > 0 && c.range[0] > 0);
      const [start, end] = r.capabilities[pick].range;
      return {
        index,
        pick,
        start,
        end,
        label: r.capabilities[pick].label,
      };
    });
    if (!row) {
      check('a scene row of two same-type fixtures offers presets', false, 'no such row');
      return;
    }
    await page.evaluate(() => window.__check.show.refreshSaveState());
    await wait(SETTLE_MS);
    const sceneTrigger = `.channels_widget .channels_channel:nth-child(${row.index + 1}) .uikit_select_trigger`;
    await click(page, sceneTrigger, null, { within: '.group_modifier' });
    await pickPreset(page, row);
    await wait(SETTLE_MS);
    const scene = await page.evaluate((r) => {
      const w = [...document.querySelectorAll('.channels_widget')].find((e) => e.offsetParent);
      let comp = w?.__vueParentComponent;
      while (comp && !comp.props?.channels) comp = comp.parent;
      const current = comp.props.channels[r.index];
      const entries = current.targets.map((t) => {
        const fv = t.fixtureValue;
        const i = fv.fixture.channels
          .findIndex((c) => c.type === t.type && c.qaIndex === t.qaIndex);
        const e = fv.entryOf(i);
        return { value: e.value, active: e.active };
      });
      window.__check.show.refreshSaveState();
      return { entries, saved: window.__check.show.isSaved };
    }, row);
    check(
      'a scene preset sets both fixtures, activates the channel and marks the show unsaved',
      scene.entries.length === 2 && scene.entries.every((e) => e.value === row.start && e.active)
        && scene.saved === false,
      { ...scene, start: row.start },
    );
  },

  /** Cue fades: effects (Relative only), scenes (hold, fade out), chase items and their preview */
  async fxfades(page) {
    const d = await demo(page);
    // Errors Vue reports (watchers, renders) go to the app's error bus, not to window
    await page.evaluate(async () => {
      // The app's own instance: the URL it was loaded from
      const url = performance.getEntriesByType('resource').map((e) => e.name)
        .find((n) => n.includes('/plugins/eventbus.js'));
      const bus = (await import(url)).default;
      window.__appErrors = [];
      bus.on('app_error', (e) => window.__appErrors.push(String((e && e.message) || e)));
    });
    const found = await page.evaluate(() => {
      for (const group of window.__check.show.groupPool.groups) {
        const fx = group.cuePool.cues.find((c) => c.type === 1
          && c.channels.some((ch) => ch.type === 'Pan'));
        if (fx) return { group: group.id, fx: fx.id };
      }
      return null;
    });
    if (!found) {
      check('the demo has an effect with a Pan wave', false, found);
      return;
    }
    const group = d.groups.find((g) => g.id === found.group);
    const fadesShown = () => page.evaluate(() => ['.effect_fade_in', '.effect_fade_out']
      .map((s) => [...document.querySelectorAll(s)].some((e) => e.getClientRects().length)));
    const setFx = (fields) => page.evaluate((gid, cid, f) => {
      const fx = window.__check.show.groupPool.getFromId(gid).cuePool.cues
        .find((c) => c.id === cid);
      Object.assign(fx, f);
    }, found.group, found.fx, fields);

    await openGroup(page, group.name);
    await selectCueTile(page, found.fx);
    await setFx({ relative: 0 });
    await wait(SETTLE_MS);
    const absolute = await fadesShown();
    await setFx({ relative: 1 });
    await wait(SETTLE_MS);
    const relative = await fadesShown();
    check(
      'Fade In and Fade Out widgets show in either Mode (every cue fades)',
      absolute.every(Boolean) && relative.every(Boolean),
      { absolute, relative },
    );

    // Played by hand (Live's tick replaced by a no-op) so the times are exact
    const run = await page.evaluate(async (gid, cid, modules) => {
      const Live = (await window.__check.module(modules.live)).default;
      const fx = window.__check.show.groupPool.getFromId(gid).cuePool.cues
        .find((c) => c.id === cid);
      const pan = fx.channels.find((ch) => ch.type === 'Pan');
      const fxFixture = pan._fixtures.find((f) => f.active);
      const fixture = fxFixture.handle;
      const index = fxFixture.targets[0].direct[0];
      const value = () => fixture.channels[index].value.DMX;
      const effectValue = () => Math.floor(fxFixture.value);
      const Claims = (await window.__check.module(modules.claims)).default;
      // A value already on the channel (written outside playback)
      const hold = (v) => fixture.setChannel(index, v);
      const start = (relativeStart) => {
        fx.relative = relativeStart;
        fx.cue(true);
        // A no-op in place of the effect's tick: the test drives update() itself
        Live.remove(fx.animationId);
        fx.animationId = Live.add(() => {});
        fx.deltaStart = 0;
      };
      // One tick of the cue's own playback at a time since cued, then the merge
      const tick = (t) => {
        fx._update(t);
        Claims.settle();
      };
      const bar = Live.barDuration;
      fx.fadeIn.duration = 2;
      fx.fadeOut.duration = 1;
      const out = {};

      // Replace fades too: from the held value on the first frame
      hold(10);
      start(0);
      tick(0);
      out.absolute = { value: value(), effect: effectValue() };
      fx.cue(false);

      // Relative: from the held value, to the effect after the Fade In
      hold(10);
      start(1);
      tick(0);
      out.first = value();
      tick(bar);
      out.half = { value: value(), effect: effectValue(), factor: fx.fadeFactor };
      tick(2 * bar + 1);
      out.full = { value: value(), effect: effectValue(), factor: fx.fadeFactor };

      // Stop: shown stopped at once; nothing underneath, so Pan rests where it was stopped
      fx.cue(false);
      out.stopped = { state: fx.state, running: fx.animationId != null };
      tick(2 * bar + 1 + bar / 2);
      out.mid = value();
      tick(3 * bar + 2);
      out.end = {
        value: value(), running: fx.animationId != null, factor: fx.fadeFactor,
      };

      // Cued again halfway through a fade-out: no jump
      hold(10);
      start(1);
      tick(2 * bar + 1);
      fx.cue(false);
      tick(2 * bar + 1 + bar / 2);
      const before = value();
      fx.cue(true);
      tick(2 * bar + 1 + bar / 2);
      out.again = { before, after: value(), state: fx.state };
      fx.fadeOut.duration = 0;
      fx.cue(false);
      fx.fadeOut.duration = 1;

      // Saved with the show; an older effect without fades has none
      const data = JSON.parse(JSON.stringify(fx.showData));
      const Fx = fx.constructor;
      const copy = new Fx({ ...data, fixtures: [], channels: [] });
      const older = new Fx({
        ...data, fadeIn: undefined, fadeOut: undefined, fixtures: [], channels: [],
      });
      out.saved = {
        fadeIn: data.fadeIn,
        copy: [copy.fadeIn.duration, copy.fadeOut.duration],
        older: [older.fadeIn.duration, older.fadeOut.duration],
      };
      const { show } = window.__check;
      show.refreshSaveState();
      out.unsaved = !show.isSaved;
      return out;
    }, found.group, found.fx, PAGE_MODULES);
    check(
      'Replace fades too: the effect starts at the held value on its first frame',
      run.absolute.value === 10,
      run.absolute,
    );
    check(
      'Layer: starts at the held value, blends halfway, reaches the effect after the Fade In',
      run.first === 10 && run.half.factor > 0 && run.half.factor < 1
        && run.full.factor === 1 && run.full.value === run.full.effect,
      run,
    );
    check(
      'Stop: shown stopped at once, still running, Pan rests where it was stopped (nothing underneath), then removed',
      run.stopped.state === 0 && run.stopped.running
        && run.end.value === run.full.value && !run.end.running && run.end.factor === 1,
      run,
    );
    check(
      'Cued again while fading out: no jump, running again',
      Math.abs(run.again.after - run.again.before) <= 1 && run.again.state === 1,
      run.again,
    );
    check(
      'Fades are saved (with their time), older effects load with none, the show is unsaved',
      run.saved.fadeIn.duration === 2 && run.saved.copy[0] === 2 && run.saved.copy[1] === 1
        && run.saved.older[0] === 0 && run.saved.older[1] === 0 && run.unsaved,
      run.saved,
    );

    // An effect in a chase item: fades by its times, in either Mode
    const fxItem = await page.evaluate(async (gid, cid, modules) => {
      const Live = (await window.__check.module(modules.live)).default;
      const fx = window.__check.show.groupPool.getFromId(gid).cuePool.cues
        .find((c) => c.id === cid);
      const bar = Live.barDuration;
      const at = (t) => {
        fx.playItem(t, 4 * bar);
        return Number(fx.fadeFactor.toFixed(3));
      };
      fx.fadeIn.duration = 1;
      fx.fadeOut.duration = 1;
      fx.relative = 1;
      fx.itemPlay.active = false;
      const faded = [at(bar / 2), at(2 * bar), at(3.5 * bar)];
      fx.endItem();
      fx.relative = 0;
      fx.itemPlay.active = false;
      const replaced = [at(bar / 2), at(2 * bar), at(3.5 * bar)];
      fx.endItem();
      return { relative: faded, absolute: replaced };
    }, found.group, found.fx, PAGE_MODULES);
    check(
      'Effect in a chase item: fades in, holds, fades out, in Layer and Replace alike',
      fxItem.relative[0] > 0 && fxItem.relative[0] < 1 && fxItem.relative[1] === 1
        && fxItem.relative[2] > 0 && fxItem.relative[2] < 1
        && same(fxItem.absolute, fxItem.relative),
      fxItem,
    );

    // In the app, with the clock running: tiles toggle, Temporary holds, delete stops at once
    const ids = await page.evaluate((gid) => {
      const g = window.__check.show.groupPool.getFromId(gid);
      g.cuePool.cues.forEach((c) => {
        if (c.animationId != null) c.stopNow();
        // Chase items earlier checks left on stage: a click on their tile would release them first
        c.releaseItem();
      });
      const sc = g.cuePool.cues.find((c) => c.type === 0 && c.fixtureValues.length);
      const fx = g.cuePool.cues.find((c) => c.type === 1);
      sc.relative = 0;
      sc.fadeIn.duration = 1;
      sc.fadeOut.duration = 0.25;
      fx.relative = 0;
      return { scene: sc.id, fx: fx.id };
    }, found.group);
    const cueState = (id) => page.evaluate((gid, cid) => {
      const c = window.__check.show.groupPool.getFromId(gid).cuePool.cues.find((q) => q.id === cid);
      return {
        state: c.state, running: c.animationId != null, releasing: c.releasing,
      };
    }, found.group, id);
    // A chip's play button (its row scrolled to it)
    const tileOf = (id) => `.cuepool_widget .cue_chip[data-cue="${id}"] .cue_chip_play`;
    const playBox = (id) => page.evaluate((sel) => {
      const el = document.querySelector(sel);
      el.closest('.cue_chip').scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }, tileOf(id));
    const playTile = async (id) => {
      const box = await playBox(id);
      await page.mouse.click(box.x, box.y);
      return box;
    };
    await openGroup(page, group.name);
    await wait(SETTLE_MS);
    await playTile(ids.scene);
    await wait(600);
    const sceneOn = await cueState(ids.scene);
    await playTile(ids.scene);
    const sceneStopping = await cueState(ids.scene);
    await wait(900);
    const sceneOff = await cueState(ids.scene);
    check(
      'Clicking a scene fading in stops it: shown stopped at once, fades out, then off Live',
      sceneOn.state === 1 && sceneOn.running && sceneStopping.state === 0
        && sceneStopping.releasing && !sceneOff.running && sceneOff.state === 0,
      { sceneOn, sceneStopping, sceneOff },
    );
    await page.evaluate((gid, cid) => {
      const c = window.__check.show.groupPool.getFromId(gid).cuePool.cues.find((q) => q.id === cid);
      c.fadeIn.duration = 0.25;
    }, found.group, ids.scene);
    await playTile(ids.scene);
    await wait(1000);
    const sceneOnAfter = await cueState(ids.scene);
    await playTile(ids.scene);
    await wait(900);
    const sceneOffAfter = await cueState(ids.scene);
    check(
      'A scene stays on once faded in; a click turns it off',
      sceneOnAfter.state === 1 && sceneOnAfter.running
        && sceneOffAfter.state === 0 && !sceneOffAfter.running,
      { sceneOnAfter, sceneOffAfter },
    );
    await page.evaluate((gid, cid) => {
      const c = window.__check.show.groupPool.getFromId(gid).cuePool.cues.find((q) => q.id === cid);
      c.fadeIn.duration = 1;
    }, found.group, ids.scene);
    await playTile(ids.fx);
    await wait(400);
    const fxOn = await cueState(ids.fx);
    await playTile(ids.fx);
    const fxOff = await cueState(ids.fx);
    check(
      'Clicking a playing Replace effect stops it at once',
      fxOn.state === 1 && fxOn.running && fxOff.state === 0 && !fxOff.running,
      { fxOn, fxOff },
    );
    // Temporary: plays while held, fades out on release, pressed again while fading comes back
    await page.evaluate((gid, cid) => {
      window.__check.show.groupPool.getFromId(gid).cuePool.cues
        .find((q) => q.id === cid).triggerStyle = 1;
    }, found.group, ids.scene);
    const box = await playBox(ids.scene);
    await page.mouse.move(box.x, box.y);
    await page.mouse.down();
    await wait(600);
    const held = await cueState(ids.scene);
    await page.mouse.up();
    const released = await cueState(ids.scene);
    await page.mouse.down();
    await wait(100);
    const pressedAgain = await cueState(ids.scene);
    await page.mouse.up();
    await wait(900);
    const temporaryOff = await cueState(ids.scene);
    check(
      'Temporary: plays while held, fades out on release, comes back when pressed during the fade-out, then stops',
      held.state === 1 && released.state === 0 && released.releasing
        && pressedAgain.state === 1 && !pressedAgain.releasing && !temporaryOff.running,
      {
        held, released, pressedAgain, temporaryOff,
      },
    );
    // A One Shot cue reaching its end stops (Absolute at once; with a Fade Out, after it)
    const ends = await page.evaluate(async (gid, cid) => {
      const pause = (ms) => new Promise((res) => { setTimeout(res, ms); });
      const fx = window.__check.show.groupPool.getFromId(gid).cuePool.cues
        .find((c) => c.id === cid);
      const look = () => ({
        state: fx.state, running: fx.animationId != null, releasing: fx.releasing,
      });
      const saved = { loopStyle: fx.loopStyle, duration: fx.duration, relative: fx.relative };
      fx.loopStyle = 0;
      fx.duration = 0.5;
      fx.relative = 0;
      fx.fadeIn.duration = 0;
      fx.fadeOut.duration = 0;
      fx.cue(true);
      await pause(1400);
      const atOnce = look();
      fx.fadeOut.duration = 0.25;
      fx.cue(true);
      await pause(1150);
      const fading = look();
      await pause(700);
      const faded = look();
      Object.assign(fx, saved);
      return { absolute: atOnce, fading, faded };
    }, found.group, ids.fx);
    check(
      'A One Shot effect at its end stops; one with a Fade Out fades out first, then stops (Replace too)',
      ends.absolute.state === 0 && !ends.absolute.running
        && ends.fading.state === 0 && ends.fading.releasing && ends.fading.running
        && !ends.faded.running,
      ends,
    );
    const errors = await page.evaluate(() => [...window.__check.errors, ...window.__appErrors]);
    check('No app error while cues are started and stopped', errors.length === 0, errors);
    // Deleting a cue that fades out stops it at once
    const deleted = await page.evaluate((gid, cid) => {
      const g = window.__check.show.groupPool.getFromId(gid);
      const c = g.cuePool.cues.find((q) => q.id === cid);
      c.triggerStyle = 0;
      c.cue(true);
      c.cue(false);
      const { releasing } = c;
      g.cuePool.delete(c);
      return { releasing, running: c.animationId != null };
    }, found.group, ids.scene);
    check(
      'Deleting a cue while it fades out takes it off Live at once',
      deleted.releasing && !deleted.running,
      deleted,
    );

    // Scenes: own fade times, from what the fixture shows, stay on, fade out (rest)
    const scene = await page.evaluate(async (gid, modules) => {
      const Live = (await window.__check.module(modules.live)).default;
      const g = window.__check.show.groupPool.getFromId(gid);
      const sc = g.cuePool.cues.find((c) => c.type === 0 && c.fixtureValues.length);
      if (!sc) return null;
      const fv = sc._fixtureValues.find((v) => v.channels.some((c) => c.active && !c.isFine));
      const ch = fv.channels.find((c) => c.active && !c.isFine);
      const accessor = fv.fixture.getQuickAccessor(ch);
      const value = () => Math.round(accessor.value.DMX);
      const target = Math.round(ch.value);
      const bar = Live.barDuration;
      const start = (mode) => {
        sc.relative = mode;
        sc.cue(true);
        Live.remove(sc.animationId);
        sc.animationId = Live.add(() => {});
        sc.deltaStart = 0;
      };
      const Claims = (await window.__check.module(modules.claims)).default;
      const frame = (fn) => {
        fn();
        Claims.settle();
      };
      const tick = (t) => frame(() => sc._update(t));
      sc.fadeIn.duration = 2;
      sc.fadeOut.duration = 1;
      const out = { target, name: sc.name, id: sc.id };
      fv.fixture.setQuickAccessor(ch, 10);
      start(0);
      tick(0);
      out.absStart = value();
      tick(2 * bar + 1);
      out.ended = { value: value(), state: sc.state, running: sc.animationId != null };
      sc.stopNow();
      // Stopped during its fade in: fades out, then rests
      start(0);
      tick(bar);
      out.absAtStop = value();
      sc.cue(false);
      out.stopState = sc.state;
      tick(2 * bar + 1);
      out.absEnd = { value: value(), running: sc.animationId != null };
      fv.fixture.setQuickAccessor(ch, 10);
      start(1);
      tick(0);
      out.relStart = value();
      tick(bar);
      out.relAtStop = value();
      sc.cue(false);
      tick(2 * bar + 1);
      out.relEnd = value();
      // An older scene: its Duration becomes its Fade In
      const S = sc.constructor;
      const data = JSON.parse(JSON.stringify(sc.showData));
      delete data.fadeIn.duration;
      delete data.fadeOut;
      const older = new S({
        ...data, duration: 4, fixtures: [], fixtureValues: [],
      });
      out.older = [older.fadeIn.duration, older.fadeOut.duration];
      // In a chase item: fades by their own times, shrunk in a short item
      sc.relative = 0;
      sc.fadeIn.duration = 1;
      sc.fadeOut.duration = 1;
      const factorAt = (t, length) => {
        frame(() => sc.playItem(t, length));
        return Number(sc.fadeFactor.toFixed(3));
      };
      sc.itemPlay.active = false;
      out.item = {
        twoBars: factorAt(bar / 2, 2 * bar),
        eightBars: factorAt(bar / 2, 8 * bar),
        heldInEight: factorAt(4 * bar, 8 * bar),
        shortIn: sc.itemFades(bar).fadeIn / bar,
        shortOut: sc.itemFades(bar).fadeOut / bar,
      };
      frame(() => sc.endItem());
      out.itemEnd = value();
      return out;
    }, found.group, PAGE_MODULES);
    if (!scene) {
      check('the demo group has a scene with values', false, scene);
      return;
    }
    check(
      'Scene (Replace): fades in from what the fixture shows and stays on once faded in; stopped during its fade in, it rests where it was (nothing underneath)',
      scene.absStart === 10 && scene.ended.value === scene.target && scene.ended.state === 1
        && scene.ended.running && scene.stopState === 0
        && scene.absEnd.value === scene.absAtStop && !scene.absEnd.running,
      scene,
    );
    check(
      'Scene (Layer): fades in from the value on the channel; stopped during its fade in, it rests where it was (nothing underneath)',
      scene.relStart === 10 && scene.relEnd === scene.relAtStop,
      scene,
    );
    check(
      'An older scene takes its Duration as its Fade In',
      scene.older[0] === 4 && scene.older[1] === 0,
      scene.older,
    );
    check(
      'Chase item: the fade follows the cue\'s time whatever the item length, holds, shrinks in a short item, rests at the end (nothing underneath)',
      scene.item.twoBars === scene.item.eightBars && scene.item.twoBars > 0
        && scene.item.twoBars < 1 && scene.item.heldInEight === 1
        && scene.item.shortIn === 0.5 && scene.item.shortOut === 0.5
        && scene.itemEnd === scene.target,
      scene.item,
    );

    // Cue Settings: no Duration or Loop Style for a scene
    await selectCueTile(page, scene);
    await wait(SETTLE_MS);
    const labels = await page.evaluate(() => [...document.querySelectorAll('.modifier_widget_cue_settings .label')]
      .filter((e) => e.getClientRects().length).map((e) => e.textContent.trim()));
    const sceneFades = await page.evaluate(() => ['.scene_fade_in', '.scene_fade_out']
      .map((s) => [...document.querySelectorAll(s)].some((e) => e.getClientRects().length)));
    check(
      'A scene shows no Duration or Loop Style, and both fade widgets',
      !labels.some((l) => /Duration|Loop Style/.test(l)) && sceneFades.every(Boolean),
      { labels, sceneFades },
    );

    // The chase item preview draws the fades as played
    const chase = await page.evaluate(() => {
      const { show } = window.__check;
      for (const grp of show.groupPool.groups) {
        const ch = grp.chasePool.chases.find((c) => c.cues.some((p) => p.items.length));
        if (ch) {
          ch.cues.forEach((p) => {
            p.cue.fadeIn.duration = 1;
            p.cue.fadeOut.duration = 0.5;
          });
          // One Shot: every item draws both fades (a Loop chase's edges continuing across the loop
          // draw none, checked below)
          ch.trigger = 1;
          window.curveChase = ch;
          const expected = ch.cues.flatMap((p) => p.items.map((it) => {
            const f = p.cue.itemFades(it.lengthMS, ch.continues(p, it), ch.runsOn(p, it));
            return [f.fadeIn / it.lengthMS, f.fadeOut / it.lengthMS];
          }));
          const view = document.querySelector('#app').__vue_app__.config.globalProperties.$view;
          view.openChase(grp.id, ch.id);
          return { expected };
        }
      }
      return null;
    });
    if (!chase) {
      check('the demo has a chase with items', false, chase);
      return;
    }
    await wait(800);
    const drawn = await page.evaluate(() => [...document.querySelectorAll('.widget_pool_timeline_item_cue_body_curve path')]
      .map((p) => p.getAttribute('d') || ''));
    const ratios = drawn.map((pathData) => {
      const m = /^M 0,[\d.]+ (?:C [^,]+, [^,]+, ([\d.]+) 0|L 0,0) L ([\d.]+),0/.exec(pathData);
      const end = /([\d.]+)[ ,]([\d.]+) Z$/.exec(pathData);
      if (!m || !end) return null;
      const width = Number(end[1]);
      return [Number(m[1] || 0) / width, (width - Number(m[2])) / width];
    });
    check(
      'Each chase item draws its Fade In and Fade Out over their played widths',
      ratios.length === chase.expected.length && ratios.every((r, i) => r
        && Math.abs(r[0] - chase.expected[i][0]) < 0.02
        && Math.abs(r[1] - chase.expected[i][1]) < 0.02),
      { ratios, expected: chase.expected, drawn: drawn.slice(0, 2) },
    );
    // Looping, an item over the whole chase continues across the loop: drawn flat
    const flat = await page.evaluate(async () => {
      const ch = window.curveChase;
      ch.trigger = 0;
      await new Promise((r) => { setTimeout(r, 400); });
      const whole = ch.cues
        .some((lane) => lane.items.some((it) => ch.continues(lane, it) && ch.runsOn(lane, it)));
      const paths = [...document.querySelectorAll('.widget_pool_timeline_item_cue_body_curve path')]
        .map((el) => el.getAttribute('d') || '');
      return {
        whole,
        paths: paths.map((data) => data.slice(0, 40)),
        curved: paths.some((data) => / C /.test(data)),
      };
    });
    check(
      'In a Loop chase, an item over the whole chase draws flat (it continues across the loop)',
      flat.whole && flat.paths.length > 0 && !flat.curved,
      flat,
    );
  },

  /** Cue families: one cue per family in a group, Replace and Layer, hand-back and rest,
   * start order, flashes, shared fixtures, chase items; tiles, Add Cue, Cue Settings and editors.
   * With the real clock, as in the app */
  async families(page) {
    await page.evaluate(async () => {
      const url = performance.getEntriesByType('resource').map((e) => e.name)
        .find((n) => n.includes('/plugins/eventbus.js'));
      const bus = (await import(url)).default;
      window.__appErrors = [];
      bus.on('app_error', (e) => window.__appErrors.push(String((e && e.message) || e)));
      const { show } = window.__check;
      const g = show.groupPool.groups[0];
      // Helpers for the checks below (demo group 0)
      window.fam = {
        g,
        // A cue by name, and family when several cues share it (an older Look split per family)
        cue: (name, family) => show.groupPool.groups.flatMap((x) => x.cuePool.cues)
          .find((c) => c.name === name && (!family || c.family === family)),
        fixture: (i) => g.fixturePool.fixtures[i],
        value: (fx, type) => fx.channels.find((c) => c.type === type).value.DMX,
        colour: (fx) => fx.channels.filter((c) => c.family === 1).map((c) => c.value.DMX).join('/'),
        held: (c) => c.heldFamilies.map((b, i) => (b ? 'ICPB'[i] : '')).join(''),
        // 'Name' or 'Name/family' keys
        state: (keys) => keys.map((k) => {
          const c = window.fam.cue(...k.split('/'));
          return `${k}:${c.state ? 'on' : 'off'}/${window.fam.held(c)}`;
        }).join(' '),
        allOff: () => show.groupPool.groups.forEach((x) => x.cuePool.cues.forEach((c) => {
          c.stopNow();
          c.releaseItem();
        })),
      };
    });
    const ev = (fn, ...args) => page.evaluate(fn, ...args);

    // Older show: each cue setting several families is split into one cue per family (the first
    // keeps its id, the others get new ones), its chase lanes copied; no priority; the show stays
    // saved; channels get their family from their attribute
    const loaded = await ev(() => {
      const { show } = window.__check;
      const { g } = window.fam;
      const fx = window.fam.fixture(0);
      const familyOf = (type) => 'ICPB'[fx.channels.find((c) => c.type === type).family] || '-';
      const keys = ['intensity', 'colour', 'position', 'beam'];
      return {
        cues: g.cuePool.cues.map((c) => `${c.id}:${c.name}:${c.family}`).join(' '),
        own: g.cuePool.cues.every((c) => c.usedFamilies.filter(Boolean).length === 1
          && c.usedFamilies[keys.indexOf(c.family)]),
        priorities: g.cuePool.cues.every((c) => c.priority === undefined
          && c.showData.priority === undefined),
        lanes: g.chasePool.chases[0].cues.filter((l) => l.cue.name === 'Cue 4')
          .map((l) => `${l.cue.family}:${l.items.map((it) => `${it.tick}/${it.length}`).join(',')}`),
        saved: show.isSaved,
        families: ['Dimmer', 'Shutter', 'Pan', 'Tilt', 'Zoom', 'Maintenance'].map(familyOf).join(''),
        colours: fx.channels.filter((c) => /^ColorAdd_/.test(c.attribute || ''))
          .every((c) => c.family === 1),
      };
    });
    const cue4Items = loaded.lanes.map((l) => l.split(':')[1]);
    check(
      'An older show: each Look is split into one cue per family it sets (the first keeps its id), each setting its family only, its chase lanes copied with the same items; no priority, saved; channels get their family from their attribute',
      loaded.cues === '0:Cue 0:intensity 9:Cue 0:colour 10:Cue 0:position 11:Cue 0:beam '
        + '4:Cue 4:intensity 12:Cue 4:colour 13:Cue 4:position 14:Cue 4:beam 6:Cue 5:colour '
        + '15:Cue 5:beam 2:Cue 6:colour 1:Cue 9:position 16:Cue 9:beam 8:Cue 8:colour'
        && loaded.own && loaded.priorities
        && same(loaded.lanes.map((l) => l.split(':')[0]), ['intensity', 'colour', 'position', 'beam'])
        && cue4Items[0] !== '' && cue4Items.every((i) => i === cue4Items[0])
        && loaded.saved && loaded.families === 'IIPPB-' && loaded.colours,
      loaded,
    );

    // The columns: the four families, each cue in its column, an add in each head
    await openGroup(page, 'Group 0');
    await wait(SETTLE_MS);
    const rowsNow = () => ev(() => [...document.querySelectorAll('.cuepool_widget .cue_column')]
      .map((column) => ({
        label: column.querySelector('.cue_column_label').textContent.trim(),
        now: column.querySelector('.cue_column_now_text').textContent.trim(),
        chips: [...column.querySelectorAll('.cue_chip')].map((c) => {
          const flags = ['playing', 'covered', 'selected'].filter((f) => c.classList.contains(f));
          return `${c.querySelector('.cue_chip_name').textContent.trim()}${flags.length ? `(${flags.join(',')})` : ''}`;
        }),
        values: [...column.querySelectorAll('.cue_chip')].map((c) => c.querySelector('.cue_chip_value')?.textContent.trim()),
        add: !!column.querySelector('.cue_column_head .cue_column_add'),
      })));
    const rows0 = await rowsNow();
    const chipNames = (row) => row.chips.map((c) => c.replace(/\(.*\)/, ''));
    const header0 = await ev(() => ({
      actions: [...document.querySelectorAll('.cuepool_widget .header .uikit_button')].map((e) => e.textContent.trim()),
      families: document.querySelectorAll('.cuepool_widget .cue_chip_families').length,
    }));
    check(
      'The cue pool shows one column per family (no Looks), each cue in its column by id, an add in each head, each row its value line; no on stage / blind toggle',
      same(rows0.map((r) => r.label), ['Intensity', 'Colour', 'Position', 'Beam'])
        && same(chipNames(rows0[0]), ['Cue 0', 'Cue 4'])
        && same(chipNames(rows0[1]), ['Cue 6', 'Cue 5', 'Cue 8', 'Cue 0', 'Cue 4'])
        && same(chipNames(rows0[2]), ['Cue 9', 'Cue 0', 'Cue 4'])
        && same(chipNames(rows0[3]), ['Cue 0', 'Cue 4', 'Cue 5', 'Cue 9'])
        && rows0[1].values[0] === 'Green' && rows0[1].values[2] === 'Colour · 1 bar'
        && rows0.every((r) => r.add && r.values.every((v) => typeof v === 'string'))
        && header0.actions.length === 0 && header0.families === 0,
      { rows0, header0 },
    );

    // The demo walk, with the play buttons: Cue 0's Intensity, Colour and Position effects, Cue 6
    // (a Layer colour scene) over Cue 0's colour, Cue 4's Replace colour effect over both, then
    // everything stopped
    const tile = async (name, family) => {
      const box = await page.evaluate((n, f) => {
        const el = [...document.querySelectorAll(`.cuepool_widget ${f ? `.cue_column_${f} ` : ''}.cue_chip`)]
          .find((e) => e.querySelector('.cue_chip_name')?.textContent.trim() === n);
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const r = el.querySelector('.cue_chip_play').getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      }, name, family);
      await page.mouse.click(box.x, box.y);
      await page.mouse.move(2, 2);
    };
    await ev(() => {
      window.fam.cue('Cue 6').fadeIn.duration = 0;
    });
    await tile('Cue 0', 'intensity');
    await tile('Cue 0', 'colour');
    await tile('Cue 0', 'position');
    await wait(1200);
    await tile('Cue 6', 'colour');
    await wait(1200);
    const walk1 = await ev(() => window.fam.state(['Cue 0/intensity', 'Cue 0/colour', 'Cue 0/position', 'Cue 6']));
    const now1 = (await rowsNow()).map((r) => r.now);
    await tile('Cue 4', 'colour');
    await wait(1200);
    const walk2 = await ev(() => window.fam.state(['Cue 0/colour', 'Cue 6', 'Cue 4/colour']));
    const now2 = (await rowsNow()).map((r) => r.now);
    await tile('Cue 4', 'colour');
    await tile('Cue 0', 'intensity');
    // The Position effect moves pan: read just before it stops
    const pan = await ev(() => window.fam.value(window.fam.fixture(0), 'Pan'));
    await tile('Cue 0', 'position');
    await wait(800);
    const walk3 = await ev(() => ({
      state: window.fam.state(['Cue 0/intensity', 'Cue 0/position', 'Cue 4/colour']),
      dimmers: window.fam.g.fixturePool.fixtures.map((f) => window.fam.value(f, 'Dimmer')),
      pan: window.fam.value(window.fam.fixture(0), 'Pan'),
    }));
    await wait(600);
    walk3.panLater = await ev(() => window.fam.value(window.fam.fixture(0), 'Pan'));
    const now3 = (await rowsNow()).map((r) => r.now);
    check(
      'Demo walk: each family plays its own cue; a Layer colour scene covers the colour effect without turning it off; NOW names each family\'s cue',
      walk1 === 'Cue 0/intensity:on/I Cue 0/colour:on/ Cue 0/position:on/P Cue 6:on/C'
        && same(now1, ['Cue 0', 'Cue 6', 'Cue 0', 'rest']),
      { walk1, now1 },
    );
    check(
      'Demo walk: a Replace colour effect turns off both colour cues it covers; the other families keep theirs',
      walk2 === 'Cue 0/colour:off/ Cue 6:off/ Cue 4/colour:on/C'
        && same(now2, ['Cue 0', 'Cue 4', 'Cue 0', 'rest']),
      { walk2, now2 },
    );
    check(
      'Demo walk: stopping the last cues rests Intensity (dimmers 0) and keeps Colour and Position (pan); NOW reads rest and kept',
      walk3.state === 'Cue 0/intensity:off/ Cue 0/position:off/ Cue 4/colour:off/'
        && walk3.dimmers.every((v) => v === 0) && Math.abs(walk3.pan - pan) <= 40
        && walk3.panLater === walk3.pan
        && same(now3, ['rest', 'kept: Cue 4', 'kept: Cue 0', 'rest']),
      { walk3, panBefore: pan, now3 },
    );

    // Main thread: four effects and a scene playing
    await probe(page, 'resetLongTasks');
    // Every part of four older cues (split per family): eleven cues
    await ev(() => window.fam.g.cuePool.cues
      .filter((c) => ['Cue 0', 'Cue 4', 'Cue 8', 'Cue 9'].includes(c.name))
      .forEach((c) => { c.relative = 1; c.cue(true); }));
    await wait(3000);
    const block = await probe(page, 'maxBlock');
    await ev(() => {
      window.fam.g.cuePool.cues
        .filter((c) => ['Cue 0', 'Cue 4', 'Cue 8', 'Cue 9'].includes(c.name))
        .forEach((c) => { c.relative = c.name === 'Cue 9' ? 1 : 0; });
      window.fam.allOff();
    });
    check('No main-thread block over 50 ms with eleven cues layered (four older cues, split per family)', block <= 50, { block });

    // The rules, with the real clock
    const rules = await ev(async () => {
      const pause = (ms) => new Promise((res) => { setTimeout(res, ms); });
      const f = window.fam;
      const out = {};
      const panNow = () => f.value(f.fixture(0), 'Pan');
      // A scene stays on (Cue 9's Position part)
      f.allOff();
      const s9 = f.cue('Cue 9', 'position');
      s9.fadeIn.duration = 0.25;
      s9.cue(true);
      await pause(2500);
      out.stays = { state: f.state(['Cue 9/position']), pan: panNow() };
      // Layer gives back, Replace turns off (Cue 0's Position effect)
      const c0 = f.cue('Cue 0', 'position');
      c0.relative = 1;
      c0.fadeIn.duration = 0;
      c0.fadeOut.duration = 0;
      c0.cue(true);
      await pause(900);
      out.layered = f.state(['Cue 9/position', 'Cue 0/position']);
      c0.cue(false);
      await pause(500);
      out.givenBack = { state: f.state(['Cue 9/position', 'Cue 0/position']), pan: panNow() };
      c0.relative = 0;
      c0.cue(true);
      await pause(900);
      out.replaced = f.state(['Cue 9/position', 'Cue 0/position']);
      f.allOff();
      // No priority: the cue started last takes the family (a priority an older show saved is
      // ignored)
      const prioData = { ...c0.showData, id: 61, priority: 150 };
      const old = f.g.addCue(prioData);
      old.cue(true);
      await pause(500);
      f.cue('Cue 4', 'position').cue(true);
      await pause(900);
      out.prioOn = f.state(['Cue 4/position']) + (old.state ? ' old:on' : ' old:off');
      f.allOff();
      f.g.deleteCue(old);
      // A flash covers, then hands back (Cue 0's Colour effect)
      const c0c = f.cue('Cue 0', 'colour');
      c0c.cue(true);
      await pause(500);
      const flash = f.cue('Cue 6');
      flash.triggerStyle = 1;
      flash.fadeOut.duration = 0;
      flash.cue(true);
      await pause(700);
      out.flashOn = f.state(['Cue 0/colour', 'Cue 6']);
      flash.cue(false);
      await pause(500);
      out.flashOff = f.state(['Cue 0/colour', 'Cue 6']);
      flash.triggerStyle = 0;
      f.allOff();
      // Two colour scenes in one group on different fixtures; the colour rule
      const red = f.g.addCue({
        id: 40, type: 0, name: 'Red', family: 'colour', color: '#E25D6A',
      });
      const blue = f.g.addCue({
        id: 41, type: 0, name: 'Blue', family: 'colour', color: '#5A71D3',
      });
      [red, blue].forEach((c) => { c.fadeIn.duration = 0; c.fadeOut.duration = 0; });
      red.fixtureValues.forEach((fv) => fv.setColor([255, 0, 0]));
      blue.fixtureValues.slice(8).forEach((fv) => fv.setColor([0, 0, 255]));
      red.cue(true);
      await pause(500);
      blue.cue(true);
      await pause(900);
      out.sameGroup = {
        state: f.state(['Red', 'Blue']), f1: f.colour(f.fixture(1)), f9: f.colour(f.fixture(9)),
      };
      f.allOff();
      red.cue(true);
      await pause(500);
      c0c.cue(true);
      await pause(900);
      const redChannel = f.fixture(0).channels.find((c) => c.attribute === 'ColorAdd_R');
      out.colourRule = { red: redChannel.value.DMX, state: f.state(['Red', 'Cue 0/colour']) };
      f.allOff();
      // Shared fixtures across groups: the newest wins per fixture
      const g1 = window.__check.show.groupPool.groups[1];
      f.g.fixturePool.fixtures.slice(0, 8).forEach((fx) => g1.addFixture(fx));
      const left = g1.addCue({
        id: 0, type: 0, name: 'Left', family: 'colour', color: '#5A71D3',
      });
      left.fadeIn.duration = 0;
      left.fixtureValues.forEach((fv) => fv.setColor([0, 0, 255]));
      red.cue(true);
      await pause(500);
      left.cue(true);
      await pause(900);
      out.shared = {
        state: f.state(['Red', 'Left']), f0: f.colour(f.fixture(0)), f12: f.colour(f.fixture(12)),
      };
      left.cue(false);
      await pause(500);
      out.sharedOff = { f0: f.colour(f.fixture(0)), f12: f.colour(f.fixture(12)) };
      f.allOff();
      // Layer fade in from the scene and back into it, with no jump
      s9.fadeIn.duration = 0;
      s9.cue(true);
      await pause(500);
      c0.relative = 1;
      c0.fadeIn.duration = 1;
      c0.fadeOut.duration = 1;
      // Pan on every frame, as written (after the merge), with the frame's time: a busy main thread
      // spaces frames out and the effect moves between them, so a jump is measured per 20 ms
      const Live = (await window.__check.module('/src/models/DMX/live.model.js')).default;
      const samples = [];
      const times = [];
      const sampler = Live.onFrame((time) => {
        const ch = f.fixture(0).channels.find((c) => c.type === 'Pan');
        samples.push(ch.value.DMX + (ch.fineChannels[0] ? ch.fineChannels[0].value.DMX / 255 : 0));
        times.push(time);
      });
      c0.cue(true);
      await pause(3000);
      c0.cue(false);
      await pause(2600);
      Live.offFrame(sampler);
      let jump = 0;
      for (let i = 1; i < samples.length; i++) {
        const steps = Math.max(1, (times[i] - times[i - 1]) / 20);
        jump = Math.max(jump, Math.abs(samples[i] - samples[i - 1]) / steps);
      }
      out.fades = {
        first: Math.round(samples[0]),
        last: Math.round(samples[samples.length - 1]),
        jump: Math.round(jump * 10) / 10,
      };
      c0.relative = 0;
      c0.fadeIn.duration = 0;
      c0.fadeOut.duration = 0;
      f.allOff();
      // Chase items: a red then a blue Replace colour scene; stopping releases them
      const chase = f.g.chasePool.chases[0];
      chase.cues.forEach((p) => p.items.slice()
        .forEach((it) => p.items.splice(p.items.indexOf(it), 1)));
      chase.cues.find((p) => p.cue === red || p.cue.name === 'Red').addRaw({ tickStart: 0, tickDuration: 64 });
      chase.cues.find((p) => p.cue === blue || p.cue.name === 'Blue').addRaw({ tickStart: 64, tickDuration: 64 });
      blue.fixtureValues.forEach((fv) => fv.setColor([0, 0, 255]));
      chase.duration = 2;
      chase.cue(true);
      const seen = new Set();
      for (let k = 0; k < 40; k++) {
        await pause(200);
        seen.add(`${f.held(red)}|${f.held(blue)}`);
      }
      chase.cue(false);
      await pause(300);
      out.chase = { seen: [...seen], released: !red.itemClaim && !blue.itemClaim };
      // Overlapping Replace items: the second turns the first off, which stays off (no swap)
      chase.cues.forEach((p) => p.items.slice()
        .forEach((it) => p.items.splice(p.items.indexOf(it), 1)));
      chase.cues.find((p) => p.cue === red || p.cue.name === 'Red').addRaw({ tickStart: 0, tickDuration: 128 });
      chase.cues.find((p) => p.cue === blue || p.cue.name === 'Blue').addRaw({ tickStart: 64, tickDuration: 128 });
      chase.duration = 3;
      chase.cue(true);
      const steps = [];
      for (let k = 0; k < 100; k++) {
        await pause(50);
        const step = `${f.held(red)}|${f.held(blue)}`;
        if (step !== steps[steps.length - 1]) steps.push(step);
      }
      // NOW names the item's cue and its chase
      const now = document.querySelector('.cuepool_widget .cue_column_colour .cue_column_now_text');
      out.overlapNow = { text: now ? now.textContent.trim() : null, chase: chase.name };
      chase.cue(false);
      await pause(300);
      out.overlap = steps;
      return out;
    });
    check(
      'A scene stays on after its fade-in, holding its family',
      rules.stays.state === 'Cue 9/position:on/P' && rules.stays.pan === 131,
      rules.stays,
    );
    check(
      'Layer plays over a scene without turning it off, and gives it back when stopped',
      rules.layered === 'Cue 9/position:on/ Cue 0/position:on/P'
        && rules.givenBack.state === 'Cue 9/position:on/P Cue 0/position:off/'
        && rules.givenBack.pan === 131,
      { layered: rules.layered, givenBack: rules.givenBack },
    );
    check('Replace turns off the scene it covers entirely', rules.replaced === 'Cue 9/position:off/ Cue 0/position:on/P', rules.replaced);
    check(
      'No priority: a newer Replace cue takes the family from one an older show saved at priority 150, and turns it off',
      rules.prioOn === 'Cue 4/position:on/P old:off',
      { on: rules.prioOn },
    );
    check(
      'A flash covers while held, then hands back without turning the effect off',
      rules.flashOn === 'Cue 0/colour:on/ Cue 6:on/C' && rules.flashOff === 'Cue 0/colour:on/C Cue 6:off/',
      { on: rules.flashOn, off: rules.flashOff },
    );
    check(
      'Each fixture follows the last press reaching it: a blue scene on fixtures 9-16 leaves the red one on 1-8, still playing',
      rules.sameGroup.state === 'Red:on/C Blue:on/C' && rules.sameGroup.f1 !== rules.sameGroup.f9
        && /\/255\//.test(`/${rules.sameGroup.f9}/`) && /\/255\//.test(`/${rules.sameGroup.f1}/`),
      rules.sameGroup,
    );
    check(
      'Colour moves whole: an effect driving Green and Blue over a red scene puts Red at 0',
      rules.colourRule.red === 0 && rules.colourRule.state === 'Red:off/ Cue 0/colour:on/C',
      rules.colourRule,
    );
    check(
      'Shared fixtures: the newer group wins its fixtures, the other keeps the rest, and gets them back',
      rules.shared.state === 'Red:on/C Left:on/C' && rules.shared.f0 !== rules.shared.f12
        && rules.sharedOff.f0 === rules.sharedOff.f12,
      { shared: rules.shared, off: rules.sharedOff },
    );
    check(
      'Layer fades in from the scene and back into it, with no jump (per 20 ms)',
      rules.fades.first === 131 && rules.fades.last === 131 && rules.fades.jump < 25,
      rules.fades,
    );
    check(
      'Chase items: one colour item holds Colour at a time; stopping the chase releases them',
      rules.chase.seen.every((v) => v !== 'C|C') && rules.chase.seen.includes('C|')
        && rules.chase.seen.includes('|C') && rules.chase.released,
      rules.chase,
    );
    check(
      'Overlapping Replace chase items: the second turns the first off for good (no swapping back); NOW names the cue and its chase',
      rules.overlap.filter((v) => v !== '|').join(' ') === 'C| |C'
        && rules.overlapNow.text === `Blue · ${rules.overlapNow.chase}`,
      { overlap: rules.overlap, now: rules.overlapNow },
    );

    // Add Cue from a column's add: a scene of the column's family, named after it, at its end
    await ev(() => window.fam.allOff());
    await openGroup(page, 'Group 0');
    await wait(SETTLE_MS);
    const addTo = async (label) => {
      const box = await ev((l) => {
        const column = [...document.querySelectorAll('.cuepool_widget .cue_column')]
          .find((r) => r.querySelector('.cue_column_label').textContent.trim() === l);
        const add = column.querySelector('.cue_column_add');
        add.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        const r = add.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      }, label);
      await page.mouse.click(box.x, box.y);
      await wait(600);
    };
    const rowOf = async (label) => (await rowsNow()).find((r) => r.label === label);
    const colourCount = await ev(() => window.fam.g.cuePool.cues.filter((c) => c.family === 'colour').length);
    await addTo('Colour');
    const sceneName = await ev(() => document.querySelector('.cue_popup input')?.value);
    const popupLabels = await ev(() => [...document.querySelectorAll('.cue_popup .label')]
      .map((e) => e.textContent.trim().replace(/:$/, '')));
    await click(page, '.popup .popup_validation .popup_ok');
    await wait(600);
    const madeScene = await ev((n) => {
      const c = window.fam.cue(n);
      return {
        cue: c && `${c.family}/type${c.type}/mode${c.relative}`,
        state: c && c.state,
        rows: [...document.querySelectorAll('.group_modifier .channels_widget')]
          .filter((w) => w.offsetParent)
          .flatMap((w) => [...w.querySelectorAll('.channel_select_text')].map((e) => e.textContent.trim())),
        colourPicker: [...document.querySelectorAll('.group_modifier .color_picker_widget')].some((e) => e.offsetParent),
        panTilt: [...document.querySelectorAll('.group_modifier .pantilt_widget')].some((e) => e.offsetParent),
        familyField: [...document.querySelectorAll('.cue_settings_family .uikit_select_textbox')]
          .filter((e) => e.offsetParent).map((e) => e.textContent.trim()),
      };
    }, sceneName);
    const colourRow1 = await rowOf('Colour');
    check(
      'Add Cue from the Colour column\'s add: a Replace scene named after the column ends it, selected and not playing; its editor shows colour channels, those of no family and the colour picker only',
      sceneName === `Colour ${colourCount + 1}` && madeScene.cue === 'colour/type0/mode0'
        && madeScene.state === 0
        && colourRow1.chips[colourRow1.chips.length - 1] === `${sceneName}(selected)`
        // The demo heads' six colour rows (four beam colours, two at "No function"), then their
        // Maintenance channel (no family)
        && madeScene.rows.length === 7 && madeScene.rows.includes('Beam red')
        && madeScene.colourPicker && !madeScene.panTilt
        && same(madeScene.familyField, ['Colour']) && !popupLabels.includes('Color'),
      {
        sceneName, madeScene, colourRow1, popupLabels,
      },
    );

    // Cue Settings: Name, Family | Trigger Style, Mode, with hints; no Priority
    const settings = await ev(() => {
      const w = [...document.querySelectorAll('.modifier_widget_cue_settings')].find((e) => e.offsetParent);
      const labels = [...w.querySelectorAll('.label')].map((e) => e.textContent.trim());
      const columns = [...w.querySelector('.modifier_widget_cue_settings_body').children]
        .map((c) => c.querySelectorAll('.label').length);
      const hints = ['.cue_settings_family', '.cue_settings_mode']
        .map((s) => (w.querySelector(s)?.getAttribute('title') || '').length > 0);
      return {
        labels, columns, hints, width: Math.round(w.getBoundingClientRect().width),
      };
    });
    const saved = await ev((n) => {
      const data = window.fam.cue(n).showData;
      return { family: data.family, priority: data.priority };
    }, sceneName);
    check(
      'Cue Settings: no Color or Priority; Name, Family | Trigger Style, Mode, with hints; the family is saved',
      settings.labels.join('|').replace(/:/g, '') === 'Name|Family|Trigger Style|Mode'
        && same(settings.columns, [2, 2]) && settings.hints.every(Boolean)
        && saved.family === 'colour' && saved.priority === undefined,
      { settings, saved },
    );

    // An effect from the Colour column's add: Type is a choice (Right picks Effect), Mode is
    // Replace, its Add Modulated Channel lists colour channels and those of no family
    await addTo('Colour');
    await ev(() => document.querySelector('.cue_popup_type .uikit_choice_row').focus());
    await page.keyboard.press('ArrowRight');
    await wait(SETTLE_MS);
    const keyed = await ev(() => [...document.querySelectorAll('.cue_popup_type .uikit_choice_option.selected')]
      .map((e) => e.textContent.trim()));
    const effectName = await ev(() => document.querySelector('.cue_popup input')?.value);
    await click(page, '.popup .popup_validation .popup_ok');
    await wait(600);
    const madeEffect = await ev((n) => {
      const c = window.fam.cue(n);
      const mode = [...document.querySelectorAll('.cue_settings_mode .uikit_select_textbox')]
        .filter((e) => e.offsetParent).map((e) => e.textContent.trim());
      return { cue: c && `${c.family}/type${c.type}/mode${c.relative}`, mode };
    }, effectName);
    await click(page, '.modifier_widget_effect_channels .uikit_button', 'add');
    const colourOffered = await ev(() => {
      const popup = [...document.querySelectorAll('.popup_fx_channels')].find((e) => e.offsetParent);
      return popup ? [...popup.querySelectorAll('.uikit_list_item')]
        .map((e) => e.querySelector('h4')?.textContent.trim() || e.textContent.trim()) : null;
    });
    await page.keyboard.press('Escape');
    await wait(SETTLE_MS);
    check(
      'An effect from the Colour column\'s add: Right picks Effect, named after the column, in Replace mode; Add Modulated Channel lists colour channels and those of no family',
      same(keyed, ['Effect']) && effectName === `Colour ${colourCount + 2}`
        && madeEffect.cue === 'colour/type1/mode0'
        && same(madeEffect.mode, ['Replace']) && Array.isArray(colourOffered) && colourOffered.length > 0
        && colourOffered.includes('Red') && colourOffered.some((t) => /Maintenance/i.test(t))
        && !colourOffered.some((t) => /^(Pan|Tilt|Dimmer|Shutter|Zoom)$/.test(t)),
      {
        keyed, effectName, madeEffect, colourOffered,
      },
    );

    // Dragging the second row of the Colour column by its grip above the first puts it first (the
    // list's drag: rows slide apart), saved in the show
    const colourBefore = chipNames(await rowOf('Colour'));
    const grip = await ev(() => {
      const column = [...document.querySelectorAll('.cuepool_widget .cue_column')]
        .find((r) => r.querySelector('.cue_column_label').textContent.trim() === 'Colour');
      const rows = [...column.querySelectorAll('.uikit_list_item')];
      rows[0].scrollIntoView({ block: 'nearest' });
      const handle = rows[1].querySelector('.uikit_list_item_handle').getBoundingClientRect();
      const first = rows[0].getBoundingClientRect();
      return {
        x: handle.x + handle.width / 2, y: handle.y + handle.height / 2, top: first.y + 4,
      };
    });
    await page.mouse.move(grip.x, grip.y);
    await page.mouse.down();
    await page.mouse.move(grip.x, grip.y - 10, { steps: 3 });
    await page.mouse.move(grip.x, grip.top, { steps: 8 });
    await page.mouse.up();
    await page.mouse.move(2, 2);
    await wait(SETTLE_MS);
    const reordered = (await rowOf('Colour')).chips.map((c) => c.replace(/\(.*\)/, ''));
    const savedOrder = await ev(() => window.__check.show.showData.groups[0].cues
      .filter((c) => c.family === 'colour').sort((a, b) => a.id - b.id).map((c) => c.name));
    const expectedOrder = [colourBefore[1], colourBefore[0], ...colourBefore.slice(2)];
    check(
      'Dragging a row by its grip above the first of its column puts it first, and the order is saved',
      same(reordered, expectedOrder) && same(savedOrder, reordered),
      { reordered, savedOrder, colourBefore },
    );
    // Keys, as in lists: the column has focus after the drag, Down selects the next row
    const viewCue = () => ev(() => document.querySelector('#app').__vue_app__.config.globalProperties.$view.cue?.name);
    const beforeKey = await viewCue();
    await page.keyboard.press('ArrowDown');
    await wait(SETTLE_MS);
    const afterKey = await viewCue();
    check(
      'Rows are list rows: after the drag the moved row is selected, Down selects the next one',
      beforeKey === expectedOrder[0] && afterKey === expectedOrder[1],
      { beforeKey, afterKey },
    );

    // NOW only shows: a click on it changes nothing, and a held family shows no reset
    await tile('Cue 6', 'colour');
    await wait(800);
    const beforeClick = (await rowOf('Colour')).now;
    await click(page, '.cuepool_widget .cue_column_colour .cue_column_now_text');
    await wait(600);
    const afterClick = await ev(() => ({
      state: window.fam.cue('Cue 6').state,
      reset: !!document.querySelector('.cuepool_widget .cue_column_colour .cue_column_reset'),
    }));
    afterClick.now = (await rowOf('Colour')).now;
    await tile('Cue 6', 'colour');
    await wait(600);
    check(
      'NOW only shows: clicking the Colour column\'s NOW naming Cue 6 leaves it playing; no reset while it holds Colour',
      beforeClick === 'Cue 6' && afterClick.state === 1 && afterClick.now === 'Cue 6' && !afterClick.reset,
      { beforeClick, afterClick },
    );

    // A chip shows an edit at once: the scene's colour set as the colour picker does
    const refreshed = await ev(async (n) => {
      const chipOf = (name) => [...document.querySelectorAll('.cuepool_widget .cue_chip')]
        .find((e) => e.querySelector('.cue_chip_name')?.textContent.trim() === name);
      window.fam.cue(n).fixtureValues.forEach((fv) => fv.setColor([0, 0, 255]));
      await new Promise((res) => { requestAnimationFrame(() => requestAnimationFrame(res)); });
      const chip = chipOf(n);
      return {
        picture: chip.querySelector('.picture_fill')?.style.background || '',
        value: chip.querySelector('.cue_chip_value')?.textContent.trim(),
      };
    }, sceneName);
    check(
      'A chip shows an edit at once: a scene set blue (as the colour picker does) pictures blue and reads "Blue"',
      refreshed.picture.includes('rgb(0, 0, 255)') && refreshed.value === 'Blue',
      refreshed,
    );

    // Programming is blind: a click on a row only opens its cue (the list's selection); the stage
    // and NOW stay
    await ev(() => window.fam.allOff());
    await wait(400);
    const rowLook = (n) => ev((name) => {
      const chips = [...document.querySelectorAll('.cuepool_widget .cue_column_colour .cue_chip')];
      const chip = chips.find((e) => e.querySelector('.cue_chip_name')?.textContent.trim() === name);
      const row = chip.closest('.uikit_list_item');
      return {
        selected: row.classList.contains('selected'),
        kept: chip.classList.contains('kept'),
        fill: row.querySelector('.cue_chip_fill')?.style.width || null,
        play: chip.querySelector('.cue_chip_play').title,
        plays: chips.map((e) => getComputedStyle(e.querySelector('.cue_chip_play')).opacity),
        stopProgress: Math.round(window.fam.cue(name).stopProgress * 100),
      };
    }, n);
    const stageColour = () => ev(() => window.fam.colour(window.fam.fixture(0)));
    const blindBefore = { colour: await stageColour(), now: (await rowOf('Colour')).now };
    await selectCueTile(page, sceneName);
    await page.mouse.move(2, 2);
    await wait(500);
    const blind = {
      state: await ev((n) => window.fam.cue(n).state, sceneName),
      selected: await viewCue(),
      colour: await stageColour(),
      now: (await rowOf('Colour')).now,
      row: await rowLook(sceneName),
    };
    check(
      'Programming is blind: clicking a row opens its cue (the list\'s selection) without playing it; the stage and NOW stay; with the pointer away, no play button shows',
      blind.state === 0 && blind.selected === sceneName && blind.colour === blindBefore.colour
        && blind.now === blindBefore.now && blind.row.selected && blind.row.fill === null
        && blind.row.plays.every((o) => o === '0'),
      { blindBefore, blind },
    );

    // The play button plays it with its Fade In: the row fills with its progress
    await ev((n) => {
      const c = window.fam.cue(n);
      c.fadeIn.duration = 2;
      c.fadeOut.duration = 0;
    }, sceneName);
    await tile(sceneName, 'colour');
    await wait(900);
    const early = await rowLook(sceneName);
    const playingNow = (await rowOf('Colour')).now;
    const playOpacity = await ev((name) => {
      const chip = [...document.querySelectorAll('.cuepool_widget .cue_column_colour .cue_chip')]
        .find((e) => e.querySelector('.cue_chip_name')?.textContent.trim() === name);
      return getComputedStyle(chip.querySelector('.cue_chip_play')).opacity;
    }, sceneName);
    check(
      'A playing row fills with its progress over its Fade In, its stop button shown over its picture with the pointer away; NOW names it',
      parseInt(early.fill, 10) > 0 && parseInt(early.fill, 10) < 100 && early.play === 'Stop'
        && playOpacity === '1' && playingNow === sceneName,
      { early, playOpacity, playingNow },
    );

    // Kept: stopped before the end of its Fade In, nobody else holding Colour, the fixtures keep
    // the mix reached and its row keeps its fill where it stopped; a click on NOW changes nothing;
    // another colour cue takes Colour and the fill goes
    await wait(900);
    await tile(sceneName, 'colour');
    await wait(800);
    const kept = { now: (await rowOf('Colour')).now, row: await rowLook(sceneName) };
    await wait(1200);
    kept.later = await rowLook(sceneName);
    await click(page, '.cuepool_widget .cue_column_colour .cue_column_now_text');
    await wait(400);
    kept.afterClick = (await rowOf('Colour')).now;
    kept.reset = await ev(() => document.querySelectorAll('.cuepool_widget .cue_column_reset').length);
    await tile('Cue 6', 'colour');
    await wait(800);
    const taken = { now: (await rowOf('Colour')).now, row: await rowLook(sceneName) };
    await tile('Cue 6', 'colour');
    await wait(400);
    const keptFill = parseInt(kept.row.fill, 10);
    check(
      'Kept: stopped during its Fade In, NOW reads "kept:" the scene and its row keeps its fill where it stopped, with its play button; a click on NOW changes nothing; no reset; another colour cue takes Colour and the fill goes',
      kept.now === `kept: ${sceneName}` && kept.row.kept && kept.row.play === 'Play'
        && keptFill > 5 && keptFill < 95 && keptFill === kept.row.stopProgress
        && kept.later.fill === kept.row.fill && kept.afterClick === kept.now && kept.reset === 0
        && taken.now === 'Cue 6' && taken.row.fill === null && !taken.row.kept,
      { kept, taken },
    );

    // Hovering a row shows its play button over its dimmed picture; the 3D highlight stays
    const highlightNow = () => ev(() => {
      const view = document.querySelector('#app').__vue_app__.config.globalProperties.$view;
      return view.highlight.ids.join(',');
    });
    const highlightBefore = await highlightNow();
    const hoverBox = await ev(() => {
      const el = [...document.querySelectorAll('.cuepool_widget .cue_chip')]
        .find((e) => e.querySelector('.cue_chip_name')?.textContent.trim() === 'Cue 9');
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const r = el.getBoundingClientRect();
      return { x: r.x + (r.width * 2) / 3, y: r.y + r.height / 2 };
    });
    await page.mouse.move(hoverBox.x, hoverBox.y);
    await wait(400);
    const hovered = await ev(() => {
      const el = [...document.querySelectorAll('.cuepool_widget .cue_chip')]
        .find((e) => e.querySelector('.cue_chip_name')?.textContent.trim() === 'Cue 9');
      return {
        play: getComputedStyle(el.querySelector('.cue_chip_play')).opacity,
        picture: getComputedStyle(el.querySelector('.uikit_cue_picture')).opacity,
        preview: document.querySelector('#app').__vue_app__.config.globalProperties.$view.previewIds,
      };
    });
    hovered.highlight = await highlightNow();
    await page.mouse.move(2, 2);
    await wait(SETTLE_MS);
    check(
      'Hovering a row shows its play button over its dimmed picture; the 3D highlight doesn\'t change',
      hovered.play === '1' && Number(hovered.picture) < 1 && hovered.preview === null
        && hovered.highlight === highlightBefore,
      { hovered, highlightBefore },
    );

    // Pictures: an effect's wave is drawn over one cycle whatever its frequency, its waves layered
    // (one line each); a Position effect's path fills its picture
    const pictures = await ev(async () => {
      const frame = () => new Promise((res) => {
        requestAnimationFrame(() => requestAnimationFrame(res));
      });
      const chipOf = (id) => document.querySelector(`.cuepool_widget .cue_chip[data-cue="${id}"]`);
      const lines = (id) => [...chipOf(id).querySelectorAll('.uikit_cue_picture path')]
        .map((e) => e.getAttribute('d'));
      const fx = window.fam.cue('Cue 0', 'intensity');
      const wave = fx.channels[0];
      const before = wave.frequency;
      wave.frequency = 1;
      await frame();
      const slow = lines(fx.id)[0];
      wave.frequency = 8;
      await frame();
      const fast = lines(fx.id)[0];
      wave.frequency = before;
      await frame();
      const pos = window.fam.cue('Cue 4', 'position');
      const nums = (lines(pos.id)[0] || '').match(/-?[\d.]+/g).map(Number);
      const xs = nums.filter((v, i) => i % 2 === 0);
      const ys = nums.filter((v, i) => i % 2 === 1);
      const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
      return {
        same: slow === fast,
        layered: lines(fx.id).length === fx.channels.length,
        waves: fx.channels.length,
        span: Math.round(span),
      };
    });
    check(
      'Pictures: a wave reads the same at 1 and 8 cycles per pass, one line per wave; a Position effect\'s path fills its picture',
      pictures.same && pictures.layered && pictures.span >= 75 && pictures.span <= 82,
      pictures,
    );
    await ev(() => window.fam.allOff());

    // The chase timeline by family: lanes under family heads, each head draws who holds it, an
    // item turned off by a Replace item is dimmed from there (Red then an overlapping Blue)
    await ev(() => {
      const { g } = window.fam;
      const chase = g.chasePool.chases[0];
      document.querySelector('#app').__vue_app__.config.globalProperties.$view.openChase(g.id, chase.id);
    });
    await wait(800);
    const timeline = await ev(() => {
      const shown = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.offsetParent);
      const items = shown('.widget_pool_timeline_item_cue');
      const titleOf = (name) => items.find((e) => e.querySelector('.widget_pool_timeline_item_cue_text')?.textContent.trim() === name);
      return {
        heads: shown('.widget_pool_timeline_family').map((e) => e.querySelector('h4').textContent.trim()),
        colour: shown('.widget_pool_timeline_family_row')
          .map((row) => [...row.querySelectorAll('.widget_pool_timeline_holder')].map((h) => h.textContent.trim()).join('>'))
          .find((t) => t.includes('Red')),
        red: titleOf('Red')?.title.split('\n'),
        redOff: !!titleOf('Red')?.querySelector('.widget_pool_timeline_item_off'),
        pictures: items.filter((e) => e.querySelector('.uikit_cue_picture')).length === items.length,
        lanes: shown('.widget_pool_timeline_item').length,
        intensity: window.fam.g.chasePool.chases[0].cues.filter((l) => l.cue.family === 'intensity').length,
      };
    });
    // A click on a family's head folds its lanes; another shows them again (the timeline scrolled
    // to its top: scrolled to the edge, the first head would sit under Fold Cues)
    const headOf = (name) => ev((n) => {
      document.querySelectorAll('.widget_pool_timeline_grid_wrapper').forEach((w) => { w.scrollTop = 0; });
      const head = [...document.querySelectorAll('.widget_pool_timeline_family')]
        .find((e) => e.querySelector('h4').textContent.trim() === n);
      const r = head.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }, name);
    const intensityHead = await headOf('Intensity');
    await page.mouse.click(intensityHead.x, intensityHead.y);
    await wait(SETTLE_MS);
    const lanesFolded = await ev(() => [...document.querySelectorAll('.widget_pool_timeline_item')]
      .filter((e) => e.offsetParent).length);
    await page.mouse.click(intensityHead.x, intensityHead.y);
    await wait(SETTLE_MS);
    const lanesBack = await ev(() => [...document.querySelectorAll('.widget_pool_timeline_item')]
      .filter((e) => e.offsetParent).length);
    check(
      'Chase timeline: lanes under family heads; the Colour head draws Red then Blue; Red is turned off by Blue at 2.0, dimmed from there; items show their cue\'s picture',
      same(timeline.heads, ['Intensity', 'Colour', 'Position', 'Beam']) && timeline.colour === 'Red>Blue'
        && Array.isArray(timeline.red) && timeline.red.includes('Turned off by Blue at 2.0') && timeline.redOff
        && timeline.pictures,
      timeline,
    );
    check(
      'Chase timeline: a click on the Intensity head folds its lanes; another shows them again',
      timeline.intensity > 0 && lanesFolded === timeline.lanes - timeline.intensity
        && lanesBack === timeline.lanes,
      {
        lanes: timeline.lanes, intensity: timeline.intensity, lanesFolded, lanesBack,
      },
    );
    await openGroup(page, 'Group 0');
    await wait(SETTLE_MS);

    // A Position effect's Add Modulated Channel lists Pan, Tilt and the channels of no family
    const position = await ev(() => {
      const c = window.fam.g.addCue({
        id: 60, type: 1, name: 'Position 60', family: 'position', color: '#5A71D3',
      });
      const view = document.querySelector('#app').__vue_app__.config.globalProperties.$view;
      view.selectCue(c.id);
      return c.family;
    });
    await wait(600);
    await click(page, '.modifier_widget_effect_channels .uikit_button', 'add');
    const offered = await ev(() => {
      const popup = [...document.querySelectorAll('.popup_fx_channels')].find((e) => e.offsetParent);
      return popup ? [...popup.querySelectorAll('.uikit_list_item')].map((e) => e.querySelector('h4')?.textContent.trim() || e.textContent.trim()) : null;
    });
    await page.keyboard.press('Escape');
    check(
      'A Position effect\'s Add Modulated Channel lists Pan, Tilt and the channels of no family only',
      position === 'position' && Array.isArray(offered) && offered.includes('Pan')
        && offered.includes('Tilt') && offered.some((t) => /Maintenance/i.test(t))
        && !offered.some((t) => /^(Dimmer|Shutter|Zoom|Red|Green|Blue|White)$/.test(t)),
      offered,
    );

    // The master column has Back (◀, an icon) and GO where groups have Isolate, Blackout (DBO) and
    // Release (every group's); no HELD tile anywhere
    const master = await ev(() => ({
      buttons: [...document.querySelectorAll('.group_pool .uikit_cue_container.master .uikit_button')]
        .map((e) => e.textContent.trim().toLowerCase()),
      held: document.querySelectorAll('.master_release').length,
    }));
    check(
      'The master column has Back and GO, Blackout (DBO) and Release, no Isolate, and no tile shows HELD',
      same(master.buttons, ['', 'go', 'blackout', 'release']) && master.held === 0,
      master,
    );
    const errors = await ev(() => [...window.__check.errors, ...window.__appErrors]);
    check('No app error', errors.length === 0, errors);
  },

  /** Each group and universe comes back to its last selection */
  async memory(page) {
    const d = await demo(page);
    const [g0, g1] = d.groups;
    await openGroup(page, g0.name);
    const cue = g0.cues[Math.min(2, g0.cues.length - 1)];
    await selectCueTile(page, cue);
    const [fa, , fb] = g0.fixtures;
    await clickRow(page, '.modifier_widget_fixture_pool', fa);
    await clickRow(page, '.modifier_widget_fixture_pool', fb, ['Meta']);
    const before = await probe(page, 'fixturePool');
    check('group 0: cue and two fixtures selected', (await probe(page, 'selectedCue')) === cue.name && same(before.selected, [fa, fb].sort((a, b) => a - b)), { cue: await probe(page, 'selectedCue'), before });
    await openGroup(page, g1.name);
    await openGroup(page, g0.name);
    check('back in group 0: the same cue is selected', (await probe(page, 'selectedCue')) === cue.name, await probe(page, 'selectedCue'));
    check('back in group 0: the same fixtures are selected', same((await probe(page, 'fixturePool')).selected, before.selected), await probe(page, 'fixturePool'));
    const u = d.universes[0];
    await openUniverse(page, u.id);
    const fixture = u.fixtures[Math.min(3, u.fixtures.length - 1)];
    await clickRow(page, '.modifier_widget_fixture_pool', fixture);
    await openGroup(page, g1.name);
    await openUniverse(page, u.id);
    check('back in universe 0: the same fixture is selected', same((await probe(page, 'fixturePool')).selected, [fixture]), await probe(page, 'fixturePool'));
  },

  /** In a group, the fixture pool and the scene's fixture list share one selection */
  async shared(page) {
    const d = await demo(page);
    const g = d.groups.find((gr) => gr.cues.some((c) => c.type === 0)) || d.groups[0];
    await openGroup(page, g.name);
    const scene = g.cues.find((c) => c.type === 0);
    await selectCueTile(page, scene);
    const target = g.fixtures[Math.min(1, g.fixtures.length - 1)];
    await clickRow(page, '.scene_fixtures', target);
    const sceneList = await probe(page, 'sceneList');
    const pool = await probe(page, 'fixturePool');
    check('selecting in the scene list selects the same fixture in the fixture pool', same(pool.selected, [target]) && same(sceneList.selected, [target]), { sceneList, pool });
    check('the scene list (clicked) shows focused rows, the pool selected but unfocused', sceneList.focused && !pool.focused, { sceneList, pool });
    await clickRow(page, '.modifier_widget_fixture_pool', target);
    const sceneList2 = await probe(page, 'sceneList');
    const pool2 = await probe(page, 'fixturePool');
    check('clicking in the pool swaps the focused style', pool2.focused && !sceneList2.focused, { sceneList2, pool2 });
  },

  /** The 3D highlight is exactly the selection of the panel in view */
  async highlight(page) {
    const d = await demo(page);
    const u = d.universes[0];
    await openUniverse(page, u.id);
    const [a, b] = [u.fixtures[1], u.fixtures[2]];
    await clickRow(page, '.modifier_widget_fixture_pool', a);
    await clickRow(page, '.modifier_widget_fixture_pool', b, ['Meta']);
    check('universe: highlight == the two selected fixtures', same(await probe(page, 'highlighted'), [a, b].sort((x, y) => x - y)), await probe(page, 'highlighted'));
    const g = d.groups[0];
    await openGroup(page, g.name);
    const pool = await probe(page, 'fixturePool');
    check('group: highlight == the group fixture pool selection', same(await probe(page, 'highlighted'), pool.selected), { highlighted: await probe(page, 'highlighted'), pool });
    await openUniverse(page, u.id);
    check('back to the universe: highlight == its selection again', same(await probe(page, 'highlighted'), (await probe(page, 'fixturePool')).selected), { highlighted: await probe(page, 'highlighted'), pool: await probe(page, 'fixturePool') });
  },

  /** Deleting what is in view falls back, without errors or stale panels */
  async deletes(page) {
    const d = await demo(page);
    const g = d.groups[0];
    await openGroup(page, g.name);
    const cue = g.cues[Math.min(2, g.cues.length - 1)];
    await selectCueTile(page, cue);
    await press(page, 'Delete');
    await submitTopPopup(page);
    // By id: names repeat once older cues are split per family
    const remaining = await page.evaluate((gid) => window.__check.show.groupPool.getFromId(gid).cuePool.cues.map((c) => ({ id: c.id, name: c.name || `Cue${c.id}` })), g.id);
    const shown = await probe(page, 'selectedCue');
    check('deleting the cue in view: it is gone and a remaining cue is shown', !remaining.some((c) => c.id === cue.id) && remaining.some((c) => c.name === shown), { remaining, shown, deleted: cue });
    const victim = d.groups[d.groups.length - 1];
    await openGroup(page, victim.name);
    await press(page, 'Delete');
    await submitTopPopup(page);
    const groupsLeft = await page.evaluate(
      () => window.__check.show.groupPool.groups.map((gr) => gr.name),
    );
    check('deleting the group in view: the first group is shown', !groupsLeft.includes(victim.name) && (await probe(page, 'groupName')) === groupsLeft[0] && (await probe(page, 'selectedGroup')) === groupsLeft[0], { groupsLeft, shown: await probe(page, 'groupName'), marked: await probe(page, 'selectedGroup') });
    const u = d.universes[0];
    await openUniverse(page, u.id);
    const fixture = u.fixtures[Math.min(3, u.fixtures.length - 1)];
    await clickRow(page, '.modifier_widget_fixture_pool', fixture);
    await unfoldUniverse(page, u.id);
    const trashed = await click(page, `.patch_bay .uikit_list_item[data-key$="id:${fixture}"] .uikit_list_item_delete`);
    check('the patch bay shows the fixture with its trash icon', trashed);
    await submitTopPopup(page);
    const pool = await probe(page, 'fixturePool');
    const alive = await page.evaluate(
      () => window.__check.show.fixturePool.fixtures.map((f) => f.id),
    );
    check('deleting the selected fixture from the patch bay: a remaining fixture is selected', !alive.includes(fixture) && pool.selected.length === 1 && alive.includes(pool.selected[0]), { pool, deleted: fixture });
    const errors = await page.evaluate(() => window.__check.errors);
    const errorPopup = (await probe(page, 'popups')).some((t) => /error/i.test(t));
    check('no error raised or reported', !errors.length && !errorPopup, { errors, popups: await probe(page, 'popups') });
  },

  /** Keys go to one place: the top popup, the focused block, then global shortcuts */
  async keys(page) {
    const d = await demo(page);
    const u = d.universes[0];
    await openUniverse(page, u.id);
    await clickRow(page, '.modifier_widget_fixture_pool', u.fixtures[1]);
    await click(page, '.modifier_widget_fixture_pool .uikit_widget_header .uikit_button, .modifier_widget_fixture_pool .uikit_button', /add/i);
    const opened = await probe(page, 'popups');
    const count = await probe(page, 'fixtureCount');
    await press(page, 'Delete');
    const now = await probe(page, 'popups');
    check(
      'Delete with a popup open deletes nothing and opens no confirmation',
      opened.length === 1 && (await probe(page, 'fixtureCount')) === count
        && !now.some((t) => /delete/i.test(t)),
      { opened, now },
    );
    await press(page, 'Escape');
    const g = d.groups[0];
    await openGroup(page, g.name);
    await clickRow(page, '.modifier_widget_fixture_pool', g.fixtures[0]);
    await press(page, 'Delete');
    const popups = await probe(page, 'popups');
    check('Delete in the focused fixture pool opens only its confirmation', popups.length === 1 && /delete items/i.test(popups[0]), popups);
    const layersBefore = await page.evaluate(() => {
      const view = document.querySelector('#app').__vue_app__.config.globalProperties.$view;
      return view ? view.layers.map((l) => (l.el ? l.el.querySelector('.header h3')?.textContent || 'untitled' : 'no element')) : null;
    });
    await press(page, 'Escape');
    const left = await popupsAfterClosing(page, 0);
    check('Escape closes that confirmation', left.length === 0, { popups: left, layersBefore });
    // typing in a field never triggers a shortcut (Shift+N: new show, Space: play/pause)
    const liveUrl = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name).find((n) => n.includes('/models/DMX/live.model.js')));
    const liveState = () => page.evaluate(async (l) => (await import(l)).default.state, liveUrl);
    const stateBefore = await liveState();
    await click(page, '.modifier_widget_fixture_pool .uikit_list_searchbox input');
    const typing = await page.evaluate(() => document.activeElement.tagName);
    await page.keyboard.type('New name');
    await wait(SETTLE_MS);
    check(
      'typing "New name" in a field opens no popup and leaves playback alone',
      typing === 'INPUT' && (await probe(page, 'popups')).length === 0
        && (await liveState()) === stateBefore,
      {
        typing, popups: await probe(page, 'popups'), stateBefore, after: await liveState(),
      },
    );
    await page.keyboard.down('Meta'); await page.keyboard.press('a'); await page.keyboard.up('Meta');
    await page.keyboard.press('Backspace');
    // Ctrl+S saves from every panel
    for (const [label, open] of [['universe', () => openUniverse(page, u.id)], ['group', () => openGroup(page, g.name)]]) {
      await open();
      const marker = `check-${label}-${Date.now()}`;
      await page.evaluate((m) => { window.__check.show.name = m; }, marker);
      await press(page, 's', [MOD_KEY]);
      const saved = await page.evaluate(() => window.__saved.read());
      check(`Ctrl+S (⌘S on a Mac) saves from the ${label} panel`, saved.includes(marker));
    }
  },

  /** Popups stack, Escape closes the top one, switching panel closes the panel's popups */
  async popups(page) {
    const d = await demo(page);
    const u = d.universes[0];
    await openUniverse(page, u.id);
    await click(page, '.modifier_widget_fixture_pool .uikit_button', /add/i);
    const patch = await probe(page, 'popups');
    const busUrl = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name).find((n) => n.includes('/plugins/eventbus.js')));
    await page.evaluate(async (b) => { (await import(b)).default.emit('app_error', new Error('check: an import failed')); }, busUrl);
    await wait(SETTLE_MS);
    const both = await probe(page, 'popups');
    await press(page, 'Escape');
    const after = await popupsAfterClosing(page, 1);
    check(
      'an error over the patch popup: Escape closes only the error',
      both.length === 2 && after.length === 1 && same(after, patch),
      { patch, both, after },
    );
    if (!(await probe(page, 'popups')).length) {
      await click(page, '.modifier_widget_fixture_pool .uikit_button', /add/i);
    }
    const before = await probe(page, 'popups');
    await openGroup(page, d.groups[0].name);
    const afterSwitch = await popupsAfterClosing(page, 0);
    check(
      'opening a group closes the universe patch popup',
      before.length === 1 && afterSwitch.length === 0,
      { before, after: afterSwitch },
    );
  },

  /** Group knobs, Isolate, Blackout, the grand master and DBO: what is sent, and what they show */
  async masters(page) {
    // A dimmerless RGB PAR and a 16-bit dimmer join group 0's Auras; the MAC 600 makes group 1.
    // Scenes with fixed values, no fades: frames are exact
    const setup = await page.evaluate(async () => {
      const { show } = window.__check;
      const library = '/src/models/fixtures/fixture.library.js';
      const { default: FL } = await window.__check.module(library);
      const u2 = show.universePool.universes[2];
      const add = async (model, mode, chStart) => {
        const profile = await FL.getProfile('ofl', 'generic', model);
        const fixture = show.fixturePool.addRaw({
          profile,
          manufacturer: 'generic',
          model,
          name: model,
          category: 'Color Changer',
          mode,
          universe: u2.id,
          chStart,
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
        });
        u2.patchFixture(fixture);
        return fixture;
      };
      const par = await add('rgb-fader', '8 bit', 0);
      const deep = await add('drgb-fader', '16 bit Dimmer', 10);
      const [g0, g1] = show.groupPool.groups;
      g0.addFixture(par);
      g0.addFixture(deep);
      const first = g0.fixturePool.fixtures[0];
      const head = show.fixturePool.fixtures
        .find((f) => f.universe !== first.universe && f !== par && f !== deep);
      g1.addFixture(head);
      const aura = g0.fixturePool.fixtures[0];
      const index = (f, re, fine = false) => f.channels
        .findIndex((c) => re.test(c.attribute || c.type) && !!c.isFine === fine);
      const shutter = index(aura, /^Shutter/);
      const open = aura.channels[shutter].capabilities.find((c) => /open/i.test(c.label));
      const scene = (g, name, family, writes) => {
        const cue = g.addCue({ type: 0, name, family });
        cue.fadeIn.duration = 0;
        cue.fadeOut.duration = 0;
        writes.forEach(([f, i, v]) => {
          const value = cue.fixtureValues.find((fv) => fv.fixture === f || fv.fixture?.id === f.id);
          value.writeEntry(i, v);
        });
        return cue;
      };
      const d = (f) => index(f, /^(Dimmer|Intensity)/);
      // A fine channel is found through its coarse channel (it has no attribute of its own)
      const df = (f) => f.channels.indexOf(f.channels[d(f)].fineChannels[0]);
      const t = {
        aura,
        aura1: g0.fixturePool.fixtures[1],
        par,
        deep,
        head,
        shutter,
        openValue: open ? open.range[0] : 0,
      };
      t.cues = [
        scene(g0, 'Full', 'intensity', [
          [aura, d(aura), 200], [aura, shutter, t.openValue],
          [deep, d(deep), 200], [deep, df(deep), 128],
        ]),
        scene(g0, 'Red', 'colour', [[par, index(par, /ColorAdd_R/), 255]]),
        scene(g1, 'Head', 'intensity', [[head, d(head), 255]]),
      ];
      t.cues.forEach((c) => c.cue(true));
      const universeOf = (f) => show.universePool.universes.find((u) => u.id === f.universe);
      const addr = (f, i) => [universeOf(f), f.chStart + i];
      t.read = () => {
        const at = ([u, a]) => u.frame[a];
        return {
          aura: at(addr(aura, d(aura))),
          aura1: at(addr(t.aura1, d(t.aura1))),
          shutter: at(addr(aura, shutter)),
          deep: at(addr(deep, d(deep))),
          deepFine: at(addr(deep, df(deep))),
          red: at(addr(par, index(par, /ColorAdd_R/))),
          head: at(addr(head, d(head))),
        };
      };
      window.__masters = t;
      return {
        open: t.openValue, deepFine: df(deep) >= 0, head: head.name, shutter: shutter >= 0,
      };
    });
    await wait(800);
    await page.evaluate(() => window.__check.show.persistLocally());
    const frames = () => page.evaluate(() => window.__masters.read());
    const set = (code) => page.evaluate(code);
    const column = (n) => (n === 'master' ? '.group_pool .group_pool_master'
      : `.group_pool .group_pool_groups > .uikit_cue_container:nth-child(${n + 1})`);
    const look = (n) => page.evaluate((sel) => {
      const c = document.querySelector(sel);
      const dots = [...c.querySelectorAll('.uikit_vuemeter_dot')];
      return {
        sent: dots.filter((x) => x.classList.contains('sent')).length,
        asked: dots.filter((x) => x.classList.contains('asked')).length,
        output: c.querySelector('.uikit_vuemeter')?.getAttribute('title'),
        held: c.querySelector('.uikit_knob_wrapper')?.getAttribute('title') || '',
        grey: /secondary-light\)/
          .test(c.querySelector('.uikit_knob svg path:last-child')?.getAttribute('stroke') || ''),
        isolate: [...c.querySelectorAll('.uikit_button')]
          .filter((b) => /isolate/i.test(b.textContent)).length,
      };
    }, column(n));
    const toggle = (n, label) => click(page, `${column(n)} .uikit_button`, label);
    const full = await frames();
    check(
      'scenes play as set: Dimmers 200 (a 16-bit one 200/128), shutter open, a dimmerless PAR\'s red 255, group 1\'s head 255',
      setup.deepFine && setup.shutter && full.aura === 200 && full.deep === 200
        && full.deepFine === 128 && full.red === 255 && full.head === 255
        && full.shutter === setup.open,
      { setup, full },
    );

    // A group's knob scales its playback's levels only
    await set(() => { window.__check.show.groupPool.groups[0].master = 128; });
    await wait(SETTLE_MS);
    const half = await frames();
    check(
      'group 0\'s knob at 128: its Dimmers at half (16-bit as one value), the PAR\'s red at half, the shutter and group 1 untouched',
      half.aura === 100 && half.deep === 100 && half.deepFine === 164 && half.red === 128
        && half.shutter === setup.open && half.head === 255,
      half,
    );

    // The programmer ignores group knobs, follows the grand master
    await set(async () => {
      const { default: P } = await window.__check.module('/src/models/DMX/programmer.js');
      window.__P = P;
      const { aura } = window.__masters;
      window.__check.show.groupPool.groups[0].master = 0;
      const dimmer = aura.channels.findIndex((c) => c.attribute === 'Dimmer' && !c.isFine);
      P.run([aura], (f) => f.setChannel(dimmer, 180));
      // 16 bits: 200.5 in the programmer (200 and 128)
      const { deep } = window.__masters;
      const deepDimmer = deep.channels.findIndex((c) => c.attribute === 'Dimmer' && !c.isFine);
      P.run([deep], (f) => f.setChannel(deepDimmer, 200 + 128 / 255));
    });
    await wait(SETTLE_MS);
    const prog = (await frames()).aura;
    await set(() => { window.__check.show.master.level = 128; });
    await wait(SETTLE_MS);
    const grandFrames = await frames();
    const progGrand = grandFrames.aura;
    // (200 + 128/255) x 128/255 = 100.64: 100 and 164
    const deep16 = [grandFrames.deep, grandFrames.deepFine];
    await set(() => {
      window.__P.clear();
      window.__check.show.master.level = 255;
      window.__check.show.groupPool.groups[0].master = 255;
    });
    check(
      'a programmer value ignores its group\'s knob at 0 (180 sent) and follows the grand master at 128 (90; a 16-bit 200/128 as one value: 100/164)',
      prog === 180 && progGrand === 90 && deep16[0] === 100 && deep16[1] === 164,
      { prog, progGrand, deep16 },
    );

    // Blackout: the group's levels at 0 at once, its knob grey and saying why
    await toggle(0, 'blackout');
    const cut = await frames();
    const cutLook = await look(0);
    await toggle(0, 'blackout');
    const back = await frames();
    check(
      'group 0\'s Blackout cuts its levels at once (group 1 plays), greys its knob with the reason; off, they come back',
      cut.aura === 0 && cut.deep === 0 && cut.red === 0 && cut.head === 255
        && cut.shutter === setup.open && cutLook.grey && cutLook.held === 'Held back by its Blackout'
        && back.aura === 200 && back.red === 255,
      { cut, cutLook, back },
    );

    // Isolate: only isolated groups' playback is sent
    await toggle(1, 'isolate');
    const solo = await frames();
    const soloLook = await look(0);
    await toggle(0, 'isolate');
    const both = await frames();
    await toggle(0, 'isolate');
    await toggle(1, 'isolate');
    check(
      'isolating group 1 sends group 0 dark (its knob grey, its dots faint); isolating both plays both',
      solo.aura === 0 && solo.red === 0 && solo.head === 255 && soloLook.grey
        && soloLook.held === 'Held back: another group is isolated'
        && soloLook.sent === 0 && soloLook.asked === 5
        && both.aura === 200 && both.head === 255,
      { solo, soloLook, both },
    );

    // The grand master after the group knobs; DBO cuts everything but parked channels
    await set(() => {
      window.__check.show.master.level = 128;
      window.__check.show.groupPool.groups[0].master = 128;
    });
    await wait(SETTLE_MS);
    const grand = await frames();
    await set(() => {
      window.__check.show.master.level = 255;
      window.__check.show.groupPool.groups[0].master = 255;
      const { aura1 } = window.__masters;
      aura1.park(aura1.channels.find((c) => c.attribute === 'Dimmer' && !c.isFine), 76);
    });
    await toggle('master', 'blackout');
    const dbo = await frames();
    const dboLook = await look('master');
    const dboGroup = await look(1);
    await toggle('master', 'blackout');
    await set(() => {
      const { aura1 } = window.__masters;
      aura1.unpark(aura1.channels.find((c) => c.attribute === 'Dimmer' && !c.isFine));
    });
    check(
      'grand master and group knob at 128: 200 sent at 50; DBO sends every level at 0 but a parked one (76), every knob saying why',
      grand.aura === 50 && dbo.aura === 0 && dbo.head === 0 && dbo.red === 0 && dbo.aura1 === 76
        && dboLook.held === 'Held back by DBO' && dboGroup.held === 'Held back by DBO',
      {
        grand, dbo, dboLook, dboGroup,
      },
    );
    check('the master column has no Isolate', dboLook.isolate === 0, dboLook);

    // The dots: bright up to what is sent, faint up to what the cues ask; double-click to full
    await set(() => { window.__check.show.groupPool.groups[0].master = 40; });
    await wait(SETTLE_MS);
    const dim = await look(0);
    const knob = await page.evaluate((sel) => {
      const r = document.querySelector(`${sel} .uikit_knob`).getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }, column(0));
    await page.mouse.click(knob.x, knob.y, { clickCount: 1 });
    await page.mouse.click(knob.x, knob.y, { clickCount: 2 });
    await page.mouse.move(2, 2);
    await wait(SETTLE_MS);
    const reset = await page.evaluate(() => window.__check.show.groupPool.groups[0].master);
    const lit = await look(0);
    const idle = await look(2);
    check(
      'group 0 at 40: one bright dot, four faint, "Output 16%"; a double-click puts it back to full (five bright); an idle group shows none',
      dim.sent === 1 && dim.asked === 4 && dim.output === 'Output 16%' && reset === 255
        && lit.sent === 5 && lit.asked === 0 && idle.sent === 0 && idle.asked === 0,
      {
        dim, reset, lit, idle,
      },
    );

    const saved = await page.evaluate(() => {
      window.__check.show.refreshSaveState();
      return window.__check.show.isSaved && !('master' in window.__check.show.groupPool.groups[0].showData);
    });
    check('none of the masters is saved or marks the show unsaved', saved);
    await page.evaluate(() => window.__masters.cues.forEach((c) => c.cue(false)));

    // Opening a show after DBO and a lowered grand master: it plays at full, DBO off
    const reopened = await page.evaluate(async () => {
      const { show } = window.__check;
      show.master.blackout = true;
      show.master.level = 40;
      await show.loadFromUrl('/demo/showfiles/demo.showfile.json');
      return { level: show.master.level, blackout: show.master.blackout };
    });
    check(
      'a show opened after DBO and a grand master at 40 plays with the grand master at full, DBO off',
      reopened.level === 255 && reopened.blackout === false,
      reopened,
    );
  },

  /** The programmer above cues, Clear, Park, and what each channel shows of its source */
  async programmer(page) {
    const d = await demo(page);
    const u = d.universes[0];
    const [fa, fb] = u.fixtures;
    await openUniverse(page, u.id);
    await clickRow(page, '.modifier_widget_fixture_pool', fa);
    await clickRow(page, '.modifier_widget_fixture_pool', fb, ['Meta']);
    // Each selected fixture's Dimmer: what is sent and what lies under it
    const dimmers = () => page.evaluate((ids) => ids.map((id) => {
      const { show } = window.__check;
      const f = show.fixturePool.getFromId(id);
      const index = f.channels.findIndex((c) => c.attribute === 'Dimmer' && !c.isFine);
      const ch = f.channels[index];
      const universe = show.universePool.universes.find((x) => x.id === f.universe);
      return {
        index,
        value: ch.value.DMX,
        programmed: ch.programmed,
        parked: ch.parked,
        frame: universe.frame[f.chStart + index],
      };
    }), [fa, fb]);
    // The shown Dimmer column: its box colour, its tooltips, whether its fader is locked
    const dimmerName = await page.evaluate((id) => window.__check.show.fixturePool.getFromId(id)
      .channels.find((c) => c.attribute === 'Dimmer' && !c.isFine).name, fa);
    const column = () => page.evaluate((name) => {
      const w = [...document.querySelectorAll('.channels_widget')].find((e) => e.offsetParent);
      const cols = [...w.querySelectorAll('.channels_channel')];
      const read = (c) => ({
        held: c.querySelector('.channel_select_box').classList.contains('held'),
        color: c.querySelector('.channel_select_box').style.getPropertyValue('--held-color'),
        menu: c.querySelector('.channel_select').getAttribute('title'),
        fader: c.querySelector('.uikit_fader')?.closest('[title]')?.getAttribute('title') ?? null,
        locked: !!c.querySelector('.uikit_fader_slider.locked'),
      });
      const i = cols.findIndex((c) => c.querySelector('.channel_select').getAttribute('title')
        .startsWith(`${name}:`));
      return { i, dimmer: read(cols[i]), other: read(cols[cols.length - 1]) };
    }, dimmerName);
    const header = () => page.evaluate(() => Object.fromEntries([...document
      .querySelectorAll('.channels_widget .widget_header_actions .uikit_button')]
      .filter((b) => b.offsetParent)
      .map((b) => [b.textContent.trim().toLowerCase(), !b.classList.contains('disabled')])));
    const rows = () => page.evaluate((ids) => ids.map((id) => ({
      pool: document.querySelector(`.modifier_widget_fixture_pool .uikit_list_item[data-key="id:${id}"]`)?.textContent.replace(/\s+/g, ' ').trim(),
      bay: document.querySelector(`.patch_bay .uikit_list_item[data-key="id:${id}"]`)?.textContent.replace(/\s+/g, ' ').trim(),
    })), [fa, fb]);
    const saved = () => page.evaluate(() => {
      window.__check.show.refreshSaveState();
      return window.__check.show.isSaved;
    });
    const openMenu = async () => {
      const { i } = await column();
      await click(page, `.channels_widget .channels_channel:nth-child(${i + 1}) .uikit_select_trigger`);
      return page.evaluate(() => {
        const list = [...document.querySelectorAll('.uikit_select_option_list.with_trigger')]
          .find((e) => e.style.display !== 'none');
        return list ? [...list.querySelectorAll('.uikit_list_item')]
          .map((o) => o.textContent.replace(/\s+/g, ' ').trim()) : [];
      });
    };
    const pickMenu = (re) => click(page, '.uikit_select_option_list.with_trigger .uikit_list_item', re);
    const typeDimmer = async (value) => {
      const { i } = await column();
      const input = `.channels_widget .channels_channel:nth-child(${i + 1}) .channel_value input`;
      await page.evaluate((sel) => document.querySelector(sel).scrollIntoView({ inline: 'center' }), input);
      const box = await (await page.$(input)).boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { clickCount: 3 });
      await page.keyboard.type(String(value));
      await page.keyboard.press('Enter');
      await wait(SETTLE_MS * 2);
    };
    await unfoldUniverse(page, u.id);
    const start = await dimmers();
    const savedAtStart = await saved();

    // At rest: default look, "Rest", nothing to clear or unpark
    const atRest = await column();
    const idle = await header();
    check(
      'at rest a channel keeps the default look and reads "Rest"; Clear programmer and Unpark are disabled',
      !atRest.dimmer.held && /Rest$/.test(atRest.dimmer.menu) && atRest.dimmer.fader === 'Rest'
        && idle['clear programmer'] === false && idle.unpark === false,
      { atRest, idle },
    );

    // A typed value reaches both selected fixtures, in the programmer only
    await typeDimmer(200);
    const typed = await dimmers();
    const prog = await column();
    const marks = await rows();
    check(
      'a value typed with two fixtures selected goes to both, in the programmer: sent, the value underneath unchanged, the show still saved',
      typed.every((x, k) => x.programmed === 200 && x.frame === 200 && x.value === start[k].value)
        && await saved() === savedAtStart,
      typed,
    );
    check(
      'a programmed channel\'s box and fader turn violet and read "Programmer"; a channel at rest stays default',
      prog.dimmer.held && /violet/.test(prog.dimmer.color) && prog.dimmer.fader === 'Programmer'
        && !prog.other.held,
      prog,
    );
    check(
      'fixture pool rows read "· prog", patch bay rows show the address only; Clear programmer is enabled',
      marks.every((r) => /· prog$/.test(r.pool) && r.bay && !/·/.test(r.bay))
        && (await header())['clear programmer'] === true,
      marks,
    );

    // A cue plays underneath: the programmer wins
    const group = d.groups.find((g) => g.fixtures.includes(fa) && g.fixtures.includes(fb));
    const cueId = await page.evaluate((gid) => {
      const g = window.__check.show.groupPool.getFromId(gid);
      const cue = g.cuePool.cues.find((c) => c.family === 'intensity' && c.type === 0)
        || g.cuePool.cues.find((c) => c.family === 'intensity');
      window.__programmerCue = cue;
      cue.cue(true);
      return cue.id;
    }, group.id);
    await wait(2500);
    const under = await dimmers();
    check(
      'an Intensity cue playing underneath doesn\'t move a programmed Dimmer',
      cueId !== undefined && under.every((x) => x.frame === 200 && x.programmed === 200),
      under,
    );

    // Clear programmer in the header: playback's value at once, its source named, blue
    await click(page, '.channels_widget .widget_header_actions .uikit_button', /clear programmer/i);
    await wait(SETTLE_MS);
    const cleared = await dimmers();
    const cueCol = await column();
    check(
      'Clear programmer gives both fixtures the cue\'s value at once; the channel turns blue and names the cue',
      cleared.every((x) => x.programmed === null && x.frame === x.value)
        && /blue/.test(cueCol.dimmer.color) && /^Intensity cue: /.test(cueCol.dimmer.fader)
        && (await header())['clear programmer'] === false,
      { cleared, cueCol },
    );

    // Park through the menu: first item, on both fixtures, red and locked, above the cue, saved
    const menu = await openMenu();
    await pickMenu(/^Park at/);
    const parked = await dimmers();
    const parkedCol = await column();
    check(
      'a channel\'s menu starts with Park at <value>; picking it parks both fixtures at the same value, red and locked',
      /^Park at \d+/.test(menu[0]) && !menu.some((o) => /^Clear/.test(o))
        && parked.every((x) => x.parked === parked[0].parked && x.frame === x.parked)
        && parkedCol.dimmer.fader === `Parked at ${parked[0].parked}`
        && /red/.test(parkedCol.dimmer.color) && parkedCol.dimmer.locked,
      { menu, parked, parkedCol },
    );
    await press(page, 'KeyC', [MOD_KEY, 'Shift']);
    await page.evaluate(() => window.__programmerCue.cue(false));
    await wait(1500);
    const kept = await dimmers();
    check(
      'a parked channel survives Ctrl+Shift+C and the cue stopping; Park marks the show unsaved; rows read "· parked"',
      kept.every((x, k) => x.parked === parked[k].parked && x.frame === parked[k].parked)
        && await saved() === false
        && (await rows()).every((r) => /· parked$/.test(r.pool)),
      kept,
    );
    const data = await page.evaluate((id) => window.__check.show.fixturePool
      .getFromId(id).showData.parked, fa);
    check('the parked channel is in the show\'s data', !!data && data[kept[0].index] === kept[0].parked, data);

    // Unpark in the header; then a hand value cleared from the menu is not the rest
    await click(page, '.channels_widget .widget_header_actions .uikit_button', /unpark/i);
    await typeDimmer(128);
    const clearMenu = await openMenu();
    await pickMenu(/^Clear/);
    await page.evaluate(() => window.__programmerCue.cue(true));
    await wait(2000);
    await page.evaluate(() => window.__programmerCue.cue(false));
    await page.waitForFunction((id) => {
      const f = window.__check.show.fixturePool.getFromId(id);
      const ch = f.channels.find((c) => c.attribute === 'Dimmer' && !c.isFine);
      return !ch.slot?.top;
    }, { timeout: 15000, polling: 100 }, fa).catch(() => {});
    await wait(500);
    const rested = await dimmers();
    check(
      'Unpark frees both; the menu offers Clear while programmed; a hand value cleared is not where the Dimmer rests',
      clearMenu.some((o) => /^Clear/.test(o)) && /^Park at/.test(clearMenu[0])
        && rested.every((x, k) => x.parked === null && x.programmed === null
          && x.value === start[k].value && x.frame === start[k].value),
      { clearMenu, rested, start },
    );
  },

  /** Record: what is on stage into a group's scenes, from the toolbar; nothing on stage moves */
  async record(page) {
    const d = await demo(page);
    const u = d.universes[0];
    const g = d.groups[0];
    const [fa, fb, fc, fd, fe] = g.fixtures.filter((id) => u.fixtures.includes(id));
    await openUniverse(page, u.id);
    await clickRow(page, '.modifier_widget_fixture_pool', fa);
    const toolbar = () => page.evaluate(() => {
      const block = (cls) => {
        const el = document.querySelector(`.navigation_header .${cls}`);
        return el && { text: el.textContent.replace(/\s+/g, ' ').trim(), on: !el.classList.contains('toolbar_block_disabled') };
      };
      const prefs = [...document.querySelectorAll('.navigation_header .menu')]
        .find((m) => m.querySelector('.header_menu h3')?.textContent.trim() === 'Preferences');
      return {
        record: block('record_container'),
        clear: block('clear_container'),
        prefs: prefs ? prefs.querySelector('.menu_list').textContent.replace(/\s+/g, ' ').trim() : null,
        header: [...document.querySelectorAll('.channels_widget .widget_header_actions .uikit_button')]
          .filter((b) => b.offsetParent).map((b) => b.textContent.trim().toLowerCase()),
      };
    });
    const popupOpen = () => page.evaluate(() => !!document.querySelector('.record_popup')?.offsetParent);
    const popup = () => page.evaluate(() => {
      const root = document.querySelector('.record_popup');
      return root && {
        group: root.querySelector('.record_popup_group')?.textContent.replace(/\s+/g, ' ').trim(),
        fixtures: [...root.querySelectorAll('.record_popup_fixtures .uikit_choice_option')].map((o) => ({
          label: o.textContent.trim(), on: o.classList.contains('selected'), off: o.classList.contains('disabled'),
        })),
        ticked: [...root.querySelectorAll('.uikit_checkbox')]
          .filter((c) => c.querySelector('.uikit_checkbox_tickbox').classList.contains('active'))
          .map((c) => c.textContent.trim()),
        into: root.querySelector('.record_popup_into')?.textContent.replace(/\s+/g, ' ').trim(),
      };
    });
    // Hand-sets fixtures through the programmer (as the universe view's controls do)
    const handSet = (ids, color, panTilt) => page.evaluate(async (list, rgb, pt, modules) => {
      const { default: P } = await window.__check.module(modules.programmer);
      const fixtures = list.map((id) => window.__check.show.fixturePool.getFromId(id));
      P.run(fixtures, (f) => {
        if (rgb) f.setColor(rgb);
        if (pt) f.setPanTilt(pt);
      });
    }, ids, color, panTilt, PAGE_MODULES);
    const held = () => page.evaluate(async (modules) => {
      const { default: P } = await window.__check.module(modules.programmer);
      return P.state.held.length;
    }, PAGE_MODULES);
    const cues = () => page.evaluate((id) => window.__check.show.groupPool.groups
      .find((x) => x.id === id).cuePool.cues.map((c) => ({
        name: c.name,
        family: c.family,
        state: c.state,
        fixtures: c.type === 0 ? c.showData.fixtureValues
          .filter((fv) => fv.channelValues.some((e) => e.active)).map((fv) => fv.fixture.id) : null,
      })), g.id);

    // The toolbar holds RECORD and CLEAR; Preferences and the channels header no longer do
    const idle = await toolbar();
    check(
      'the toolbar shows RECORD (on) and CLEAR (greyed); Preferences has neither; the channels header has no Record',
      idle.record?.on && idle.record.text === 'RECORD' && idle.clear && !idle.clear.on && idle.clear.text === 'CLEAR'
        && !/Record|Clear programmer/.test(idle.prefs || '') && /Visualizer/.test(idle.prefs || '')
        && same(idle.header, ['clear programmer', 'unpark']),
      idle,
    );
    await press(page, 'KeyR', [MOD_KEY, 'Shift']);
    await wait(400);
    const empty = await popup();
    check(
      'Ctrl+Shift+R with nothing hand-set opens Record: the selected fixture\'s group, Selected (1), every family ticked',
      !!empty && /Group 0 · \d+ fixtures/.test(empty.group)
        && empty.fixtures[0]?.label === 'Selected (1)' && empty.fixtures[0].on
        && empty.ticked.length > 1 && /New cue/.test(empty.into),
      empty,
    );
    await press(page, 'Escape');
    await wait(200);

    // Blue on three fixtures, over a playing colour scene; the three selected
    await page.evaluate((id) => {
      const group = window.__check.show.groupPool.groups.find((x) => x.id === id);
      group.cuePool.cues.find((c) => c.family === 'colour' && c.type === 0).cue(true);
    }, g.id);
    await wait(1500);
    await handSet([fa, fb, fc], [0, 0, 255]);
    await clickRow(page, '.modifier_widget_fixture_pool', fb, [MOD_KEY]);
    await clickRow(page, '.modifier_widget_fixture_pool', fc, [MOD_KEY]);
    await wait(300);
    const busy = await toolbar();
    check('CLEAR reads "CLEAR 3" and is on once three fixtures are hand-set', busy.clear?.on && busy.clear.text === 'CLEAR 3', busy.clear);

    // RECORD from the group view: that group, the three selected, Colour only
    await openGroup(page, g.name);
    await click(page, '.navigation_header .record_container');
    await wait(400);
    const shown = await popup();
    check(
      'RECORD in the group view opens Record: the group, Selected (3), Colour ticked, New cue',
      !!shown && /Group 0/.test(shown.group) && shown.fixtures[0]?.label === 'Selected (3)' && shown.fixtures[0].on
        && same(shown.ticked, ['Colour']) && /New cue/.test(shown.into),
      shown,
    );

    // Enter records; every frame sent across it stays the same
    const before = await cues();
    await page.evaluate((id) => {
      const universe = window.__check.show.universePool.universes.find((x) => x.id === id);
      const { sink } = window.__check.show.universePool;
      const raw = sink.__v_raw || sink;
      const { forward } = Object.getPrototypeOf(raw);
      window.__frames = [];
      raw.forward = function sent(uid, frame) {
        if (uid === universe.id) window.__frames.push(Array.from(frame));
        return forward.call(this, uid, frame);
      };
    }, u.id);
    await wait(300);
    const mark = await page.evaluate(() => window.__frames.length);
    await press(page, 'Enter');
    await wait(500);
    const frames = await page.evaluate((at) => {
      const raw = window.__check.show.universePool.sink.__v_raw
        || window.__check.show.universePool.sink;
      delete raw.forward;
      const last = window.__frames[at - 1];
      const after = window.__frames.slice(at);
      const moved = after.filter((f) => f.some((v, i) => v !== last[i])).length;
      return { after: after.length, moved };
    }, mark);
    const after = await cues();
    const added = after[after.length - 1];
    check(
      'Enter records a new Colour scene of those three fixtures, not playing; the programmer keeps them',
      after.length === before.length + 1 && added.family === 'colour'
        && /^Colour \d+$/.test(added.name) && added.state === 0
        && same(added.fixtures, [fa, fb, fc]) && await held() === 3 && !await popupOpen(),
      { added, held: await held() },
    );
    check('no frame sent changes across Record', frames.after > 5 && frames.moved === 0, frames);
    await press(page, 'z', [MOD_KEY]);
    await wait(200);
    const undone = (await cues()).length;
    await press(page, 'z', [MOD_KEY, 'Shift']);
    await wait(200);
    check(
      'one Undo removes the recorded scene, Redo brings it back',
      undone === before.length && (await cues()).length === after.length,
      { undone },
    );

    // The engine: Merge, Replace, two families, an effect frozen, the masters left out
    const engine = await page.evaluate(async (args, modules) => {
      const { default: Record } = await window.__check.module(modules.record);
      const { default: P } = await window.__check.module(modules.programmer);
      const { show } = window.__check;
      const group = show.groupPool.groups.find((x) => x.id === args.group);
      const fixture = (id) => show.fixturePool.getFromId(id);
      const scene = group.cuePool.cues[group.cuePool.cues.length - 1];
      const lit = (c) => c.showData.fixtureValues
        .filter((fv) => fv.channelValues.some((e) => e.active)).map((fv) => fv.fixture.id);
      const written = (c, id) => c.getFixtureValueFromId(id).channelValues
        .filter((e) => e.active).map((e) => e.DMX ?? e.value);
      P.run([fixture(args.fd)], (f) => f.setColor([255, 0, 0]));
      Record.record({
        group, fixtures: [fixture(args.fd)], families: ['colour'], into: scene, mode: 'merge',
      });
      const merged = lit(scene);
      P.run([fixture(args.fe)], (f) => f.setColor([0, 255, 0]));
      Record.record({
        group, fixtures: [fixture(args.fe)], families: ['colour'], into: scene, mode: 'replace',
      });
      const replaced = lit(scene);
      P.clear();
      const pt = {
        pan: 100, tilt: 50, panFine: 0, tiltFine: 0,
      };
      P.run([fixture(args.fd)], (f) => { f.setColor([1, 2, 3]); f.setPanTilt(pt); });
      const families = Record.families([fixture(args.fd)]);
      const two = Record.record({
        group, fixtures: [fixture(args.fd)], families: ['colour', 'position'], name: (k) => k,
      }).map((c) => c.family);
      const kept = P.state.held.length;
      P.clear();
      // A position effect running, nothing hand-set: its values now
      show.state = 1;
      const effect = group.cuePool.cues.find((c) => c.type === 1 && c.family === 'position');
      let frozen = null;
      if (effect) {
        effect.cue(true);
        await new Promise((r) => { setTimeout(r, 1500); });
        const f = fixture(args.fa);
        const [rec] = Record.record({
          group, fixtures: [f], families: ['position'], name: () => 'frozen',
        });
        const now = f.channels.map((c, i) => [i, c.value.DMX]);
        const values = rec.getFixtureValueFromId(f.id);
        frozen = {
          same: now.every(([i, v]) => {
            const e = values.entryOf(i);
            return !e || !e.active || (e.DMX ?? e.value) === v;
          }),
          count: written(rec, f.id).length,
          playing: effect.state === 1,
          scene: rec.state,
        };
        effect.stopNow();
      }
      // A dimmer hand-set at 200 with the grand master at 50%: 200 is recorded
      const f = fixture(args.fb);
      const dimmer = f.channels.findIndex((c) => /dimmer|intensity/i.test(c.type || c.name));
      P.run([f], (x) => P.program(x, x.channels[dimmer], 200));
      show.master.level = 128;
      const [lvl] = Record.record({
        group, fixtures: [f], families: ['intensity'], name: () => 'level',
      });
      const level = lvl.getFixtureValueFromId(f.id).entryOf(dimmer);
      show.master.level = 255;
      P.clear();
      return {
        merged, replaced, two, kept, families, frozen, level: level && (level.DMX ?? level.value),
      };
    }, {
      group: g.id, fa, fb, fd, fe,
    }, PAGE_MODULES);
    check('Merge adds a fixture and keeps the scene\'s others', same(engine.merged, [fa, fb, fc, fd]), engine);
    check('Replace keeps only the recorded fixture', same(engine.replaced, [fe]), engine);
    check('a fixture hand-set in Colour and Position offers both as hand-set', same(engine.families.handSet, ['colour', 'position']), engine.families);
    check('two families record a Colour and a Position scene; hand-set values stay', same(engine.two, ['colour', 'position']) && engine.kept === 1, engine);
    check(
      'a running Position effect is recorded at its current values; it keeps playing and the scene does not',
      !!engine.frozen && engine.frozen.same && engine.frozen.count > 0
        && engine.frozen.playing && engine.frozen.scene === 0,
      engine.frozen,
    );
    check('a dimmer at 200 is recorded at 200 with the grand master at 50%', engine.level === 200, engine.level);
  },

  /** Presets: lists in the colour picker and Pan/Tilt, saved from the stage, linked from scenes */
  async palettes(page) {
    const d = await demo(page);
    const u = d.universes[0];
    const g = d.groups[0];
    const ids = g.fixtures.filter((id) => u.fixtures.includes(id)).slice(0, 3);
    const [fa, fb] = ids;
    // Hand-sets fixtures through the programmer (as the universe view's controls do)
    const handSet = (list, rgb) => page.evaluate(async (l, c, modules) => {
      const { default: P } = await window.__check.module(modules.programmer);
      P.run(l.map((id) => window.__check.show.fixturePool.getFromId(id)), (f) => f.setColor(c));
    }, list, rgb, PAGE_MODULES);
    const clearProgrammer = () => page.evaluate(async (modules) => {
      const { default: P } = await window.__check.module(modules.programmer);
      P.clear();
    }, PAGE_MODULES);
    // What the stage shows for fixtures, or a scene's values of them, as [r, g, b]
    const colours = (list, cueId = null) => page.evaluate(async (l, cid, gid, modules) => {
      const { readColor } = await window.__check.module(modules.cells);
      const { show } = window.__check;
      const scene = cid === null ? null : show.groupPool.groups.find((x) => x.id === gid)
        .cuePool.cues.find((c) => c.id === cid);
      return l.map((id) => {
        const f = show.fixturePool.getFromId(id);
        if (!scene) return readColor(f.channels, null, (i) => Math.floor(f.channels[i].output));
        const fv = scene.getFixtureValueFromId(id);
        return readColor(f.channels, null, (i) => fv.entryOf(i)?.value ?? 0);
      });
    }, list, cueId, g.id, PAGE_MODULES);
    // The preset each fixture of a scene follows for Colour (null: none)
    const links = (list, cueId) => page.evaluate((l, cid, gid) => {
      const scene = window.__check.show.groupPool.groups.find((x) => x.id === gid)
        .cuePool.cues.find((c) => c.id === cid);
      return l.map((id) => scene.getFixtureValueFromId(id).palettes.colour ?? null);
    }, list, cueId, g.id);
    const all = () => page.evaluate(() => window.__check.show.palettePool.palettes
      .map((p) => ({
        id: p.id, name: p.name, family: p.family, saved: Object.keys(p.values).length,
      })));
    // The colour picker's preset list (its right end) of the panel in view, scrolled into view
    const reveal = () => page.evaluate(() => {
      const w = [...document.querySelectorAll('.color_picker_widget')].find((e) => e.offsetParent);
      w.querySelector('.presets').scrollIntoView({ inline: 'nearest', block: 'nearest' });
    }).then(() => wait(300));
    const exact = (name) => new RegExp(`^${name}$`);
    const pick = async (name) => {
      await reveal();
      return click(page, '.color_picker_widget .presets_row_name', exact(name));
    };
    // The visible colour list's rows: name and what the row says on its right
    const rows = () => page.evaluate(() => {
      const w = [...document.querySelectorAll('.color_picker_widget')].find((e) => e.offsetParent);
      return [...w.querySelectorAll('.presets_list .uikit_list_item')].map((r) => ({
        name: r.querySelector('.presets_row_name')?.textContent.trim(),
        more: r.querySelector('.presets_row_more')?.textContent.trim() || '',
      }));
    });
    // Whether the colour picker's ADD (its header's action) is on
    const addOn = () => page.evaluate(() => {
      const w = [...document.querySelectorAll('.color_picker_widget')].find((e) => e.offsetParent);
      const b = [...w.querySelectorAll('.widget_header_right .uikit_button')]
        .find((e) => e.textContent.trim() === 'add');
      return !!b && !b.classList.contains('disabled');
    });
    // ADD's popup: a name typed, and where it goes (a new preset, else an existing one)
    const save = async (name, into = null) => {
      await reveal();
      await click(page, '.color_picker_widget .widget_header_right .uikit_button', 'add');
      await wait(300);
      if (into) {
        await click(page, '.preset_popup_into .uikit_select_textbox_wrapper');
        await wait(200);
        await click(page, '.uikit_select_option', exact(into));
        await wait(200);
      }
      const field = await page.evaluateHandle(() => [...document.querySelectorAll('.preset_popup_name input')]
        .find((e) => e.offsetParent));
      const value = await field.evaluate((e) => e.value);
      await field.asElement().click({ clickCount: 3 });
      await page.keyboard.type(name);
      // Enter stays in a field (as in every popup): the popup's button submits
      await click(page, '.popup .popup_validation .uikit_button, .popup .popup_validation button', /^save$/i);
      await wait(300);
      return value;
    };
    // Selects fixtures in the panel in view, as clicks in its fixture list would
    const select = (list) => page.evaluate((l) => document.querySelector('#app').__vue_app__
      .config.globalProperties.$view.selectFixtures(l), list);

    // The test show comes with its own colour presets and the three aimed positions, and opens
    // saved
    const demoPresets = await all();
    const colourPresets = demoPresets.filter((p) => p.family === 'colour');
    const positionPresets = demoPresets.filter((p) => p.family === 'position').map((p) => p.name);
    check(
      'the test show opens with 39 colour presets of its own plus Home, Down and Audience, and stays saved',
      colourPresets.length === 39 && same(positionPresets, ['Home', 'Down', 'Audience'])
        && await page.evaluate(() => {
          window.__check.show.refreshSaveState();
          return window.__check.show.isSaved;
        }),
      { count: demoPresets.length, positionPresets },
    );
    const base = demoPresets.length;
    // The colour picker lists the colour presets only
    const colourBase = colourPresets.length;

    // ADD in the universe view: the selected fixtures' colour on stage
    await openUniverse(page, u.id);
    await select(ids);
    await handSet(ids, [0, 0, 255]);
    await reveal();
    check('ADD is on while the selected fixtures have a colour', await addOn());
    const prefilled = await save('Deep blue');
    const added = (await all()).slice(base);
    const deepId = added[0]?.id;
    check(
      'ADD saves the 3 fixtures as a preset (named in its popup, offered "Colour 40"), last in the list',
      prefilled === `Colour ${colourBase + 1}` && added.length === 1 && added[0].name === 'Deep blue'
        && added[0].saved === 3 && (await rows()).pop()?.name === 'Deep blue',
      { prefilled, added },
    );

    // A click puts it on the selected fixtures, in the programmer
    await clearProgrammer();
    await wait(200);
    const cleared = await colours(ids);
    await pick('Deep blue');
    await wait(200);
    const live = await colours(ids);
    check(
      'a click on Deep blue turns the selected fixtures blue on stage',
      cleared.some((c) => !same(c, [0, 0, 255])) && live.every((c) => same(c, [0, 0, 255])),
      { cleared, live },
    );

    // The scene editor: a click links the scene's fixtures to it; its row counts the scene
    const scene = await page.evaluate((gid, list) => {
      const group = window.__check.show.groupPool.groups.find((x) => x.id === gid);
      const cue = group.cuePool.cues.find((c) => c.type === 0 && c.family === 'colour'
        && list.every((id) => c.getFixtureValueFromId(id)));
      return { id: cue.id, all: cue.fixtureValues.map((fv) => fv.fixture.id) };
    }, g.id, ids);
    await openGroup(page, g.name);
    await selectCueTile(page, scene);
    await select(scene.all);
    await wait(200);
    await pick('Deep blue');
    await wait(300);
    const linked = await links(scene.all, scene.id);
    const line = () => page.evaluate((id) => document.querySelector(`.cuepool_widget .cue_chip[data-cue="${id}"] .cue_chip_value`)?.textContent.trim(), scene.id);
    const deepRow = (await rows()).find((r) => r.name === 'Deep blue');
    check(
      'in the scene editor a click links every fixture to Deep blue: the cue line reads its name, its row "1 scene"',
      linked.every((id) => id === deepId)
        && (await colours(scene.all, scene.id)).every((c) => same(c, [0, 0, 255]))
        && await line() === 'Deep blue' && deepRow?.more === '1 scene',
      { linked, line: await line(), deepRow },
    );

    // ADD into Deep blue from the stage: the scene follows, while it plays too, as one undo step
    await page.evaluate((gid, cid) => window.__check.show.groupPool.groups.find((x) => x.id === gid)
      .cuePool.cues.find((c) => c.id === cid).cue(true), g.id, scene.id);
    await wait(1200);
    await openUniverse(page, u.id);
    await select(ids);
    await handSet(ids, [0, 255, 0]);
    await save('Deep blue', 'Deep blue');
    await clearProgrammer();
    await wait(600);
    const followed = {
      scene: await colours(scene.all, scene.id),
      stage: await colours(ids),
      count: (await all()).length,
    };
    check(
      'ADD into Deep blue saves the stage\'s green, no preset added: the linked scene, playing, turns green',
      followed.scene.every((c) => same(c, [0, 255, 0]))
        && followed.stage.every((c) => same(c, [0, 255, 0])) && followed.count === base + 1,
      followed,
    );
    await press(page, 'z', [MOD_KEY]);
    const undone = await colours(scene.all, scene.id);
    await press(page, 'z', [MOD_KEY, 'Shift']);
    const redone = await colours(scene.all, scene.id);
    check(
      'one Undo gives the scene its blue back, Redo the green',
      undone.every((c) => same(c, [0, 0, 255])) && redone.every((c) => same(c, [0, 255, 0])),
      { undone, redone },
    );

    // A double-click on its name renames it: the cue line follows
    await openGroup(page, g.name);
    await reveal();
    await page.evaluate(() => {
      const w = [...document.querySelectorAll('.color_picker_widget')].find((e) => e.offsetParent);
      const name = [...w.querySelectorAll('.presets_row_name')].find((e) => e.textContent.trim() === 'Deep blue');
      name.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    });
    await wait(300);
    await page.keyboard.down(MOD_KEY);
    await page.keyboard.press('a');
    await page.keyboard.up(MOD_KEY);
    await page.keyboard.type('Moss');
    await page.keyboard.press('Enter');
    await wait(300);
    const renamed = (await all()).find((p) => p.id === deepId)?.name;
    check('a double-click on its name renames it, and the cue line follows', renamed === 'Moss' && await line() === 'Moss', { renamed, line: await line() });

    // A hand edit in the scene unlinks that fixture only
    await select([fa]);
    await wait(200);
    // The picker's first field (Hue in its default mode)
    const field = await page.evaluateHandle(() => [...document.querySelectorAll('.group_modifier .color_picker_widget .channel_value input')]
      .find((e) => e.offsetParent));
    await field.asElement().click({ clickCount: 3 });
    await page.keyboard.type('200');
    await press(page, 'Enter');
    const unlinked = await links([fa, fb], scene.id);
    const typed = await colours([fa], scene.id);
    await page.evaluate(async (pid, modules) => {
      const { default: Pal } = await window.__check.module(modules.palettes);
      const { show } = window.__check;
      const palette = show.palettePool.getFromId(pid);
      const fixture = show.fixturePool.getFromId(Object.keys(palette.values)[0]);
      Pal.update(palette, Pal.capture([fixture], 'colour', () => 255), show.groupPool.groups);
    }, deepId, PAGE_MODULES);
    const after = await colours([fa, fb], scene.id);
    check(
      'a colour typed in the scene unlinks that fixture: the next update leaves it, the others follow',
      same(unlinked, [null, deepId]) && !same(typed[0], [0, 255, 0]) && same(after[0], typed[0])
        && same(after[1], [255, 255, 255]),
      { unlinked, typed, after },
    );

    // Record keeps the link of fixtures still at the preset's values
    const recorded = await page.evaluate(async (gid, list, pid, modules) => {
      const { default: Pal } = await window.__check.module(modules.palettes);
      const { default: P } = await window.__check.module(modules.programmer);
      const { default: Record } = await window.__check.module(modules.record);
      const { show } = window.__check;
      const group = show.groupPool.groups.find((x) => x.id === gid);
      const fixtures = list.map((id) => show.fixturePool.getFromId(id));
      Pal.applyLive(show.palettePool.getFromId(pid), fixtures);
      P.run([fixtures[2]], (f) => f.setColor([9, 9, 9]));
      const [cue] = Record.record({
        group, fixtures, families: ['colour'], name: () => 'rec', palettes: show.palettePool,
      });
      return list.map((id) => cue.getFixtureValueFromId(id).palettes.colour ?? null);
    }, g.id, ids, deepId, PAGE_MODULES);
    check('Record links the fixtures still at the preset, not the one changed after', same(recorded, [deepId, deepId, null]), recorded);

    // Another model takes it: a generic RGB par patched now, its colour mixed from the preset
    await openUniverse(page, u.id);
    const par = await page.evaluate(async (uid, modules) => {
      const { default: FL } = await window.__check.module(modules.library);
      const { show } = window.__check;
      const universe = show.universePool.universes.find((x) => x.id === uid);
      const profile = await FL.getProfile('ofl', 'generic', 'rgb-fader');
      const f = show.fixturePool.addRaw({
        profile,
        manufacturer: 'generic',
        model: 'rgb-fader',
        name: 'Par',
        mode: 0,
        universe: uid,
        chStart: universe.findChStartAutoPatch(profile.modes[0].channels.length, 1),
      });
      universe.patchFixture(f);
      return f.id;
    }, u.id, PAGE_MODULES);
    await select([par]);
    await wait(300);
    await reveal();
    const panTiltShown = await page.evaluate(() => [...document.querySelectorAll('.pantilt_widget')]
      .some((e) => e.offsetParent && e.getBoundingClientRect().width > 0));
    check('a par with no pan or tilt: the colour picker\'s ADD is on, Pan/Tilt doesn\'t show', await addOn() && !panTiltShown, { panTiltShown });
    await pick('Moss');
    check('a model the preset wasn\'t saved from takes its colour', same(await colours([par]), [[255, 255, 255]]), await colours([par]));
    await handSet([par], [0, 255, 0]);
    await save('Moss', 'Moss');
    const models = await page.evaluate((list, pid) => {
      const { show } = window.__check;
      const palette = show.palettePool.getFromId(pid);
      return {
        models: Object.values(palette.values).map((v) => v.type.split('/')[2]).sort(),
        aura: palette.valuesFor(show.fixturePool.getFromId(list[0])),
        swatch: palette.look && Array.from(palette.look.rgb),
      };
    }, ids, deepId);
    check(
      'saving into it from the par alone keeps the MAC Aura\'s values, and the swatch turns green',
      same(models.models, ['mac-aura', 'rgb-fader']) && Object.values(models.aura).some((v) => v === 255)
        && same(models.swatch, [0, 255, 0]),
      models,
    );
    await clearProgrammer();

    // A Position scene: no colour picker, so no colour preset to pick
    const posScene = await page.evaluate((gid) => {
      const group = window.__check.show.groupPool.groups.find((x) => x.id === gid);
      const cue = group.cuePool.cues.find((c) => c.type === 0 && c.family === 'position');
      return { id: cue.id };
    }, g.id);
    await openGroup(page, g.name);
    await selectCueTile(page, posScene);
    await wait(300);
    const shown = await page.evaluate(() => ({
      colour: [...document.querySelectorAll('.group_modifier .color_picker_widget')].some((e) => e.offsetParent),
      position: [...document.querySelectorAll('.group_modifier .pantilt_widget')].some((e) => e.offsetParent),
    }));
    check('a Position scene shows Pan/Tilt and its presets, not the colour picker', !shown.colour && shown.position, shown);

    // Saved with the show, back after a reload, the show still saved
    // Ctrl+S, as the operator saves (no recovery copy is left to offer), out of the field
    await page.evaluate(() => document.activeElement?.blur());
    await press(page, 's', [MOD_KEY]);
    await wait(800);
    await page.reload({ waitUntil: 'networkidle2' });
    await page.waitForFunction(() => document.querySelector('#app')?.__vue_app__?.config.globalProperties.$show?.ready
      && ![...document.querySelectorAll('.splash_popup')].some((e) => e.offsetParent), { timeout: BOOT_MS, polling: 250 });
    await wait(1500);
    await page.evaluate(installProbes);
    const back = await page.evaluate((gid, cid, pid) => {
      const { show } = window.__check;
      show.refreshSaveState();
      const cue = show.groupPool.groups.find((x) => x.id === gid)
        .cuePool.cues.find((c) => c.id === cid);
      return {
        count: show.palettePool.palettes.length,
        moss: show.palettePool.palettes.find((p) => p.id === pid)?.name,
        linked: cue.fixtureValues.filter((fv) => fv.palettes.colour === pid).length,
        saved: show.isSaved,
      };
    }, g.id, scene.id, deepId);
    check(
      'after a reload the presets and the links are back, and the show is saved',
      back.count === base + 1 && back.moss === 'Moss' && back.linked === scene.all.length - 1
        && back.saved,
      back,
    );

    // The second preset dragged by its grip above the first: they swap, saved in that order
    await openUniverse(page, u.id);
    await select(ids);
    await reveal();
    const firstTwo = (await all()).slice(0, 2).map((p) => p.name);
    const grip = await page.evaluate(() => {
      const w = [...document.querySelectorAll('.color_picker_widget')].find((e) => e.offsetParent);
      w.querySelector('.presets_list .uikit_list_body').scrollTop = 0;
      const items = [...w.querySelectorAll('.presets_list .uikit_list_item')];
      const handle = items[1].querySelector('.uikit_list_item_handle').getBoundingClientRect();
      const first = items[0].getBoundingClientRect();
      return {
        x: handle.x + handle.width / 2, y: handle.y + handle.height / 2, top: first.y + 4,
      };
    });
    await page.mouse.move(grip.x, grip.y);
    await page.mouse.down();
    await page.mouse.move(grip.x, grip.y - 10, { steps: 3 });
    await page.mouse.move(grip.x, grip.top, { steps: 8 });
    await page.mouse.up();
    await page.mouse.move(2, 2);
    await wait(SETTLE_MS);
    const order = await page.evaluate(() => window.__check.show.showData.palettes
      .map((p) => p.name));
    check(
      `dragging ${firstTwo[1]} above ${firstTwo[0]} swaps them, saved in that order`,
      same(order.slice(0, 2), [firstTwo[1], firstTwo[0]]),
      order.slice(0, 3),
    );

    // The search box keeps the matching rows
    await click(page, '.color_picker_widget .presets_list .uikit_list_searchbox input');
    await page.keyboard.type('crim');
    await wait(300);
    const found = (await rows()).map((r) => r.name);
    await page.click('.universe_modifier .color_picker_widget .presets_list .uikit_list_searchbox input', { clickCount: 3 });
    await page.keyboard.press('Backspace');
    await page.evaluate(() => document.activeElement?.blur());
    await wait(300);
    const cleared2 = (await rows()).length;
    check(
      'typing "crim" in the search box leaves Crimson only; clearing it brings every row back',
      same(found, ['Crimson']) && cleared2 === colourBase + 1,
      { found, cleared2 },
    );

    // Two presets at once: a click, a Ctrl-click, Delete, one confirmation; one Undo gives both
    await pick('Tomato Red');
    await click(page, '.color_picker_widget .presets_row_name', exact('Fire Brick'), { modifiers: [MOD_KEY] });
    await press(page, 'Delete');
    await wait(300);
    await submitTopPopup(page);
    await wait(300);
    const afterBatch = (await all()).map((p) => p.name);
    await press(page, 'z', [MOD_KEY]);
    await wait(300);
    const afterUndo = (await all()).map((p) => p.name);
    check(
      'a click and a Ctrl-click, then Delete, delete both after one confirmation; one Undo brings both back',
      !afterBatch.includes('Tomato Red') && !afterBatch.includes('Fire Brick')
        && afterBatch.length === base - 1 && afterUndo.includes('Tomato Red')
        && afterUndo.includes('Fire Brick') && afterUndo.length === base + 1,
      { before: base + 1, afterBatch: afterBatch.length, afterUndo: afterUndo.length },
    );
    await clearProgrammer();

    // The bin deletes it: linked scenes keep their values, unlinked; Undo gives both back
    await openGroup(page, g.name);
    await selectCueTile(page, scene);
    await reveal();
    const kept = await colours([fb], scene.id);
    // Its bin, clicked as the operator does
    const bin = await page.evaluate(() => {
      const w = [...document.querySelectorAll('.color_picker_widget')].find((e) => e.offsetParent);
      const row = [...w.querySelectorAll('.presets_list .uikit_list_item')]
        .find((r) => r.querySelector('.presets_row_name')?.textContent.trim() === 'Moss');
      if (!row) return null;
      row.scrollIntoView({ block: 'nearest' });
      const r = row.querySelector('.uikit_list_item_delete').getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
    const trashed = !!bin;
    if (bin) await page.mouse.click(bin.x, bin.y);
    await wait(300);
    await submitTopPopup(page);
    await wait(300);
    const gone = {
      moss: (await all()).some((p) => p.id === deepId),
      links: await links([fb], scene.id),
      colour: await colours([fb], scene.id),
    };
    await press(page, 'z', [MOD_KEY]);
    const restored = {
      moss: (await all()).some((p) => p.id === deepId), links: await links([fb], scene.id),
    };
    check(
      'the bin deletes the preset: the scene keeps its colour, unlinked; Undo restores both',
      trashed && !gone.moss && same(gone.links, [null]) && same(gone.colour, kept)
        && restored.moss && same(restored.links, [deepId]),
      { gone, restored },
    );
  },

  /**
   * Spread from each widget (Pan/Tilt, colour picker, a channel's menu), on stage and into a
   * scene; Pan/Tilt in degrees with Fine; aimed presets
   */
  async spread(page) {
    const d = await demo(page);
    const u = d.universes[0];
    const g = d.groups[0];
    const heads = g.fixtures.filter((id) => u.fixtures.includes(id)).slice(0, 5);
    const AIM = '/src/models/DMX/aim.js';
    const HISTORY = '/src/models/DMX/history.js';
    const select = (list) => page.evaluate((l) => document.querySelector('#app').__vue_app__
      .config.globalProperties.$view.selectFixtures(l), list);
    const visible = (sel) => `[...document.querySelectorAll('${sel}')].find((e) => e.offsetParent)`;
    const setNum = async (selector, value) => {
      const field = await page.evaluateHandle((sel) => [...document.querySelectorAll(sel)]
        .find((e) => e.offsetParent), selector);
      await field.asElement().click({ clickCount: 3 });
      await page.keyboard.type(String(value));
      await page.keyboard.press('Enter');
      await wait(200);
    };
    const choose = (selector, label) => page.evaluate((sel, l) => [...document
      .querySelectorAll(`${sel} .uikit_choice_option`)]
      .find((o) => o.offsetParent && o.textContent.trim() === l).click(), selector, label);
    // SPREAD in a widget's header (Pan/Tilt or the colour picker)
    const spreadButton = (widget) => page.evaluate((w) => {
      const root = [...document.querySelectorAll(w)].find((e) => e.offsetParent);
      const button = [...root.querySelectorAll('.widget_header_right .uikit_button')]
        .find((b) => b.textContent.trim() === 'spread');
      return { found: !!button, disabled: !!button?.classList.contains('disabled') };
    }, widget);
    const openSpread = async (widget) => {
      await click(page, `${widget} .widget_header_right .uikit_button`, 'spread');
      await wait(400);
    };
    // A channel's menu (by its index in the first selected fixture), then Spread…
    const channelMenu = async (index) => {
      await page.evaluate((i) => {
        const w = [...document.querySelectorAll('.channels_widget.fixture_channels')]
          .find((e) => e.offsetParent);
        w.querySelectorAll('.channel_select_box')[i].click();
      }, index);
      await wait(400);
      return page.evaluate(() => [...document
        .querySelectorAll('.uikit_select_option_list .uikit_list_item')]
        .filter((r) => r.offsetParent).map((r) => r.textContent.replace(/\s+/g, ' ').trim()));
    };
    const dimmers = (list) => page.evaluate((l) => l.map((id) => {
      const f = window.__check.show.fixturePool.getFromId(id);
      const a = f.getQuickAccessor({ type: 'Dimmer' });
      return f.channels[a.id - 1].output;
    }), list);
    // Where each fixture's beam is drawn landing on the floor (the visualizer's own beam)
    const drawnOnFloor = (list) => page.evaluate((l) => l.map((id) => {
      const { show } = window.__check;
      const f = show.fixturePool.getFromId(id);
      const instance = show.visualizerHandle.fixtureRenderer.instances.get(id);
      const m = instance.model._beams[0].entry.object.matrixWorld.elements;
      const dir = [-m[8], -m[9], -m[10]];
      const t = -f.position.z / dir[2];
      const r = (v) => Math.round(v * 10) / 10;
      return [r(f.position.x + dir[0] * t), r(f.position.y + dir[1] * t)];
    }), list);
    const programmed = (list) => page.evaluate((l) => l.map((id) => window.__check.show.fixturePool
      .getFromId(id).channels.map((c) => c.programmed).join(',')).join('|'), list);
    const pantilt = (id) => page.evaluate((i) => {
      const v = window.__check.show.fixturePool.getFromId(i).getPanTilt();
      return [v.pan, v.panFine];
    }, id);

    // Pan/Tilt in degrees, then Fine under Set fine channels
    await openUniverse(page, u.id);
    await select([heads[0]]);
    await wait(300);
    await setNum('.universe_modifier .pantilt_pan input', -90);
    const typed = await pantilt(heads[0]);
    check('Pan/Tilt in degrees: -90° on a 540° pan sends 85 / 0', same(typed, [85, 0]), typed);
    const fineOff = await page.evaluate(`${visible('.universe_modifier .pantilt_pan_fine input')}.disabled`);
    await click(page, '.universe_modifier .pantilt_fine_mode .uikit_checkbox_tickbox');
    await setNum('.universe_modifier .pantilt_pan_fine input', 200);
    const fine = await pantilt(heads[0]);
    const degreesOff = await page.evaluate(`${visible('.universe_modifier .pantilt_pan input')}.disabled`);
    await click(page, '.universe_modifier .pantilt_fine_mode .uikit_checkbox_tickbox');
    check(
      'Fine is greyed until Set fine channels; then Fine 200 keeps the coarse 85 and the degrees are greyed',
      fineOff && degreesOff && same(fine, [85, 200]),
      { fineOff, degreesOff, fine },
    );

    // Down, an aimed preset of the demo show, points a hung head at the floor
    const presets = await page.evaluate(() => window.__check.show.palettePool.palettes
      .filter((p) => p.family === 'position').map((p) => p.name));
    await click(page, '.universe_modifier .pantilt_widget .presets_row_name', 'Down');
    await wait(1200);
    const down = await page.evaluate(async (id, file) => {
      const aim = await window.__check.module(file);
      const f = window.__check.show.fixturePool.getFromId(id);
      const ranges = aim.rangesOf(f);
      return aim.beamDirection(f.rotation, aim.fixtureDegrees(f, ranges), ranges).z;
    }, heads[0], AIM);
    const pictures = await page.evaluate(`${visible('.universe_modifier .pantilt_widget')}
      .querySelectorAll('.presets_picture .picture_dot').length`);
    check(
      'the demo has Home, Down and Audience, each row drawing its aim; Down points a hung head at the floor',
      same(presets, ['Home', 'Down', 'Audience']) && pictures === 3 && down < -0.999,
      { presets, pictures, down },
    );

    // Spread is greyed under two fixtures, and absent from a channel's menu
    const pantiltOne = await spreadButton('.universe_modifier .pantilt_widget');
    const colourOne = await spreadButton('.universe_modifier .color_picker_widget');
    const dimmer = await page.evaluate((id) => window.__check.show.fixturePool.getFromId(id)
      .channels.findIndex((c) => c.type === 'Dimmer'), heads[0]);
    const menuOne = await channelMenu(dimmer);
    await press(page, 'Escape');
    check(
      'with one fixture, SPREAD is greyed in Pan/Tilt and the colour picker, and no menu offers Spread…',
      pantiltOne.disabled && colourOne.disabled && !menuOne.some((t) => t.startsWith('Spread')),
      { pantiltOne, colourOne, menuOne },
    );

    // A channel's spread: the Dimmer, Line then From centre, then Cancel puts everything back
    await page.evaluate(async (file) => {
      const { default: P } = await window.__check.module(file);
      P.clear();
    }, PAGE_MODULES.programmer);
    await select(heads);
    await wait(300);
    const before = await programmed(heads);
    await channelMenu(dimmer);
    await click(page, '.uikit_select_option_list .uikit_list_item', /^Spread/);
    await wait(400);
    await choose('.spread_channel .spread_popup_shape', 'Line');
    await setNum('.spread_channel .spread_popup_from input', 0);
    await setNum('.spread_channel .spread_popup_to input', 200);
    const line = await dimmers(heads);
    await choose('.spread_channel .spread_popup_shape', 'From centre');
    await wait(200);
    const centre = await dimmers(heads);
    check(
      'Dimmer spread 0 to 200 over five: 0, 50, 100, 150, 200 (Line) and 200, 100, 0, 100, 200 (From centre)',
      same(line, [0, 50, 100, 150, 200]) && same(centre, [200, 100, 0, 100, 200]),
      { line, centre },
    );
    await press(page, 'Escape');
    await wait(400);
    check('Cancel puts back what the fixtures had', await programmed(heads) === before);

    // Position: a line from (-3, -1) to (3, -1), then 150 % wide, drawn where it should land
    const pantiltFive = await spreadButton('.universe_modifier .pantilt_widget');
    check('with five fixtures, Pan/Tilt\'s SPREAD is available', pantiltFive.found && !pantiltFive.disabled, pantiltFive);
    await openSpread('.universe_modifier .pantilt_widget');
    await choose('.spread_position .spread_popup_path_shape', 'Line');
    await setNum('.spread_popup_point_0 .spread_popup_point_x input', -3);
    await setNum('.spread_popup_point_0 .spread_popup_point_y input', -1);
    await setNum('.spread_popup_point_1 .spread_popup_point_x input', 3);
    await setNum('.spread_popup_point_1 .spread_popup_point_y input', -1);
    await wait(1200);
    const straight = await drawnOnFloor(heads);
    await setNum('.spread_popup_width input', 150);
    await wait(1200);
    const wide = await drawnOnFloor(heads);
    check(
      'Position along a line: the beams are drawn landing from (-3, -1) to (3, -1), then from -4.5 to 4.5 at 150 %',
      same(straight, [[-3, -1], [-1.5, -1], [0, -1], [1.5, -1], [3, -1]])
        && [[-4.5, -1], [-2.25, -1], [0, -1], [2.25, -1], [4.5, -1]]
          .every(([x, y], i) => Math.abs(wide[i][0] - x) <= 0.1 && Math.abs(wide[i][1] - y) <= 0.1),
      { straight, wide },
    );
    // A click on the map adds a point; Point puts every beam on A and greys what it doesn't use
    const box = await page.evaluate(() => {
      const r = document.querySelector('.spread_map_svg').getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height * 0.6 };
    });
    await page.mouse.click(box.x, box.y);
    await wait(300);
    const points = await page.evaluate(() => document.querySelectorAll('.spread_popup_point').length);
    // C dragged by its grip to the top of the list: the path starts there
    const coords = (i) => page.evaluate((k) => ['x', 'y'].map((axis) => Number(document
      .querySelector(`.spread_popup_point_${k} .spread_popup_point_${axis} input`).value)), i);
    const pointC = await coords(2);
    const grip = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.spread_popup_points .uikit_list_item')];
      const handle = rows[2].querySelector('.uikit_list_item_handle').getBoundingClientRect();
      const top = rows[0].getBoundingClientRect().y + 4;
      return { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2, top };
    });
    await page.mouse.move(grip.x, grip.y);
    await page.mouse.down();
    await page.mouse.move(grip.x, grip.y - 10, { steps: 3 });
    await page.mouse.move(grip.x, grip.top, { steps: 8 });
    await page.mouse.up();
    await page.mouse.move(2, 2);
    await wait(SETTLE_MS);
    const first = await coords(0);
    check(
      'dragging C to the top of the points list starts the path at C',
      same(first, pointC),
      { pointC, first },
    );
    await choose('.spread_position .spread_popup_path_shape', 'Point');
    await wait(1200);
    const focused = await drawnOnFloor(heads);
    const a = await page.evaluate(() => ['x', 'y'].map((k) => Number(document
      .querySelector(`.spread_popup_point_0 .spread_popup_point_${k} input`).value)));
    const unused = await page.evaluate(() => [...document.querySelectorAll('.spread_popup_point')]
      .map((r) => r.classList.contains('unused')));
    check(
      'a click on the map adds a point C; Point lands every beam on A and greys B and C',
      points === 3 && same(unused, [false, true, true])
        && focused.every((p) => Math.abs(p[0] - a[0]) < 0.11 && Math.abs(p[1] - a[1]) < 0.11),
      {
        points, unused, focused, a,
      },
    );
    // Apply keeps the positions, hand-set
    await click(page, '.popup .popup_validation .uikit_button', /^apply$/i);
    await wait(300);
    const kept = await page.evaluate(async (l, file) => {
      const { default: P } = await window.__check.module(file);
      return l.every((id) => P.holds(window.__check.show.fixturePool.getFromId(id)));
    }, heads, PAGE_MODULES.programmer);
    check('Apply keeps the spread positions as hand-set values', kept);

    // An inverted fixture still lands where it is aimed
    await page.evaluate((id) => {
      window.__check.show.fixturePool.getFromId(id).invertPan = true;
    }, heads[1]);
    await openSpread('.universe_modifier .pantilt_widget');
    await choose('.spread_position .spread_popup_path_shape', 'Line');
    await setNum('.spread_popup_point_0 .spread_popup_point_x input', -2);
    await setNum('.spread_popup_point_0 .spread_popup_point_y input', 1);
    await setNum('.spread_popup_point_1 .spread_popup_point_x input', 2);
    await setNum('.spread_popup_point_1 .spread_popup_point_y input', 1);
    await wait(1200);
    const inverted = await drawnOnFloor([heads[0], heads[1], heads[2]]);
    await press(page, 'Escape');
    await wait(300);
    await page.evaluate((id) => {
      window.__check.show.fixturePool.getFromId(id).invertPan = false;
    }, heads[1]);
    // A path from (-2, 1) to (2, 1) over five heads: the second lands at (-1, 1)
    check(
      'a head set to Invert pan is still drawn landing on its spot',
      same(inverted[1], [-1, 1]),
      inverted,
    );

    // Colour: red to blue over three RGB pars, a click on the bar adds a stop
    const pars = await page.evaluate(async (uid, file) => {
      const { default: FL } = await window.__check.module(file);
      const { show } = window.__check;
      const universe = show.universePool.universes.find((x) => x.id === uid);
      const profile = await FL.getProfile('ofl', 'generic', 'rgb-fader');
      return [0, 1, 2].map((i) => {
        const f = show.fixturePool.addRaw({
          profile,
          manufacturer: 'generic',
          model: 'rgb-fader',
          name: `Par ${i + 1}`,
          mode: 0,
          universe: uid,
          chStart: universe.findChStartAutoPatch(profile.modes[0].channels.length, 1),
        });
        f.position = { x: i, y: 2, z: 4 };
        f.rotation = { x: 180, y: 0, z: 0 };
        universe.patchFixture(f);
        return f.id;
      });
    }, u.id, PAGE_MODULES.library);
    await select(pars);
    await wait(300);
    const setStop = async (index, hex) => {
      await page.evaluate((i) => {
        const stop = document.querySelectorAll('.spread_gradient_stop')[i];
        stop.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        window.dispatchEvent(new PointerEvent('pointerup'));
      }, index);
      await wait(150);
      await setNum('.spread_popup_stop .uikit_color_input input:not([type="color"])', hex);
    };
    await openSpread('.universe_modifier .color_picker_widget');
    await choose('.spread_colour .spread_popup_shape', 'Line');
    await setStop(0, '#ff0000');
    await setStop(1, '#0000ff');
    await wait(300);
    const colours = (list) => page.evaluate((l) => l.map((id) => window.__check.show.fixturePool
      .getFromId(id).getColor().map(Math.round)), list);
    const gradient = await colours(pars);
    const bar = await page.evaluate(() => {
      const r = document.querySelector('.spread_gradient_bar').getBoundingClientRect();
      return { x: r.x + r.width * 0.3, y: r.y + r.height / 2 };
    });
    await page.mouse.click(bar.x, bar.y);
    await wait(300);
    const stops = await page.evaluate(() => document.querySelectorAll('.spread_gradient_stop').length);
    const unchanged = await colours(pars);
    check(
      'the colour picker\'s SPREAD: red to blue over three gives red, (128, 0, 128), blue; a click on the bar adds a stop and changes nothing',
      same(gradient, [[255, 0, 0], [128, 0, 128], [0, 0, 255]])
        && stops === 3 && same(unchanged, gradient),
      { gradient, stops, unchanged },
    );
    await press(page, 'Escape');
    await wait(300);

    // The scene editor: spread goes into the scene; Cancel leaves it, Apply is one undo step
    const scene = await page.evaluate((gid) => {
      const group = window.__check.show.groupPool.groups.find((x) => x.id === gid);
      const found = group.cuePool.cues.find((c) => c.type === 0 && c.family === 'colour'
        && c.fixtureValues.length >= 3);
      if (!found) return null;
      return { id: found.id, fixtures: found.fixtureValues.slice(0, 3).map((v) => v.fixture.id) };
    }, g.id);
    if (!scene) {
      check('the demo has a Colour scene to spread into', false);
      return;
    }
    const sceneColours = () => page.evaluate((gid, sid) => {
      const group = window.__check.show.groupPool.groups.find((x) => x.id === gid);
      const cue = group.cuePool.cues.find((c) => c.id === sid);
      return JSON.stringify(cue.fixtureValues.slice(0, 3).map((v) => v.getColor().map(Math.round)));
    }, g.id, scene.id);
    await openGroup(page, g.name);
    await selectCueTile(page, scene);
    await wait(300);
    await select(scene.fixtures);
    await wait(300);
    const sceneBefore = await sceneColours();
    await openSpread('.group_modifier .color_picker_widget');
    await choose('.spread_colour .spread_popup_shape', 'Line');
    await setStop(0, '#ff0000');
    await setStop(1, '#0000ff');
    const sceneLive = await sceneColours();
    await press(page, 'Escape');
    await wait(300);
    const sceneCancelled = await sceneColours();
    await openSpread('.group_modifier .color_picker_widget');
    await choose('.spread_colour .spread_popup_shape', 'Line');
    await setStop(0, '#ff0000');
    await setStop(1, '#0000ff');
    await click(page, '.popup .popup_validation .uikit_button', /^apply$/i);
    await wait(300);
    const sceneApplied = await sceneColours();
    const label = await page.evaluate(async (file) => {
      const { default: H } = await window.__check.module(file);
      return H.state ? H.state.undo : null;
    }, HISTORY);
    await press(page, 'z', [MOD_KEY]);
    const sceneUndone = await sceneColours();
    check(
      'in the scene editor, Spread writes into the scene: Cancel leaves it as it was, Apply holds red to blue, one Undo puts it back',
      sceneLive === JSON.stringify([[255, 0, 0], [128, 0, 128], [0, 0, 255]])
        && sceneCancelled === sceneBefore && sceneApplied === sceneLive
        && sceneUndone === sceneBefore,
      {
        sceneBefore, sceneLive, sceneCancelled, sceneApplied, label, sceneUndone,
      },
    );
  },

  /** The Outputs workspace: gateways, routes, packets, saving (no gateway needed) */
  async outputs(page) {
    const d = await demo(page);
    const u0 = d.universes[0].id;
    const routeData = (index = 0) => page.evaluate((i) => {
      const r = window.__check.show.outputPool.routes[i];
      return r && JSON.parse(JSON.stringify(r.showData));
    }, index);

    await probe(page, 'resetLongTasks');
    check('the toolbar output indicator is idle with nothing sent', await page.evaluate(() => document.querySelector('.output_state_icon')?.classList.contains('idle')));
    await click(page, '.output_container');
    check('the output indicator opens the Outputs workspace', await page.evaluate(() => !!document.querySelector('.outputs_flow')));
    const blocks = await page.evaluate((limit) => window.__check.blocks(limit), MAX_BLOCK_MS);
    check(`opening Outputs blocks the main thread under ${MAX_BLOCK_MS} ms`, !blocks.length, blocks.join('; '));

    // Left to right: Add a gateway, mark the first universe, Add above Destinations
    check('Add above Destinations is unavailable without a gateway', await page.evaluate(() => document
      .querySelector('.outputs_flow_route .outputs_flow_head .uikit_button')?.classList.contains('disabled')));
    await click(page, '.outputs_flow_gateway .outputs_flow_head .uikit_button');
    await click(page, '.outputs_flow_universe .uikit_list_body > .uikit_list_item:first-of-type');
    check('the lists keep their marked rows: the universe and the new gateway', await page.evaluate(() => (
      document.querySelectorAll('.outputs_flow_universe .uikit_list_item.selected').length === 1
      && document.querySelectorAll('.outputs_flow_gateway .uikit_list_item.selected').length === 1
    )));
    await click(page, '.outputs_flow_route .outputs_flow_head .uikit_button');
    const first = await routeData(0);
    const gateways = await page.evaluate(() => JSON.parse(
      JSON.stringify(window.__check.show.showData.outputs),
    ));
    check(
      'Add: Art-Net over UDP to 127.0.0.1:6454, universe 0.0.0, forwarding, through the new local gateway',
      first && first.protocol === 2 && first.iface === 1 && first.address.ip === '127.0.0.1'
        && first.address.port === 6454 && first.universeNumber === 0 && first.enabled
        && gateways.length === 1 && gateways[0].remote === '127.0.0.1' && gateways[0].port === 4515
        && gateways[0].autoConnect === false,
      { first, gateways },
    );
    check('the new route is selected, its inspector shows Net, Subnet and Universe', await page.evaluate(() => {
      const text = document.querySelector('.outputs_side')?.textContent || '';
      return document.querySelector('.outputs_flow_route .uikit_list_item.selected')
        && ['Net', 'Subnet', 'Universe'].every((l) => text.includes(l));
    }));
    await page.evaluate(() => window.__check.show.refreshSaveState());
    check('adding a route marks the show unsaved', await page.evaluate(() => !window.__check.show.isSaved));

    // Port-address and protocol switch
    await page.evaluate(() => { window.__check.show.outputPool.routes[0].universeNumber = 18; });
    await wait(SETTLE_MS);
    check('Art-Net universe 18 shows as 0.1.2', await page.evaluate(() => [...document.querySelectorAll('.outputs_flow_route h4')].some((e) => e.textContent.includes('Art-Net 0.1.2'))));
    await page.evaluate(() => { window.__check.show.outputPool.routes[0].protocol = 3; });
    await wait(SETTLE_MS);
    const sacn = await routeData(0);
    check(
      'switching to sACN: port 5568, universe 19, Priority 100 shown',
      sacn.address.port === 5568 && sacn.universeNumber === 19 && sacn.params.priority === 100
        && await page.evaluate(() => document.querySelector('.outputs_side').textContent.includes('Priority')),
      sacn,
    );
    await page.evaluate(() => {
      const r = window.__check.show.outputPool.routes[0];
      r.protocol = 2;
      r.address = { ip: '10.0.0.20' };
      r.universeNumber = 18;
    });

    // The packet the gateway receives
    const packet = await page.evaluate(async () => {
      const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => n.includes('wsc-sdk'));
      const { WscPacket } = await import(url);
      const r = window.__check.show.outputPool.routes[0];
      const frame = new Uint8Array(512); frame[0] = 200;
      const back = WscPacket.deserialize(r.packetFor(frame).serialize());
      const data = WscPacket.decode(back);
      return {
        valid: WscPacket.validate(back).valid,
        tr: back.flags.tr,
        gw: back.flags.gw,
        universe: data.universe,
        start: data.startChannel,
        count: data.values.length,
        ch1: data.values[0],
        transport: back.transport.toString(),
      };
    });
    check(
      'a route sends a valid STREAM_CHANNELS: TR and GW, port-address 18, from channel 1, 512 values, UDP to its destination',
      packet.valid && packet.tr && packet.gw && packet.universe === 18 && packet.start === 1
        && packet.count === 512 && packet.ch1 === 200 && packet.transport === 'ARTNET → 10.0.0.20:6454',
      packet,
    );

    // Conflicts and the On switch
    await page.evaluate((u) => {
      window.__check.show.outputPool.addRoute({ universe: u, address: { ip: '10.0.0.20', port: 6454 }, universeNumber: 18 });
    }, u0);
    await wait(SETTLE_MS);
    const conflicts = () => page.evaluate(() => [...document.querySelectorAll('.outputs_flow_route .uikit_list_item_more')]
      .filter((e) => e.textContent.trim() === 'conflict').length);
    check('two routes sending the same universe number to one destination are both marked', (await conflicts()) === 2);
    await page.evaluate(() => { window.__check.show.outputPool.routes[1].enabled = false; });
    await wait(SETTLE_MS);
    check(
      'a route turned off clears the conflict and dashes its wires',
      !(await conflicts())
        && await page.evaluate(() => document.querySelectorAll('.outputs_flow_wire.off').length === 2),
    );
    const wiresOk = await page.evaluate(() => {
      const flow = document.querySelector('.outputs_flow_inner').getBoundingClientRect();
      const rows = [...document.querySelectorAll('.outputs_flow_route .uikit_list_item')];
      return rows.map((r) => Math.round(r.getBoundingClientRect().top - flow.top));
    });
    check('destination rows sit on the wires\' 30 px pitch under the 30 px headers', same(wiresOk, [30, 60]), wiresOk);

    // Save, reload: the same gateway and routes, saved; connecting is never saved
    const before = await page.evaluate(() => JSON.stringify({
      outputs: window.__check.show.showData.outputs, routes: window.__check.show.showData.routes,
    }));
    await press(page, 'Escape');
    await popupsAfterClosing(page, 0);
    await press(page, 's', [MOD_KEY]);
    await page.reload({ waitUntil: 'networkidle2' });
    await page.waitForFunction(() => document.querySelector('#app')?.__vue_app__?.config.globalProperties.$show?.ready, { timeout: BOOT_MS });
    await wait(1500);
    await page.evaluate(installProbes);
    const after = await page.evaluate(() => JSON.stringify({
      outputs: window.__check.show.showData.outputs, routes: window.__check.show.showData.routes,
    }));
    check('gateways and routes come back after a reload, unchanged', before === after, { before, after });
    check('the reloaded show is saved', await page.evaluate(() => window.__check.show.isSaved));

    // An older showfile: outputs with a universe key, no routes (opened as Studio starts)
    await page.evaluate(async () => {
      const data = JSON.parse(window.__check.show.genShowFile());
      data.outputs = [{
        id: 3, name: 'Old', color: null, remote: '10.0.0.5', port: 4515, universe: 0,
      }];
      delete data.routes;
      await window.__saved.write(JSON.stringify(data));
    });
    await page.reload({ waitUntil: 'networkidle2' });
    await page.waitForFunction(() => document.querySelector('#app')?.__vue_app__?.config.globalProperties.$show?.ready
      && ![...document.querySelectorAll('.splash_popup')].some((e) => e.offsetParent), { timeout: BOOT_MS, polling: 250 });
    await wait(1500);
    await page.evaluate(installProbes);
    const older = await page.evaluate(() => {
      const { show } = window.__check;
      show.refreshSaveState();
      return JSON.parse(JSON.stringify({
        saved: show.isSaved, outputs: show.showData.outputs, routes: show.outputPool.routes.length,
      }));
    });
    check(
      'an older showfile opens: its output is a gateway (Connect on load off), no routes, not unsaved',
      older.saved && older.routes === 0 && older.outputs.length === 1 && older.outputs[0].name === 'Old'
        && older.outputs[0].autoConnect === false,
      older,
    );

    // Deleting a gateway deletes its routes
    const deleted = await page.evaluate((u) => {
      const pool = window.__check.show.outputPool;
      pool.addRoute({ universe: u });
      pool.addRoute({ universe: u });
      pool.delete(pool.outputs[0]);
      return { gateways: pool.outputs.length, routes: pool.routes.length };
    }, u0);
    check('deleting a gateway deletes its routes', deleted.gateways === 0 && deleted.routes === 0, deleted);

    // The universe's Output widget: its routes, each with its On check
    await page.evaluate((u) => {
      const pool = window.__check.show.outputPool;
      pool.addRaw({});
      pool.addRoute({ universe: u });
    }, u0);
    await openUniverse(page, u0);
    const widget = await page.evaluate(() => document.querySelectorAll('.universe_output .uikit_list_body .uikit_list_item').length);
    check('the universe\'s Output widget lists its routes', widget === 1, widget);
    await click(page, '.universe_output .uikit_list_body .uikit_list_item_check');
    check('its check turns the route\'s forwarding off', await page.evaluate(() => window.__check.show.outputPool.routes[0].enabled === false));

    // Sending, with stub clients on two gateways: A gets universes 0 and 1, B universe 0 too
    await page.evaluate(() => {
      const { show } = window.__check;
      const pool = show.outputPool;
      const raw = (o) => o.__v_raw || o;
      while (pool.outputs.length) pool.delete(pool.outputs[0]);
      const [a, b] = ['Stub A', 'Stub B'].map((name) => {
        const gateway = raw(pool.addRaw({ name }));
        const client = {
          state: 2,
          throws: false,
          dataChannels: new Map([['WSC!DC:STREAM_CHANNELS', { bufferedAmount: 0 }]]),
          send(message) {
            if (message.typeName() === 'STATE_QUERY') {
              setTimeout(() => { gateway._query.inFlight = false; }, 2);
            } else if (client.throws) throw new Error('RTCDataChannel send queue is full');
          },
          stopKeepaliveSession() {},
          close() {},
        };
        gateway.client = client;
        gateway._onOpen(client);
        return gateway;
      });
      const [u, v] = show.universePool.universes;
      const s = {
        a, b, counts: [0, 0, 0], value: null,
      };
      [[u, a, 0], [v, a, 1], [u, b, 2]].forEach(([universe, gateway, universeNumber], i) => {
        const route = raw(pool.addRoute({
          universe: universe.id, output: gateway.id, universeNumber,
        }));
        const { forward } = route;
        route.forward = (client, frame) => {
          forward.call(route, client, frame);
          s.counts[i] += 1;
          if (i === 0) s.value = frame[u.fixturePool.fixtures[0].chStart];
        };
      });
      const channel = raw(u.fixturePool.fixtures[0].channels[0]);
      // Counts the frames sent in `ms`, the first channel of universe 0 moving or not; `then`
      // runs once counting has started (so a frame it lets go is counted)
      s.count = (ms, moving, then) => new Promise((done) => {
        s.counts = [0, 0, 0];
        if (then) then();
        const timer = moving && setInterval(() => {
          channel.programmed = ((channel.programmed || 0) + 7) % 250;
        }, 5);
        setTimeout(() => {
          clearInterval(timer);
          done({ counts: [...s.counts], last: channel.programmed });
        }, ms);
      });
      s.queue = (bytes) => { a.client.dataChannels.get('WSC!DC:STREAM_CHANNELS').bufferedAmount = bytes; };
      window.__stub = s;
    });
    const sendFor = (ms, moving, drain) => page.evaluate(
      (t, m, release) => window.__stub.count(t, m, release ? () => window.__stub.queue(0) : null),
      ms,
      moving,
      drain,
    );
    await wait(600);
    const still = await sendFor(4000, false);
    check('a universe that doesn\'t change is sent about once a second', still.counts.every((n) => n >= 3 && n <= 5), still);
    const moving = await sendFor(1000, true);
    check(
      'a changing universe is sent as it changes, on both its gateways; the other one stays at once a second',
      moving.counts[0] >= 20 && moving.counts[2] >= 20 && moving.counts[1] <= 2,
      moving,
    );
    await wait(200);
    await page.evaluate(() => { window.__stub.a.traffic.session += 1; });
    const reconnected = await sendFor(100, false);
    check('a gateway that reconnects is sent everything at once', reconnected.counts[0] >= 1 && reconnected.counts[1] >= 1, reconnected);
    await page.evaluate(() => window.__stub.queue(100000));
    const full = await sendFor(800, true);
    check('a gateway whose queue is full is skipped, the other still receives', !full.counts[0] && !full.counts[1] && full.counts[2] >= 15, full);
    const drained = await sendFor(150, false, true);
    const newest = await page.evaluate(() => window.__stub.value);
    check('once it takes frames again it gets the newest one', drained.counts[0] >= 1 && newest === full.last, { drained, newest, full });
    await page.evaluate(() => { window.__stub.b.client.throws = true; });
    const refused = await sendFor(2300, true);
    check('a gateway refusing frames doesn\'t stop the other', refused.counts[0] >= 10 && !refused.counts[2], refused);
    await page.click('.output_container');
    await wait(600);
    await page.evaluate(() => {
      window.__stub.timer = setInterval(() => {
        const [universe] = window.__check.show.universePool.universes;
        const channel = universe.fixturePool.fixtures[0].channels[0];
        (channel.__v_raw || channel).programmed = Date.now() % 250;
      }, 5);
      [...document.querySelectorAll('.outputs_flow_gateway .uikit_list_item')]
        .find((r) => r.textContent.includes('Stub B')).click();
    });
    await wait(2300);
    const busy = await page.evaluate(() => ({
      state: window.__check.show.outputPool.state,
      dot: document.querySelector('.output_state_icon').className,
      title: document.querySelector('.output_container').getAttribute('title'),
      warning: document.querySelector('.outputs_side_warning')?.textContent.trim(),
      side: document.querySelector('.outputs_side').textContent,
      log: window.__stub.b.session.log.filter((l) => l.text.startsWith('Can\'t keep up')).length,
      saved: JSON.stringify(window.__check.show.showData.outputs).includes('traffic'),
    }));
    check(
      'skipping shows: OUTPUT busy with the gateway\'s name, its Traffic, one log line; never saved',
      busy.state === 'busy' && busy.dot.includes('busy') && busy.title.includes('Stub B')
        && /^[1-9]\d* \/s$/.test(busy.warning || '') && busy.side.includes('Traffic') && busy.log === 1 && !busy.saved,
      busy,
    );
    await page.evaluate(() => { window.__stub.b.client.throws = false; });
    await wait(2600);
    const back = await page.evaluate(() => {
      clearInterval(window.__stub.timer);
      return {
        state: window.__check.show.outputPool.state,
        log: window.__stub.b.session.log.at(-1).text,
        warning: !!document.querySelector('.outputs_side_warning'),
      };
    });
    check('it keeps up again: OUTPUT sending, a log line, no warning', back.state === 'sending' && back.log === 'Keeping up again' && !back.warning, back);
  },
};

/**
 * Waits for Studio to have opened its show after a reload, then installs the probes again
 * @param {import('puppeteer-core').Page} page page
 */
async function waitForShow(page) {
  await page.waitForFunction(() => document.querySelector('#app')?.__vue_app__?.config.globalProperties.$show?.ready
    && ![...document.querySelectorAll('.splash_popup')].some((e) => e.offsetParent), { timeout: BOOT_MS, polling: 250 });
  await wait(1500);
  await page.evaluate(installProbes);
}

/**
 * Reloads Studio, as a restart, and waits for the show (no splash left)
 * @param {import('puppeteer-core').Page} page page
 */
async function restart(page) {
  await page.reload({ waitUntil: 'networkidle2' });
  await waitForShow(page);
}

/**
 * The show's copies on this device (models/DMX/show.store.js): whether a recovery copy is kept,
 * and the kinds of a show's versions, newest first
 * @param {import('puppeteer-core').Page} page page
 * @param {String} name show name
 * @returns {Promise<{recovery: Boolean, versions: Array<String>}>} copies
 */
const kept = (page, name) => page.evaluate((n) => new Promise((resolve) => {
  const req = indexedDB.open('asls-shows');
  req.onsuccess = () => {
    const db = req.result;
    const t = db.transaction(['recovery', 'versions']);
    const recovery = t.objectStore('recovery').get('current');
    const versions = t.objectStore('versions').index('name').getAll(n);
    t.oncomplete = () => {
      db.close();
      resolve({
        recovery: !!recovery.result,
        versions: versions.result.sort((a, b) => b.at - a.at || b.id - a.id).map((v) => v.kind),
      });
    };
  };
}), name);

/**
 * Clicks a spot that does nothing (the group pool's header title), so keys go to the app: a fixed
 * point can land on something clickable when the layout changes (a section's name opens its popup)
 * @param {import('puppeteer-core').Page} page page
 */
async function neutralClick(page) {
  const at = await page.evaluate(() => {
    const title = [...document.querySelectorAll('h3, h4')]
      .find((h) => /^group pool$/i.test(h.textContent.trim()));
    const box = title.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  });
  await page.mouse.click(at.x, at.y);
}

/** Presses a button of the visible popup's footer by its label */
const popupButton = (page, label) => click(page, '.popup .popup_validation .uikit_button, .popup .popup_validation button', new RegExp(`^${label}$`, 'i'));

/**
 * Edits the show without saving it, then waits for the recovery copy (written 2 s after)
 * @param {import('puppeteer-core').Page} page page
 * @param {String} name the first group's new name
 */
async function editUnsaved(page, name) {
  await page.evaluate((n) => {
    const { show } = window.__check;
    show.groupPool.groups[0].name = n;
    show.refreshSaveState();
  }, name);
  await wait(2600);
}

/** The first group's name and whether the show is saved */
const showState = (page) => page.evaluate(() => {
  const { show } = window.__check;
  show.refreshSaveState();
  return { group: show.groupPool.groups[0].name, saved: show.isSaved };
});

/**
 * Unsaved changes survive a restart (Recover Show), saves are kept as versions (File → Versions…)
 * @param {import('puppeteer-core').Page} page page
 */
SCENARIOS.recovery = async (page) => {
  const popups = () => probe(page, 'popups');
  const name = await page.evaluate(() => window.__check.show.name);
  const original = (await showState(page)).group;
  check('a clean start offers no recovery', same(await popups(), []), await popups());

  // Ctrl+S keeps a version
  await neutralClick(page);
  await press(page, 's', [MOD_KEY]);
  await wait(500);
  check('Ctrl+S (⌘S on a Mac) keeps a "saved" version', same((await kept(page, name)).versions, ['saved']), await kept(page, name));

  // An edit, not saved: kept as the recovery copy, offered at the next start, again until chosen
  await editUnsaved(page, 'Recovered');
  check('an unsaved edit is kept as the recovery copy within seconds', (await kept(page, name)).recovery);
  await restart(page);
  check('a restart after it offers Recover Show', same(await popups(), ['Recover Show']), await popups());
  await restart(page);
  check('restarting before choosing offers it again', same(await popups(), ['Recover Show']), await popups());

  // Recover: the edit back, still unsaved; offered again until saved
  await popupButton(page, 'recover');
  // The recovered show loads behind the splash (a popup with no title) first
  await page.waitForFunction(() => window.__check.show.ready
    && ![...document.querySelectorAll('.splash_popup')].some((e) => e.offsetParent), { timeout: BOOT_MS, polling: 250 });
  await popupsAfterClosing(page, 0);
  const recovered = await showState(page);
  check('Recover brings the edit back, marked unsaved', recovered.group === 'Recovered' && !recovered.saved, recovered);
  check('Recover raises no error', same(await popups(), []), await popups());
  await restart(page);
  check('the recovered changes are offered again until saved', same(await popups(), ['Recover Show']), await popups());

  // Discard: the last save opens, the changes kept as a version
  await popupButton(page, 'discard');
  await popupsAfterClosing(page, 0);
  const discarded = await showState(page);
  const afterDiscard = await kept(page, name);
  check(
    'Discard opens the last save and keeps the changes as a version',
    discarded.group === original && discarded.saved && !afterDiscard.recovery
      && same(afterDiscard.versions, ['discarded', 'saved']),
    { discarded, afterDiscard },
  );
  await restart(page);
  check('after Discard nothing is offered', same(await popups(), []), await popups());

  // Closing the popup with Escape discards too
  await editUnsaved(page, 'Escaped');
  await restart(page);
  await press(page, 'Escape');
  await popupsAfterClosing(page, 0);
  const escaped = await kept(page, name);
  check('Escape on Recover Show discards (kept as a version)', !escaped.recovery && escaped.versions[0] === 'discarded', escaped);

  // File → Versions…: one row per version; Restore opens it, the current show kept first
  await click(page, '.menus .header_menu', 'File');
  await click(page, '.menu_list .uikit_list_item', /^Versions…/);
  check('File → Versions… opens Versions', same(await popups(), ['Versions']), await popups());
  const rows = await page.evaluate(() => [...document.querySelectorAll('.versions_list .uikit_list_item')].filter((e) => e.offsetParent).length);
  check('it lists each version', rows === escaped.versions.length, { rows, versions: escaped.versions });
  await page.evaluate(() => document.querySelector('.versions_list .uikit_list_item')?.click());
  await wait(SETTLE_MS);
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle2', timeout: BOOT_MS }).catch(() => {}),
    popupButton(page, 'restore'),
  ]);
  await page.waitForFunction(() => document.querySelector('#app')?.__vue_app__?.config.globalProperties.$show?.ready
    && ![...document.querySelectorAll('.splash_popup')].some((e) => e.offsetParent), { timeout: BOOT_MS, polling: 250 });
  await wait(1500);
  await page.evaluate(installProbes);
  const restored = await showState(page);
  const afterRestore = await kept(page, name);
  check(
    'Restore opens the version as the saved show, the show it replaced kept as "before restore"',
    restored.group === 'Escaped' && restored.saved && afterRestore.versions[0] === 'restore',
    { restored, afterRestore },
  );

  // Ten versions per show at most
  await neutralClick(page);
  for (let i = 0; i < 11; i += 1) {
    await press(page, 's', [MOD_KEY]);
    await wait(150);
  }
  await wait(500);
  const capped = await kept(page, name);
  check('ten versions are kept per show, newest first', capped.versions.length === 10 && capped.versions[0] === 'saved', capped);
};

/**
 * Drives File → Load Showfile with files written for a scenario, and reads what the operator sees
 * @param {import('puppeteer-core').Page} page page
 * @returns {Object} `file(name, text)` writes one, `choose(path)` loads it, `refused()` reads and
 *   closes the message of a failed save or open, `saved()` the saved show, `shown()`, `message()`,
 *   `intact(seen)` whether the show kept its unsaved change with nothing reloaded, `done()`
 */
function showFiles(page) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'asls-check-'));
  const file = (name, text) => {
    const at = path.join(folder, name);
    fs.writeFileSync(at, text);
    return at;
  };
  const message = () => page.evaluate(() => [...document.querySelectorAll('.popup .error_message')]
    .filter((e) => e.offsetParent).map((e) => e.textContent.trim()).join(' | '));
  const saved = () => page.evaluate(() => window.__saved.read());
  const shown = () => page.evaluate(() => ({
    star: /^\*/.test(document.querySelector('.navigation_header > p')?.textContent.trim() || ''),
    loader: [...document.querySelectorAll('.splash_popup')].some((e) => e.offsetParent),
    rig: window.__check.show.visualizerHandle.fixtureRenderer.instances.size,
    same: !!window.__samePage,
  }));
  const choose = async (at) => {
    await page.evaluate(() => { window.__samePage = true; });
    await click(page, '.menus .header_menu', 'File');
    const [chooser] = await Promise.all([
      page.waitForFileChooser({ timeout: 8000 }),
      click(page, '.menu_list .uikit_list_item', /^Load Showfile/),
    ]);
    await chooser.accept([at]);
  };
  const refused = async () => {
    await page.waitForFunction(() => [...document.querySelectorAll('.popup .error_message')]
      .some((e) => e.offsetParent), { timeout: BOOT_MS, polling: 100 });
    await wait(1000);
    // The loading screen fades out behind it, later on a busy computer (`loader` tells if it stays)
    await page.waitForFunction(() => ![...document.querySelectorAll('.splash_popup')]
      .some((e) => e.offsetParent), { timeout: 8000, polling: 100 }).catch(() => {});
    const seen = { text: await message(), ...await shown(), ...await showState(page) };
    await submitTopPopup(page);
    await popupsAfterClosing(page, 0);
    return seen;
  };
  const intact = (seen) => seen.group === 'Not saved yet' && !seen.saved && seen.star && !seen.loader
    && seen.same && seen.rig > 0;
  return {
    file,
    choose,
    refused,
    saved,
    shown,
    message,
    intact,
    done: () => fs.rmSync(folder, { recursive: true, force: true }),
  };
}

/**
 * Saving: a show over 5 MB is kept, a save that fails says why and loses nothing, the show saved
 * by an older Studio is carried over once, a saved show that can't be read is not replaced
 * @param {import('puppeteer-core').Page} page page
 */
SCENARIOS.saving = async (page) => {
  const popups = () => probe(page, 'popups');
  const {
    file, choose, refused, saved, shown, message, intact, done,
  } = showFiles(page);

  // A show over 5 MB: the demo with its cues six times over
  const big = await page.evaluate(async () => {
    const show = await (await fetch('/demo/showfiles/demo.showfile.json?demo')).json();
    show.groups.forEach((g) => {
      const own = g.cues;
      const ids = Math.max(0, ...own.map((c) => c.id)) + 1;
      // eslint-disable-next-line no-param-reassign
      g.cues = Array.from({ length: 6 * own.length }, (_, i) => {
        const { uid, ...copy } = own[i % own.length];
        return i < own.length ? own[i] : { ...copy, id: ids + i };
      });
    });
    return JSON.stringify(show);
  });
  const cues = JSON.parse(big).groups.reduce((n, g) => n + g.cues.length, 0);
  check('persistent storage isn\'t asked for at a first start', await page.evaluate(() => window.__persistAsked === 0));
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle2', timeout: BOOT_MS }),
    choose(file('big show.json', big)),
  ]);
  await waitForShow(page);
  const count = () => page.evaluate(() => {
    const { show } = window.__check;
    return {
      name: show.name, cues: show.groupPool.groups.reduce((n, g) => n + g.cuePool.cues.length, 0),
    };
  });
  const open = { ...await count(), ...await showState(page), size: (await saved()).length };
  check('a showfile over 5 MB opens and is saved', open.name === 'big show' && open.cues === cues && open.saved && open.size > 5.5e6, { ...open, cues });
  await editUnsaved(page, 'Big and saved');
  await neutralClick(page);
  await press(page, 's', [MOD_KEY]);
  await wait(500);
  check('Ctrl+S saves it (no *), and asks the browser to keep the storage', !(await shown()).star && await page.evaluate(() => window.__persistAsked === 1), await shown());
  await restart(page);
  const reopened = { ...await count(), ...await showState(page) };
  check('it is back after a restart, as saved', reopened.cues === cues && reopened.group === 'Big and saved' && reopened.saved && same(await popups(), []), reopened);

  // A small show again, with an unsaved change, for what fails next
  await page.evaluate(async () => {
    const res = await fetch('/demo/showfiles/demo.showfile.json');
    await window.__saved.write(await res.text());
  });
  await restart(page);
  const { group: original } = await showState(page);
  const { name } = await count();
  const last = await saved();
  await editUnsaved(page, 'Not saved yet');

  // No room left: Ctrl+S, then opening a file
  const before = await kept(page, name);
  await page.evaluate(() => { window.__samePage = true; });
  await page.evaluate(() => { window.__saved.full = true; });
  await neutralClick(page);
  await press(page, 's', [MOD_KEY]);
  const full = await refused();
  check('with no room left, Ctrl+S says so and to export, and the * stays', /not saved.*no room left.*Export/.test(full.text) && intact(full), full);
  check('the last save is unchanged and no version is added', await saved() === last && same(await kept(page, name), before), { before, after: await kept(page, name) });
  await wait(2500);
  check('it is said once', same(await popups(), []), await message());
  await page.evaluate(() => { window.__saved.full = false; });

  // A show an older Studio saved, with unsaved changes of its own: carried over, once
  await page.evaluate(async (text, group) => {
    await window.__saved.clear();
    const changed = JSON.parse(text);
    const old = JSON.parse(text);
    old.groups[0].name = 'Older Studio';
    changed.groups[0].name = 'Older, unsaved';
    localStorage.setItem('ASLS_STUDIO_SHOWFILE', JSON.stringify(old));
    localStorage.setItem('ASLS_STUDIO_SAVED_AT', String(Date.now() - 60000));
    await window.__saved.write(JSON.stringify(changed), 'current', { name: group, savedAt: Date.now() - 60000 });
  }, last, name);
  await restart(page);
  const carried = { ...await showState(page), popups: await popups(), kept: (await saved()).includes('Older Studio') };
  check('a show saved by an older Studio opens, its unsaved changes offered', carried.group === 'Older Studio' && carried.saved && carried.kept && same(carried.popups, ['Recover Show']), carried);
  await popupButton(page, 'discard');
  await popupsAfterClosing(page, 0);
  await page.evaluate((text) => localStorage.setItem('ASLS_STUDIO_SHOWFILE', text), last);
  await restart(page);
  check('what an older Studio writes later doesn\'t replace it', (await showState(page)).group === 'Older Studio', await showState(page));

  // A saved show that can't be read, or is damaged: the demo opens, the save stays
  const keep = await saved();
  await page.evaluate(() => sessionStorage.setItem('check.refuse', '1'));
  await restart(page);
  const unread = { text: await message(), ...await showState(page) };
  check('when the storage can\'t be read, Studio says so and opens the demo', /saved show could not be opened/.test(unread.text) && unread.group === original, unread);
  await page.evaluate(() => sessionStorage.removeItem('check.refuse'));
  await restart(page);
  check('the saved show is back at the next start', (await showState(page)).group === 'Older Studio' && await saved() === keep, await showState(page));
  await page.evaluate(() => window.__saved.write('{"fixtures":['));
  await restart(page);
  check('a damaged save is reported and left as it is', /saved show could not be opened/.test(await message()) && await saved() === '{"fixtures":[', await message());
  done();
};

/**
 * Opening a file that can't be: it says why, and the show Studio had is still there with its
 * unsaved change, its last save untouched
 * @param {import('puppeteer-core').Page} page page
 */
SCENARIOS.opening = async (page) => {
  const {
    file, choose, refused, saved, intact, done,
  } = showFiles(page);
  const last = await saved();
  await editUnsaved(page, 'Not saved yet');

  // Not a showfile: refused before anything is touched, a playing cue goes on
  const playing = () => page.evaluate(() => window.__check.show.groupPool.groups
    .some((g) => g.cuePool.cues.some((c) => c.state)));
  await page.evaluate(() => {
    const { show } = window.__check;
    show.groupPool.groups.find((g) => g.cuePool.cues.length).cuePool.cues[0].cue(true);
  });
  for (const [label, text] of [['notes.json', '{"hello":1}'], ['broken.json', '{"fixtures":['], ['old.asls', '{}']]) {
    await choose(file(label, text));
    const wrong = await refused();
    check(`${label} is refused by name, the cue goes on playing`, wrong.text === `"${label}" isn't a showfile Studio can open.` && intact(wrong) && await playing(), wrong);
  }

  // A showfile that fails while it loads
  const unknown = JSON.parse(last);
  Object.assign(unknown.fixtures[0], {
    source: 'ofl', manufacturer: 'nobody', model: 'nothing', name: 'Ghost',
  });
  await choose(file('ghost.json', JSON.stringify(unknown)));
  const ghost = await refused();
  check('a showfile that fails to load names the fixture, and the show is back with its unsaved change', /"ghost.json" could not be opened: its fixture "Ghost" \(nobody nothing\)/.test(ghost.text) && intact(ghost), ghost);
  // No room left to keep the file's show
  await page.evaluate(() => { window.__saved.full = true; });
  await choose(file('no room.json', last));
  const noRoom = await refused();
  check('with no room left, a file isn\'t opened: it says so, and the show is back with its unsaved change', /"no room.json" could not be opened: there is no room left/.test(noRoom.text) && intact(noRoom), noRoom);
  await page.evaluate(() => { window.__saved.full = false; });
  check('the last save is still unchanged', await saved() === last);
  await neutralClick(page);
  await press(page, 's', [MOD_KEY]);
  await wait(500);
  await restart(page);
  check('and it can still be saved', (await showState(page)).group === 'Not saved yet' && same(await probe(page, 'popups'), []), await showState(page));
  done();
};

/**
 * Loads one of Studio's own modules in the page (the dev server serves each source file), for
 * checks that need its state: the undo history, the platform
 * @param {import('puppeteer-core').Page} page page
 * @param {String} file path under src/, e.g. 'models/DMX/history.js'
 * @param {String} global window property it is put on
 */
const loadModule = (page, file, global) => page.evaluate(async (f, g) => {
  const url = performance.getEntriesByType('resource').map((e) => e.name)
    .find((n) => n.split('?')[0].endsWith(`/src/${f}`));
  window[g] = await import(url);
}, file, global);

/**
 * Undo and Redo: every kind of edit put back exactly (compared on the saved show), in place
 * (a playing chase keeps playing), one step per drag, typing keeps its own undo, the platform's
 * keys, the Edit menu, the history emptied when a show opens, the * back at the last save
 * @param {import('puppeteer-core').Page} page page
 */
SCENARIOS.undo = async (page) => {
  await loadModule(page, 'models/DMX/history.js', '__history');
  await loadModule(page, 'views/utils/platform.js', '__platform');
  const mac = await page.evaluate(() => window.__platform.platform.mac);
  const MOD = mac ? 'Meta' : 'Control';
  const editMenu = () => page.evaluate(() => {
    const menu = [...document.querySelectorAll('.menus .menu')].find((m) => m.querySelector('h3')?.textContent.trim() === 'Edit');
    return [...menu.querySelectorAll('.menu_list .uikit_list_item')].map((row) => ({
      text: row.textContent.replace(/\s+/g, ' ').trim(),
      grey: row.classList.contains('disabled') || !!row.querySelector('.disabled, [disabled]'),
    }));
  });
  const fresh = await editMenu();
  check('a show just opened: Undo and Redo are greyed out', fresh.length === 2 && fresh.every((r) => r.grey), fresh);

  // Every kind of edit: undo gives the saved show back exactly, redo the edited one
  const KINDS = [
    ['rename a group', 'show.groupPool.groups[0].name = "Front";'],
    ['move a fixture', 'const f = show.fixturePool.fixtures[0]; f.setPose({ x: 2, y: 3, z: 4 }, { x: 90, y: 0, z: 10 });'],
    ['a fader drag in a scene', 'const fv = show.groupPool.groups.flatMap((g) => g.cuePool.cues).find((c) => c.fixtureValues && c.fixtureValues.length).fixtureValues[0]; for (let v = 0; v < 255; v += 15) fv.writeEntry(0, v);'],
    ['a fade curve', 'const f = show.groupPool.groups[0].cuePool.cues[0].fadeIn; for (let i = 0; i < 10; i++) f.setPoint(1, { x: 0.3 + i / 50, y: 0.8 }); f.type = 2;'],
    ['an effect wave', 'const w = show.groupPool.groups.flatMap((g) => g.cuePool.cues).find((c) => c.channels && c.channels.length).channels[0]; w.frequency = 3; w.phase = 45; w.mirror = !w.mirror;'],
    ['Park', 'const f = show.fixturePool.fixtures[0]; f.park(f.channels[0], 200);'],
    ['a chase item move', 'const lane = show.groupPool.groups.flatMap((g) => g.chasePool.chases).flatMap((c) => c.cues).find((l) => l.items.length); lane.items[0].tick += 4;'],
    ['patch a fixture', 'const src = show.fixturePool.fixtures[0]; const u = show.universePool.universes[0]; const f = show.fixturePool.addRaw({ profile: src.profile, manufacturer: src.manufacturer, model: src.model, name: "New", category: src.category, mode: src.modeName, universe: u.id, chStart: u.findChStartAutoPatch(src.chCount, 1) }); u.patchFixture(f);'],
    ['delete a patched fixture (groups and scenes)', 'const f = show.fixturePool.fixtures.find((x) => show.groupPool.groups.some((g) => g.fixturePool.checkIfExists(x.id))); show.deleteFixture(f);'],
    ['delete a cue a chase plays', 'const g = show.groupPool.groups.find((x) => x.chasePool.chases.some((c) => c.cues.some((l) => l.items.length))); g.deleteCue(g.chasePool.chases.flatMap((c) => c.cues).find((l) => l.items.length).cue);'],
    ['delete a group', 'show.groupPool.delete(show.groupPool.groups[0]);'],
    ['repatch', 'const u = show.universePool.universes.find((x) => x.fixturePool.fixtures.length > 1); const f = u.fixturePool.fixtures[0]; show.universePool.repatch([{ fixture: f, universe: u.id, chStart: u.findChStartAutoPatch(f.chCount, 1) }]);'],
    ['add a route', 'const p = show.outputPool; const g = p.addRaw({ name: "G" }); p.addRoute({ universe: show.universePool.universes[0].id, output: g.id });'],
  ];
  for (const [label, body] of KINDS) {
    const r = await page.evaluate((b) => {
      const { show } = window.__check;
      const H = window.__history.default;
      H.commit();
      const before = show.genShowFile();
      // The edit comes as text (functions can't cross into the page)
      // eslint-disable-next-line no-new-func
      new Function('show', b)(show);
      const recorded = H.commit();
      const after = show.genShowFile();
      H.undo();
      const undone = show.genShowFile() === before;
      H.redo();
      const redone = show.genShowFile() === after;
      H.undo();
      return {
        recorded, changed: before !== after, undone, redone, back: show.genShowFile() === before,
      };
    }, body);
    check(`undo and redo: ${label}`, r.recorded && r.changed && r.undone && r.redone && r.back, r);
  }

  // A drag is one step, named after what it changed, undone by the platform's key
  await neutralClick(page);
  await page.evaluate(() => {
    const { show } = window.__check;
    window.__history.default.commit();
    const f = show.fixturePool.fixtures[1];
    window.__undoFixture = { id: f.id, from: f.position.x };
    for (let i = 1; i <= 30; i++) f.posX = window.__undoFixture.from + i / 10;
    window.__history.default.commit();
  });
  const named = await editMenu();
  check('the Edit menu names the step: "Undo Move Fixture"', /^Undo Move Fixture/.test(named[0]?.text) && !named[0].grey, named);
  await press(page, 'z', [MOD]);
  const afterDrag = await page.evaluate(() => {
    const f = window.__check.show.fixturePool.getFromId(window.__undoFixture.id);
    return { x: f.position.x, from: window.__undoFixture.from };
  });
  check(`a 30-move drag is one step: one ${mac ? '⌘Z' : 'Ctrl+Z'} puts it back`, afterDrag.x === afterDrag.from, afterDrag);
  await press(page, 'z', [MOD, 'Shift']);
  const dragged = () => page.evaluate(() => window.__check.show.fixturePool
    .getFromId(window.__undoFixture.id).position.x);
  const redoneDrag = await dragged();
  check(`${mac ? '⇧⌘Z' : 'Ctrl+Shift+Z'} redoes it`, Math.abs(redoneDrag - (afterDrag.from + 3)) < 1e-9, redoneDrag);

  // The other platform's key does nothing
  const OTHER = mac ? 'Control' : 'Meta';
  await press(page, 'z', [OTHER]);
  const untouched = await dragged();
  check(`${mac ? 'Ctrl+Z' : 'Meta+Z'} does nothing on this platform`, untouched === redoneDrag, untouched);

  // Undo in place: a chase keeps playing, without blocking the app
  const live = await page.evaluate(() => {
    const { show } = window.__check;
    const H = window.__history.default;
    const chase = show.groupPool.groups.flatMap((g) => g.chasePool.chases)
      .find((c) => c.cues.some((l) => l.items.length));
    show.state = 1;
    chase.cue(true);
    H.commit();
    // An edit elsewhere while it plays
    show.fixturePool.fixtures[2].posX = 5;
    H.commit();
    window.__liveChase = chase;
    return null;
  });
  await wait(600);
  const undoMs = await page.evaluate(() => {
    const H = window.__history.default;
    const t = performance.now();
    H.undo();
    return performance.now() - t;
  });
  await wait(600);
  const playing = await page.evaluate(() => window.__liveChase.animationId != null);
  check('undo while a chase plays: it keeps playing', playing && live === null, playing);
  check('the undo took under 50 ms', undoMs < MAX_BLOCK_MS, `${undoMs.toFixed(1)} ms`);
  await page.evaluate(() => { window.__liveChase.cue(false); window.__check.show.state = 0; });

  // Typing keeps its own undo: the show is untouched
  await openGroup(page, await page.evaluate(() => window.__check.show.groupPool.groups[0].name));
  const field = await page.evaluateHandle(() => [...document.querySelectorAll('.group_modifier input')].find((i) => i.offsetParent && i.type !== 'number'));
  const showAndUndo = () => page.evaluate(() => ({
    data: window.__check.show.genShowFile(), undo: window.__history.default.state.undo,
  }));
  const typing = await showAndUndo();
  await field.click();
  await page.keyboard.type('xyz');
  await press(page, 'z', [MOD]);
  const afterTyping = await showAndUndo();
  check('in a text field the undo key leaves the show alone', afterTyping.data === typing.data && afterTyping.undo === typing.undo, afterTyping.undo);
  await press(page, 'Escape');
  await neutralClick(page);

  // Back to the last save: the * goes; opening a show empties the history
  const saved = await page.evaluate(async () => {
    const { show } = window.__check;
    const H = window.__history.default;
    H.commit();
    await show.persistLocally();
    show.groupPool.groups[0].name = 'Unsaved';
    H.commit();
    show.refreshSaveState();
    const dirty = !show.isSaved;
    H.undo();
    return { dirty, savedAfterUndo: show.isSaved };
  });
  check('undoing back to the last save clears the *', saved.dirty && saved.savedAfterUndo, saved);
  await page.reload({ waitUntil: 'networkidle2' });
  await page.waitForFunction(() => document.querySelector('#app')?.__vue_app__?.config.globalProperties.$show?.ready
    && ![...document.querySelectorAll('.splash_popup')].some((e) => e.offsetParent), { timeout: BOOT_MS, polling: 250 });
  await wait(1500);
  const reopened = await editMenu();
  check('a show opened again: the history is empty', reopened.every((r) => r.grey), reopened);
};

/**
 * Master rows hand over on their chases' start (the real demo show: short looping chases on
 * Quantize 1/1, Ring, Floor, Washes and Blinders on rows 1 to 3): row 1 keeps playing until row 2
 * begins on the bar; a group with nothing on row 2 (the Blinders, once their row 2 is deleted)
 * stops then too; clicking the playing row stops it at once; a One Shot row ends alone
 */
SCENARIOS.rows = async (page) => {
  await page.evaluate(async () => {
    const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
    await window.__saved.write(await res.text());
  });
  await page.reload({ waitUntil: 'networkidle2' });
  await page.waitForFunction(() => {
    const show = document.querySelector('#app')?.__vue_app__?.config.globalProperties.$show;
    return show?.ready && ![...document.querySelectorAll('.splash_popup')].some((e) => e.offsetParent);
  }, { timeout: BOOT_MS, polling: 250 });
  await wait(1500);
  await page.evaluate(installProbes);
  // The Blinders have nothing on row 2; row 1 plays
  await page.evaluate(async (modules) => {
    const { show } = window.__check;
    window.Live = (await window.__check.module(modules.live)).default;
    const blinders = show.groupPool.groups.find((g) => g.name === 'Blinders');
    blinders.deleteChase(blinders.chasePool.chases.find((c) => c.id === 2));
    show.state = 1;
    show.master.cueRow(1);
    const sections = show.groupPool.groups
      .filter((g) => g.chasePool.chases.some((c) => c.id === 1));
    window.rowsState = () => sections.map((g) => ({
      group: g.name,
      running: g.chasePool.chases.filter((c) => c.animationId != null).map((c) => c.id),
      begun: g.chasePool.chases.filter((c) => c.deltaStart != null).map((c) => c.id),
    }));
  }, PAGE_MODULES);
  await wait(4000);
  // Half a bar before a bar, click row 2
  const timing = await page.evaluate(async () => {
    const { Live } = window;
    const bar = Live.barDuration;
    const until = () => (bar * 1.5 - (Live.time % bar)) % bar;
    await new Promise((r) => { setTimeout(r, until()); });
    window.__check.show.master.cueRow(2);
    return { bar, clickedAt: Live.time % bar };
  });
  await wait(timing.bar * 0.25);
  const beforeBar = await page.evaluate(() => window.rowsState());
  await wait(timing.bar * 0.5);
  const afterBar = await page.evaluate(() => window.rowsState());
  const byName = (state, name) => state.find((s) => s.group === name);
  check(
    'clicked half a bar before the bar: every group keeps playing row 1 until the bar, row 2 has '
      + 'not begun',
    beforeBar.every((s) => same(s.running.filter((id) => id === 1), [1]) && !s.begun.includes(2)),
    { timing, beforeBar },
  );
  check(
    'after the bar: Ring and Floor play row 2 alone; the Blinders, with nothing on row 2, stopped',
    same(byName(afterBar, 'Ring').running, [2]) && same(byName(afterBar, 'Floor').running, [2])
      && same(byName(afterBar, 'Ring').begun, [2]) && same(byName(afterBar, 'Blinders').running, []),
    afterBar,
  );
  const stopped = await page.evaluate(() => {
    const row = window.__check.show.master.cueRow(2);
    return { row, state: window.rowsState() };
  });
  check(
    'clicking the playing row stops its chases at once',
    stopped.row === -1 && stopped.state.every((s) => !s.running.length),
    stopped,
  );
  // A One Shot row of one bar, no Quantize: it ends alone and the row goes dark
  const ended = await page.evaluate(async () => {
    const { show } = window.__check;
    show.groupPool.groups.filter((g) => g.chasePool.chases.some((c) => c.id === 3)).forEach((g) => {
      const chase = g.chasePool.chases.find((c) => c.id === 3);
      Object.assign(chase, { trigger: 1, duration: 1, quantize: 0 });
    });
    show.master.cueRow(3);
    const playing = show.master.playingRow;
    await new Promise((r) => { setTimeout(r, window.Live.barDuration * 1.6); });
    return { playing, after: show.master.playingRow, state: window.rowsState() };
  });
  check(
    'a One Shot row ends on its own: the row is no longer playing',
    ended.playing === 3 && ended.after === -1 && ended.state.every((s) => !s.running.length),
    ended,
  );
};

/**
 * Beam brightness calibration: six fixtures side by side at full white, pointing up in haze
 * (Sharpy, MAC Aura zoomed narrow and wide, Generic PAR RGBW, GLP JDC1, Elation CUEPIX WW4
 * blinder), then the Sharpy hung over the floor with a gobo, then each lit alone and looked at
 * from inside or beside its beam at Medium. Narrow and powerful beams are brightest per pixel,
 * wide ones fainter, a bright spot keeps its gobo, a wide beam seen from inside shows no dark
 * disc, and a lens glares from inside its beam only. Pixel values are read right after a render
 * (software WebGL): ratios, not absolute values
 */
SCENARIOS.brightness = async (page) => {
  const FIXTURES = ['Sharpy', 'Aura narrow', 'Aura wide', 'PAR', 'JDC1', 'Blinder'];
  await page.evaluate(async (modules, names) => {
    const { show } = window.__check;
    const FixtureLibrary = (await window.__check.module(modules.library)).default;
    const { bundled } = await FixtureLibrary.listGDTF();
    const par = bundled.find((b) => b.name === 'Generic PAR RGBW');
    const kinds = [
      ['clay-paky', 'sharpy', 'Standard', 'ofl'],
      ['martin', 'mac-aura', 'Standard', 'ofl'],
      ['martin', 'mac-aura', 'Standard', 'ofl'],
      [par.manufacturer, par.fixtureTypeId, '6ch', 'gdtf'],
      ['glp', 'jdc1', 'Compressed Pro 14-channel', 'ofl'],
      ['elation', 'cuepix-blinder-ww4', '7-channel', 'ofl'],
    ];
    const fixtures = [];
    let address = 0;
    for (let i = 0; i < kinds.length; i += 1) {
      const [manufacturer, model, mode, source] = kinds[i];
      const profile = await FixtureLibrary.getProfile(source, manufacturer, model);
      const m = profile.modes.find((x) => x.name.includes(mode)) || profile.modes[0];
      fixtures.push({
        id: i,
        model,
        manufacturer,
        source,
        category: profile.category,
        name: names[i],
        universe: 0,
        chStart: address,
        mode: m.name,
        position: { x: -8 + i * 4, y: 0, z: 0.2 },
        rotation: { x: 0, y: 0, z: 0 },
      });
      address += m.channels.length;
    }
    await show.loadFromData({
      name: 'Brightness',
      bpm: 120,
      fixtures,
      universes: [{
        id: 0, name: 'U0', color: '#5A8CD3', fixtures: fixtures.map((f) => ({ id: f.id })),
      }],
      groups: [],
      visualizer: { hazeDensity: 45, exposure: 80, globalBrightness: 25 },
      selectedOutputs: [],
      palettes: [],
    });
    await show.persistLocally();
    localStorage.setItem('asls.visualizer.quality', JSON.stringify({ quality: 'medium' }));
  }, PAGE_MODULES, FIXTURES);
  await page.reload({ waitUntil: 'networkidle2' });
  await page.waitForFunction(() => {
    const show = document.querySelector('#app')?.__vue_app__?.config.globalProperties.$show;
    return show?.ready && show.visualizerHandle?.fixtureRenderer?.instances?.size > 0
      && ![...document.querySelectorAll('.splash_popup')].some((e) => e.offsetParent);
  }, { timeout: BOOT_MS, polling: 250 });
  await wait(1500);
  await page.evaluate(installProbes);

  // Everything at full white, the Aura zoomed narrow then wide; rows read from the beam state
  const rows = await page.evaluate(async (modules) => {
    const { show } = window.__check;
    const Programmer = (await window.__check.module(modules.programmer)).default;
    const openOf = (c) => {
      const k = (c.capabilities || []).find((x) => /^open/i.test(x.label || ''));
      return k ? Math.round((k.range[0] + k.range[1]) / 2) : null;
    };
    show.state = 1;
    Programmer.run(show.fixturePool.fixtures, (f) => {
      f.channels.forEach((c, i) => {
        if (/^Dimmer/.test(c.type)) f.setChannel(i, 255);
        if (c.type === 'Shutter' && f.model !== 'jdc1') {
          const v = openOf(c);
          if (v !== null) f.setChannel(i, v);
        }
        if (c.type === 'Zoom') f.setChannel(i, f.name === 'Aura narrow' ? 255 : 0);
        if (c.type === 'Color Wheel') f.setChannel(i, 2);
        if (/^Warm White/.test(c.type)) f.setChannel(i, 255);
      });
      f.setColor([255, 255, 255]);
    });
    await new Promise((r) => { setTimeout(r, 1500); });
    const state = show.visualizerHandle.beamState;
    const out = {};
    // The blinder's four cells, near x = 12: their light output adds up
    let blinder = 0;
    for (let r = 0; r < state._count; r += 1) {
      const base = r * 13 * 4;
      if (Math.abs(state._data[base + 44] - 12) < 1.5) blinder += state._data[base + 49];
      const x = Math.round(state._data[base + 44]);
      const tanHalf = state._data[base + 39];
      out[x] = {
        power: Math.round(state._data[base + 49] * 100) / 100,
        // light per solid angle as the shaders apply it (beam_shading.js beamPower)
        haze: (state._data[base + 49] * Math.min(Math.max(
          (Math.tan((12.5 * Math.PI) / 180) / tanHalf) ** 2,
          0.005,
        ), 200)),
      };
    }
    return { rows: [-8, -4, 0, 4, 8].map((x) => out[x]), blinder };
  }, PAGE_MODULES);
  const [sharpy, auraNarrow, auraWide, par, jdc] = rows.rows;
  check(
    'per solid angle and light output: Sharpy > Aura narrow > PAR > Aura wide, the JDC1 below the '
      + 'Sharpy; the JDC1 counts 18,000 lm (15 lm/W of 1,200 W) and the Sharpy its 7,950 lm',
    rows.rows.every(Boolean) && sharpy.haze > auraNarrow.haze && auraNarrow.haze > par.haze
      && par.haze > auraWide.haze && jdc.haze < sharpy.haze
      && Math.abs(jdc.power - 3.6) < 0.01 && Math.abs(sharpy.power - 1.59) < 0.01,
    rows.rows,
  );
  check(
    'a blinder without lumen data counts 30 lm/W like other fixtures: the CUEPIX WW4 (229 W) '
      + 'lights as 6,870 lm over its four cells',
    Math.abs(rows.blinder - 6870 / 5000) < 0.01,
    { blinder: rows.blinder },
  );

  /** Peak brightness (0-255, max of r, g, b) of the canvas over world points, after a render */
  const peaks = (points) => page.evaluate((list) => {
    const v = window.__check.show.visualizerHandle;
    v.needsRender = true;
    v.render(performance.now());
    const gl = v.renderer.getContext();
    const w = gl.drawingBufferWidth;
    const h = gl.drawingBufferHeight;
    const pixel = new Uint8Array(4);
    const Vector = v.camera.position.constructor;
    return list.map((segment) => {
      let peak = 0;
      segment.forEach(([x, y, z]) => {
        const p = new Vector(x, y, z).project(v.camera);
        const px = Math.round(((p.x + 1) / 2) * w);
        const py = Math.round(((p.y + 1) / 2) * h);
        if (px < 0 || py < 0 || px >= w || py >= h) return;
        gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        peak = Math.max(peak, pixel[0], pixel[1], pixel[2]);
      });
      return peak;
    });
  }, points);
  await page.evaluate(() => {
    const v = window.__check.show.visualizerHandle;
    // The camera stays where it is put (Auto-focus would fly to a moved fixture)
    v.autoFocus = false;
    v.camera.position.set(0, -20, 5);
    v.controls.target.set(0, 0, 5);
    v.controls.update();
  });
  await wait(1500);
  // Across each shaft 3 m up: 11 points over ±0.5 m
  const across = [-8, -4, 0, 4, 8]
    .map((x) => Array.from({ length: 11 }, (_, i) => [x - 0.5 + i * 0.1, 0, 3]));
  const shafts = await peaks(across);
  check(
    'seen from the side, the Sharpy\'s shaft is brighter per pixel than the wide Aura, the PAR and '
      + 'the JDC1',
    shafts[0] > shafts[2] && shafts[0] > shafts[3] && shafts[0] > shafts[4],
    Object.fromEntries(FIXTURES.map((n, i) => [n, shafts[i]])),
  );

  // The Sharpy hung 8 m over the floor, pointing down with a gobo; the others off; no haze
  await page.evaluate(async (modules) => {
    const { show } = window.__check;
    const Programmer = (await window.__check.module(modules.programmer)).default;
    const [sharpyFixture, ...others] = show.fixturePool.fixtures;
    sharpyFixture.setPose({ x: -8, y: 0, z: 8 }, { x: 180, y: 0, z: 0 });
    Programmer.run(others, (f) => f.channels.forEach((c, i) => {
      if (/^Dimmer/.test(c.type)) f.setChannel(i, 0);
    }));
    Programmer.run([sharpyFixture], (f) => f.channels.forEach((c, i) => {
      if (c.type === 'Gobo Wheel') f.setChannel(i, 21);
    }));
    await new Promise((r) => { setTimeout(r, 1500); });
    const v = show.visualizerHandle;
    // The floor alone: no haze shaft in front of the spot
    v.hazeDensity = 0;
    v.camera.position.set(-8, -1.2, 2.2);
    v.controls.target.set(-8, 0, 0);
    v.controls.update();
  }, PAGE_MODULES);
  await wait(2000);
  // A grid over the spot (radius about 0.27 m): its brightest and darkest points
  const grid = [];
  for (let i = -6; i <= 6; i += 1) {
    for (let j = -6; j <= 6; j += 1) {
      if (i * i + j * j <= 25) grid.push([[-8 + i * 0.035, j * 0.035, 0]]);
    }
  }
  const spot = await peaks(grid);
  const brightest = Math.max(...spot);
  const darkest = Math.min(...spot);
  check(
    'a Sharpy spot with a gobo on the floor keeps its pattern: dark parts well below the lit ones, '
      + 'not a flat white disc',
    brightest > 60 && darkest < brightest * 0.6,
    { brightest, darkest },
  );

  // Each fixture lit alone, standing up again, in haze; the camera 12 m from its lens, on or off
  // its axis. Lines of pixels from the lens outward, and the area of the lens's glare
  const lightAlone = (index) => page.evaluate(async (modules, i) => {
    const { show } = window.__check;
    const Programmer = (await window.__check.module(modules.programmer)).default;
    const { fixtures } = show.fixturePool;
    fixtures[0].setPose({ x: -8, y: 0, z: 0.2 }, { x: 0, y: 0, z: 0 });
    Programmer.run(fixtures, (f) => f.channels.forEach((c, k) => {
      if (/^Dimmer/.test(c.type)) f.setChannel(k, f === fixtures[i] ? 255 : 0);
      if (c.type === 'Gobo Wheel') f.setChannel(k, 0);
    }));
    show.visualizerHandle.hazeDensity = 45;
    await new Promise((r) => { setTimeout(r, 1200); });
  }, PAGE_MODULES, index);
  const lookAt = (x, deg) => page.evaluate(async (lx, d) => {
    const v = window.__check.show.visualizerHandle;
    const a = (d * Math.PI) / 180;
    v.camera.position.set(lx + 12 * Math.sin(a), -0.01, 0.2 + 12 * Math.cos(a));
    v.controls.target.set(lx, 0, 0.2);
    v.controls.update();
    await new Promise((r) => { setTimeout(r, 1200); });
    v.needsRender = true;
    v.render(performance.now());
    const gl = v.renderer.getContext();
    const w = gl.drawingBufferWidth;
    const h = gl.drawingBufferHeight;
    const lens = new v.camera.position.constructor(lx, 0, 0.2).project(v.camera);
    const cx = Math.round(((lens.x + 1) / 2) * w);
    const cy = Math.round(((lens.y + 1) / 2) * h);
    const pixel = new Uint8Array(4);
    const at = (px, py) => {
      if (px < 0 || py < 0 || px >= w || py >= h) return null;
      gl.readPixels(px, py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      return Math.max(pixel[0], pixel[1], pixel[2]);
    };
    // Eight directions, from 4 % of the height out to 40 %
    const lines = Array.from({ length: 8 }, (_, k) => {
      const t = (k * Math.PI) / 4;
      return Array.from({ length: 19 }, (__, j) => {
        const r = h * (0.04 + j * 0.02);
        return at(Math.round(cx + Math.cos(t) * r), Math.round(cy + Math.sin(t) * r));
      }).filter((value) => value !== null);
    });
    // Glare: pixels above 200 within a quarter of the height around the lens
    let glare = 0;
    const span = Math.round(h * 0.25);
    for (let py = cy - span; py <= cy + span; py += 3) {
      for (let px = cx - span; px <= cx + span; px += 3) {
        const value = at(px, py);
        if (value !== null && value > 200) glare += 1;
      }
    }
    return { lines, glare };
  }, x, deg);

  // The blinder (x = 12, a 60 degree beam) looked at 10 degrees off its axis, from inside it
  await lightAlone(5);
  const inside = await lookAt(12, 10);
  // Going out from the lens the haze never gets brighter again (a disc's edge would)
  const rises = inside.lines.map((line) => Math.max(0, ...line.slice(1)
    .map((value, j) => value - Math.min(...line.slice(0, j + 1)))));
  check(
    'at Medium, a blinder seen from inside its beam: the haze brightens smoothly toward the lens, '
      + 'with no darker disc around it',
    rises.every((rise) => rise <= 12),
    { rises, lines: inside.lines.map((line) => line.join(' ')) },
  );
  const blinder20 = (await lookAt(12, 20)).glare;
  await lightAlone(0);
  const sharpyAxis = (await lookAt(-8, 0)).glare;
  const sharpy20 = (await lookAt(-8, 20)).glare;
  check(
    'a lens glares from inside its beam: the blinder 20 degrees off its axis glares over a larger '
      + 'area than the Sharpy 20 degrees off its own, whose glare drops from its axis',
    blinder20 > sharpy20 && sharpy20 < sharpyAxis * 0.5,
    { blinder20, sharpyAxis, sharpy20 },
  );
};

/**
 * Snap channels during fades (test show, group 0's MAC Auras): the shutter and the colour macro
 * jump while the dimmer and the pan fade; fading out, they keep the leaving cue's values until it
 * has let go
 */
SCENARIOS.snap = async (page) => {
  const BPM = 240;
  const BARS = 4;
  const barMs = (4 * 60000) / BPM;
  // Base scenes (Shutter open, macro off, pan 0, dimmer 0), then Layer scenes over them with a
  // Linear Fade In and Fade Out of 4 bars (Shutter strobe 35, macro "LEE 181 Congo Blue" 42,
  // pan 255, dimmer 255)
  await page.evaluate(async (modules, bpm, bars) => {
    const { show } = window.__check;
    const Programmer = (await window.__check.module(modules.programmer)).default;
    const Record = (await window.__check.module(modules.record)).default;
    const group = show.groupPool.groups[0];
    const { fixtures } = group.fixturePool;
    const set = (values) => (f) => f.channels.forEach((c, i) => {
      if (c.type in values) f.setChannel(i, values[c.type]);
    });
    const record = (name, values) => {
      Programmer.clear();
      Programmer.run(fixtures, set(values));
      const scenes = Record.record({
        group, fixtures, families: ['intensity', 'colour', 'position'], name: (k) => `${name} ${k}`,
      });
      Programmer.clear();
      return scenes;
    };
    show.bpm = bpm;
    show.state = 1;
    window.snapBase = record('Snap base', {
      Shutter: 22, Dimmer: 0, Effect: 0, Pan: 0,
    });
    window.snapTop = record('Snap top', {
      Shutter: 35, Dimmer: 255, Effect: 42, Pan: 255,
    });
    window.snapTop.forEach((cue) => {
      Object.assign(cue, { relative: 1 });
      [cue.fadeIn, cue.fadeOut].forEach((fade) => Object.assign(fade, { type: 1, duration: bars }));
    });
    const first = fixtures[0];
    window.snapRead = () => {
      const v = (type) => first.channels.find((c) => c.type === type).value.DMX;
      return {
        shutter: v('Shutter'), macro: v('Effect'), dimmer: v('Dimmer'), pan: v('Pan'),
      };
    };
    window.snapBase.forEach((cue) => cue.cue(true));
  }, PAGE_MODULES, BPM, BARS);
  await wait(barMs);
  await page.evaluate(() => window.snapTop.forEach((cue) => cue.cue(true)));
  await wait(barMs * (BARS / 2));
  const fadingIn = await page.evaluate(() => window.snapRead());
  await wait(barMs * (BARS / 2 + 1));
  const full = await page.evaluate(() => window.snapRead());
  await page.evaluate(() => window.snapTop.forEach((cue) => cue.cue(false)));
  await wait(barMs * (BARS / 2));
  const fadingOut = await page.evaluate(() => window.snapRead());
  await wait(barMs * (BARS / 2 + 1));
  const after = await page.evaluate(() => window.snapRead());
  const partway = (v) => v > 30 && v < 225;
  check(
    'halfway through a Fade In, the shutter and the colour macro already send their new values; '
      + 'the dimmer and the pan are part way',
    fadingIn.shutter === 35 && fadingIn.macro === 42 && partway(fadingIn.dimmer)
      && partway(fadingIn.pan),
    fadingIn,
  );
  check(
    'faded in: every channel at the cue\'s value',
    full.shutter === 35 && full.macro === 42 && full.dimmer === 255 && full.pan === 255,
    full,
  );
  check(
    'halfway through the Fade Out, the shutter and the macro keep the leaving cue\'s values while '
      + 'the dimmer and the pan fade',
    fadingOut.shutter === 35 && fadingOut.macro === 42 && partway(fadingOut.dimmer)
      && partway(fadingOut.pan),
    fadingOut,
  );
  check(
    'once it has let go, the base scenes\' values are back',
    after.shutter === 22 && after.macro === 0 && after.dimmer === 0 && after.pan === 0,
    after,
  );
};

/**
 * Opening a show writes only the scene entries in use and nothing from effects: an unused Tilt
 * entry at 0 leaves an OFL head (with a Pan/Tilt effect) centred and stays in its scene, a used
 * one places the head, and nothing saved changes
 */
SCENARIOS.load = async (page) => {
  const result = await page.evaluate(async () => {
    const { show } = window.__check;
    const base = JSON.parse(JSON.stringify(show.showData));
    // A fixture's Tilt entries across the show's scenes, in load order
    const tiltEntries = (data, id) => data.groups.flatMap((g) => g.cues)
      .flatMap((c) => c.fixtureValues || []).filter((fv) => fv.fixture.id === id)
      .flatMap((fv) => fv.channelValues.filter((e) => e.type === 'Tilt'));
    const head = show.fixturePool.fixtures.find((f) => f.source === 'ofl'
      && f.channels.some((c) => c.type === 'Tilt') && tiltEntries(base, f.id).length);
    const open = async (edit) => {
      const data = JSON.parse(JSON.stringify(base));
      const entries = tiltEntries(data, head.id);
      entries.forEach((e) => Object.assign(e, { value: 0, active: false }));
      edit(entries);
      await show.loadFromData(data);
      await new Promise((r) => { setTimeout(r, 300); });
      const fixture = show.fixturePool.getFromId(head.id);
      show.refreshSaveState();
      return {
        tilt: fixture.channels.find((c) => c.type === 'Tilt').value.DMX,
        saved: tiltEntries(JSON.parse(JSON.stringify(show.showData)), head.id)
          .map((e) => `${e.value}:${e.active}`),
        isSaved: show.isSaved,
      };
    };
    const unused = await open(() => {});
    const used = await open((entries) => Object.assign(entries[entries.length - 1], {
      value: 40, active: true,
    }));
    return {
      head: head && head.name, scenes: tiltEntries(base, head.id).length, unused, used,
    };
  });
  check(
    'a head whose scenes list Tilt only as unused entries at 0 opens centred, and the scenes keep '
      + 'the entries as saved',
    result.unused.tilt === 127 && result.unused.saved.every((e) => e === '0:false'),
    result,
  );
  check(
    'a used Tilt entry at 40 in the last scene places the head at 40',
    result.used.tilt === 40 && result.used.saved[result.used.saved.length - 1] === '40:true',
    result,
  );
  check('the show opened this way is saved (no *)', result.unused.isSaved && result.used.isSaved, result);
};

/**
 * Looping chases (test show, 240 BPM: a bar a second): a dimmer scene held over a whole 4-bar loop
 * fades in once and holds across the loop; a Layer scene started over a whole-loop item stays on
 * top as the chase loops and hands back when released; a chase stepping each half bar takes the
 * level back from it at its next step
 */
SCENARIOS.loops = async (page) => {
  const bar = 1000;
  await page.evaluate(async (modules) => {
    const { show } = window.__check;
    const Programmer = (await window.__check.module(modules.programmer)).default;
    const Record = (await window.__check.module(modules.record)).default;
    const group = show.groupPool.groups[0];
    const { fixtures } = group.fixturePool;
    const record = (name, dimmer) => {
      Programmer.clear();
      Programmer.run(fixtures, (f) => f.channels.forEach((c, i) => {
        if (c.type === 'Dimmer') f.setChannel(i, dimmer);
        if (c.type === 'Shutter') f.setChannel(i, 22);
      }));
      const [cue] = Record.record({
        group, fixtures, families: ['intensity'], name: () => name,
      });
      Programmer.clear();
      return cue;
    };
    show.bpm = 240;
    show.state = 1;
    const hold = record('Loop hold', 70);
    Object.assign(hold.fadeIn, { type: 1, duration: 4 });
    Object.assign(hold.fadeOut, { type: 1, duration: 8 });
    const low = record('Loop low', 20);
    const top = record('Loop top', 255);
    top.relative = 1;
    [top.fadeIn, top.fadeOut, low.fadeIn, low.fadeOut].forEach((f) => { f.duration = 0; });
    const chase = (name, duration, items) => {
      const id = Math.max(-1, ...group.chasePool.chases.map((c) => c.id)) + 1;
      group.addChase({
        id,
        name,
        duration,
        trigger: 0,
        quantize: 0,
        cues: group.cuePool.cues.map((cue) => ({
          cue: cue.id,
          items: items.filter(([c]) => c.id === cue.id).map(([c, start, length], k) => ({
            id: k, name: c.name, tickStart: start * 64, tickDuration: length * 64,
          })),
        })),
      });
      return group.chasePool.chases.find((c) => c.id === id);
    };
    window.loops = {
      top,
      whole: chase('Loop whole', 4, [[hold, 0, 4]]),
      short: chase('Loop short', 1, [[hold, 0, 1]]),
      steps: chase('Loop steps', 1, [[hold, 0, 0.5], [low, 0.5, 0.5]]),
      dimmer: () => fixtures[0].channels.find((c) => c.type === 'Dimmer').value.DMX,
    };
  }, PAGE_MODULES);
  const read = () => page.evaluate(() => Math.round(window.loops.dimmer()));
  // A whole-loop level over three loops
  await page.evaluate(() => window.loops.whole.cue(true));
  const levels = [];
  for (const at of [2, 3.9, 4.3, 6, 8.2, 10]) {
    await wait(at * bar - (levels.length ? levels[levels.length - 1].at * bar : 0));
    levels.push({ at, level: await read() });
  }
  await page.evaluate(() => window.loops.whole.cue(false));
  check(
    'a 4-bar loop holding a dimmer at 70 (4-bar Fade In, 8-bar Fade Out): it fades in over the '
      + 'first loop and stays at 70 through the next two, no fade at the loop',
    levels[0].level !== 70 && levels.slice(2).every((l) => l.level === 70),
    levels,
  );
  // An override over a whole-loop item
  await page.evaluate(() => window.loops.short.cue(true));
  await wait(2.2 * bar);
  await page.evaluate(() => window.loops.top.cue(true));
  await wait(0.3 * bar);
  const over = [];
  for (let k = 0; k < 3; k += 1) {
    over.push(await read());
    await wait(0.9 * bar);
  }
  await page.evaluate(() => window.loops.top.cue(false));
  await wait(0.3 * bar);
  const back = await read();
  await page.evaluate(() => window.loops.short.cue(false));
  check(
    'a Layer scene at 255 over a 1-bar loop holding 70 stays on top as the chase loops, and the '
      + 'level goes back to 70 when it is released',
    over.every((v) => v === 255) && back === 70,
    { over, back },
  );
  // A stepping chase's next steps don't take the level back from a Layer scene pressed after it
  // (its steps rank with its press); released, the level follows the chase again
  await page.evaluate(() => window.loops.steps.cue(true));
  await wait(2.1 * bar);
  await page.evaluate(() => window.loops.top.cue(true));
  await wait(0.1 * bar);
  const fired = await read();
  await wait(1.1 * bar);
  const stepped = await read();
  await page.evaluate(() => window.loops.top.cue(false));
  await wait(0.3 * bar);
  const followed = await read();
  await page.evaluate(() => window.loops.steps.cue(false));
  check(
    'a chase stepping 70 and 20 each half bar leaves a Layer scene pressed after it on top through '
      + 'its next steps, and the level follows the chase again once it is released',
    fired === 255 && stepped === 255 && followed <= 70,
    { fired, stepped, followed },
  );
};

/**
 * Start values from the fixture file: an Elation CUEPIX WW4 blinder (7-channel), whose Strobe
 * channel is closed from 0 to 31 and defaults to 32, starts open, lights from its dimmer and
 * warm-white faders alone, and its Intensity rests at its start values (Dimmer 0, Strobe 32) when a
 * scene just recorded at other values stops
 */
SCENARIOS.defaults = async (page) => {
  await page.evaluate(async (modules) => {
    const { show } = window.__check;
    const FixtureLibrary = (await window.__check.module(modules.library)).default;
    const profile = await FixtureLibrary.getProfile('ofl', 'elation', 'cuepix-blinder-ww4');
    const mode = profile.modes.find((m) => m.name === '7-channel');
    await show.loadFromData({
      name: 'Defaults',
      bpm: 120,
      fixtures: [{
        id: 0,
        model: 'cuepix-blinder-ww4',
        manufacturer: 'elation',
        source: 'ofl',
        category: profile.category,
        name: 'Blinder',
        universe: 0,
        chStart: 0,
        mode: mode.name,
        position: { x: 0, y: 0, z: 3 },
        rotation: { x: 90, y: 0, z: 0 },
      }],
      universes: [{
        id: 0, name: 'U0', color: '#5A8CD3', fixtures: [{ id: 0 }],
      }],
      groups: [{
        id: 0, name: 'Blinders', fixtures: [{ id: 0 }], cues: [], chases: [], color: '#E2C753',
      }],
      visualizer: { hazeDensity: 45, exposure: 80, globalBrightness: 25 },
      selectedOutputs: [],
      palettes: [],
    });
    await show.persistLocally();
  }, PAGE_MODULES);
  await page.reload({ waitUntil: 'networkidle2' });
  await page.waitForFunction(() => {
    const show = document.querySelector('#app')?.__vue_app__?.config.globalProperties.$show;
    return show?.ready && show.visualizerHandle?.fixtureRenderer?.instances?.size > 0
      && ![...document.querySelectorAll('.splash_popup')].some((e) => e.offsetParent);
  }, { timeout: BOOT_MS, polling: 250 });
  await wait(1500);
  await page.evaluate(installProbes);
  const result = await page.evaluate(async (modules) => {
    const { show } = window.__check;
    const Programmer = (await window.__check.module(modules.programmer)).default;
    const Record = (await window.__check.module(modules.record)).default;
    const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });
    const fixture = show.fixturePool.fixtures[0];
    const group = show.groupPool.groups[0];
    const index = (type) => fixture.channels.findIndex((c) => c.type === type);
    const frame = () => [...show.universePool.getFromId(0).frame.subarray(0, 7)];
    // The brightest lit colour of the blinder's beams, as the visualizer draws them
    const lit = () => {
      const state = show.visualizerHandle.beamState;
      let peak = 0;
      for (let r = 0; r < state._count; r += 1) {
        const base = r * 13 * 4 + 32;
        peak = Math.max(peak, state._data[base], state._data[base + 1], state._data[base + 2]);
      }
      return Math.round(peak * 1000) / 1000;
    };
    show.state = 1;
    const opened = {
      strobe: fixture.channels[index('Shutter')].value.DMX, frame: frame(), lit: lit(),
    };
    Programmer.run([fixture], (f) => f.channels.forEach((c, i) => {
      if (c.type === 'Dimmer' || /^Warm White/.test(c.type)) f.setChannel(i, 255);
    }));
    await pause(800);
    const faders = { frame: frame(), lit: lit() };
    // An Intensity scene opening the Strobe at 48, played then stopped
    Programmer.run([fixture], (f) => f.channels.forEach((c, i) => {
      if (c.type === 'Shutter') f.setChannel(i, 48);
    }));
    const [scene] = Record.record({
      group, fixtures: [fixture], families: ['intensity'], name: () => 'Hit',
    });
    Programmer.clear();
    [scene.fadeIn, scene.fadeOut].forEach((f) => { f.duration = 0; });
    scene.cue(true);
    await pause(500);
    const playing = frame();
    scene.cue(false);
    await pause(500);
    return {
      opened, faders, playing, rested: frame(),
    };
  }, PAGE_MODULES);
  // Frame bytes: 4 warm-white cells, Master Dimmer, Strobe, Dimming Curve
  check(
    'a patched CUEPIX WW4 starts with its Strobe channel at its default 32 (open), not 0 (closed)',
    result.opened.strobe === 32 && result.opened.frame[5] === 32,
    result.opened,
  );
  check(
    'raising only its dimmer and warm-white faders lights it: the frame carries them with the '
      + 'Strobe open, and the visualizer draws its beams lit',
    same(result.faders.frame.slice(0, 6), [255, 255, 255, 255, 255, 32]) && result.faders.lit > 0
      && result.opened.lit === 0,
    result.faders,
  );
  check(
    'an Intensity scene (just recorded at Dimmer 255, Strobe 48) stops: the Dimmer rests at 0 and '
      + 'the Strobe at 32, not at the recorded values',
    result.playing[5] === 48 && result.rested[4] === 0 && result.rested[5] === 32,
    { playing: result.playing, rested: result.rested },
  );
};

/**
 * Chase colours (the real demo show, its chases coloured by row): clicking groups in the group pool
 * changes no colour and keeps the show saved; changing a group's colour repaints only its chases
 * still in its old colour
 */
SCENARIOS.colours = async (page) => {
  await page.evaluate(async () => {
    const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
    await window.__saved.write(await res.text());
  });
  await page.reload({ waitUntil: 'networkidle2' });
  await page.waitForFunction(() => {
    const show = document.querySelector('#app')?.__vue_app__?.config.globalProperties.$show;
    return show?.ready && ![...document.querySelectorAll('.splash_popup')].some((e) => e.offsetParent);
  }, { timeout: BOOT_MS, polling: 250 });
  await wait(1500);
  await page.evaluate(installProbes);
  const colours = () => page.evaluate(() => window.__check.show.groupPool.groups
    .map((g) => ({ group: g.color, chases: g.chasePool.chases.map((c) => c.color) })));
  const before = await colours();
  for (const name of ['Ring', 'Floor', 'Ring']) {
    await page.evaluate((n) => [...document.querySelectorAll(
      '.group_pool .uikit_cue_container_header',
    )].find((e) => e.textContent.includes(n)).click(), name);
    await wait(600);
  }
  const after = await colours();
  const saved = await page.evaluate(() => {
    const { show } = window.__check;
    show.refreshSaveState();
    return show.isSaved;
  });
  check(
    'clicking Ring, Floor and Ring again in the group pool changes no group or chase colour, and '
      + 'the show stays saved',
    same(after, before) && saved,
    { before: before.slice(0, 2), after: after.slice(0, 2), saved },
  );
  // A chase shows its own colour, else its section's once named, else its group's: Fade on
  // Automatic on an unnamed section follows Ring to teal, Halo keeps its own colour, and naming
  // Fade's section gives it the section's colour
  const repaint = await page.evaluate(async () => {
    const { show } = window.__check;
    const { chaseColour } = await window.__check.module('/src/views/utils/chase.colour.js');
    const ring = show.groupPool.groups.find((g) => g.name === 'Ring');
    const chase = (name) => ring.chasePool.chases.find((c) => c.name === name);
    const fade = chase('Fade');
    const halo = chase('Halo');
    const section = show.sections.section(fade.id);
    const sectionName = section.name;
    section.name = '';
    fade.color = null;
    halo.color = '#123456';
    const teal = getComputedStyle(document.documentElement).getPropertyValue('--accent-teal').trim();
    ring.color = teal;
    const out = {
      teal, fade: chaseColour(show, fade), halo: chaseColour(show, halo),
    };
    section.name = 'Finale';
    out.named = chaseColour(show, fade);
    out.sectionColour = section.color;
    section.name = sectionName;
    return out;
  });
  check(
    'a chase on Automatic follows its group\'s colour (Fade to teal) while its section is unnamed, '
      + 'takes its section\'s once named, and a chase with its own colour keeps it (Halo)',
    repaint.fade === repaint.teal && repaint.halo === '#123456'
      && repaint.named === repaint.sectionColour,
    repaint,
  );
};

/**
 * Camera (the real demo show): the camera moves only when asked. It opens at Home (from the
 * audience, above); selecting, switching panels, typing in a field and older shows saved with
 * auto-rotate leave it still; the view gizmo turns it to Front and Top; the period key and a
 * double-clicked fixture row frame fixtures; Home goes back
 */
SCENARIOS.camera = async (page) => {
  const openDemo = async (edit) => {
    await page.evaluate(async (code) => {
      const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
      const data = await res.json();
      // eslint-disable-next-line no-new-func
      if (code) new Function('data', code)(data);
      await window.__saved.write(JSON.stringify(data));
    }, edit || '');
    await page.reload({ waitUntil: 'networkidle2' });
    await page.waitForFunction(() => {
      const show = document.querySelector('#app')?.__vue_app__?.config.globalProperties.$show;
      return show?.ready && ![...document.querySelectorAll('.splash_popup')].some((e) => e.offsetParent);
    }, { timeout: BOOT_MS, polling: 250 });
    await wait(1500);
    await page.evaluate(installProbes);
  };
  // The camera: where it is, where it looks from (unit vector), how far, and the view's up
  const camera = () => page.evaluate(() => {
    const vh = window.__check.show.visualizerHandle;
    const from = vh.camera.position.clone().sub(vh.controls.target);
    const distance = from.length();
    from.normalize();
    const up = vh.camera.up.clone().set(0, 1, 0).applyQuaternion(vh.camera.quaternion);
    const round = (v) => Math.round(v * 1000) / 1000;
    return {
      position: vh.camera.position.toArray().map(round),
      from: from.toArray().map(round),
      distance: round(distance),
      up: up.toArray().map(round),
    };
  });
  const settled = () => page.waitForFunction(
    () => !window.__check.show.visualizerHandle.moves.moving,
    { timeout: 10000, polling: 100 },
  );
  const inView = (ids) => page.evaluate((list) => {
    const vh = window.__check.show.visualizerHandle;
    return list.every((id) => {
      const { x, y, z } = vh.fixtureRenderer.instances.get(id).model.position;
      const p = vh.camera.position.clone().set(x, y, z).project(vh.camera);
      return Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && p.z < 1;
    });
  }, ids);
  const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 0.02);
  const key = (k) => page.evaluate((name) => document.body.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true }),
  ), k);
  const pick = async (axis) => {
    await page.evaluate((a) => document.querySelector(`.view_gizmo [data-axis="${a}"]`)
      .dispatchEvent(new MouseEvent('click', { bubbles: true })), axis);
    await wait(100);
    await settled();
  };

  await openDemo();
  const start = await camera();
  check(
    'the view opens at Home: the rig from the audience side (-Y), from above',
    start.from[1] < -0.7 && start.from[2] > 0.4,
    start,
  );
  const header = await page.evaluate(() => [...document.querySelectorAll('.visualizer .header .uikit_button')]
    .map((b) => b.textContent.trim().toLowerCase()));
  check(
    'the visualizer header offers Home, Frame and Hide only (no record, auto-rotate or auto-focus)',
    same(header, ['home', 'frame', 'hide']),
    header,
  );

  // Selecting, switching panels and typing leave the camera still
  const picked = await page.evaluate(() => {
    const { show } = window.__check;
    const { $view } = document.querySelector('#app').__vue_app__.config.globalProperties;
    const universe = show.universePool.universes[0];
    $view.openUniverse(universe.id);
    const ids = universe.fixturePool.fixtures.slice(0, 2).map((f) => f.id);
    $view.selectFixtures(ids);
    return ids;
  });
  await wait(1200);
  const selected = await camera();
  await page.evaluate(() => {
    const { $view } = document.querySelector('#app').__vue_app__.config.globalProperties;
    $view.openGroup(window.__check.show.groupPool.groups[0].id);
  });
  await wait(1200);
  const switched = await camera();
  await page.evaluate(() => {
    const field = [...document.querySelectorAll('input')]
      .find((i) => i.offsetParent && !i.disabled && !i.readOnly);
    field.focus();
    field.dispatchEvent(new KeyboardEvent('keydown', { key: '.', bubbles: true }));
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
  });
  await wait(1200);
  const typed = await camera();
  await page.evaluate(() => document.activeElement?.blur());
  check(
    'selecting fixtures, opening a group and typing "." or Home in a field leave the camera where '
      + 'it is',
    same(selected.position, start.position) && same(switched.position, start.position)
      && same(typed.position, start.position),
    {
      start: start.position,
      selected: selected.position,
      switched: switched.position,
      typed: typed.position,
    },
  );

  // The view gizmo: Front, then Top
  await pick('negY');
  const front = await camera();
  await pick('posZ');
  const top = await camera();
  check(
    'the view gizmo\'s -Y end turns the camera to Front (from the audience, up still up) and its +Z '
      + 'end to Top (straight down, the back of the stage at the top), at the same distance',
    near(front.from, [0, -1, 0]) && near(front.up, [0, 0, 1])
      && near(top.from, [0, 0, 1]) && near(top.up, [0, 1, 0])
      && Math.abs(front.distance - start.distance) < 0.05
      && Math.abs(top.distance - start.distance) < 0.05,
    { front, top },
  );
  const name = await page.evaluate(() => {
    const end = document.querySelector('.view_gizmo [data-axis="negY"]');
    end.dispatchEvent(new PointerEvent('pointerenter'));
    const text = document.querySelector('.view_gizmo > text');
    const shown = text.getAttribute('visibility') === 'visible' ? text.textContent : '';
    end.dispatchEvent(new PointerEvent('pointerleave'));
    return shown;
  });
  check('hovering the gizmo\'s -Y end names it Front', name === 'Front', { name });

  // Period frames the selection, along the current direction
  await pick('negY');
  await page.evaluate((ids) => {
    const { $view } = document.querySelector('#app').__vue_app__.config.globalProperties;
    $view.openUniverse(window.__check.show.universePool.universes[0].id);
    $view.selectFixtures(ids);
  }, picked);
  await wait(800);
  await key('.');
  await wait(100);
  await settled();
  const framed = await camera();
  check(
    'the period key frames the two selected fixtures: both in view, closer, from the same '
      + 'direction',
    (await inView(picked)) && framed.distance < start.distance && near(framed.from, [0, -1, 0]),
    { framed, picked },
  );

  // Home key, then a double-clicked fixture row
  await key('Home');
  await wait(100);
  await settled();
  const home = await camera();
  check('the Home key goes back to Home', near(home.from, start.from), { home: home.from, start: start.from });
  const row = await page.$('.patch_bay .uikit_sublist_body:nth-of-type(3)');
  await row.click({ clickCount: 2 });
  await wait(300);
  await settled();
  const ids = await page.evaluate(() => [...document.querySelector('#app').__vue_app__
    .config.globalProperties.$view.highlight.ids].map(Number));
  const rowFramed = await camera();
  check(
    'double-clicking a fixture row in the patch bay selects that fixture and frames it',
    ids.length === 1 && (await inView(ids)) && rowFramed.distance < 3,
    { ids, distance: rowFramed.distance },
  );

  // An older show saved with auto-rotate on opens still and saved
  await openDemo('data.visualizer = { ...(data.visualizer || {}), autoRotate: true };');
  const first = await camera();
  await wait(1500);
  const later = await camera();
  const saved = await page.evaluate(() => {
    const { show } = window.__check;
    show.refreshSaveState();
    return show.isSaved;
  });
  check(
    'a show saved with auto-rotate on opens with the camera still, and is not marked unsaved',
    same(first.position, later.position) && saved,
    { first: first.position, later: later.position, saved },
  );
};

/**
 * Outline (the real demo show): a selected fixture gets an orange outline of constant width and
 * no fill, fainter where another fixture hides it; a hovered row outlines its fixtures in its
 * universe's or group's colour, under the selection's; nothing highlighted draws no outline.
 * Pixels are read right after a render (software WebGL)
 */
SCENARIOS.outline = async (page) => {
  await page.evaluate(async () => {
    const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
    await window.__saved.write(await res.text());
  });
  await page.reload({ waitUntil: 'networkidle2' });
  await page.waitForFunction(() => {
    const show = document.querySelector('#app')?.__vue_app__?.config.globalProperties.$show;
    return show?.ready && ![...document.querySelectorAll('.splash_popup')].some((e) => e.offsetParent);
  }, { timeout: BOOT_MS, polling: 250 });
  await wait(1500);
  await page.evaluate(installProbes);
  // Low quality: software WebGL starts at Guides, which draws no outline (checked at the end)
  await page.evaluate(() => { window.__check.show.visualizerHandle.quality = 2; });
  await wait(500);
  await page.evaluate(() => {
    const { $view } = document.querySelector('#app').__vue_app__.config.globalProperties;
    window.__outlineView = $view;
    // Counts the outline's pixels in a box around a fixture: orange (selection), the hover colour,
    // the brightest orange, and whether the fixture's centre is orange (a fill)
    window.__outlinePixels = (id, half = 60) => {
      const v = window.__check.show.visualizerHandle;
      v.needsRender = true;
      v.render(performance.now());
      const gl = v.renderer.getContext();
      const w = gl.drawingBufferWidth;
      const h = gl.drawingBufferHeight;
      const { x, y, z } = v.fixtureRenderer.instances.get(id).model.position;
      const p = v.camera.position.clone().set(x, y, z).project(v.camera);
      const cx = Math.round(((p.x + 1) / 2) * w);
      const cy = Math.round(((p.y + 1) / 2) * h);
      const x0 = Math.max(0, cx - half);
      const y0 = Math.max(0, cy - half);
      const bw = Math.min(w, cx + half) - x0;
      const bh = Math.min(h, cy + half) - y0;
      const data = new Uint8Array(bw * bh * 4);
      gl.readPixels(x0, y0, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, data);
      // Faint orange too: an outline at 35 % over the dark stage
      const orange = (r, g, b) => r > 40 && r > g * 1.3 && g > b * 1.4;
      const violet = (r, g, b) => b > 90 && b > g * 1.4 && r > g * 1.2;
      let selected = 0;
      let hovered = 0;
      let bright = 0;
      const rows = [];
      for (let j = 0; j < bh; j++) {
        let run = '';
        for (let i = 0; i < bw; i++) {
          const k = (j * bw + i) * 4;
          const [r, g, b] = [data[k], data[k + 1], data[k + 2]];
          const isOrange = orange(r, g, b);
          if (isOrange) {
            selected += 1;
            bright += r;
          }
          if (violet(r, g, b)) hovered += 1;
          run += isOrange ? 'o' : '.';
        }
        rows.push(run);
      }
      // The outline's width: the most common length of the orange runs along the rows (a side of
      // the outline crossed; its top and bottom make longer runs)
      const counts = {};
      rows.forEach((run) => (run.match(/o+/g) || []).forEach((r) => {
        counts[r.length] = (counts[r.length] || 0) + 1;
      }));
      const width = Number(Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || 0);
      const k = ((cy - y0) * bw + (cx - x0)) * 4;
      const fill = orange(data[k], data[k + 1], data[k + 2]);
      return {
        selected, hovered, mean: selected ? bright / selected : 0, width, fill,
      };
    };
  });
  const pixels = (id, half) => page.evaluate((f, h) => window.__outlinePixels(f, h), id, half);
  const settled = () => page.waitForFunction(
    () => !window.__check.show.visualizerHandle.moves.moving,
    { timeout: 10000, polling: 100 },
  );
  const ring = await page.evaluate(() => {
    const { show } = window.__check;
    const group = show.groupPool.groups.find((g) => g.name === 'Ring');
    return group.fixturePool.fixtures.map((f) => f.id);
  });
  const [first, second] = ring;
  // Select one fixture and frame it
  await page.evaluate((id) => {
    const { show } = window.__check;
    const universe = show.universePool.universes
      .find((u) => u.fixturePool.fixtures.some((f) => f.id === id));
    window.__outlineView.openUniverse(universe.id);
    window.__outlineView.selectFixtures([id]);
    show.visualizerHandle.moves.frame([id]);
  }, first);
  await wait(200);
  await settled();
  // 8 m from the fixture, then 24 m
  const distance = (metres) => page.evaluate((d) => {
    const v = window.__check.show.visualizerHandle;
    const from = v.camera.position.clone().sub(v.controls.target).normalize();
    v.camera.position.copy(v.controls.target).addScaledVector(from, d);
    v.controls.update();
  }, metres);
  await distance(8);
  const near = await pixels(first, 120);
  check(
    'a selected fixture is ringed in orange, with no fill over its body',
    near.selected > 20 && !near.fill,
    near,
  );
  await distance(24);
  const far = await pixels(first, 40);
  check(
    'the outline keeps its width from 8 m to 24 m away (2 px, 1 more for the smooth edge)',
    far.selected > 4 && near.width >= 2 && near.width <= 4 && far.width >= 2 && far.width <= 4,
    { near: near.width, far: far.width },
  );

  // Hidden: the camera on the line through two ring fixtures, the selected one behind
  const hidden = await page.evaluate(([front, back]) => {
    const v = window.__check.show.visualizerHandle;
    const at = (id) => {
      const { x, y, z } = v.fixtureRenderer.instances.get(id).model.position;
      return v.camera.position.clone().set(x, y, z);
    };
    const a = at(front);
    const b = at(back);
    const along = a.clone().sub(b).normalize();
    v.moves.stop();
    v.controls.target.copy(b);
    v.camera.position.copy(a).addScaledVector(along, 3);
    v.controls.update();
    window.__outlineView.selectFixtures([back]);
    return true;
  }, [second, first]);
  await wait(300);
  const behind = await pixels(first);
  await page.evaluate((id) => window.__outlineView.selectFixtures([id]), second);
  await wait(300);
  const inFront = await pixels(second);
  check(
    'a selected fixture hidden behind another shows a fainter outline than one in plain view '
      + '(full only where it peeks out)',
    hidden && behind.selected > 0 && inFront.selected > 0 && behind.mean < inFront.mean * 0.8,
    { behind: Math.round(behind.mean), inFront: Math.round(inFront.mean) },
  );

  // Hover: a patch bay fixture row (its universe's colour), then the Ring header (Ring's colour)
  await page.evaluate((id) => {
    window.__outlineView.selectFixtures([id]);
    window.__check.show.visualizerHandle.moves.home(0);
  }, first);
  await wait(300);
  const rowId = await page.evaluate(() => {
    const row = document.querySelectorAll('.patch_bay .uikit_sublist_body')[5];
    row.dispatchEvent(new PointerEvent('pointerenter'));
    return [...window.__outlineView.hoverIds];
  });
  await wait(300);
  const rowHover = await pixels(rowId[0], 40);
  const colour = await page.evaluate(() => window.__outlineView.hoverColor);
  await page.evaluate(() => document.querySelectorAll('.patch_bay .uikit_sublist_body')[5]
    .dispatchEvent(new PointerEvent('pointerleave')));
  await wait(300);
  const rowLeft = await pixels(rowId[0], 40);
  const rowUniverseColour = await page.evaluate((id) => window.__check.show.universePool.universes
    .find((u) => u.fixturePool.fixtures.some((f) => f.id === id)).color, rowId[0]);
  const stillSelected = await page.evaluate(() => [...window.__outlineView.highlight.ids]);
  check(
    'hovering a patch bay fixture row outlines that fixture in its universe\'s colour, and leaving '
      + 'the row takes it away; the selection is unchanged',
    rowId.length === 1 && rowHover.hovered > 4 && rowLeft.hovered === 0
      && colour === rowUniverseColour && stillSelected.length === 1,
    {
      rowId, rowHover: rowHover.hovered, rowLeft: rowLeft.hovered, colour, stillSelected,
    },
  );
  await page.evaluate(() => document.querySelector(
    '.group_pool .uikit_cue_container:not(.master) .uikit_cue_container_header',
  ).dispatchEvent(new PointerEvent('pointerenter')));
  await wait(300);
  const group = await page.evaluate(() => ({
    ids: window.__outlineView.hoverIds ? window.__outlineView.hoverIds.length : 0,
    color: window.__outlineView.hoverColor,
    ringColor: window.__check.show.groupPool.groups.find((g) => g.name === 'Ring').color,
  }));
  const selectedUnderHover = await pixels(first, 40);
  const otherUnderHover = await pixels(second, 40);
  await page.evaluate(() => document.querySelector(
    '.group_pool .uikit_cue_container:not(.master) .uikit_cue_container_header',
  ).dispatchEvent(new PointerEvent('pointerleave')));
  check(
    'hovering the Ring header outlines its fixtures in Ring\'s colour, and the selected one stays '
      + 'orange',
    group.ids === ring.length && group.color === group.ringColor
      && otherUnderHover.hovered > 4 && selectedUnderHover.selected > 4,
    { group, other: otherUnderHover.hovered, selected: selectedUnderHover.selected },
  );

  // Nothing highlighted (a chase's panel has no fixtures): no outline
  await page.evaluate(() => {
    const ringGroup = window.__check.show.groupPool.groups.find((g) => g.name === 'Ring');
    window.__outlineView.openChase(ringGroup.id, ringGroup.chasePool.chases[0].id);
  });
  await wait(300);
  const none = await pixels(first, 40);
  check(
    'with nothing selected or hovered, no outline is drawn',
    none.selected === 0 && none.hovered === 0,
    none,
  );

  // Guides (software rendering): no outline, the label shows the selection; Low brings it back
  await page.evaluate((id) => {
    const { show } = window.__check;
    const universe = show.universePool.universes
      .find((u) => u.fixturePool.fixtures.some((f) => f.id === id));
    window.__outlineView.openUniverse(universe.id);
    window.__outlineView.selectFixtures([id]);
    show.visualizerHandle.quality = 1;
  }, first);
  await wait(500);
  const guides = await pixels(first, 40);
  const label = await page.evaluate((id) => {
    const { records } = window.__check.show.visualizerHandle.fixtureLabels;
    const record = records.find((r) => r.id === id);
    return { alpha: record.alpha, color: record.color };
  }, first);
  await page.evaluate(() => { window.__check.show.visualizerHandle.quality = 2; });
  await wait(500);
  const low = await pixels(first, 40);
  await page.evaluate(() => { window.__check.show.visualizerHandle.quality = 0; });
  check(
    'at Guides quality the selected fixture has no outline and its label shows in orange; at Low '
      + 'the outline is back',
    guides.selected === 0 && label.alpha === 1 && label.color === '#F08A24' && low.selected > 4,
    { guides: guides.selected, label, low: low.selected },
  );
};

/**
 * Visualizer settings (the real demo show): the popup's sections; the stage look and the camera
 * saved with the show and undoable, Cancel putting them back; Set Home and Reset Home; snapping,
 * stats and the view gizmo kept on the device across a reload; the canvas following its panel.
 * An older show (the demo has none of the new keys) opens saved with the defaults
 * @param {import('puppeteer-core').Page} page page
 */
SCENARIOS.settings = async (page) => {
  const openDemo = async () => {
    await page.evaluate(async () => {
      const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
      await window.__saved.write(await res.text());
    });
    await restart(page);
  };
  const state = () => page.evaluate(() => {
    const { show } = window.__check;
    const v = show.visualizerHandle;
    show.refreshSaveState();
    return {
      saved: show.isSaved,
      grid: v.grid,
      gridShown: v.gridHelper.visible,
      floor: v.floor,
      floorShade: v.floorShade,
      background: v.background,
      sceneBackground: `#${v.gridHelper.parent.background.getHexString().toUpperCase()}`,
      fov: v.fov,
      cameraFov: v.camera.fov,
      home: v.home,
      saves: Object.keys(v.showData),
    };
  });
  const popup = {
    // Clicked in place: the click helper's mouse park at the top left would hover File open
    open: async () => {
      for (const [selector, text] of [['.menus .header_menu', 'Preferences'], ['.menu_list .uikit_list_item', 'Visualizer']]) {
        const box = await page.evaluate((sel, t) => {
          const el = [...document.querySelectorAll(sel)]
            .find((e) => e.offsetParent && e.textContent.trim().startsWith(t));
          const r = el.getBoundingClientRect();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        }, selector, text);
        await page.mouse.click(box.x, box.y);
        await wait(SETTLE_MS);
      }
      await wait(400);
    },
    title: () => page.evaluate(() => [...document.querySelectorAll('.popup h3')]
      .filter((h) => h.offsetParent).map((h) => h.textContent.trim()).pop() || null),
    section: async (name) => {
      await click(page, '.visualizer_settings_sections .uikit_list_item', name);
      return page.evaluate(() => ({
        title: document.querySelector('.visualizer_settings_heading_title')?.textContent.trim(),
        rows: [...document.querySelectorAll('.visualizer_settings_row_label')]
          .map((e) => e.textContent.trim()),
      }));
    },
    // A value set as its control would (selects and colours take typed or listed values)
    set: (key, value) => page.evaluate((k, val) => {
      let c = document.querySelector('.visualizer_settings').__vueParentComponent;
      while (c && c.type.name !== 'VisualizerPopup') c = c.parent;
      c.proxy.set(k, val);
    }, key, value),
    button: (label) => click(page, '.popup .popup_validation .uikit_button', new RegExp(`^${label}$`, 'i')),
  };
  const camera = () => page.evaluate(() => {
    const vh = window.__check.show.visualizerHandle;
    const from = vh.camera.position.clone().sub(vh.controls.target);
    from.normalize();
    const round = (n) => Math.round(n * 100) / 100;
    return { position: vh.camera.position.toArray().map(round), from: from.toArray().map(round) };
  });
  const settled = () => page.waitForFunction(
    () => !window.__check.show.visualizerHandle.moves.moving,
    { timeout: 10000, polling: 100 },
  );
  const homeKey = async () => {
    await page.evaluate(() => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true })));
    await wait(100);
    await settled();
  };
  const near = (a, b, tolerance = 0.05) => a.every((n, i) => Math.abs(n - b[i]) < tolerance);

  await openDemo();
  const start = await state();
  check(
    'a show saved before these settings opens saved, with the grid and floor on, the floor at '
      + '100 %, the dark background, a 50° lens and no Home of its own',
    start.saved && start.grid && start.gridShown && start.floor && start.floorShade === 100
      && start.background === '#0C0D0A' && start.fov === 50 && start.cameraFov === 50
      && start.home === null,
    start,
  );

  // Preferences → Visualizer: one page per section
  await popup.open();
  const title = await popup.title();
  const pages = {};
  for (const name of ['Quality', 'Haze & light', 'Stage', 'Camera', 'Gizmo', 'Overlays']) {
    pages[name] = await popup.section(name);
  }
  check(
    'Preferences → Visualizer opens "Visualizer settings" with six sections, each with its own '
      + 'page',
    title === 'Visualizer settings'
      && Object.entries(pages).every(([name, p]) => p.title === name && p.rows.length > 0)
      && same(pages.Stage.rows, ['Grid', 'Floor', 'Floor shade %', 'Background'])
      && same(pages.Overlays.rows, ['Stats', 'View gizmo', 'Labels', 'Label text']),
    { title, pages },
  );

  // Stage: grid off with its checkbox, a background; saved with the show, the grid undoable
  await popup.section('Stage');
  await click(page, '.visualizer_settings_grid .uikit_checkbox_tickbox');
  await popup.set('background', '#102040');
  const stage = await state();
  await popup.button('ok');
  check(
    'the Grid checkbox hides the grid and a Background colour fills the view: both saved with '
      + 'the show, which is marked unsaved',
    !stage.grid && !stage.gridShown && stage.sceneBackground === '#102040' && !stage.saved
      && ['grid', 'background', 'fov', 'home'].every((k) => stage.saves.includes(k)),
    stage,
  );
  await page.evaluate(async () => {
    const History = (await window.__check.module('/src/models/DMX/history.js')).default;
    History.undo();
    History.undo();
  });
  const undone = await state();
  check(
    'Undo brings the background then the grid back, and the show is saved again',
    undone.grid && undone.gridShown && undone.background === '#0C0D0A' && undone.saved,
    undone,
  );

  // Cancel puts back what the popup opened with
  await popup.open();
  await popup.section('Camera');
  await popup.set('fov', 35);
  const narrowed = await state();
  await popup.button('cancel');
  const cancelled = await state();
  check(
    'a 35° field of view narrows the lens at once; Cancel puts back 50° and the saved show',
    narrowed.cameraFov === 35 && cancelled.fov === 50 && cancelled.cameraFov === 50
      && cancelled.saved,
    { narrowed: narrowed.cameraFov, cancelled },
  );

  // Set Home from the view, then Reset Home
  const defaultHome = await camera();
  await page.evaluate(() => {
    const v = window.__check.show.visualizerHandle;
    v.camera.position.set(3, -12, 6);
    v.controls.target.set(1, 0, 4);
    v.controls.update();
  });
  await popup.open();
  await popup.section('Camera');
  await click(page, '.visualizer_settings_homeButtons .uikit_button', /^set from view$/i);
  await popup.button('ok');
  await page.evaluate(() => window.__check.show.visualizerHandle.moves.view('posZ'));
  await wait(100);
  await settled();
  await homeKey();
  const ownHome = await camera();
  const homeSaved = await state();
  await popup.open();
  await popup.section('Camera');
  await click(page, '.visualizer_settings_homeButtons .uikit_button', /^reset$/i);
  await popup.button('ok');
  await page.evaluate(() => window.__check.show.visualizerHandle.moves.view('posZ'));
  await wait(100);
  await settled();
  await homeKey();
  const reset = await camera();
  check(
    'Set From View makes the view on screen the show\'s Home (saved with it): Home flies back '
      + 'there; Reset goes back to the rig from the audience',
    near(ownHome.position, [3, -12, 6]) && !!homeSaved.home && !homeSaved.saved
      && near(reset.from, defaultHome.from),
    {
      ownHome, home: homeSaved.home, reset: reset.from, defaultHome: defaultHome.from,
    },
  );

  // Gizmo steps, stats and view gizmo: on this device, kept over a reload, never in the show
  await popup.open();
  await popup.section('Gizmo');
  await popup.set('moveSnap', 4);
  await popup.set('rotateSnap', 2);
  await popup.section('Overlays');
  await click(page, '.visualizer_settings_showStats .uikit_checkbox_tickbox');
  await click(page, '.visualizer_settings_showViewGizmo .uikit_checkbox_tickbox');
  await popup.button('ok');
  const devices = () => page.evaluate(async () => {
    const Controls = (await window.__check.module('/src/plugins/visualizer/controls.js')).default;
    const { show } = window.__check;
    const v = show.visualizerHandle;
    show.refreshSaveState();
    const panel = v.domElement.parentElement;
    return {
      translationSnap: Controls.handle.translationSnap,
      rotationDegrees: Math.round((Controls.handle.rotationSnap * 180) / Math.PI),
      stats: v.stats.dom.style.display !== 'none' && v.stats.dom.parentElement === panel,
      gizmo: v.viewGizmo.element.style.display !== 'none',
      inShow: Object.keys(v.showData).filter((k) => /snap|stats|gizmo/i.test(k)),
    };
  });
  const set = await devices();
  await restart(page);
  const reloaded = await devices();
  const reloadedSaved = (await state()).saved;
  check(
    'a 1 m move step and 15° rotate step snap the fixture gizmo; Stats shows over the view and '
      + 'the view gizmo hides; all kept on this device over a reload, none in the show',
    set.translationSnap === 1 && set.rotationDegrees === 15 && set.stats && !set.gizmo
      && same(reloaded, set) && !set.inShow.length && reloadedSaved,
    { set, reloaded, reloadedSaved },
  );

  // The canvas follows its panel when the window changes size
  const sizes = [];
  for (const [width, height] of [[1200, 800], [1600, 1000]]) {
    await page.setViewport({ width, height });
    await wait(800);
    sizes.push(await page.evaluate(() => {
      const canvas = document.querySelector('#visualizer').getBoundingClientRect();
      const panel = document.querySelector('#visualizer').parentElement.getBoundingClientRect();
      return [Math.round(canvas.width), Math.round(canvas.height),
        Math.round(panel.width), Math.round(panel.height)];
    }));
  }
  check(
    'the 3D view fills its panel when the window shrinks and grows again',
    sizes.every(([cw, ch, sw, sh]) => cw === sw && ch === sh) && sizes[0][0] < sizes[1][0],
    sizes,
  );

  // Back to the device defaults for the next scenarios
  await page.evaluate(() => {
    const v = window.__check.show.visualizerHandle;
    v.moveSnap = 3;
    v.rotateSnap = 0;
    v.showStats = false;
    v.showViewGizmo = true;
  });
};

/**
 * Fixture labels (the real demo show): by default only the selected and hovered fixtures are
 * labelled, in the outline's colours, under their fixture; All labels every fixture in view,
 * fading overlaps but never the selection's; Address reads "<universe> · <address>"; renames and
 * repatches show at once; the settings are kept on the device, never in the show; drawing them
 * stays cheap
 * @param {import('puppeteer-core').Page} page page
 */
SCENARIOS.labels = async (page) => {
  await page.evaluate(async () => {
    localStorage.removeItem('asls.visualizer.quality');
    const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
    await window.__saved.write(await res.text());
  });
  await restart(page);
  // Ring 2 and Ring 3 of the first universe (Beams)
  const ids = await page.evaluate(() => {
    const { show } = window.__check;
    const { $view } = document.querySelector('#app').__vue_app__.config.globalProperties;
    const universe = show.universePool.universes[0];
    $view.openUniverse(universe.id);
    const byName = (n) => universe.fixturePool.fixtures.find((f) => f.name === n).id;
    return { ring2: byName('Ring 2'), ring3: byName('Ring 3'), ring6: byName('Ring 6') };
  });
  // After the next drawn frame (labels are drawn with the 3D view)
  const labels = async () => {
    await page.waitForFunction(
      () => !window.__check.show.visualizerHandle.needsRender,
      { timeout: 10000, polling: 50 },
    );
    return page.evaluate(() => {
      const { show } = window.__check;
      const v = show.visualizerHandle;
      show.refreshSaveState();
      const point = v.camera.position.clone();
      const records = v.fixtureLabels.records.map((r) => {
        const instance = v.fixtureRenderer.instances.get(r.id);
        instance.model._dummy.getWorldPosition(point);
        point.project(v.camera);
        const inView = point.z < 1 && Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1;
        return {
          id: r.id,
          name: r.name,
          address: r.address,
          alpha: r.alpha,
          color: r.color,
          inView,
          dx: Math.abs(r.x - ((point.x + 1) / 2) * v.width),
          dy: r.y - ((1 - point.y) / 2) * v.height,
        };
      });
      return {
        saved: show.isSaved,
        inShow: Object.keys(v.showData).filter((k) => /label/i.test(k)),
        shown: v.fixtureLabels.canvas.style.display !== 'none',
        drawn: records.filter((r) => r.alpha > 0),
        records,
      };
    });
  };
  const select = (list) => page.evaluate((l) => {
    document.querySelector('#app').__vue_app__.config.globalProperties.$view.selectFixtures(l);
  }, list);
  const hover = (list, color) => page.evaluate((l, c) => {
    document.querySelector('#app').__vue_app__.config.globalProperties.$view.hoverFixtures(l, c);
  }, list, color);
  const setting = (key, index) => page.evaluate((k, i) => {
    window.__check.show.visualizerHandle[k] = i;
  }, key, index);
  const named = (state, id) => state.records.find((r) => r.id === id);
  const byNumber = (a, b) => a - b;

  // Default: Selected, Name
  await select([ids.ring3]);
  await hover([ids.ring6], '#A45BC9');
  await wait(800);
  const start = await labels();
  const ring3 = named(start, ids.ring3);
  const ring6 = named(start, ids.ring6);
  check(
    'by default only the selected and hovered fixtures are labelled, by name: the selected in '
      + 'orange, the hovered in its row\'s colour, each just under its fixture',
    same(start.drawn.map((r) => r.id).sort(byNumber), [ids.ring3, ids.ring6].sort(byNumber))
      && ring3.color === '#F08A24' && ring6.color === '#A45BC9'
      && [ring3, ring6].every((r) => r.alpha === 1 && r.dx < 1 && r.dy > 0 && r.dy < 20),
    { drawn: start.drawn.map((r) => [r.name, r.color, Math.round(r.dx), Math.round(r.dy)]) },
  );
  await hover([], null);

  // All: every fixture in view, overlaps faded, the selection drawn in full
  await setting('labels', 2);
  await page.evaluate(() => {
    const v = window.__check.show.visualizerHandle;
    v.camera.position.multiplyScalar(2.5);
    v.controls.update();
  });
  await wait(800);
  const all = await labels();
  const inView = all.records.filter((r) => r.inView);
  const faded = all.records.filter((r) => r.alpha > 0 && r.alpha < 1);
  check(
    'Labels on All: every fixture in view is labelled, those overlapping fainter, the selected '
      + 'one drawn in full in orange; the show stays saved and keeps no label setting',
    inView.length > 10 && inView.every((r) => r.alpha > 0) && faded.length > 0
      && named(all, ids.ring3).alpha === 1 && named(all, ids.ring3).color === '#F08A24'
      && all.saved && !all.inShow.length,
    {
      inView: inView.length, faded: faded.length, ring3: named(all, ids.ring3), saved: all.saved,
    },
  );

  // Address, a rename and a repatch
  await setting('labelText', 1);
  const before = named(await labels(), ids.ring2).address;
  await page.evaluate((id) => {
    const { show } = window.__check;
    const fixture = show.fixturePool.getFromId(id);
    fixture.name = 'SR Wash';
    show.universePool.repatch([{ fixture, universe: fixture.universe, chStart: 400 }]);
  }, ids.ring2);
  await wait(800);
  const after = named(await labels(), ids.ring2);
  check(
    'Address reads the universe and DMX address ("Beams · 17"); renaming and repatching the '
      + 'fixture change its label at once',
    before === 'Beams · 17' && after.name === 'SR Wash' && after.address === 'Beams · 401',
    { before, after: [after.name, after.address] },
  );

  // Kept on the device over a reload; Off draws nothing
  await setting('labelText', 2);
  await restart(page);
  const reloaded = await page.evaluate(() => {
    const v = window.__check.show.visualizerHandle;
    return [v.labels, v.labelText, v.fixtureLabels.mode, v.fixtureLabels.text];
  });
  await setting('labels', 0);
  await wait(500);
  const off = await labels();
  check(
    'All and Both are kept on this device over a reload; Off hides the labels',
    same(reloaded, [2, 2, 'all', 'both']) && !off.shown && off.drawn.length === 0,
    { reloaded, off: { shown: off.shown, drawn: off.drawn.length } },
  );

  // Cost of a frame's labels, every fixture labelled
  await setting('labels', 2);
  const ms = await page.evaluate(() => {
    const v = window.__check.show.visualizerHandle;
    const t0 = performance.now();
    for (let i = 0; i < 50; i += 1) {
      v.fixtureLabels.render(v.camera, v.fixtureRenderer.instances, true);
    }
    return (performance.now() - t0) / 50;
  });
  check('labelling every fixture takes under 2 ms a frame', ms < 2, `${ms.toFixed(2)} ms`);
  await page.evaluate(() => localStorage.removeItem('asls.visualizer.quality'));
};

/**
 * The mode rail: Program, Timeline and Console, switched by a click or Alt+digit, keeping the show
 * going
 */
SCENARIOS.modes = async (page) => {
  await page.evaluate(async () => {
    localStorage.removeItem('asls.app.mode');
    const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
    await window.__saved.write(await res.text());
  });
  await restart(page);
  const rail = () => page.evaluate(() => [...document.querySelectorAll('.mode_rail_cell')]
    .map((cell) => ({ title: cell.title, lit: cell.classList.contains('selected') })));
  const cells = await rail();
  check(
    'the rail shows Program, Timeline then Console, Program lit',
    cells.length === 3 && /^Program \(/.test(cells[0].title) && /^Timeline \(/.test(cells[1].title)
      && /^Console \(/.test(cells[2].title) && cells[0].lit && !cells[1].lit && !cells[2].lit,
    cells,
  );
  // Group 0 open with two fixtures selected, one of its chases playing
  const start = await page.evaluate(() => {
    const { show } = window.__check;
    const { $view } = document.querySelector('#app').__vue_app__.config.globalProperties;
    const group = show.groupPool.groups.find((g) => g.chasePool.chases.length);
    $view.openGroup(group.id);
    $view.selectFixtures(group.fixturePool.fixtures.slice(0, 2).map((f) => f.id));
    const chase = group.chasePool.chases[0];
    chase.cue(true);
    return { group: group.id, chase: chase.id, fixtures: $view.fixtureIds };
  });
  await wait(1500);
  const state = () => page.evaluate((s) => {
    const { show } = window.__check;
    const { $view } = document.querySelector('#app').__vue_app__.config.globalProperties;
    const group = show.groupPool.groups.find((g) => g.id === s.group);
    const chase = group.chasePool.chases.find((c) => c.id === s.chase);
    const visible = (sel) => !!document.querySelector(sel)?.offsetParent;
    const canvas = document.querySelector('.visualizer canvas');
    show.refreshSaveState();
    return {
      mode: $view.mode,
      panel: $view.panel,
      group: $view.group?.id,
      fixtures: [...$view.fixtureIds],
      highlight: [...$view.highlight.ids],
      running: !!chase.state,
      patchBay: visible('.patch_bay'),
      modifier: visible('.modifier'),
      console: visible('.console'),
      arrangement: visible('.arrangement'),
      canvas: canvas ? [canvas.clientWidth, canvas.clientHeight] : null,
      saved: show.saveState,
    };
  }, start);
  const before = await state();
  // The visualizer's renderer and canvas, to compare after the switches. Its canvas resize and the
  // frame drawn at the new size are timed apart: under the check's software GL (SwiftShader) they
  // take 100 to 600 ms, on a GPU nothing, so the switch is judged on the app's own work
  await page.evaluate(() => {
    const v = window.__check.show.visualizerHandle;
    window.__modes = { renderer: v.renderer, canvas: v.renderer.domElement, resizes: [] };
    const apart = (target, method, done = () => {}) => {
      const run = target[method].bind(target);
      target[method] = (...args) => {
        const at = performance.now();
        run(...args);
        const ms = performance.now() - at;
        window.__check.spans.push({ at, ms });
        done(ms);
      };
    };
    apart(v.renderer, 'setSize', (ms) => window.__modes.resizes.push(Math.round(ms)));
    apart(v.lighting, 'render');
  });
  const clickCell = async (index, label) => {
    const box = await page.evaluate((i) => {
      const r = document.querySelectorAll('.mode_rail_cell')[i].getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }, index);
    await page.evaluate((l) => window.__check.step(l), label);
    await page.mouse.click(box.x, box.y);
    await wait(600);
  };
  await probe(page, 'resetLongTasks');
  await clickCell(2, 'Console');
  const inConsole = await state();
  check(
    'a click on Console shows the console beside the visualizer, without the patch bay or the modifier strip',
    inConsole.mode === 'console' && inConsole.console && !inConsole.patchBay && !inConsole.modifier
      && (await rail())[2].lit,
    inConsole,
  );
  check(
    'the visualizer takes the full height at once (same canvas, new size)',
    inConsole.canvas && before.canvas && inConsole.canvas[1] > before.canvas[1] + 100,
    { before: before.canvas, console: inConsole.canvas },
  );
  check(
    'switching keeps the chase playing, the panel and the selection; the highlight clears',
    inConsole.running && inConsole.panel === before.panel && inConsole.group === before.group
      && same(inConsole.fixtures, before.fixtures) && !inConsole.highlight.length,
    inConsole,
  );
  // Alt+1, Alt+2 and Alt+3 (⌥1, ⌥2 and ⌥3 on a Mac): the key's place decides, whatever it types
  await page.evaluate(() => window.__check.step('Alt+1'));
  await page.keyboard.down('Alt');
  await page.keyboard.press('Digit1');
  await page.keyboard.up('Alt');
  await wait(600);
  const back = await state();
  check(
    'Alt+1 comes back to Program with the same panel, selection and highlight, the chase still playing',
    back.mode === 'program' && back.patchBay && back.modifier && !back.console && back.running
      && back.panel === before.panel && same(back.fixtures, before.fixtures)
      && same(back.highlight, before.fixtures),
    back,
  );
  await page.evaluate(() => window.__check.step('Alt+2'));
  await page.keyboard.down('Alt');
  await page.keyboard.press('Digit2');
  await page.keyboard.up('Alt');
  await wait(600);
  const inTimeline = await state();
  check(
    'Alt+2 switches to Timeline: the arrangement beside the visualizer, the chase still playing, no highlight',
    inTimeline.mode === 'timeline' && inTimeline.arrangement && !inTimeline.patchBay
      && !inTimeline.modifier && !inTimeline.console && inTimeline.running
      && !inTimeline.highlight.length,
    inTimeline,
  );
  await page.evaluate(() => window.__check.step('Alt+3'));
  await page.keyboard.down('Alt');
  await page.keyboard.press('Digit3');
  await page.keyboard.up('Alt');
  await wait(600);
  check('Alt+3 switches to Console', (await state()).mode === 'console', await state());
  // Two more round trips by click: a switch that blocks in two of them blocks for real
  for (let cycle = 0; cycle < 2; cycle += 1) {
    await clickCell(0, 'Program');
    await clickCell(1, 'Timeline');
    await clickCell(2, 'Console');
  }
  const blocks = await page.evaluate((limit) => window.__check.blocks(limit), MAX_BLOCK_MS);
  const resizes = await page.evaluate(() => window.__modes.resizes);
  const perStep = {};
  blocks.forEach((b) => {
    const step = b.replace(/^\d+ ms after /, '').replace(/ \(\+\d+ ms 3D view\)$/, '');
    perStep[step] = (perStep[step] || 0) + 1;
  });
  const repeated = Object.entries(perStep).filter(([, n]) => n >= 2).map(([step]) => step);
  if (resizes.some((ms) => ms > MAX_BLOCK_MS)) {
    console.log(`  note: canvas resizes left out of the blocks (software GL): ${resizes.join(', ')} ms`);
  }
  check(
    `no switch blocks the main thread over ${MAX_BLOCK_MS} ms (the 3D view's canvas resize and drawing timed apart)`,
    !repeated.length,
    blocks.join('; ') || 'none',
  );
  if (blocks.length && !repeated.length) console.log(`  note: isolated slow tasks, not repeated: ${blocks.join('; ')}`);
  const visualizer = await page.evaluate(() => {
    const v = window.__check.show.visualizerHandle;
    return {
      renderer: v.renderer === window.__modes.renderer,
      canvas: v.renderer.domElement === window.__modes.canvas && v.renderer.domElement.isConnected,
      lost: v.renderer.getContext().isContextLost(),
    };
  });
  check(
    'the visualizer is never rebuilt: same renderer and canvas, WebGL context kept',
    visualizer.renderer && visualizer.canvas && !visualizer.lost,
    visualizer,
  );
  // The mode belongs to the device: it survives a reload, and the show stays saved
  await restart(page);
  const reloaded = await page.evaluate(() => {
    const { show } = window.__check;
    const { $view } = document.querySelector('#app').__vue_app__.config.globalProperties;
    show.refreshSaveState();
    return {
      mode: $view.mode,
      console: !!document.querySelector('.console')?.offsetParent,
      saved: show.saveState,
      stored: localStorage.getItem('asls.app.mode'),
    };
  });
  check(
    'after a reload Studio opens in Console (kept on the device), the show not marked unsaved',
    reloaded.mode === 'console' && reloaded.console && reloaded.saved && reloaded.stored === 'console',
    reloaded,
  );
  // Leave the device in Program for the scenarios that follow
  await page.evaluate(() => {
    document.querySelector('#app').__vue_app__.config.globalProperties.$view.setMode('program');
  });
};

/**
 * The Timeline (fragments/timeline, models/DMX/timeline.model.js) on the real demo show: a lane
 * per group with every clip, a click opens the clip's chase below, Play / a click on the ruler /
 * Stop play the chases under the playhead, each clip gesture is one undo step, and nothing blocks
 * the main thread
 */
SCENARIOS.timeline = async (page) => {
  await page.evaluate(async () => {
    localStorage.setItem('asls.app.mode', 'timeline');
    const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
    await window.__saved.write(await res.text());
  });
  await restart(page);
  await probe(page, 'resetLongTasks');
  const HISTORY = '/src/models/DMX/history.js';
  const opened = await page.evaluate(() => {
    const { show } = window.__check;
    const visible = (sel) => !!document.querySelector(sel)?.offsetParent;
    show.refreshSaveState();
    return {
      saved: show.saveState,
      arrangement: visible('.arrangement'),
      patchBay: visible('.patch_bay'),
      idle: visible('.timeline_clip_empty'),
      lanes: document.querySelectorAll('.arrangement_lane:not(.music):not(.camera)').length,
      groups: show.timeline.groups.length,
      music: document.querySelectorAll('.arrangement_lane.music').length,
      drawn: document.querySelectorAll('.arrangement_clip:not(.timeline_camera_shot)').length,
      clips: show.timeline.clips.length,
    };
  });
  check(
    'the demo opens in Timeline: a lane per group with every clip and an empty Music 1, the clip panel idle, the show saved',
    opened.saved && opened.arrangement && !opened.patchBay && opened.idle
      && opened.lanes === opened.groups && opened.music === 1
      && opened.drawn === opened.clips && opened.clips > 0,
    opened,
  );

  // The clip worked on: the first one of the second group's lane (a free stretch before it)
  const GROUP = await page.evaluate(() => window.__check.show.timeline.groups[1].id);
  const clipOf = () => page.evaluate((id) => {
    const { show } = window.__check;
    const { timeline } = show;
    const lane = timeline.groups.findIndex((g) => g.id === id);
    const el = document.querySelectorAll('.arrangement_lane:not(.music):not(.camera)')[lane]
      .querySelector('.arrangement_clip');
    const clip = timeline.clipsOf(id).slice().sort((a, b) => a.start - b.start)[0];
    const r = el.getBoundingClientRect();
    const box = (e) => {
      const b = e.getBoundingClientRect();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    };
    return {
      id: clip.id,
      start: clip.start,
      length: clip.length,
      offset: clip.offset,
      chase: timeline.chaseOf(clip).name,
      x: r.x + r.width / 2,
      y: r.y + r.height / 2,
      // Pixels per bar, from the clip as drawn
      bar: r.width / clip.length,
      head: box(el.querySelector('.arrangement_clip_edge.start')),
      tail: box(el.querySelector('.arrangement_clip_edge:not(.start)')),
      selected: el.classList.contains('selected'),
    };
  }, GROUP);
  const history = () => page.evaluate(async (file) => {
    const H = (await window.__check.module(file)).default;
    return { steps: H.undoStack.length, label: H.undoStack[H.undoStack.length - 1]?.label || null };
  }, HISTORY);
  const drag = async (from, dx, label) => {
    await page.evaluate((l) => window.__check.step(l), label);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (let i = 1; i <= 8; i += 1) {
      await page.mouse.move(from.x + (dx * i) / 8, from.y);
      await wait(20);
    }
    await page.mouse.up();
    await wait(300);
  };

  // A click selects the clip and opens its chase below
  const clip = await clipOf();
  const base = await history();
  await page.evaluate((l) => window.__check.step(l), 'click a clip');
  await page.mouse.click(clip.x, clip.y);
  await wait(500);
  const picked = await page.evaluate(() => {
    const { $view } = document.querySelector('#app').__vue_app__.config.globalProperties;
    const name = document.querySelector('.timeline_clip .chase_settings input');
    return {
      ids: [...$view.clipIds],
      panel: name ? name.value : null,
      idle: !!document.querySelector('.timeline_clip_empty')?.offsetParent,
    };
  });
  check(
    'a click on a clip selects it and opens its chase in the clip panel, no undo step',
    same(picked.ids, [clip.id]) && picked.panel === clip.chase && !picked.idle
      && (await clipOf()).selected && (await history()).steps === base.steps,
    { picked, chase: clip.chase, steps: base.steps },
  );

  // Each gesture: one named undo step
  const gestures = [];
  const gesture = async (name, run) => {
    const before = await history();
    const was = await clipOf();
    await run(was);
    const after = await history();
    const now = await page.evaluate(() => window.__check.show.timeline.clips.length);
    gestures.push({
      name, steps: after.steps - before.steps, label: after.label, clips: now, clip: await clipOf(),
    });
  };
  await gesture('Move Clip', (c) => drag(c, -2 * c.bar, 'move a clip'));
  await gesture('Resize Clip', (c) => drag(c.tail, -4 * c.bar, 'resize a clip'));
  await gesture('Trim Clip', (c) => drag(c.head, 2 * c.bar, 'trim a clip'));
  await gesture('Nudge Clip', async () => {
    await page.evaluate((l) => window.__check.step(l), 'nudge a clip');
    await page.keyboard.press('ArrowRight');
    await wait(300);
  });
  const ctrl = process.platform === 'darwin' ? 'Meta' : 'Control';
  await gesture('Duplicate Clip', async () => {
    await page.evaluate((l) => window.__check.step(l), 'duplicate a clip');
    await page.keyboard.down(ctrl);
    await page.keyboard.press('KeyD');
    await page.keyboard.up(ctrl);
    await wait(300);
  });
  await gesture('Delete Clip', async () => {
    await page.evaluate((l) => window.__check.step(l), 'delete a clip');
    await page.keyboard.press('Delete');
    await wait(300);
  });
  const [moved, resized, trimmed, nudged, duplicated, deleted] = gestures.map((g) => g.clip);
  check(
    'a drag moves the clip 2 bars back, its right edge shortens it, its left edge trims it (its end '
      + 'stays, its chase starts 2 bars in), Right nudges it a beat',
    moved.start === clip.start - 2 && moved.length === clip.length
      && resized.start === moved.start && resized.length === clip.length - 4
      && trimmed.start === resized.start + 2 && trimmed.length === resized.length - 2
      && trimmed.offset === 2 && nudged.start === trimmed.start + 0.25,
    {
      clip, moved, resized, trimmed, nudged,
    },
  );
  check(
    'Ctrl+D adds a copy, Delete removes it',
    gestures[4].clips === opened.clips + 1 && gestures[5].clips === opened.clips
      && duplicated.id === nudged.id && deleted.id === nudged.id,
    gestures.map((g) => `${g.name}: ${g.clips} clips`),
  );
  check(
    'every clip gesture is one undo step, named after it',
    gestures.every((g) => g.steps === 1 && g.label === g.name),
    gestures.map((g) => `${g.name}: ${g.steps} step(s), "${g.label}"`),
  );
  const undone = await page.evaluate(async (file, n) => {
    const { show } = window.__check;
    const H = (await window.__check.module(file)).default;
    for (let i = 0; i < n; i += 1) H.undo();
    show.refreshSaveState();
    return { saved: show.saveState, clips: show.timeline.clips.length };
  }, HISTORY, gestures.length);
  const restored = await clipOf();
  check(
    'undoing them all puts the clip back and the show back to saved',
    undone.saved && undone.clips === opened.clips && restored.start === clip.start
      && restored.length === clip.length && restored.offset === clip.offset,
    { undone, restored },
  );

  // Playing: the chase under the playhead on each lane, and only those
  const lanes = () => page.evaluate(() => {
    const { timeline } = window.__check.show;
    const wrong = [];
    timeline.groups.forEach((g) => {
      const at = timeline.clipAt(g.id, timeline.position);
      const under = at ? timeline.chaseOf(at) : null;
      g.chasePool.chases.forEach((c) => {
        if (!!c.state !== (c === under)) wrong.push(`${g.name}: ${c.name} ${c.state ? 'plays' : 'stopped'}`);
      });
    });
    return { playing: timeline.playing, position: timeline.position, wrong };
  });
  // The toolbar's transport: Play, Pause, Stop, each lit in its state
  const transport = (label) => page.evaluate((l) => {
    const icon = document.querySelector(`.transport_container .play_state_icon.${{ Play: 'playing', Pause: 'paused', Stop: 'stopped' }[l]}`);
    const r = icon.closest('.transport_button').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, lit: icon.classList.contains('lit') };
  }, label);
  let play = await transport('Play');
  const startAt = await page.evaluate(() => window.__check.show.timeline.position);
  await page.evaluate((l) => window.__check.step(l), 'Play');
  await page.mouse.click(play.x, play.y);
  await wait(2000);
  const played = await lanes();
  play = await transport('Play');
  check(
    'Play runs the playhead and lights up; each lane plays the chase of its clip under the playhead, nothing else',
    played.playing && played.position > 0.2 && play.lit && !played.wrong.length,
    played,
  );
  const ruler = await page.evaluate(() => {
    const r = document.querySelector('.arrangement .uikit_timeline_ruler').getBoundingClientRect();
    const grid = document.querySelector('.arrangement .uikit_timeline').getBoundingClientRect();
    return { x: Math.min(r.right, grid.right) - 40, y: r.y + r.height / 2 };
  });
  await page.evaluate((l) => window.__check.step(l), 'seek on the ruler');
  await page.mouse.click(ruler.x, ruler.y);
  await wait(800);
  const sought = await lanes();
  check(
    'a click on the ruler jumps there while it plays; the lanes follow',
    sought.playing && sought.position > played.position + 2 && !sought.wrong.length,
    { from: played.position, to: sought.position, wrong: sought.wrong },
  );
  const stop = await transport('Stop');
  await page.evaluate((l) => window.__check.step(l), 'Stop');
  await page.mouse.click(stop.x, stop.y);
  await wait(500);
  const stopped = await lanes();
  const after = await page.evaluate(async (file) => {
    const { show } = window.__check;
    const H = (await window.__check.module(file)).default;
    show.refreshSaveState();
    return {
      steps: H.undoStack.length,
      saved: show.saveState,
      playing: show.groupPool.groups.flatMap((g) => g.chasePool.chases)
        .filter((c) => c.state).map((c) => c.name),
    };
  }, HISTORY);
  check(
    'Stop stops every chase and takes the playhead back to where Play started; playing is no undo step and keeps the show saved',
    !stopped.playing && stopped.position === startAt && !after.playing.length && after.saved
      && after.steps === base.steps,
    { startAt, stopped, after },
  );

  const blocks = await page.evaluate((limit) => window.__check.blocks(limit), MAX_BLOCK_MS);
  check(`no gesture blocks the main thread over ${MAX_BLOCK_MS} ms`, !blocks.length, blocks.join('; ') || 'none');
  await page.evaluate(() => {
    document.querySelector('#app').__vue_app__.config.globalProperties.$view.setMode('program');
  });
};

/**
 * Writes a test song: a 16-bit mono WAV at 44.1 kHz, 120 BPM, its first downbeat 0.5 s in, kicks
 * on beats 1 and 3, snares on 2 and 4, hats on eighths, a chord a bar
 * @param {Number} seconds its length
 * @returns {String} its path (in the system's temporary folder)
 */
function writeSong(seconds) {
  const rate = 44100;
  const n = Math.floor(seconds * rate);
  const out = new Float32Array(n);
  let seed = 7;
  const noise = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; };
  const hit = (t0, kind, amp) => {
    const s0 = Math.floor(t0 * rate);
    const len = Math.floor({ kick: 0.35, snare: 0.25, hat: 0.06 }[kind] * rate);
    for (let i = 0; i < len && s0 + i < n; i += 1) {
      const t = i / rate;
      let x;
      if (kind === 'kick') x = Math.sin(2 * Math.PI * (50 + 110 * Math.exp(-t * 35)) * t) * Math.exp(-t * 8);
      else if (kind === 'snare') x = (noise() * 0.7 + Math.sin(2 * Math.PI * 190 * t) * 0.3) * Math.exp(-t * 16);
      else x = noise() * Math.exp(-t * 70) * 0.5;
      out[s0 + i] += x * amp;
    }
  };
  for (let bar = 0; 0.5 + bar * 2 < seconds; bar += 1) {
    const t0 = 0.5 + bar * 2;
    [0, 2].forEach((b) => hit(t0 + b * 0.5, 'kick', 0.9));
    [1, 3].forEach((b) => hit(t0 + b * 0.5, 'snare', 0.6));
    for (let h = 0; h < 8; h += 1) hit(t0 + h * 0.25, 'hat', 0.35);
    // A chord a bar, changing each bar, as songs do (the downbeat is where it changes)
    const f = [110, 98, 130.8, 87.3][bar % 4];
    const s0 = Math.floor(t0 * rate);
    for (let i = 0; i < 2 * rate && s0 + i < n; i += 1) {
      const u = i / rate;
      out[s0 + i] += Math.min(1, u / 0.4) * 0.12 * (Math.sin(2 * Math.PI * f * u)
        + 0.6 * Math.sin(3 * Math.PI * f * u) + 0.4 * Math.sin(4.02 * Math.PI * f * u));
    }
  }
  const bytes = Buffer.alloc(44 + n * 2);
  bytes.write('RIFF', 0); bytes.writeUInt32LE(36 + n * 2, 4); bytes.write('WAVE', 8);
  bytes.write('fmt ', 12); bytes.writeUInt32LE(16, 16); bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22); bytes.writeUInt32LE(rate, 24); bytes.writeUInt32LE(rate * 2, 28);
  bytes.writeUInt16LE(2, 32); bytes.writeUInt16LE(16, 34); bytes.write('data', 36);
  bytes.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i += 1) {
    bytes.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(out[i] * 14000))), 44 + i * 2);
  }
  const file = path.join(os.tmpdir(), `asls-check-song-${seconds}.wav`);
  fs.writeFileSync(file, bytes);
  return file;
}

/**
 * An imported fixture for the checks: the generic spot under an id and a name of its own, so
 * Studio doesn't ship it
 * @returns {{id: String, bytes: Buffer}} its fixture type id and its `.gdtf` file
 */
function writeFixture() {
  const id = 'C4EC4000-0000-4000-8000-00000000A515';
  const files = unzipSync(fs.readFileSync(path.join(ROOT, 'public/gdtf/generic-spot.gdtf')));
  const description = strFromU8(files['description.xml'])
    .replace(/FixtureTypeID="[^"]*"/, `FixtureTypeID="${id}"`)
    .replace(/Manufacturer="[^"]*"/, 'Manufacturer="Check"')
    .replace(/Generic Spot/g, 'Export Spot');
  return { id, bytes: Buffer.from(zipSync({ ...files, 'description.xml': strToU8(description) })) };
}

/**
 * Exporting a show with its files (File → Export Showfile): one `.asls` with the show as it is, the
 * imported GDTF it patches and its songs; the popup leaves some out and names what is missing; it
 * opens complete where its files aren't, adds nothing twice, and asks for a damaged one
 * @param {import('puppeteer-core').Page} page page
 */
SCENARIOS.export = async (page) => {
  const popups = () => probe(page, 'popups');
  const files = showFiles(page);
  const { choose, refused, intact } = files;
  // What the browser downloads, read as soon as it is whole
  const downloads = fs.mkdtempSync(path.join(os.tmpdir(), 'asls-check-exports-'));
  const session = await page.createCDPSession();
  await session.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
  const downloaded = async () => {
    for (let i = 0; i < 100; i += 1) {
      const [name] = fs.readdirSync(downloads).filter((n) => !/^\.|crdownload$/.test(n));
      if (name) {
        const bytes = fs.readFileSync(path.join(downloads, name));
        fs.rmSync(path.join(downloads, name));
        const content = unzipSync(bytes);
        return {
          name, bytes, content, paths: Object.keys(content).sort(), show: JSON.parse(strFromU8(content['show.json'])),
        };
      }
      await wait(100);
    }
    return null;
  };
  // File → Export Showfile, then the popup (unless the show uses nothing to choose)
  const ask = async (popup = true) => {
    await click(page, '.menus .header_menu', 'File');
    await wait(SETTLE_MS);
    await click(page, '.menu_list .uikit_list_item', /^Export Showfile/);
    if (popup) await page.waitForSelector('.popup .export', { visible: true, timeout: 8000 });
    await wait(SETTLE_MS);
  };
  const rows = () => page.evaluate(() => [...document.querySelectorAll('.popup .export_head, .popup .export_band, .popup .export_row')]
    .map((r) => r.textContent.replace(/\s+/g, ' ').trim()));
  // The songs and fixtures kept on this computer: their number, or forgotten (another computer)
  const KEPT = [['asls-audio', 'files'], ['asls-fixtures', 'gdtf']];
  const stores = (forget = false) => page.evaluate((clear, all) => Promise.all(all.map(
    ([database, store]) => new Promise((resolve, reject) => {
      const req = indexedDB.open(database);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const t = db.transaction(store, 'readwrite');
        const count = t.objectStore(store).count();
        if (clear) t.objectStore(store).clear();
        t.oncomplete = () => { db.close(); resolve(count.result); };
      };
    }),
  )), forget, KEPT);
  const opened = () => page.evaluate(() => {
    const { show } = window.__check;
    return {
      name: show.name,
      star: /^\*/.test(document.querySelector('.navigation_header > p')?.textContent.trim() || ''),
      spot: show.fixturePool.fixtures.filter((f) => f.name === 'Our spot' && !f.isPlaceholder).length,
      clips: show.timeline.audioClips.map((c) => `${c.name} ${c.missing ? 'missing' : 'here'}`).sort(),
    };
  });
  const load = async (at) => {
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2', timeout: BOOT_MS }), choose(at)]);
    await waitForShow(page);
  };

  // Nothing but what ships with Studio: the file at once, no popup
  await editUnsaved(page, 'First edit');
  await ask(false);
  const plain = await downloaded();
  check('a show using only what ships with Studio downloads at once, unsaved changes in it', plain?.name === 'Demo.asls' && same(plain.paths, ['show.json']) && plain.show.groups[0].name === 'First edit' && same(await popups(), []), { name: plain?.name, paths: plain?.paths, popups: await popups() });
  plain.show.groups[0].name = 'Another show';
  const small = JSON.stringify(plain.show);

  // A show patching an imported fixture, its timeline playing two songs of the same name
  const fixture = writeFixture();
  const songs = [fs.readFileSync(writeSong(6)), fs.readFileSync(writeSong(4))];
  await page.evaluate(async (modules, gdtf, id, wavs) => {
    const bytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
    const Library = (await window.__check.module(modules.library)).default;
    const AudioStore = (await window.__check.module('/src/models/audio/audio.store.js')).default;
    const profile = await Library.importGDTF(bytes(gdtf).buffer);
    const infos = [];
    for (let i = 0; i < wavs.length; i += 1) {
      infos.push(await AudioStore.import(new File([bytes(wavs[i])], 'Night: drive.wav')));
    }
    // Saved first: a restart would offer to recover the edit
    await window.__check.show.persistLocally();
    const data = JSON.parse(await window.__saved.read());
    data.fixtures.push({
      id: 900,
      name: 'Our spot',
      source: 'gdtf',
      manufacturer: 'Check',
      model: id,
      category: profile.category,
      universe: 3,
      chStart: 0,
      mode: profile.modes[0].name,
      position: { x: 0, y: 0, z: 5 },
      rotation: { x: 180, y: 0, z: 0 },
    });
    data.universes[3].fixtures.push({ id: 900 });
    const clip = (info, start) => ({
      lane: 0, file: info.hash, name: info.name, duration: info.duration, start, length: 1,
    });
    const clips = [clip(infos[0], 0), clip(infos[0], 2), clip(infos[1], 4)];
    data.timeline = {
      ...data.timeline, music: { lanes: [{ id: 0, name: 'Music 1' }], clips },
    };
    await window.__saved.write(JSON.stringify(data));
  }, PAGE_MODULES, fixture.bytes.toString('base64'), fixture.id, songs.map((s) => s.toString('base64')));
  await restart(page);
  const ready = await opened();
  await editUnsaved(page, 'Not saved yet');
  await page.evaluate(() => {
    const { show } = window.__check;
    show.groupPool.groups.find((g) => g.cuePool.cues.length).cuePool.cues[0].cue(true);
  });
  await ask();
  const listed = await rows();
  check('Export Show lists the fixture and the two songs, with their size', same(await popups(), ['Export Show']) && listed.length === 3 && /^Demo\.asls \d+ KB$/.test(listed[0]) && /^Fixtures ?1 file · \d+ KB$/.test(listed[1]) && /^Music ?2 files · \d+ KB$/.test(listed[2]), { listed, ready });
  await popupButton(page, 'export');
  const full = await downloaded();
  await popupsAfterClosing(page, 0);
  const SPOT = 'fixtures/Check Export Spot.gdtf';
  const paths = [SPOT, 'music/Night_ drive (2).wav', 'music/Night_ drive.wav', 'show.json'];
  const whole = (bytes, at) => at
    .some((p) => full.content[p] && Buffer.compare(Buffer.from(full.content[p]), bytes) === 0);
  check('the file holds the show, the fixture and both songs, as imported', same(full.paths, paths) && whole(fixture.bytes, [SPOT]) && songs.every((s) => whole(s, paths)) && full.show.groups[0].name === 'Not saved yet', full.paths);
  const after = await page.evaluate(() => window.__check.show.groupPool.groups
    .some((g) => g.cuePool.cues.some((c) => c.state)));
  check('exporting leaves the show unsaved and what plays playing', after && (await files.shown()).star, { after });

  // Music left out
  await ask();
  await click(page, '.popup .export_row .uikit_checkbox_tickbox', null);
  await wait(100);
  const [unticked] = await rows();
  await popupButton(page, 'export');
  const silent = await downloaded();
  await popupsAfterClosing(page, 0);
  check('Music unticked leaves the songs out', same(silent.paths, [SPOT, 'show.json']) && unticked !== listed[0], { unticked, paths: silent.paths });

  // Another computer: none of the files there, the export renamed by its browser
  const elsewhere = async () => {
    await stores(true);
    await page.evaluate(async (text) => {
      await window.__check.show.persistLocally();
      await window.__saved.write(text);
    }, small);
    await restart(page);
  };
  await elsewhere();
  await load(files.file('Friday night.asls (1).zip', full.bytes));
  const there = { ...await opened(), popups: await popups(), kept: await stores() };
  check('on a computer without them, it opens with its fixture and songs, asking for nothing', there.spot === 1 && same(there.clips, Array(3).fill('Night: drive.wav here')) && same(there.popups, []) && !there.star && same(there.kept, [2, 1]), there);
  await page.evaluate((id) => new Promise((resolve) => {
    const req = indexedDB.open('asls-fixtures');
    req.onsuccess = () => {
      const store = req.result.transaction('gdtf', 'readwrite').objectStore('gdtf');
      store.get(id).onsuccess = (e) => { store.put({ ...e.target.result, revision: '9999' }); };
      store.transaction.oncomplete = () => { req.result.close(); resolve(); };
    };
  }), fixture.id);
  await load(files.file('Friday.asls', full.bytes));
  const again = {
    ...await opened(),
    kept: await stores(),
    revision: await page.evaluate(async (file, id) => (await (await window.__check.module(file)).default.get(id)).revision, '/src/models/fixtures/gdtf.store.js', fixture.id),
  };
  check('opened again, nothing is there twice and a newer fixture revision is kept; the show is named after the file', again.name === 'Friday' && same(again.kept, [2, 1]) && again.revision === '9999' && !again.star, again);

  // No room for its files: refused before the show is touched
  await elsewhere();
  await editUnsaved(page, 'Not saved yet');
  await page.evaluate(() => { window.__saved.full = true; });
  await choose(files.file('Friday.asls', full.bytes));
  const noRoom = await refused();
  check('with no room left it says so, and the show stays with its unsaved change', /"Friday.asls" could not be opened: there is no room left/.test(noRoom.text) && intact(noRoom), noRoom);
  await ask(false);
  check('and the show can still be exported', !!(await downloaded()));
  await page.evaluate(() => { window.__saved.full = false; });
  await choose(files.file('spot.gdtf', fixture.bytes));
  const other = await refused();
  check('an archive with no show in it isn\'t a showfile', other.text === '"spot.gdtf" isn\'t a showfile Studio can open.' && intact(other), other);

  // One song damaged in the file: only that one is asked for, then named by the next export
  const cut = Uint8Array.from(full.content[paths[1]]);
  cut.fill(0, 0, 2000);
  const damaged = Buffer.from(zipSync({ ...full.content, [paths[1]]: cut }));
  await choose(files.file('Damaged.asls', damaged));
  await page.waitForFunction(() => window.__check.popups().includes('Missing audio'), { timeout: BOOT_MS, polling: 100 });
  const missing = await page.evaluate(() => [...document.querySelectorAll('.missing_list li')].length);
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle2', timeout: BOOT_MS }),
    popupButton(page, 'open'),
  ]);
  await page.waitForFunction(() => [...document.querySelectorAll('.popup .header h3')].some((h) => h.textContent === 'Missing audio'), { timeout: BOOT_MS, polling: 100 });
  await page.evaluate(installProbes);
  await popupButton(page, 'open');
  await waitForShow(page);
  await ask();
  const partial = await rows();
  await popupButton(page, 'export');
  const left = await downloaded();
  check('a song damaged in the file is asked for; the next export names it and goes on without it', missing === 1 && partial.length === 5 && /^Music ?1 file /.test(partial[2]) && partial[4] === 'Night: drive.wav' && left.paths.filter((p) => p.startsWith('music/')).length === 1, { missing, partial, paths: left?.paths });
  await session.detach();
  fs.rmSync(downloads, { recursive: true, force: true });
  files.done();
};

/**
 * Music (models/audio, the timeline's music lanes) on the real demo show: lanes added, renamed,
 * deleted and undone; a song imported from the lane's + with its waveform and estimated tempo;
 * each clip gesture and key one undo step; Apply lining its bars up with the timeline's; playing
 * with a seek, a pause and Stop on the audio clock; saved and reopened; its file missing,
 * skipped, then located from the clip panel
 */
SCENARIOS.music = async (page) => {
  const SONG = writeSong(24);
  await page.evaluate(async () => {
    localStorage.setItem('asls.app.mode', 'timeline');
    const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
    await window.__saved.write(await res.text());
    await new Promise((done) => {
      const req = indexedDB.deleteDatabase('asls-audio');
      req.onsuccess = done; req.onerror = done; req.onblocked = done;
    });
  });
  await restart(page);
  const HISTORY = '/src/models/DMX/history.js';
  const STORE = '/src/models/audio/audio.store.js';
  const ENGINE = '/src/models/audio/audio.engine.js';
  const history = () => page.evaluate(async (file) => {
    const H = (await window.__check.module(file)).default;
    return { steps: H.undoStack.length, label: H.undoStack[H.undoStack.length - 1]?.label || null };
  }, HISTORY);
  const undo = (n) => page.evaluate(async (file, k) => {
    const H = (await window.__check.module(file)).default;
    for (let i = 0; i < k; i += 1) H.undo();
  }, HISTORY, n);
  const centre = (sel, match) => page.evaluate((s, m) => {
    const re = m && new RegExp(m, 'i');
    const el = [...document.querySelectorAll(s)].find((e) => e.offsetParent
      && (!re || re.test(e.textContent) || re.test(e.title || '')));
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, sel, match);
  const clickOn = async (sel, match) => {
    const at = await centre(sel, match);
    if (!at) throw new Error(`nothing to click: ${sel} ${match || ''}`);
    await page.mouse.click(at.x, at.y);
    await wait(SETTLE_MS);
  };
  const drag = async (from, dx) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (let i = 1; i <= 8; i += 1) {
      await page.mouse.move(from.x + (dx * i) / 8, from.y);
      await wait(20);
    }
    await page.mouse.up();
    await wait(300);
  };
  const lanes = () => page.evaluate(() => window.__check.show.timeline.musicLanes
    .map((l) => l.name));

  // Lanes: added from the header, renamed with a double-click, deleted while empty; the last one
  // stays; each one undo step
  const base = await history();
  await clickOn('.arrangement .uikit_button', 'music lane');
  const added = await lanes();
  const names = await page.evaluate(() => [...document.querySelectorAll('.arrangement_head.music .arrangement_head_name')]
    .map((h) => {
      const r = h.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }));
  await page.mouse.click(names[1].x, names[1].y, { clickCount: 2 });
  await wait(SETTLE_MS);
  await page.click('.arrangement_head_rename input', { clickCount: 3 });
  await page.keyboard.type('Drums');
  await page.keyboard.press('Enter');
  await wait(SETTLE_MS);
  const renamed = await lanes();
  // The second lane's trash (the first one is empty too: it has one while there are two)
  const trash = await page.evaluate(() => {
    const head = document.querySelectorAll('.arrangement_head.music')[1];
    const b = [...head.querySelectorAll('.uikit_button')].find((e) => /Delete/.test(e.title));
    const r = b.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.click(trash.x, trash.y);
  await wait(SETTLE_MS);
  const deleted = await lanes();
  const laneSteps = (await history()).steps - base.steps;
  await undo(3);
  const restored = await lanes();
  const lastTrash = await page.evaluate(() => [...document.querySelectorAll('.arrangement_head.music .uikit_button')]
    .some((b) => /Delete this empty lane/.test(b.title)));
  check(
    'Music lane adds Music 2, a double-click renames it, its trash deletes it (one step each, undone); the last lane has no trash',
    same(added, ['Music 1', 'Music 2']) && same(renamed, ['Music 1', 'Drums'])
      && same(deleted, ['Music 1']) && laneSteps === 3 && same(restored, ['Music 1']) && !lastTrash,
    {
      added, renamed, deleted, laneSteps, restored, lastTrash,
    },
  );

  // Import: the lane's + picks the file; the clip draws its waveform and the estimated tempo
  const before = await history();
  const plus = await centre('.arrangement_head.music .uikit_button', 'Add audio files to Music 1');
  const [chooser] = await Promise.all([
    page.waitForFileChooser(), page.mouse.click(plus.x, plus.y),
  ]);
  const importedAt = Date.now();
  await chooser.accept([SONG]);
  await page.waitForFunction(() => window.__check.show.timeline.audioClips.length === 1
    && !document.querySelector('.timeline_music_clip.pending'), { timeout: 30000, polling: 100 });
  const importMs = Date.now() - importedAt;
  await wait(500);
  const imported = await page.evaluate(() => {
    const [clip] = window.__check.show.timeline.audioClips;
    return {
      bpm: clip.bpm,
      downbeat: clip.downbeat,
      confirmed: clip.tempoConfirmed,
      length: +clip.length.toFixed(2),
      wave: (document.querySelector('.timeline_music_wave')?.getAttribute('d') || '').length,
      chip: document.querySelector('.timeline_music_tempo')?.textContent.trim(),
    };
  });
  const importStep = await history();
  check(
    'the lane\'s + imports a song: one clip as long as the file, its waveform, its tempo estimated (120 BPM?, downbeat 0.5 s), one undo step',
    imported.length === 24 && imported.wave > 100 && imported.bpm === 120
      && Math.abs(imported.downbeat - 0.5) < 0.005 && !imported.confirmed && imported.chip === '120 BPM?'
      && importStep.steps === before.steps + 1 && importStep.label === 'Add Audio Clip',
    { imported, importStep, importMs },
  );

  // Gestures and keys: each one undo step, named after it
  const clipBox = () => page.evaluate(() => {
    const { timeline } = window.__check.show;
    const clip = timeline.audioClips[0];
    const el = document.querySelector('.timeline_music_clip:not(.pending)');
    const r = el.getBoundingClientRect();
    const box = (e) => {
      const b = e.getBoundingClientRect();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    };
    const bars = timeline.positionAt(clip.end) - timeline.positionAt(clip.start);
    return {
      x: r.x + r.width / 2,
      y: r.y + r.height * 0.7,
      bar: r.width / bars,
      tail: box(el.querySelector('.timeline_music_edge:not(.start)')),
      fade: box(el.querySelector('.timeline_music_handle')),
      start: clip.start,
      at: timeline.positionAt(clip.start),
      length: clip.length,
      fadeIn: clip.fadeIn,
      count: timeline.audioClips.length,
      downbeatAt: timeline.positionAt(clip.start + clip.downbeat - clip.offset),
    };
  });
  let box = await clipBox();
  await page.mouse.click(box.x, box.y);
  await wait(SETTLE_MS);
  const opened = await page.evaluate(() => !!document.querySelector('.timeline_audio')?.offsetParent);
  const gestures = [];
  const gesture = async (name, run) => {
    const was = await history();
    await run(await clipBox());
    const now = await history();
    gestures.push({
      name, steps: now.steps - was.steps, label: now.label, clip: await clipBox(),
    });
  };
  await gesture('Move Audio Clip', (c) => drag(c, 2 * c.bar));
  await gesture('Trim Audio Clip', (c) => drag(c.tail, -2 * c.bar));
  await gesture('Fade Audio Clip', (c) => drag(c.fade, 40));
  await gesture('Nudge Clip', async () => { await page.keyboard.press('ArrowRight'); await wait(300); });
  await gesture('Duplicate Clip', async () => {
    await page.keyboard.down(MOD_KEY); await page.keyboard.press('KeyD'); await page.keyboard.up(MOD_KEY);
    await wait(300);
  });
  await gesture('Delete Clip', async () => { await page.keyboard.press('Delete'); await wait(300); });
  const [moved, trimmed, faded, nudged, duplicated, removed] = gestures.map((g) => g.clip);
  const onBeat = (p) => Math.abs(p * 4 - Math.round(p * 4)) < 1e-6;
  check(
    'a click opens the audio panel; a drag moves the clip with its downbeat on a beat, its right edge trims it, its corner fades it in, Right nudges it a beat, Ctrl+D copies it, Delete deletes the copy',
    opened && moved.at > box.at + 1 && onBeat(moved.downbeatAt) && trimmed.length < moved.length - 1
      && faded.fadeIn > 0 && Math.abs(nudged.at - faded.at - 0.25) < 1e-6
      && duplicated.count === 2 && removed.count === 1,
    {
      opened,
      box,
      moved,
      trimmed,
      faded,
      nudged,
      duplicated: duplicated.count,
      removed: removed.count,
    },
  );
  check(
    'every audio clip gesture and key is one undo step, named after it',
    gestures.every((g) => g.steps === 1 && g.label === g.name),
    gestures.map((g) => `${g.name}: ${g.steps} step(s), "${g.label}"`),
  );

  // Apply: the tempo lane follows the song, its bars on the timeline's
  box = await clipBox();
  await page.mouse.click(box.x, box.y);
  await wait(SETTLE_MS);
  await clickOn('.timeline_audio .uikit_button', '^\\s*apply\\s*$');
  const applied = await page.evaluate(() => {
    const { timeline } = window.__check.show;
    const c = timeline.audioClips[0];
    let worst = 0;
    for (let k = 0; ; k += 1) {
      const t = c.downbeat + (k * 240) / c.bpm;
      if (t > c.offset + c.length) break;
      if (t >= c.offset) {
        const p = timeline.positionAt(c.start + t - c.offset);
        worst = Math.max(worst, Math.abs(p - Math.round(p)));
      }
    }
    return {
      worstMs: (worst * 240 * 1000) / c.bpm,
      bpmThere: timeline.bpmAt(timeline.positionAt(c.start) + 1),
    };
  });
  const applyStep = await history();
  check(
    'Apply puts the song\'s tempo on the tempo lane and every bar of it on a bar, one undo step',
    applied.worstMs < 0.5 && applied.bpmThere === 120 && applyStep.label === 'Apply Song Tempo',
    { applied, applyStep },
  );

  // Playing: the toolbar's Play, a seek, a pause and Stop; the playhead follows the music heard
  const playSteps = (await history()).steps;
  const drift = () => page.evaluate(async (file) => {
    const engine = (await window.__check.module(file)).default;
    const { timeline } = window.__check.show;
    return {
      playing: timeline.playing,
      sources: engine.playing.size,
      ms: Math.abs(timeline.secondsAt(timeline.position) - engine.heard()) * 1000,
      position: timeline.position,
      context: engine.context?.state,
      clip: [timeline.positionAt(timeline.audioClips[0].start),
        timeline.positionAt(timeline.audioClips[0].end)],
      buffered: engine.buffers.size,
    };
  }, ENGINE);
  await page.evaluate(() => {
    const { timeline } = window.__check.show;
    timeline.seek(timeline.positionAt(timeline.audioClips[0].start) + 0.5);
  });
  await clickOn('.transport_button', 'Play the timeline');
  await wait(1500);
  const played = await drift();
  const ruler = await page.evaluate(() => {
    const { timeline } = window.__check.show;
    const clip = timeline.audioClips[0];
    const el = document.querySelector('.timeline_music_clip:not(.pending)').getBoundingClientRect();
    const r = document.querySelector('.arrangement .uikit_timeline_ruler').getBoundingClientRect();
    return { x: el.x + el.width * 0.6, y: r.y + r.height / 2, bars: timeline.positionAt(clip.end) };
  });
  await page.mouse.click(ruler.x, ruler.y);
  await wait(1000);
  const sought = await drift();
  await clickOn('.transport_button', 'Pause the show');
  await wait(400);
  const paused = await drift();
  await wait(500);
  const held = await drift();
  await page.keyboard.down('Shift'); await page.keyboard.press('Space'); await page.keyboard.up('Shift');
  await wait(1000);
  const resumed = await drift();
  await clickOn('.transport_button', 'Stop the timeline');
  await wait(400);
  const stopped = await drift();
  check(
    'Play plays the song and the playhead follows the music heard (within 33 ms), also after a seek on the ruler and a pause',
    played.playing && played.sources > 0 && played.ms <= 33 && sought.position > played.position + 1
      && sought.ms <= 33 && resumed.playing && resumed.ms <= 33,
    { played, sought, resumed },
  );
  check(
    'Pause holds the music and the playhead (the audio clock suspended), Stop ends it; playing is no undo step',
    paused.context === 'suspended' && Math.abs(held.position - paused.position) < 1e-3
      && !stopped.playing && stopped.sources === 0 && (await history()).steps === playSteps,
    { paused, held, stopped },
  );

  // Saved and reopened: the clip comes back with its file, its waveform drawn
  const hash = await page.evaluate(async () => {
    const { show } = window.__check;
    await show.persistLocally();
    return show.timeline.audioClips[0].hash;
  });
  await restart(page);
  const reopened = await page.evaluate(() => {
    const { show } = window.__check;
    const [clip] = show.timeline.audioClips;
    show.refreshSaveState();
    return {
      clips: show.timeline.audioClips.length,
      hash: clip?.hash,
      loading: clip?.loading,
      missing: clip?.missing,
      wave: (document.querySelector('.timeline_music_wave')?.getAttribute('d') || '').length,
      saved: show.saveState,
    };
  });
  check(
    'saved and reopened, the clip comes back with its file and its waveform, the show saved',
    reopened.clips === 1 && reopened.hash === hash && !reopened.loading && !reopened.missing
      && reopened.wave > 100 && reopened.saved,
    reopened,
  );

  // Its file gone from this device: the show asks for it; skipped, the clip stays, silent; then
  // located from the clip panel
  await page.evaluate(async (file, h) => {
    const store = (await window.__check.module(file)).default;
    await store.remove(h);
  }, STORE, hash);
  await page.reload({ waitUntil: 'networkidle2' });
  await page.waitForFunction(() => [...document.querySelectorAll('.popup')]
    .some((p) => p.offsetParent && /Missing audio/.test(p.textContent)), { timeout: BOOT_MS, polling: 250 });
  const asked = await page.evaluate((name) => [...document.querySelectorAll('.popup')]
    .find((p) => p.offsetParent && /Missing audio/.test(p.textContent)).textContent.includes(name), path.basename(SONG));
  await clickOn('.popup .uikit_button', '^\\s*skip\\s*$');
  await clickOn('.popup .popup_validation .uikit_button', '^\\s*open\\s*$');
  await page.waitForFunction(() => document.querySelector('#app')?.__vue_app__?.config.globalProperties.$show?.ready
    && ![...document.querySelectorAll('.splash_popup')].some((e) => e.offsetParent), { timeout: BOOT_MS, polling: 250 });
  await wait(1500);
  await page.evaluate(installProbes);
  const skipped = await page.evaluate(() => {
    const { show } = window.__check;
    show.refreshSaveState();
    return {
      missing: show.timeline.audioClips[0]?.missing,
      drawn: !!document.querySelector('.timeline_music_clip.missing'),
      saved: show.saveState,
    };
  });
  check(
    'a show whose song isn\'t on this device asks for it; skipped, the clip stays, drawn missing, the show saved',
    asked && skipped.missing && skipped.drawn && skipped.saved,
    { asked, skipped },
  );
  const missingBox = await centre('.timeline_music_clip.missing');
  await page.mouse.click(missingBox.x, missingBox.y);
  await wait(SETTLE_MS);
  const locate = await centre('.timeline_audio .uikit_button', 'locate');
  const [picker] = await Promise.all([
    page.waitForFileChooser(), page.mouse.click(locate.x, locate.y),
  ]);
  await picker.accept([SONG]);
  await page.waitForFunction(() => !window.__check.show.timeline.audioClips[0].missing, {
    timeout: 30000, polling: 100,
  });
  await wait(500);
  const located = await page.evaluate(() => {
    const { show } = window.__check;
    show.refreshSaveState();
    return {
      missing: show.timeline.audioClips[0].missing,
      wave: (document.querySelector('.timeline_music_wave')?.getAttribute('d') || '').length,
      saved: show.saveState,
    };
  });
  const locateStep = await history();
  check(
    'Locate… in its panel finds the song: the clip draws its waveform again; the same file changes nothing saved (no undo step)',
    !located.missing && located.wave > 100 && located.saved && locateStep.steps === 0,
    { located, locateStep },
  );

  const errors = await page.evaluate(() => window.__check.errors);
  const errorPopup = (await probe(page, 'popups')).some((t) => /error/i.test(t));
  check('no error raised or reported', !errors.length && !errorPopup, { errors, popups: await probe(page, 'popups') });
  console.log(`  note: importing the 24 s song took ${importMs} ms (decoding and the tempo estimate)`);
  await page.evaluate(() => {
    document.querySelector('#app').__vue_app__.config.globalProperties.$view.setMode('program');
  });
};

/**
 * The camera lane on the real demo show: its shots drive the 3D view as the playhead moves (holds,
 * drifts, moves, cuts) and never mark the show unsaved; taking the camera turns Follow off; a shot
 * is added from the view on screen, cutting the one under the playhead; each gesture, key and panel
 * edit is one undo step; the path shows while a shot is selected; saved and reopened, an older show
 * opens with an empty lane
 */
SCENARIOS.shots = async (page) => {
  const open = async (strip) => {
    await page.evaluate(async (bare) => {
      localStorage.setItem('asls.app.mode', 'timeline');
      const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
      const show = await res.json();
      if (bare) delete show.timeline.camera;
      await window.__saved.write(JSON.stringify(show));
    }, strip);
    await restart(page);
  };
  const HISTORY = '/src/models/DMX/history.js';
  const history = () => page.evaluate(async (file) => {
    const H = (await window.__check.module(file)).default;
    return { steps: H.undoStack.length, label: H.undoStack[H.undoStack.length - 1]?.label || null };
  }, HISTORY);
  const undoAll = () => page.evaluate(async (file) => {
    const H = (await window.__check.module(file)).default;
    while (H.undoStack.length) H.undo();
  }, HISTORY);
  const state = () => page.evaluate(() => {
    const { show } = window.__check;
    const { $view } = document.querySelector('#app').__vue_app__.config.globalProperties;
    const visualizer = show.visualizerHandle;
    show.refreshSaveState();
    return {
      ...visualizer.currentView(),
      follow: $view.follow,
      saved: show.saveState,
      playing: show.timeline.playing,
      path: visualizer.cameraPath.visible ? visualizer.cameraPath.badges.length : 0,
      shots: show.timeline.shots.map((s) => ({
        name: s.name,
        start: s.start,
        length: s.length,
        drift: s.drift,
        // Copied: a reactive object doesn't leave the page
        view: JSON.parse(JSON.stringify(s.view)),
      })).sort((a, b) => a.start - b.start),
    };
  });
  const seek = async (bars) => {
    // Seen once a few frames have passed (a frame is slow here: rendered in software)
    await page.evaluate((at) => new Promise((done) => {
      window.__check.show.timeline.seek(at);
      let frames = 3;
      const next = () => {
        frames -= 1;
        if (frames) requestAnimationFrame(next); else done();
      };
      requestAnimationFrame(next);
    }), bars);
  };
  const near = (a, b, by = 0.05) => a.every((v, i) => Math.abs(v - b[i]) <= by);
  const boxOf = (sel, nth = 0) => page.evaluate((s, n) => {
    const r = document.querySelectorAll(s)[n].getBoundingClientRect();
    return {
      x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width,
    };
  }, sel, nth);
  const hit = async (sel, nth) => {
    const at = await boxOf(sel, nth);
    await page.mouse.click(at.x, at.y);
    await wait(SETTLE_MS);
  };
  const drag = async (from, dx) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    for (let i = 1; i <= 6; i += 1) {
      await page.mouse.move(from.x + (dx * i) / 6, from.y);
      await wait(20);
    }
    await page.mouse.up();
    await wait(300);
  };
  const FOLLOW = '.arrangement_head.camera .uikit_button';
  const SHOT = '.timeline_camera_shot';

  await open(false);
  const home = await state();
  const numbers = await page.evaluate((s) => [...document.querySelectorAll(s)]
    .map((e) => parseInt(e.textContent, 10)), SHOT);
  check(
    'the demo opens with its shots numbered along the camera lane, the camera at Home, Follow on, the show saved',
    home.shots.length === 12 && numbers.every((n, i) => n === i + 1) && home.follow && home.saved
      && !near(home.position, home.shots[0].view.position, 1),
    { numbers, position: home.position, saved: home.saved },
  );

  // The view at the playhead: held, half way through a move, either side of a cut
  await seek(8);
  const held = await state();
  await seek(7);
  const moving = await state();
  await seek(23.99);
  const beforeCut = await state();
  await seek(24);
  const cut = await state();
  const [first, second,, fourth] = home.shots.map((s) => s.view.position);
  check(
    'moving the playhead shows a shot\'s view, a move between two shots, and a cut where they touch; the show stays saved',
    near(held.position, second) && !near(moving.position, first, 1)
      && !near(moving.position, second, 1)
      && moving.position[0] > 0.5 && moving.position[0] < 9
      && near(cut.position, fourth) && !near(beforeCut.position, fourth, 5) && cut.saved,
    {
      held: held.position,
      moving: moving.position,
      beforeCut: beforeCut.position,
      cut: cut.position,
    },
  );

  // Playing follows; the camera taken by hand stops following, the timeline plays on
  await seek(4);
  await hit('.transport_button', 0);
  await wait(4500);
  const played = await state();
  const stage = await boxOf('#visualizer');
  await drag(stage, 80);
  const taken = await state();
  await wait(500);
  const still = await state();
  await hit('.transport_button', 2);
  check(
    'the camera follows while it plays; an orbit turns Follow off, keeps the view and lets the timeline play on',
    played.playing && played.follow && !near(played.position, first, 0.5) && !taken.follow
      && taken.playing && near(taken.position, still.position, 0.02),
    {
      played: played.position, taken: taken.position, still: still.position, follow: taken.follow,
    },
  );

  // Aim, move the playhead, +: the shot under the playhead is cut there, one step
  await seek(11);
  const aimed = await state();
  const before = await history();
  await hit(FOLLOW, 1);
  const added = await state();
  const addStep = await history();
  const fresh = added.shots[2];
  check(
    '+ adds the view on screen at the playhead, cutting the shot there; the camera doesn\'t move, Follow comes back, one undo step',
    near(aimed.position, still.position, 0.02)
      && near(added.position, aimed.position, 0.02)
      && added.shots.length === 13 && added.shots[1].length === 3 && fresh.start === 11
      && fresh.length === 3 && near(fresh.view.position, aimed.position, 0.02) && added.follow
      && addStep.steps === before.steps + 1 && addStep.label === 'Add Shot',
    { aimed: aimed.position, fresh, addStep },
  );
  await undoAll();
  const back = await state();
  check('undoing it puts the cut shot back and the show back to saved', back.shots.length === 12
    && back.shots[1].length === 6 && back.saved, back.shots.slice(1, 3));

  // Gestures and keys of clips, one step each
  await hit(SHOT, 1);
  const { path: numbered } = await state();
  const gestures = [];
  const gesture = async (name, run) => {
    const was = await history();
    await run();
    const now = await history();
    const { shots } = await state();
    gestures.push({
      name, steps: now.steps - was.steps, label: now.label, shots,
    });
  };
  const bar = (await boxOf(SHOT, 1)).w / 6;
  await gesture('Move Shot', async () => drag(await boxOf(SHOT, 1), bar));
  await gesture('Resize Shot', async () => drag(await boxOf(`${SHOT} .arrangement_clip_edge:not(.start)`, 1), -bar));
  await gesture('Trim Shot', async () => drag(await boxOf(`${SHOT} .arrangement_clip_edge.start`, 1), bar));
  await gesture('Nudge Shot', async () => { await page.keyboard.press('ArrowRight'); await wait(250); });
  await gesture('Duplicate Shot', async () => {
    await page.keyboard.down(MOD_KEY);
    await page.keyboard.press('KeyD');
    await page.keyboard.up(MOD_KEY);
    await wait(250);
  });
  await gesture('Delete Shot', async () => { await page.keyboard.press('Delete'); await wait(250); });
  const [moved, resized, trimmed, nudged] = gestures.map((g) => g.shots[1]);
  check(
    'a shot moves, trims at both edges (its view kept), nudges, duplicates and deletes as a clip, one named undo step each',
    moved.start === 9 && moved.length === 6 && resized.length === 5 && trimmed.start === 10
      && trimmed.length === 4 && near(trimmed.view.position, second) && nudged.start === 10.25
      && gestures.every((g) => g.steps === 1 && g.label === g.name),
    {
      moved,
      resized,
      trimmed,
      nudged,
      steps: gestures.map((g) => `${g.name}: ${g.steps} "${g.label}"`),
    },
  );
  await undoAll();

  // The panel: the eye shows the shot, a typed X moves both, the view on screen taken back
  await hit(SHOT, 1);
  await hit('.timeline_shot .widget_header_actions .uikit_button', 1);
  await wait(700);
  const seen = await state();
  const [x] = await page.$$('.timeline_shot_view input');
  await x.click({ clickCount: 3 });
  await page.keyboard.type('4');
  await page.keyboard.press('Enter');
  await wait(300);
  const typed = await state();
  const typedStep = await history();
  await drag(stage, 60);
  const orbited = await state();
  await hit('.timeline_shot .widget_header_actions .uikit_button', 0);
  const set = await state();
  const setStep = await history();
  check(
    'the eye shows the shot (Follow off), a typed X moves the shot and the 3D view, Set from view takes the view on screen; one undo step each',
    near(seen.position, second) && !seen.follow && typed.shots[1].view.position[0] === 4
      && near(typed.position, [4, second[1], second[2]]) && typedStep.label === 'Shot View'
      && near(set.shots[1].view.position, orbited.position, 0.02) && set.follow
      && setStep.steps === typedStep.steps + 1 && setStep.label === 'Set Shot View',
    {
      seen: seen.position, typed: typed.position, orbited: orbited.position, typedStep, setStep,
    },
  );
  await hit('.transport_button', 0);
  await wait(400);
  const { path: hidden } = await state();
  await hit('.transport_button', 2);
  check('the camera\'s path shows every shot\'s number while one is selected, and goes away while it plays', numbered === 12 && hidden === 0, { numbered, hidden });

  // Saved and reopened; a show from before the camera lane
  const saved = await state();
  await page.evaluate(() => window.__check.show.persistLocally());
  await restart(page);
  const reopened = await state();
  await open(true);
  const older = await state();
  check(
    'saved and reopened, the shots are the same; a show without any opens with an empty lane; both saved',
    same(reopened.shots, saved.shots) && reopened.saved && older.shots.length === 0 && older.saved,
    { reopened: reopened.shots.length, saved: reopened.saved, older: older.shots.length },
  );

  const errors = await page.evaluate(() => window.__check.errors);
  const errorPopup = (await probe(page, 'popups')).some((t) => /error/i.test(t));
  check('no error raised or reported', !errors.length && !errorPopup, { errors });
  await page.evaluate(() => {
    document.querySelector('#app').__vue_app__.config.globalProperties.$view.setMode('program');
  });
};

/**
 * Tempo (models/DMX/live.model.js, the timeline's tempo lane) on the real demo show: a tempo change
 * never makes a playing chase, effect or fade jump; the tempo lane jumps on its beat, glides along
 * a ramp, follows a seek and gives the show its BPM back on Stop, locking the BPM field, Tap and
 * the BPM target meanwhile; its timecode counts through ramps; each point gesture is one undo step
 */
SCENARIOS.tempo = async (page) => {
  await page.evaluate(async () => {
    localStorage.setItem('asls.app.mode', 'timeline');
    const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
    await window.__saved.write(await res.text());
  });
  await restart(page);
  await probe(page, 'resetLongTasks');
  const HISTORY = '/src/models/DMX/history.js';
  const TARGETS = '/src/models/DMX/targets.js';

  // A chase, a wave and a fade playing at 120 BPM, then the tempo halved by hand
  const playing = () => page.evaluate(() => {
    const { show } = window.__check;
    const g = (n) => show.groupPool.groups.find((x) => x.name === n);
    const chase = g('Floor').chasePool.chases[0];
    return {
      at: performance.now(),
      chase: chase.elapsed / chase.barLength,
      wave: g('Ring').cuePool.cues.find((c) => c.name === 'Orbit').progress,
      fade: g('Washes').cuePool.cues.find((c) => c.name === 'Low').progress,
    };
  });
  await page.evaluate(() => {
    const { show } = window.__check;
    show.bpm = 120;
    const g = (n) => show.groupPool.groups.find((x) => x.name === n);
    g('Washes').cuePool.cues.find((c) => c.name === 'Low').cue(true);
    g('Ring').cuePool.cues.find((c) => c.name === 'Orbit').cue(true);
    g('Floor').chasePool.chases[0].cue(true);
  });
  await wait(2500);
  const before = await playing();
  await page.evaluate(() => { window.__check.show.bpm = 60; });
  await wait(150);
  const right = await playing();
  await wait(1000);
  const later = await playing();
  const rate = (later.chase - right.chase) / ((later.at - right.at) / 1000);
  // From where it was, forward by no more than the time waited allows at 120 BPM (half a bar
  // a second): a jump (the old clock) sent each back to half where it was
  const most = (0.5 * (right.at - before.at)) / 1000 + 0.02;
  const goesOn = (k) => right[k] >= before[k] - 1e-6 && right[k] - before[k] <= most;
  check(
    'a BPM change while a chase, a wave and a fade play carries each on from where it was (no jump), the chase then at the new tempo',
    goesOn('chase') && goesOn('wave') && goesOn('fade') && Math.abs(rate - 0.25) < 0.04,
    { before, right, rate: rate.toFixed(3) },
  );
  await page.evaluate(() => {
    const { show } = window.__check;
    show.groupPool.groups.forEach((g) => {
      g.chasePool.chases.forEach((c) => { if (c.state) c.cue(false); });
      g.cuePool.cues.forEach((c) => { if (c.state) c.cue(false); });
    });
    show.bpm = 120;
  });

  // The tempo lane while the timeline plays
  const tempo = () => page.evaluate(() => {
    const { show } = window.__check;
    const input = document.querySelector('.bpm_container input');
    return {
      position: show.timeline.position,
      bpm: show.bpm,
      locked: show.tempoLocked,
      field: Number(input.value),
      fieldLocked: input.readOnly || input.disabled,
      tap: document.querySelector('.tap_container').classList.contains('toolbar_block_disabled'),
    };
  });
  // Points set as one step of their own, so a gesture after it counts only its own
  const setPoints = (points) => page.evaluate(async (list, file) => {
    const H = (await window.__check.module(file)).default;
    const tl = window.__check.show.timeline;
    tl.stop();
    H.step('Set Tempo Points', () => {
      [...tl.tempos].forEach((t) => tl.deleteTempo(t));
      list.forEach((p) => tl.addTempo(p));
    });
  }, points, HISTORY);
  const playFrom = (position) => page.evaluate((at) => {
    const { timeline } = window.__check.show;
    timeline.seek(at);
    timeline.play();
  }, position);
  // A jump at bar 17: 128 held, then 140
  await setPoints([{ at: 0, bpm: 128 }, { at: 16, bpm: 128 }, { at: 16, bpm: 140 }]);
  await playFrom(15.5);
  await wait(300);
  const held = await tempo();
  await page.waitForFunction(() => window.__check.show.timeline.position > 16.2, { timeout: 8000 });
  await wait(200);
  const jumped = await tempo();
  // Locked: the field, Tap and the BPM target do nothing
  const tried = await page.evaluate(async (targetsPath) => {
    const { show } = window.__check;
    const Targets = (await window.__check.module(targetsPath)).default;
    show.bpm = 77;
    show.tapTempo();
    Targets.set(show, 'lighting.bpm', 60);
    return show.bpm;
  }, TARGETS);
  const savedBpm = await page.evaluate(() => JSON.parse(window.__check.show.genShowFile()).bpm);
  await page.evaluate(() => window.__check.show.timeline.seek(3));
  await wait(200);
  const sought = await tempo();
  check(
    'the tempo lane holds 128 BPM, then jumps to 140 on bar 17; a seek back reads 128 at once',
    Math.abs(held.bpm - 128) < 1e-6 && Math.abs(jumped.bpm - 140) < 1e-6
      && Math.abs(sought.bpm - 128) < 1e-6,
    { held: held.bpm, jumped: jumped.bpm, sought: sought.bpm },
  );
  check(
    'while it plays the BPM field shows the lane\'s tempo, locked, Tap greyed; typing, Tap and the BPM target change nothing; a save keeps the show\'s own 120',
    jumped.field === 140 && jumped.fieldLocked && jumped.tap && jumped.locked
      && Math.abs(tried - 140) < 1e-6 && savedBpm === 120,
    { jumped, tried, savedBpm },
  );
  // A ramp: 120 at bar 1 to 140 at bar 5 reads 130 at bar 3
  await setPoints([{ at: 0, bpm: 120 }, { at: 4, bpm: 140 }]);
  await playFrom(1.5);
  await page.waitForFunction(() => window.__check.show.timeline.position >= 2, { timeout: 8000 });
  const ramp = await tempo();
  const expected = 120 + (20 * ramp.position) / 4;
  await page.evaluate(() => window.__check.show.timeline.stop());
  await wait(300);
  const stopped = await tempo();
  check(
    'along a ramp the tempo glides (about 130 BPM at bar 3 of a 120 to 140 ramp over bars 1 to 5); Stop gives back the show\'s 120 and unlocks the field',
    Math.abs(ramp.bpm - expected) < 1.5 && Math.abs(ramp.bpm - 130) < 3
      && stopped.bpm === 120 && !stopped.locked && !stopped.fieldLocked && !stopped.tap,
    { ramp, expected: expected.toFixed(1), stopped },
  );
  // The timecode counts through a ramp: 120 to 240 over bars 1 to 5 is 4 × 2 s × ln 2
  await setPoints([{ at: 0, bpm: 120 }, { at: 4, bpm: 240 }]);
  await page.evaluate(() => {
    window.__check.show.timeline.seek(4);
    document.querySelector('#app').__vue_app__.config.globalProperties.$liveTicker.bump();
  });
  await wait(300);
  const corner = await page.evaluate(() => document.querySelector('.timeline_position').textContent.replace(/\s+/g, ' ').trim());
  check('the ruler\'s corner counts the time through a ramp (5.1.1, 00:00:05:16)', /5\.1\.1\s*00:00:05:16/.test(corner), corner);

  // Point gestures: one undo step each
  await setPoints([{ at: 0, bpm: 120 }, { at: 8, bpm: 140 }]);
  await page.evaluate(() => { document.querySelector('.arrangement .uikit_timeline').scrollLeft = 0; });
  await wait(300);
  const history = () => page.evaluate(async (file) => {
    const H = (await window.__check.module(file)).default;
    const { timeline } = window.__check.show;
    return {
      steps: H.undoStack.length,
      label: H.undoStack[H.undoStack.length - 1]?.label || null,
      points: timeline.tempos.map((t) => `${t.at}:${t.bpm}`).join(' '),
      error: [...document.querySelectorAll('.uikit_popup, .popup')]
        .filter((e) => e.offsetParent && /Error Has/.test(e.textContent)).length,
    };
  }, HISTORY);
  const dot = (i) => page.evaluate((k) => {
    const r = document.querySelectorAll('.arrangement .timeline_tempo_dot')[k].getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, i);
  const gestures = [];
  const gesture = async (name, run) => {
    const was = await history();
    await page.evaluate((l) => window.__check.step(l), name);
    await run();
    await wait(400);
    const now = await history();
    await page.evaluate(async (file) => {
      (await window.__check.module(file)).default.undo();
    }, HISTORY);
    await wait(200);
    const undone = await history();
    gestures.push({
      name,
      ok: now.steps === was.steps + 1 && now.label === name && undone.points === was.points
        && !now.error,
      detail: `${was.points} => ${now.points} [${now.label}] undo => ${undone.points}`,
    });
  };
  const lane = await page.evaluate(() => {
    const r = document.querySelector('.arrangement svg.timeline_tempo_svg').getBoundingClientRect();
    return { x: r.x + 60, y: r.y + r.height / 2 };
  });
  await gesture('Add Tempo Point', async () => {
    await page.mouse.click(lane.x, lane.y, { clickCount: 2 });
  });
  await gesture('Move Tempo Point', async () => {
    const d = await dot(1);
    await page.mouse.move(d.x, d.y);
    await page.mouse.down();
    for (let i = 1; i <= 6; i += 1) {
      await page.mouse.move(d.x + i * 8, d.y + i * 2);
      await wait(30);
    }
    await page.mouse.up();
  });
  await gesture('Delete Tempo Point', async () => {
    const d = await dot(1);
    await page.mouse.click(d.x, d.y, { button: 'right' });
  });
  check(
    'a double-click on the tempo lane adds a point, a drag moves one, a right-click deletes one: one named undo step each, undone exactly, no error',
    gestures.every((g) => g.ok),
    gestures.map((g) => `${g.ok ? 'ok' : 'FAIL'} ${g.detail}`),
  );

  const blocks = await page.evaluate((limit) => window.__check.blocks(limit), MAX_BLOCK_MS);
  check(`no tempo gesture blocks the main thread over ${MAX_BLOCK_MS} ms`, !blocks.length, blocks.join('; ') || 'none');
  await page.evaluate(() => {
    document.querySelector('#app').__vue_app__.config.globalProperties.$view.setMode('program');
  });
};

/**
 * Control targets (models/DMX/targets.js): every playback control listed once, addresses that last
 * (renames, reloads, a chase dragged to another row), and driving a target does what its button
 * does
 */
SCENARIOS.targets = async (page) => {
  // The demo as an older show: no permanent ids, no console
  await page.evaluate(async () => {
    localStorage.removeItem('asls.app.mode');
    const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
    const data = await res.json();
    delete data.console;
    data.groups.forEach((g) => [...(g.cues || []), ...(g.chases || [])].forEach((i) => {
      // eslint-disable-next-line no-param-reassign
      delete i.uid;
    }));
    await window.__saved.write(JSON.stringify(data));
  });
  await restart(page);
  const TARGETS = '/src/models/DMX/targets.js';
  const HISTORY = '/src/models/DMX/history.js';
  // An older show (no permanent ids saved): ids given on load, the show still saved
  const opened = await page.evaluate(async () => {
    const { show } = window.__check;
    show.refreshSaveState();
    const items = show.groupPool.groups.flatMap((g) => [...g.cuePool.cues, ...g.chasePool.chases]);
    const uids = items.map((i) => i.uid);
    return {
      saved: show.saveState,
      all: uids.every((u) => typeof u === 'string' && u.length === 8),
      unique: new Set(uids).size === uids.length,
      savedIds: JSON.parse(await window.__saved.read()).groups
        .some((g) => (g.cues || []).some((c) => c.uid)),
    };
  });
  check(
    'an older show opens saved, every cue and chase with its own permanent id (not yet in the file)',
    opened.saved && opened.all && opened.unique && !opened.savedIds,
    opened,
  );
  // Every target once
  const listed = await page.evaluate(async (targetsPath) => {
    const Targets = (await window.__check.module(targetsPath)).default;
    const { show } = window.__check;
    const targets = Targets.list(show);
    const { groups } = show.groupPool;
    const cues = groups.reduce((n, g) => n + g.cuePool.cues.length, 0);
    const chases = groups.reduce((n, g) => n + g.chasePool.chases.length, 0);
    const rows = new Set(groups.flatMap((g) => g.chasePool.chases.map((c) => c.id))).size;
    return {
      count: targets.length,
      // The show's own: grand master, DBO, Release all, Play/Pause, Tap, BPM, the Fade master,
      // Snap, GO, Back and the Timeline
      expected: cues + chases + groups.length * 4 + rows + 11,
      unique: new Set(targets.map((t) => t.address)).size === targets.length,
      kinds: [...new Set(targets.map((t) => t.kind))].sort(),
      sample: targets.filter((t, i) => i < 2 || /master|play|tap|bpm/.test(t.address))
        .map((t) => `${t.address} ${t.name}`),
      everyResolves: targets.every((t) => Targets.resolve(show, t.address)?.name === t.name),
    };
  }, TARGETS);
  check(
    'every cue, chase, section, GO and Back, group knob, Isolate, Blackout and Release, the grand master, DBO, Release all, Play/Pause, Tap, BPM, the Fade master, Snap and the Timeline are targets once each',
    listed.count === listed.expected && listed.unique && listed.everyResolves
      && same(listed.kinds, ['level', 'toggle', 'trigger']),
    listed,
  );
  // Addresses last: save, reload, rename, a chase dragged to another row
  await page.evaluate(() => window.__check.show.persistLocally());
  const before = await page.evaluate(async (targetsPath) => {
    const Targets = (await window.__check.module(targetsPath)).default;
    return Targets.list(window.__check.show).map((t) => t.address);
  }, TARGETS);
  await restart(page);
  const lasting = await page.evaluate(async (targetsPath, addresses) => {
    const Targets = (await window.__check.module(targetsPath)).default;
    const { show } = window.__check;
    const after = Targets.list(show).map((t) => t.address);
    const group = show.groupPool.groups
      .find((g) => g.cuePool.cues.length && g.chasePool.chases.length);
    const [cue] = group.cuePool.cues;
    const cueAddress = `lighting.cue.${cue.uid}`;
    cue.name = 'Renamed';
    const renamed = Targets.resolve(show, cueAddress)?.name;
    // Drag a chase to a free row, as the group pool does (its id is its row)
    const [chase] = group.chasePool.chases;
    const chaseAddress = `lighting.chase.${chase.uid}`;
    const taken = new Set(group.chasePool.chases.map((c) => c.id));
    let free = 0;
    while (taken.has(free)) free += 1;
    const fromRow = chase.id;
    chase.id = free;
    const moved = Targets.resolve(show, chaseAddress)?.name;
    chase.id = fromRow;
    return {
      same: after.length === addresses.length && after.every((a) => addresses.includes(a)),
      renamed,
      groupName: group.name,
      moved,
      chaseName: chase.name,
    };
  }, TARGETS, before);
  check(
    'addresses are the same after a save and reload; a renamed cue keeps its address with its new name',
    lasting.same && lasting.renamed === `Renamed · ${lasting.groupName}`,
    lasting,
  );
  check(
    'a chase dragged to another row keeps its address',
    lasting.moved === `${lasting.chaseName} · ${lasting.groupName}`,
    lasting,
  );
  // A deleted cue: its address resolves to nothing, a new cue doesn't take it, Undo brings it back
  const deleted = await page.evaluate(async (targetsPath, historyPath) => {
    const Targets = (await window.__check.module(targetsPath)).default;
    const History = (await window.__check.module(historyPath)).default;
    const { show } = window.__check;
    const group = show.groupPool.groups.find((g) => g.cuePool.cues.length > 1);
    const cue = group.cuePool.cues[group.cuePool.cues.length - 1];
    const address = `lighting.cue.${cue.uid}`;
    History.step('Delete Cue', () => group.deleteCue(cue));
    const gone = Targets.resolve(show, address);
    History.step('Add Cue', () => group.addCue({
      name: 'Fresh',
      type: 0,
      family: cue.family,
      relative: 0,
      fixtures: group.fixturePool.fixtures,
      color: group.color,
    }));
    const fresh = group.cuePool.cues[group.cuePool.cues.length - 1];
    const takenOver = Targets.resolve(show, address);
    History.undo();
    History.undo();
    const back = Targets.resolve(show, address);
    return {
      gone,
      takenOver,
      freshUid: fresh.uid !== cue.uid,
      back: back?.address === address,
    };
  }, TARGETS, HISTORY);
  check(
    'a deleted cue\'s address resolves to nothing, a cue added next gets another, and Undo brings the cue back at its address',
    deleted.gone === null && deleted.takenOver === null && deleted.freshUid && deleted.back,
    deleted,
  );
  // Driving: fresh demo, the show playing
  await page.evaluate(async () => {
    const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
    await window.__saved.write(await res.text());
  });
  await restart(page);
  const driven = await page.evaluate(async (targetsPath, historyPath) => {
    const Targets = (await window.__check.module(targetsPath)).default;
    const History = (await window.__check.module(historyPath)).default;
    const { show } = window.__check;
    const { $liveTicker } = document.querySelector('#app').__vue_app__.config.globalProperties;
    const steps = History.undoStack.length;
    show.state = 1;
    const out = {};
    const group = show.groupPool.groups.find((g) => g.chasePool.chases.length
      && g.cuePool.cues.some((c) => c.triggerStyle === 0));
    const cue = group.cuePool.cues.find((c) => c.triggerStyle === 0);
    const cueAt = `lighting.cue.${cue.uid}`;
    const { frame } = $liveTicker;
    Targets.press(show, cueAt);
    out.cuePlays = cue.animationId != null && Targets.read(show, cueAt).active;
    out.bumped = $liveTicker.frame > frame;
    Targets.press(show, cueAt);
    out.cueStops = !cue.state && !Targets.read(show, cueAt).active;
    // A Temporary cue plays while pressed
    const flash = group.cuePool.cues.find((c) => c.triggerStyle === 1) || cue;
    const flashStyle = flash.triggerStyle;
    flash.triggerStyle = 1;
    const flashAt = `lighting.cue.${flash.uid}`;
    Targets.press(show, flashAt);
    out.flashOn = flash.animationId != null;
    Targets.release(show, flashAt);
    out.flashOff = !flash.state;
    flash.triggerStyle = flashStyle;
    // A chase, as its cell
    const [chase] = group.chasePool.chases;
    const chaseAt = `lighting.chase.${chase.uid}`;
    Targets.press(show, chaseAt);
    out.chasePlays = !!chase.state && Targets.read(show, chaseAt).active;
    Targets.press(show, chaseAt);
    out.chaseStops = !chase.state;
    // A Master row, as its button
    const row = chase.id;
    Targets.press(show, `lighting.master.row.${row}`);
    out.rowPlays = show.master.playingRow === row
      && Targets.read(show, `lighting.master.row.${row}`).active;
    Targets.press(show, `lighting.master.row.${row}`);
    out.rowStops = show.master.playingRow === -1;
    // The masters: never saved, never undone
    const g = `lighting.group.${group.id}`;
    Targets.set(show, `${g}.level`, 128);
    out.knob = group.master === 128 && Targets.read(show, `${g}.level`).value === 128;
    Targets.set(show, `${g}.level`, 999);
    out.knobClamped = group.master === 255;
    Targets.press(show, `${g}.isolate`);
    out.isolate = group.solo === true && Targets.read(show, `${g}.isolate`).active;
    Targets.press(show, `${g}.isolate`);
    Targets.press(show, `${g}.blackout`);
    out.blackout = group.disabled === true;
    Targets.press(show, `${g}.blackout`);
    Targets.set(show, 'lighting.master.level', 64);
    out.grand = show.master.level === 64;
    Targets.set(show, 'lighting.master.level', 255);
    Targets.press(show, 'lighting.master.blackout');
    out.dbo = show.master.blackout === true && Targets.read(show, 'lighting.master.blackout').active;
    Targets.press(show, 'lighting.master.blackout');
    Targets.press(show, 'lighting.play');
    out.paused = show.state === 2 && !Targets.read(show, 'lighting.play').active;
    Targets.press(show, 'lighting.play');
    out.playing = show.state === 1;
    show.refreshSaveState();
    out.saved = show.saveState;
    out.noUndo = History.undoStack.length === steps;
    // BPM as its field: saved with the show, so it marks it unsaved
    const { bpm } = show;
    Targets.set(show, 'lighting.bpm', 140);
    out.bpm = show.bpm === 140 && Targets.read(show, 'lighting.bpm').value === 140;
    Targets.set(show, 'lighting.bpm', 5);
    out.bpmClamped = show.bpm === 20;
    // Tap does what TAP TEMPO does: the show's tap
    const { tapTempo } = show;
    let taps = 0;
    show.tapTempo = function tap() { taps += 1; return tapTempo.call(this); };
    out.tap = Targets.press(show, 'lighting.tap');
    delete show.tapTempo;
    out.tapped = taps === 1;
    show.bpm = bpm;
    // Not drivable: a level pressed, a trigger set, an unknown address
    out.refused = !Targets.press(show, `${g}.level`) && !Targets.set(show, cueAt, 1)
      && !Targets.press(show, 'lighting.cue.nothing') && Targets.read(show, 'nonsense') === null;
    return out;
  }, TARGETS, HISTORY);
  check(
    'pressing a cue plays it as its play button does, the app refreshes at once, and pressing again stops it',
    driven.cuePlays && driven.bumped && driven.cueStops,
    driven,
  );
  check('a Temporary cue plays while pressed and stops at the release', driven.flashOn && driven.flashOff, driven);
  check(
    'a chase and a Master row start and stop as their buttons do',
    driven.chasePlays && driven.chaseStops && driven.rowPlays && driven.rowStops,
    driven,
  );
  check(
    'knobs (clamped), Isolate, Blackout, the grand master, DBO and Play/Pause act as their controls, the show stays saved, no undo step',
    driven.knob && driven.knobClamped && driven.isolate && driven.blackout && driven.grand
      && driven.dbo && driven.paused && driven.playing && driven.saved && driven.noUndo,
    driven,
  );
  check(
    'BPM is set and clamped to 20-300, Tap taps the tempo; levels can\'t be pressed, triggers can\'t be set, unknown addresses do nothing',
    driven.bpm && driven.bpmClamped && driven.tap && driven.tapped && driven.refused,
    driven,
  );
  // A chase started from its cell reads as playing
  const fromCell = await page.evaluate(async (targetsPath) => {
    const Targets = (await window.__check.module(targetsPath)).default;
    const { show } = window.__check;
    const group = show.groupPool.groups.find((g) => g.chasePool.chases.length);
    const [chase] = group.chasePool.chases;
    group.toggleChase(chase);
    const { active } = Targets.read(show, `lighting.chase.${chase.uid}`);
    group.toggleChase(chase);
    return active;
  }, TARGETS);
  check('a chase started from its cell reads as playing', fromCell, fromCell);
  // A cue's target is its hand play: a chase playing its items doesn't light it, a press plays it
  // by hand and a second press stops that play while the chase plays on
  const hand = await page.evaluate(async (targetsPath) => {
    const Targets = (await window.__check.module(targetsPath)).default;
    const { show } = window.__check;
    show.state = 1;
    const group = show.groupPool.groups.find((g) => g.chasePool.chases.some((c) => c.cues
      .some((p) => p.items.length && p.cue.triggerStyle === 0)));
    const chase = group.chasePool.chases.find((c) => c.cues
      .some((p) => p.items.length && p.cue.triggerStyle === 0));
    const { cue } = chase.cues.find((p) => p.items.length && p.cue.triggerStyle === 0);
    const at = `lighting.cue.${cue.uid}`;
    group.toggleChase(chase);
    await new Promise((r) => { setTimeout(r, 2500); });
    const out = {
      itemPlays: cue.chaseActive || cue.holdsItem,
      unlit: !Targets.read(show, at).active,
    };
    Targets.press(show, at);
    out.pressed = !!cue.state && Targets.read(show, at).active;
    Targets.press(show, at);
    out.stopped = !cue.state && !Targets.read(show, at).active && !!chase.state;
    group.toggleChase(chase);
    return out;
  }, TARGETS);
  check(
    'a cue a chase plays reads off; a press plays it by hand and a second press stops that play, the chase playing on',
    hand.itemPlays && hand.unlit && hand.pressed && hand.stopped,
    hand,
  );
};

/**
 * Live timing (models/DMX/timing.js): the Fade master times cues toggled by hand, read when a play
 * starts and when it is let go; Snap holds it at 0; hits held down and chase items keep their own
 * fades; never saved
 */
SCENARIOS.timing = async (page) => {
  await page.evaluate(async () => {
    localStorage.setItem('asls.app.mode', 'program');
    const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
    await window.__saved.write(await res.text());
  });
  await restart(page);
  const TARGETS = '/src/models/DMX/targets.js';
  const TIMING = '/src/models/DMX/timing.js';
  const LIVE = '/src/models/DMX/live.model.js';
  const out = await page.evaluate(async (targetsPath, timingPath, livePath) => {
    const Targets = (await window.__check.module(targetsPath)).default;
    const Timing = (await window.__check.module(timingPath)).default;
    const Live = (await window.__check.module(livePath)).default;
    const { show } = window.__check;
    const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });
    const near = (a, b) => Math.abs(a - b) < 1;
    show.state = 1;
    const bar = Live.barDuration;
    const r = { bar };
    const group = show.groupPool.groups.find((g) => g.chasePool.chases.length
      && g.cuePool.cues.filter((c) => c.triggerStyle === 0 && c.type === 0).length > 1);
    const [blue, red] = group.cuePool.cues.filter((c) => c.triggerStyle === 0 && c.type === 0);
    const at = (c) => `lighting.cue.${c.uid}`;
    const saved = { blueIn: blue.fadeIn.duration, blueOut: blue.fadeOut.duration };
    blue.fadeIn.duration = 2;
    blue.fadeOut.duration = 2;
    show.refreshSaveState();
    // Faster than programmed: ½ bar, along the cue's curve, really over ½ bar
    Targets.set(show, 'lighting.fade', 3.4);
    r.step = Timing.step === 3 && Targets.read(show, 'lighting.fade').text === '½ bar';
    // The cue pool's play button keeps the cue's own fades
    blue.trigger();
    r.poolOwn = near(blue.handInMS, 2 * bar);
    blue.stopNow();
    Targets.press(show, at(blue));
    r.halfIn = near(blue.handInMS, bar / 2);
    await pause(bar * 0.5 + 400);
    r.fadedIn = blue.fadeFactor === 1;
    // Timed when let go: the master at 1 bar when stopped
    Targets.set(show, 'lighting.fade', 4);
    Targets.press(show, at(blue));
    r.outAtLetGo = blue.releasing && near(blue.handOutMS, bar);
    blue.stopNow();
    // At Cue: the cue's own 2 bars
    Targets.set(show, 'lighting.fade', 0);
    Targets.press(show, at(blue));
    r.atCue = near(blue.handInMS, 2 * bar);
    blue.stopNow();
    // Moved during a fade: the fade keeps its time, the next play snaps
    Targets.set(show, 'lighting.fade', 6);
    Targets.press(show, at(blue));
    Targets.set(show, 'lighting.fade', 1);
    r.keeps = near(blue.handInMS, 4 * bar);
    Targets.press(show, at(red));
    r.nextSnaps = red.handInMS === 0;
    blue.stopNow();
    red.stopNow();
    // Release: every hand play fades out over the master's time
    Targets.set(show, 'lighting.fade', 4);
    blue.cue(true);
    red.cue(true);
    Targets.press(show, `lighting.group.${group.id}.release`);
    r.release = [blue, red].every((c) => !c.state && c.releasing && near(c.handOutMS, bar));
    blue.stopNow();
    red.stopNow();
    // Snap: 0 while held, the step back after
    Targets.set(show, 'lighting.fade', 5);
    Targets.press(show, 'lighting.fade.snap');
    r.snapRead = Targets.read(show, 'lighting.fade.snap').active;
    Targets.press(show, at(blue));
    r.snapped = blue.handInMS === 0;
    Targets.release(show, 'lighting.fade.snap');
    r.snapBack = Timing.step === 5 && !Timing.snap;
    Targets.press(show, at(red));
    r.afterSnap = near(red.handInMS, 2 * bar);
    blue.stopNow();
    red.stopNow();
    // Hits held down keep the cue's own fades, the master at 2 bars and Snap held: a blinder hit
    // (in at once, out over 1 bar), a Hold key on a 2-bar cue
    const redFades = {
      style: red.triggerStyle, in: red.fadeIn.duration, out: red.fadeOut.duration,
    };
    red.triggerStyle = 1;
    red.fadeIn.duration = 0;
    red.fadeOut.duration = 1;
    Targets.press(show, 'lighting.fade.snap');
    Targets.press(show, at(red));
    r.flashIn = red.handInMS === 0;
    Targets.release(show, at(red));
    r.flashOut = red.releasing && near(red.handOutMS, bar);
    Targets.press(show, at(blue), { held: true });
    r.holdIn = near(blue.handInMS, 2 * bar);
    Targets.release(show, at(blue));
    r.holdOut = blue.releasing && near(blue.handOutMS, 2 * bar);
    Targets.release(show, 'lighting.fade.snap');
    red.stopNow();
    blue.stopNow();
    red.triggerStyle = redFades.style;
    red.fadeIn.duration = redFades.in;
    red.fadeOut.duration = redFades.out;
    // Chase items keep their programmed fades: the master isn't read for items
    const lane = group.chasePool.chases.flatMap((c) => c.cues).find((l) => l.items.length);
    Targets.set(show, 'lighting.fade', 0);
    const own = JSON.stringify(lane.cue.itemFades(bar * 2));
    Targets.set(show, 'lighting.fade', 1);
    Targets.press(show, 'lighting.fade.snap');
    r.items = JSON.stringify(lane.cue.itemFades(bar * 2)) === own;
    Targets.release(show, 'lighting.fade.snap');
    // Never saved: the show stays saved
    blue.fadeIn.duration = saved.blueIn;
    blue.fadeOut.duration = saved.blueOut;
    show.refreshSaveState();
    Targets.set(show, 'lighting.fade', 5);
    show.refreshSaveState();
    r.notSaved = show.saveState;
    await show.persistLocally();
    return r;
  }, TARGETS, TIMING, LIVE);
  check('the Fade master moves by steps and reads its step\'s name', out.step, out);
  check(
    'off Cue, a cue played by hand fades in over the master\'s time (½ bar), along its own curve',
    out.halfIn && out.fadedIn,
    out,
  );
  check('at Cue, a cue keeps its own fades', out.atCue, out);
  check('the cue pool\'s play button keeps the cue\'s own fades whatever the Fade master', out.poolOwn, out);
  check(
    'a fade keeps the time it started with when the master moves; the next play takes the new time',
    out.keeps && out.nextSnaps,
    out,
  );
  check('a stop is timed when it is let go, and Release fades out over the master\'s time', out.outAtLetGo && out.release, out);
  check(
    'Snap holds the master at 0 while pressed, then puts its step back',
    out.snapRead && out.snapped && out.snapBack && out.afterSnap,
    out,
  );
  check(
    'hits held down keep their own fades whatever the master and Snap: a blinder hit comes in at once and decays over 1 bar, a Hold key plays its cue\'s 2 bars',
    out.flashIn && out.flashOut && out.holdIn && out.holdOut,
    out,
  );
  check('chase items keep their programmed fades', out.items, out);
  check('the Fade master doesn\'t mark the show unsaved', out.notSaved, out);
  await restart(page);
  const reopened = await page.evaluate(async (timingPath) => {
    const Timing = (await window.__check.module(timingPath)).default;
    return Timing.step === 0 && !Timing.snap;
  }, TIMING);
  check('the show opens with the Fade master at Cue', reopened, reopened);
};

/**
 * Smooth hand-overs (models/DMX/claims.js `anchor`): every tick of a wash is sampled while looks
 * are stopped mid-fade, pressed again, covered, brought back, held and released; no fading
 * channel may move faster than its fade allows
 */
SCENARIOS.smooth = async (page) => {
  await page.evaluate(async () => {
    localStorage.setItem('asls.app.mode', 'program');
    const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
    await window.__saved.write(await res.text());
  });
  await restart(page);
  const out = await page.evaluate(async () => {
    const Targets = (await window.__check.module('/src/models/DMX/targets.js')).default;
    const Live = (await window.__check.module('/src/models/DMX/live.model.js')).default;
    const { show } = window.__check;
    show.state = 1;
    const bar = Live.barDuration;
    const live = show.groupPool.groups.find((g) => g.name === 'Live');
    const cue = (n) => live.cuePool.cues.find((c) => c.name === n);
    const [red, cold, tungsten, blue] = ['Red Out', 'Cold Out', 'Tungsten Out', 'Blue Out'].map(cue);
    const at = (c) => `lighting.cue.${c.uid}`;
    const wash = live.fixturePool.fixtures.find((f) => f.channels
      .some((c) => /red/i.test(c.type || '')));
    const channels = wash.channels.filter((c) => !c.snap && !/fine/i.test(c.type || ''));
    // A fade of 1 bar along an eased curve moves at most ~2.5 x 255 per bar; 8 DMX of slack for
    // rounding and a skipped tick's share
    const rate = (2.5 * 255) / bar;
    let last = null;
    const worst = { excess: 0 };
    let label = 'start';
    const id = Live.onFrame(() => {
      const now = Live.time;
      const values = channels.map((c) => c.value.DMX);
      if (last) {
        // At least one tick: the engine's clock moves by ticks
        const dt = Math.max(now - last.t, 16.7);
        values.forEach((v, i) => {
          const excess = Math.abs(v - last.values[i]) - (8 + rate * dt);
          if (excess > worst.excess) {
            Object.assign(worst, {
              excess, at: label, channel: channels[i].type, from: last.values[i], to: v, dt,
            });
          }
        });
      }
      last = { t: now, values };
    });
    const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });
    const hit = (c, what, opts) => { label = what; Targets.press(show, at(c), opts); };
    const r = { bar };
    // Stopped mid fade-in, pressed again mid fade-out
    hit(red, 'red on');
    await pause(bar * 0.5);
    hit(red, 'red off mid fade-in');
    await pause(bar * 0.3);
    hit(red, 'red again mid fade-out');
    await pause(bar * 0.4);
    // Covered: a press stops it, a second brings it back on top, fading in from the stage
    hit(cold, 'cold over red');
    await pause(bar * 0.5);
    hit(red, 'covered red pressed: it stops');
    await pause(bar * 0.2);
    r.coveredStops = !red.state;
    hit(red, 'red pressed again: back on top');
    await pause(50);
    r.fadesBack = red.fadeFactor < 0.5 && !!red.state;
    await pause(bar * 0.6);
    // A Hold key on a look already on: it stays on
    hit(red, 'hold on red', { held: true });
    await pause(bar * 0.2);
    label = 'hold let go';
    Targets.release(show, at(red));
    await pause(bar * 0.2);
    r.holdKeeps = !!red.state && !red.releasing;
    // Back and forth, each before the last fade ends
    for (const [c, n] of [[cold, 'cold'], [red, 'red'], [cold, 'cold'], [red, 'red'], [cold, 'cold']]) {
      hit(c, `back and forth ${n}`);
      await pause(bar * 0.15);
    }
    await pause(bar * 0.5);
    // Release mid-fade
    label = 'release mid fade';
    Targets.press(show, `lighting.group.${live.id}.release`);
    await pause(bar * 0.3);
    // Replace looks taking over mid-fade
    const modes = [tungsten.relative, blue.relative];
    tungsten.relative = 0;
    blue.relative = 0;
    hit(tungsten, 'tungsten (replace)');
    await pause(bar * 0.4);
    hit(blue, 'blue over tungsten (replace) mid fade');
    await pause(bar * 0.3);
    hit(tungsten, 'tungsten back mid fade');
    await pause(bar * 1.3);
    [tungsten, blue, red, cold].forEach((c) => { if (c.animationId != null) c.stopNow(); });
    [tungsten.relative, blue.relative] = modes;
    [tungsten, blue].forEach((c) => { if (c.animationId != null) c.stopNow(); });
    // A cue reaching the blinders only leaves the washes as they are (last press per fixture)
    const dim = cue('Dim');
    const swell = cue('Blinder Swell');
    const blitz = cue('Blinder Hit');
    const washDimmer = wash.channels.find((c) => /dimmer/i.test(c.type || ''));
    const blinder = show.groupPool.groups.find((g) => g.name === 'Blinders').fixturePool.fixtures[0]
      .channels.find((c) => /dimmer/i.test(c.type || ''));
    hit(dim, 'dim on the whole group');
    await pause(bar * 2.5);
    const dimLevel = washDimmer.value.DMX;
    let washLow = dimLevel;
    const watch = Live.onFrame(() => { washLow = Math.min(washLow, washDimmer.value.DMX); });
    hit(swell, 'blinder swell (blinders only)');
    await pause(bar * 1.5);
    hit(swell, 'blinder swell let go');
    await pause(bar * 2.5);
    Live.offFrame(watch);
    r.washKeeps = { dimLevel, washLow };
    // A hit held over a swell that is stopped: let go, the blinders fade down to what is left of
    // the swell, not to the swell at full
    hit(swell, 'swell again');
    await pause(bar * 1);
    hit(blitz, 'hit held over the swell', { held: true });
    await pause(bar * 0.4);
    hit(swell, 'swell stopped under the hit');
    await pause(bar * 0.2);
    label = 'hit let go';
    Targets.release(show, at(blitz));
    await pause(bar * 1.3);
    r.hitDown = {
      blinder: blinder.value.DMX, swellState: swell.state, swellFactor: swell.fadeFactor,
    };
    await pause(bar * 2);
    // A quick on and off: the fade-out takes the share of the Fade Out matching where it got to
    let releasedAt = 0;
    let darkAt = 0;
    const timer = Live.onFrame(() => {
      if (releasedAt && !darkAt && swell.animationId == null) darkAt = Live.time;
    });
    hit(swell, 'swell quick on');
    await pause(bar * 0.4);
    hit(swell, 'swell quick off');
    releasedAt = Live.time;
    await pause(swell.fadeOut.duration * bar + 600);
    Live.offFrame(timer);
    r.quick = {
      lasted: darkAt ? darkAt - releasedAt : null, fadeOut: swell.fadeOut.duration * bar,
    };
    Live.offFrame(id);
    [dim, swell, blitz].forEach((c) => { if (c.animationId != null) c.stopNow(); });
    r.worst = worst;
    return r;
  });
  check(
    'no fading channel jumps through stops mid-fade, presses again, covered looks brought back, holds, back-and-forth presses, Release and Replace take-overs',
    out.worst.excess <= 0,
    out.worst,
  );
  check(
    'a covered cue\'s press stops it; pressed again it fades back in on top from the stage',
    out.coveredStops && out.fadesBack,
    out,
  );
  check('a Hold key on a look already on leaves it on at its release', out.holdKeeps, out);
  check(
    'a cue reaching the blinders only leaves the washes at Dim\'s level throughout',
    out.washKeeps.washLow >= out.washKeeps.dimLevel - 2,
    out.washKeeps,
  );
  check(
    'a hit held over a swell that was stopped fades down to what is left of the swell when let go',
    out.hitDown.blinder < 80 && !out.hitDown.swellState,
    out.hitDown,
  );
  check(
    'a swell stopped early fades out in proportion to where it got to',
    out.quick.lasted !== null && out.quick.lasted < out.quick.fadeOut * 0.5,
    out.quick,
  );
};

/**
 * Random busking (models/DMX/claims.js): seeded presses of the demo's scenes from the cue pool and
 * the console, 60 to 760 ms apart, every tick sampled on every fixture: no fading channel moves
 * faster than its fades allow, no value goes invalid, no cue is left inconsistent, and every cue
 * still plays to full afterwards
 */
SCENARIOS.fuzz = async (page) => {
  await page.evaluate(async () => {
    localStorage.setItem('asls.app.mode', 'program');
    const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
    await window.__saved.write(await res.text());
  });
  await restart(page);
  const runs = [];
  for (const seed of [7, 11, 23]) {
    runs.push(await page.evaluate(async (seedIn) => {
      let seedV = seedIn;
      const rnd = () => { seedV = (seedV * 16807) % 2147483647; return (seedV - 1) / 2147483646; };
      const Targets = (await window.__check.module('/src/models/DMX/targets.js')).default;
      const Live = (await window.__check.module('/src/models/DMX/live.model.js')).default;
      const { show } = window.__check;
      show.state = 1;
      const bar = Live.barDuration;
      const { groups } = show.groupPool;
      const cues = groups.flatMap((g) => g.cuePool.cues)
        .filter((c) => c.type === 0 && c.triggerStyle === 0 && c.fadeIn.duration > 0
          && c.fadeOut.duration > 0);
      const fixtures = [...new Set(groups.flatMap((g) => g.fixturePool.fixtures))];
      const channels = fixtures.flatMap((f) => f.channels
        .filter((c) => !c.snap && c.family >= 0 && !c.isFine));
      const shortest = Math.min(...cues
        .map((c) => Math.min(c.fadeIn.duration, c.fadeOut.duration)));
      const rate = (2.5 * 255) / (bar * shortest);
      let last = null;
      let invalid = 0;
      const worst = { excess: 0 };
      let label = '';
      const id = Live.onFrame(() => {
        const now = Live.time;
        const values = channels.map((c) => c.value.DMX);
        values.forEach((v) => { if (!Number.isFinite(v)) invalid += 1; });
        if (last) {
          const dt = Math.max(now - last.t, 16.7);
          values.forEach((v, i) => {
            const excess = Math.abs(v - last.values[i]) - (8 + rate * dt);
            if (excess > worst.excess) {
              Object.assign(worst, {
                excess, at: label, channel: channels[i].type, from: last.values[i], to: v,
              });
            }
          });
        }
        last = { t: now, values };
      });
      const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });
      for (let i = 0; i < 50; i += 1) {
        const c = cues[Math.floor(rnd() * cues.length)];
        const fromPool = rnd() < 0.5;
        label = `${i} ${c.name} ${fromPool ? 'pool' : 'key'}`;
        if (fromPool) c.trigger(); else Targets.press(show, `lighting.cue.${c.uid}`);
        await pause(60 + rnd() * 700);
      }
      Live.offFrame(id);
      const odd = [];
      cues.forEach((c) => {
        if (c.animationId == null && c.claim) odd.push(`${c.name}: a claim, no animation`);
        if (c.state && !(c.claim && c.claim.alive)) odd.push(`${c.name}: playing, no live claim`);
      });
      groups.forEach((g) => g.release());
      await pause(bar * 4.5);
      const replay = [];
      for (const c of cues.filter((x) => x.fadeIn.duration <= 1).slice(0, 4)) {
        c.trigger();
        await pause(c.fadeIn.duration * bar + 500);
        if (!(c.state && c.fadeFactor >= 1)) replay.push(`${c.name} at ${c.fadeFactor}`);
        c.stopNow();
      }
      return {
        seed: seedIn, worst, invalid, odd, replay,
      };
    }, seed));
  }
  runs.forEach((r) => {
    check(
      `seed ${r.seed}: random presses never make a fading channel jump, nothing goes invalid or stuck, and cues still play to full`,
      r.worst.excess <= 0 && !r.invalid && !r.odd.length && !r.replay.length,
      r,
    );
  });
};

/**
 * Who controls the stage (models/DMX/claims.js): the last press wins, a chase's items rank with its
 * press (a loop never takes over from a later press), a covered chase runs underneath and shows
 * again mid-item, Release gives the stage back; targets report what is covered
 */
SCENARIOS.rules = async (page) => {
  await page.evaluate(async () => {
    localStorage.setItem('asls.app.mode', 'program');
    const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
    await window.__saved.write(await res.text());
  });
  await restart(page);
  const out = await page.evaluate(async () => {
    const { show } = window.__check;
    const Targets = (await window.__check.module('/src/models/DMX/targets.js')).default;
    const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });
    const until = async (test, ms = 6000) => {
      const end = performance.now() + ms;
      while (performance.now() < end) {
        if (test()) return true;
        await pause(40);
      }
      return false;
    };
    const ring = show.groupPool.groups[0];
    document.querySelector('#app').__vue_app__.config.globalProperties.$view.openGroup(ring.id);
    if (show.master.playingRow >= 0) show.master.cueRow(show.master.playingRow);
    show.release();
    const cue = (name) => ring.cuePool.cues.find((c) => c.name === name);
    const red = cue('Red');
    const blue = cue('Deep Blue');
    [red, blue].forEach((c) => { c.fadeIn.duration = 0; c.fadeOut.duration = 0; });
    const colour = 1;
    const holds = (c, family = colour) => !!c.heldFamilies[family];
    // A Loop chase of Ring: one Red item over its whole length (1 bar at 60 BPM: 4 s)
    show.bpm = 60;
    show.state = 1;
    const chase = ring.chasePool.chases[0];
    ring.chasePool.chases.forEach((c) => { if (c.state) ring.cueChase(c, false); });
    chase.cues.forEach((lane) => lane.items.slice()
      .forEach((it) => lane.items.splice(lane.items.indexOf(it), 1)));
    chase.cues.find((lane) => lane.cue === red || lane.cue.name === 'Red')
      .addRaw({ tickStart: 0, tickDuration: chase.barSubDiv });
    chase.duration = 1;
    chase.quantize = 0;
    const r = {};
    // 1. An override stays through the loop
    ring.toggleChase(chase);
    r.chaseShows = await until(() => holds(red));
    blue.trigger();
    r.blueTakes = await until(() => holds(blue) && !holds(red));
    const target = Targets.list(show).find((t) => t.address === `lighting.chase.${chase.uid}`);
    const read = Targets.read(show, target.address);
    r.read = { covered: read.covered, by: read.coveredBy };
    r.coveredModels = { chase: chase.covered, red: red.covered, itemAlive: !!red.itemClaim?.alive };
    await pause(300);
    const chip = document.querySelector(`.cue_chip[data-cue="${red.id}"]`);
    r.shown = { chip: !!chip?.classList.contains('covered') };
    const loops = [];
    for (let i = 0; i < 55; i++) {
      await pause(200);
      loops.push(holds(blue) && !holds(red));
    }
    r.throughLoop = loops.every(Boolean);
    // 2. Letting go reveals the chase mid-item
    const at = chase.elapsed;
    blue.trigger();
    r.revealed = await until(() => holds(red), 600);
    r.revealMidItem = chase.elapsed >= at || chase.elapsed < 600;
    // A covered chase's target toggles: a press stops it, a second starts it again as a new press,
    // on top: its item takes Colour back and the Replace cue that covered it turns off
    blue.trigger();
    await until(() => holds(blue) && chase.covered);
    Targets.press(show, target.address);
    const stops = await until(() => !chase.state, 1000);
    Targets.press(show, target.address);
    r.asserted = {
      stops,
      back: await until(() => holds(red) && !blue.state, 2000),
      stillPlays: !!chase.state,
      notCovered: !chase.covered,
    };
    // 3. Release: the hand cue goes, the chase stays
    blue.trigger();
    await until(() => holds(blue));
    const before = JSON.stringify(show.showData);
    const releaseButton = [...document.querySelectorAll('.uikit_cue_container')[0]
      .querySelectorAll('.uikit_button')].find((b) => /release/i.test(b.textContent));
    releaseButton.click();
    r.release = {
      blueOff: await until(() => !blue.state && holds(red)),
      chasePlays: !!chase.state,
      unchanged: JSON.stringify(show.showData) === before,
    };
    blue.trigger();
    await until(() => holds(blue));
    Targets.press(show, 'lighting.release');
    r.releaseAll = await until(() => !blue.state && holds(red) && !!chase.state);
    // 4. A chase pressed after a hand cue takes over, the cue (Replace) turns off
    ring.cueChase(chase, false);
    await until(() => !holds(red));
    blue.trigger();
    await until(() => holds(blue));
    ring.toggleChase(chase);
    r.chaseAfter = await until(() => holds(red) && !blue.state);
    // 5. Pressed, not begun: a cue pressed while the chase waits for its Quantize keeps Colour
    ring.cueChase(chase, false);
    await until(() => !holds(red));
    chase.quantize = 4;
    // Pressed just after a bar starts, so it waits most of a bar (a press just before the bar
    // would leave too short a wait to see)
    const Live = (await window.__check.module('/src/models/DMX/live.model.js')).default;
    await pause(Live.barDuration - (Live.time % Live.barDuration) + 100);
    ring.toggleChase(chase);
    r.waited = !!chase.waiting;
    await pause(300);
    r.waitingCell = !!document.querySelectorAll('.uikit_cue_container')[0]
      ?.querySelectorAll('.uikit_chase:not(.master)')[chase.id]?.classList.contains('waiting');
    blue.trigger();
    await until(() => !chase.waiting, 9000);
    await pause(400);
    r.pressedNotBegun = holds(blue) && !holds(red) && chase.covered;
    ring.cueChase(chase, false);
    if (blue.state) blue.trigger();
    await until(() => !holds(blue) && !holds(red));
    // 6. Chases of a group play together: a Colour chase and an Intensity chase both play; a third
    // chase taking all of the first's families (Colour, Replace) stops it, the second plays on
    const full = cue('Full');
    full.fadeIn.duration = 0;
    full.fadeOut.duration = 0;
    const [, second, third] = ring.chasePool.chases;
    const only = (c, item) => {
      c.cues.forEach((lane) => lane.items.slice()
        .forEach((it) => lane.items.splice(lane.items.indexOf(it), 1)));
      c.cues.find((lane) => lane.cue.name === item)
        .addRaw({ tickStart: 0, tickDuration: c.barSubDiv });
      Object.assign(c, { duration: 1, quantize: 0 });
    };
    only(chase, 'Red');
    only(second, 'Full');
    only(third, 'Deep Blue');
    ring.toggleChase(chase);
    await until(() => holds(red));
    ring.toggleChase(second);
    r.together = await until(() => holds(red) && holds(full, 0) && !!chase.state
      && !!second.state);
    ring.toggleChase(third);
    r.replaced = await until(() => holds(blue) && !chase.state, 2000);
    r.secondPlays = !!second.state && await until(() => holds(full, 0), 600);
    [second, third].forEach((c) => { if (c.state) ring.cueChase(c, false); });
    await pause(300);
    // 7. One cue in two chases, the later one playing it in steps with gaps: each lane plays it
    // apart (no claim churn), the later chase owns Position between its steps (the earlier
    // one's never shows through), and stopping it gives Position back
    const twist = cue('Twist');
    const lane = (c, n) => c.cues.find((l) => l.cue.name === n);
    const [a, b] = [ring.chasePool.chases[3], ring.chasePool.chases[4]];
    [a, b].forEach((c) => c.cues.forEach((l) => l.items.slice()
      .forEach((it) => l.items.splice(l.items.indexOf(it), 1))));
    const step = a.barSubDiv;
    ['Full', 'Cold', 'Twist'].forEach((n) => lane(a, n).addRaw({ tickStart: 0, tickDuration: step }));
    lane(b, 'Twist').addRaw({ tickStart: 0, tickDuration: step / 4 });
    lane(b, 'Twist').addRaw({ tickStart: step / 2, tickDuration: step / 4 });
    [a, b].forEach((c) => Object.assign(c, { duration: 1, quantize: 0 }));
    twist.fadeIn.duration = 0;
    twist.fadeOut.duration = 0;
    ring.toggleChase(a);
    await until(() => !!lane(a, 'Twist').play?.claim?.alive);
    ring.toggleChase(b);
    await pause(300);
    const la = lane(a, 'Twist').play;
    let lastA = la.claim;
    let churn = 0;
    let shown = 0;
    for (let i = 0; i < 60; i++) {
      await pause(40);
      if (la.claim !== lastA) {
        churn += 1;
        lastA = la.claim;
      }
      if (la.claim && la.claim.shown[2] > 0) shown += 1;
    }
    r.shared = {
      bothPlay: !!a.state && !!b.state,
      keeps: holds(full, 0) && holds(cue('Cold')),
      churn,
      shown,
    };
    ring.cueChase(b, false);
    r.shared.back = await until(() => !!la.claim && la.claim.shown[2] > 0, 1000);
    ring.cueChase(a, false);
    return r;
  });
  check('a chase plays its item, and a cue pressed by hand over it takes the family', out.chaseShows && out.blueTakes, out);
  check(
    'the covered chase still runs: its target reads covered, by the cue and its group',
    out.read.covered && out.read.by.some((b) => b.family === 'colour' && b.name === 'Deep Blue' && b.group)
      && out.coveredModels.chase && out.coveredModels.red && out.coveredModels.itemAlive,
    { read: out.read, models: out.coveredModels },
  );
  check('the cue pool stripes the covered item\'s row', out.shown.chip, out.shown);
  check('the chase looping back to its item never takes over from the later press', out.throughLoop, out.throughLoop);
  check('stopping the override shows the chase again at once, mid-item', out.revealed && out.revealMidItem, out);
  check(
    'a covered chase\'s target toggles: a press stops it, a second starts it on top again, its item takes Colour back and the Replace cue over it turns off',
    out.asserted.stops && out.asserted.back && out.asserted.stillPlays && out.asserted.notCovered,
    out.asserted,
  );
  check(
    'Release (the group\'s button) turns off its cues played by hand and gives the stage back to its chase, without changing the show; Release all too',
    out.release.blueOff && out.release.chasePlays && out.release.unchanged && out.releaseAll,
    { release: out.release, all: out.releaseAll },
  );
  check('a chase pressed after a hand cue takes the family over, and the Replace cue turns off', out.chaseAfter, out.chaseAfter);
  check(
    'chases of a group play together; one whose families another chase takes entirely (Replace) stops by itself, the others play on',
    out.together && out.replaced && out.secondPlays,
    { together: out.together, replaced: out.replaced, secondPlays: out.secondPlays },
  );
  check(
    'a cue in two chases plays in each apart; the later chase owns Position between its steps (the earlier never shows through), and gives it back when stopped',
    out.shared.bothPlay && out.shared.keeps && out.shared.churn === 0 && out.shared.shown === 0
      && out.shared.back,
    out.shared,
  );
  check(
    'a chase waiting for its Quantize blinks its cell; a cue pressed meanwhile keeps the family when the chase begins',
    out.waited && out.waitingCell && out.pressedNotBegun,
    { waited: out.waited, cell: out.waitingCell, kept: out.pressedNotBegun },
  );
};

/**
 * Sections (the group pool's master column, models/DMX/sections.model.js): names and colours from
 * their popup, a chase's colour (its own, else its named section's, else its group's), stop or keep
 * on empty cells, GO and Back, moving a section as a list's row, saved with the show
 */
SCENARIOS.sections = async (page) => {
  await page.evaluate(async () => {
    localStorage.setItem('asls.app.mode', 'program');
    const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
    await window.__saved.write(await res.text());
  });
  await restart(page);
  const names = () => page.evaluate(() => [...document.querySelectorAll('.uikit_chase.master .section_name')]
    .slice(0, 10).map((e) => e.textContent.trim()));
  const opened = await page.evaluate(() => {
    const { show } = window.__check;
    show.refreshSaveState();
    if (show.master.playingRow >= 0) show.master.cueRow(show.master.playingRow);
    return {
      saved: show.saveState,
      header: [...document.querySelectorAll('.uikit_cue_container.master h4')][0]?.textContent.trim(),
    };
  });
  check(
    'the demo opens saved, its master column titled Sections with its named sections',
    opened.saved && opened.header === 'Sections'
      && same((await names()).slice(0, 3), ['Intro', 'Verse', 'Build']),
    { ...opened, names: await names() },
  );
  // A chase's colour: its named section's (the demo's chases are on Automatic)
  const colours = await page.evaluate(() => {
    const { show } = window.__check;
    const ring = show.groupPool.groups.find((g) => g.name === 'Ring');
    const cells = [...document.querySelectorAll('.uikit_cue_container')][0]
      .querySelectorAll('.uikit_chase:not(.master)');
    const cell = [...cells].find((e) => e.textContent.includes('Halo'));
    const swatch = document.createElement('div');
    swatch.style.color = show.sections.colorOf(0);
    document.body.appendChild(swatch);
    const want = getComputedStyle(swatch).color;
    swatch.remove();
    return {
      cell: cell ? getComputedStyle(cell).backgroundColor : null,
      want,
      own: ring.chasePool.chases[0].color,
    };
  });
  check(
    'a chase on Automatic shows its named section\'s colour',
    colours.own === null && colours.cell === colours.want,
    colours,
  );
  // A click on a section opens its popup: a new name, OK, one undo step, the show unsaved
  await click(page, '.uikit_chase.master .section_title', /Build/);
  await wait(400);
  await page.evaluate(() => {
    const input = document.querySelector('.popup .uikit_txt_input_textbox');
    input.focus();
    input.select();
  });
  await page.keyboard.type('Rise');
  await popupButton(page, 'ok');
  await page.waitForFunction(() => !document.querySelector('.popup .section_popup'), { timeout: 3000 })
    .catch(() => {});
  const renamed = await page.evaluate(() => {
    const { show } = window.__check;
    show.refreshSaveState();
    return { name: show.sections.nameOf(2), unsaved: !show.saveState };
  });
  await press(page, 'z', [MOD_KEY]);
  await wait(300);
  const undone = await page.evaluate(() => window.__check.show.sections.nameOf(2));
  check(
    'a click on a section opens its popup; a new name applies on OK as one undo step and marks the show unsaved',
    renamed.name === 'Rise' && renamed.unsaved && undone === 'Build',
    { renamed, undone },
  );
  // Stop or keep: a right-click on Floor's empty cell of Intro keeps Floor playing there
  const emptyCell = await page.evaluate(() => {
    const floor = [...document.querySelectorAll('.uikit_cue_container:not(.master)')][1];
    const cell = floor.querySelectorAll('.uikit_cue_container_empty_cue')[0];
    const box = cell.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  });
  await page.mouse.click(emptyCell.x, emptyCell.y, { button: 'right' });
  await wait(300);
  const keep = await page.evaluate(() => {
    const { show } = window.__check;
    const floor = show.groupPool.groups.find((g) => g.name === 'Floor');
    const col = [...document.querySelectorAll('.uikit_cue_container:not(.master)')][1];
    return {
      keeps: show.sections.keeps(0, floor.id),
      dashed: col.querySelectorAll('.uikit_cue_container_empty_cue')[0].classList.contains('kept'),
    };
  });
  await press(page, 'z', [MOD_KEY]);
  await wait(300);
  check(
    'a right-click on an empty cell switches it to keep (a dashed square), one undo step',
    keep.keeps && keep.dashed
      && !(await page.evaluate(() => {
        const { show } = window.__check;
        return show.sections.keeps(0, show.groupPool.groups.find((g) => g.name === 'Floor').id);
      })),
    keep,
  );
  // A kept group plays on: Blinders keep on Bridge (the demo); from Drop, Bridge leaves their
  // chase playing while the other groups hand over
  const handover = await page.evaluate(async () => {
    const { show } = window.__check;
    const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });
    show.state = 1;
    // eslint-disable-next-line no-underscore-dangle, no-param-reassign
    show.groupPool.groups.forEach((g) => g.chasePool.chases.forEach((c) => { c._quantize = 0; }));
    const blinders = show.groupPool.groups.find((g) => g.name === 'Blinders');
    const floor = show.groupPool.groups.find((g) => g.name === 'Floor');
    show.master.cueRow(5);
    await pause(500);
    show.master.go();
    await pause(800);
    const playing = (g) => g.chasePool.chases.filter((c) => c.state).map((c) => c.id);
    return { row: show.master.playingRow, blinders: playing(blinders), floor: playing(floor) };
  });
  check(
    'GO from Drop starts Bridge; Blinders, kept on Bridge, play on while Floor (nothing there) stops',
    handover.row === 6 && same(handover.blinders, [5]) && same(handover.floor, []),
    handover,
  );
  // GO and Back: the next and previous sections holding chases; dimmed past the ends
  await click(page, '.sections_go_button');
  await wait(400);
  const went = await page.evaluate(() => window.__check.show.master.playingRow);
  await click(page, '.sections_back');
  await wait(400);
  const back = await page.evaluate(() => window.__check.show.master.playingRow);
  const ends = await page.evaluate(async () => {
    const { show } = window.__check;
    const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });
    show.master.cueRow(9);
    await pause(400);
    const goDim = document.querySelector('.sections_go_button').classList.contains('disabled');
    show.master.cueRow(0);
    await pause(400);
    const backDim = document.querySelector('.sections_back').classList.contains('disabled');
    show.master.cueRow(0);
    show.state = 2;
    return { goDim, backDim };
  });
  check(
    'GO and Back step through the sections; GO dims on the last, Back on the first',
    went === 7 && back === 6 && ends.goDim && ends.backDim,
    { went, back, ...ends },
  );
  // A section moves as a list's row, by its number's grip: Bridge (6) to 4, the chases with it
  const grip = await page.evaluate(() => {
    const box = document.querySelectorAll('.uikit_chase.master .section_handle')[6].getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, h: box.height };
  });
  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  await page.mouse.move(grip.x, grip.y - grip.h, { steps: 4 });
  await page.mouse.move(grip.x, grip.y - 2 * (grip.h + 1), { steps: 6 });
  await page.mouse.up();
  await wait(400);
  const moved = await page.evaluate(() => {
    const ring = window.__check.show.groupPool.groups.find((g) => g.name === 'Ring');
    return {
      spiral: ring.chasePool.chases.find((c) => c.name === 'Spiral').id,
      prism: ring.chasePool.chases.find((c) => c.name === 'Prism').id,
    };
  });
  const movedNames = (await names()).slice(4, 7);
  await press(page, 'z', [MOD_KEY]);
  await wait(400);
  const restored = (await names()).slice(4, 7);
  check(
    'dragged by its grip, Bridge moves to 4 with its chases, Breakdown and Drop shift down; one undo step puts it back',
    same(movedNames, ['Bridge', 'Breakdown', 'Drop']) && moved.spiral === 4 && moved.prism === 5
      && same(restored, ['Breakdown', 'Drop', 'Bridge']),
    { movedNames, moved, restored },
  );
  // Saved with the show; targets named by their sections, GO and Back among them
  const before = await page.evaluate(async () => {
    const { show } = window.__check;
    Object.assign(show.sections.section(8), { name: 'Encore' });
    await show.persistLocally();
    return JSON.stringify(show.sections.showData);
  });
  await restart(page);
  const after = await page.evaluate(async () => {
    const { show } = window.__check;
    const Targets = (await window.__check.module('/src/models/DMX/targets.js')).default;
    const list = Targets.list(show);
    return {
      data: JSON.stringify(show.sections.showData),
      row: list.find((t) => t.address === 'lighting.master.row.8')?.name,
      go: !!list.find((t) => t.address === 'lighting.sections.go'),
      back: !!list.find((t) => t.address === 'lighting.sections.back'),
    };
  });
  check(
    'sections are saved with the show; a row\'s target is named after its section, and GO and Back are targets',
    after.data === before && after.row === 'Encore' && after.go && after.back,
    { row: after.row, go: after.go, back: after.back },
  );
  // An older show (no sections): unnamed, opens saved
  const older = await page.evaluate(async () => {
    const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
    const data = await res.json();
    delete data.sections;
    await window.__saved.write(JSON.stringify(data));
  });
  await restart(page);
  const plain = await page.evaluate(() => {
    const { show } = window.__check;
    show.refreshSaveState();
    return { saved: show.saveState, name: show.sections.nameOf(3) };
  });
  check('a show saved before sections opens saved, its sections unnamed', plain.saved && plain.name === 'Section 3', { older, ...plain });
};

/**
 * The console (Console mode): the demo's pages, widgets driving their targets, and, unlocked,
 * widgets selected, added, moved, resized and deleted (each one undo step); locked, nothing moves.
 * Saved with the show
 */
SCENARIOS.console = async (page) => {
  await page.evaluate(async () => {
    localStorage.setItem('asls.app.mode', 'console');
    localStorage.removeItem('asls.console.locked');
    const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
    await window.__saved.write(await res.text());
  });
  await restart(page);
  const UNIT = 14;
  const opened = await page.evaluate(() => {
    const { show } = window.__check;
    show.refreshSaveState();
    show.state = 1;
    return {
      saved: show.saveState,
      pages: show.console.pages.map((p) => `${p.name}:${p.widgets.length}`),
      tiles: document.querySelectorAll('.console_widget').length,
      tabs: [...document.querySelectorAll('.console_page')].map((t) => t.textContent.trim()),
    };
  });
  check(
    'the demo opens saved in Console with its Main and Sections pages as tabs, Main\'s widgets on the grid',
    opened.saved && same(opened.pages, ['Main:27', 'Sections:6']) && opened.tiles === 27
      && same(opened.tabs, ['Main', 'Sections']),
    opened,
  );
  const tile = (text) => page.evaluate((t) => {
    const el = [...document.querySelectorAll('.console_widget')]
      .find((e) => {
        // Its own label, or its target's path ending with the name
        const shown = e.querySelector('.console_widget_label').textContent.trim();
        return shown === t || shown.endsWith(`› ${t}`);
      });
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const grip = el.querySelector('.console_widget_grip')?.getBoundingClientRect();
    return {
      x: r.x + r.width / 2,
      y: r.y + r.height / 2,
      right: r.right,
      bottom: r.bottom,
      grip: grip ? { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 } : null,
      lit: el.classList.contains('lit'),
      fading: el.classList.contains('fading'),
      rising: el.classList.contains('rising'),
      falling: el.classList.contains('falling'),
      led: getComputedStyle(el.querySelector('.console_widget_led') || el).backgroundColor,
      selected: el.classList.contains('selected'),
    };
  }, text);
  const liveCue = (name) => page.evaluate((n) => {
    const live = window.__check.show.groupPool.groups.find((x) => x.name === 'Live');
    const c = live.cuePool.cues.find((x) => x.name === n);
    return !!(c.state || c.chaseActive);
  }, name);
  // Buttons: Toggle and Hold
  let t = await tile('Red Out');
  await page.mouse.click(t.x, t.y);
  await wait(400);
  const toggleOn = { plays: await liveCue('Red Out'), lit: (await tile('Red Out')).lit };
  await page.mouse.click(t.x, t.y);
  await wait(400);
  const toggleOff = { plays: await liveCue('Red Out'), lit: (await tile('Red Out')).lit };
  check(
    'a Toggle button plays its cue and lights, a second press stops it',
    toggleOn.plays && toggleOn.lit && !toggleOff.plays && !toggleOff.lit,
    { toggleOn, toggleOff },
  );
  t = await tile('Strobe All');
  await page.mouse.move(t.x, t.y);
  await page.mouse.down();
  await wait(400);
  const held = await liveCue('Strobe All');
  await page.mouse.up();
  await wait(400);
  check('a Hold button plays its cue while pressed and stops at the release', held && !(await liveCue('Strobe All')), held);
  // Legends: what a button plays, and Hold (alone on a narrow Hold button)
  const legends = await page.evaluate(() => {
    const of = (text) => {
      const el = [...document.querySelectorAll('.console_widget')]
        .find((e) => e.querySelector('.console_widget_label').textContent.trim().endsWith(text));
      const line = el?.querySelector('.console_widget_line');
      return line ? [...line.children].filter((c) => getComputedStyle(c).display !== 'none')
        .map((c) => c.textContent.trim()).join(' ') : null;
    };
    return { cue: of('Red Out'), hold: of('Strobe All'), row: of('Verse') };
  });
  check(
    'button legends say what they play (SCENE, SECTION), a narrow Hold button says HOLD',
    legends.cue === 'Scene' && legends.row === 'Section' && legends.hold === 'Hold',
    legends,
  );
  // Covered: Red Out played, then Cold Out over it in Layer: Red Out's key sleeps, its hover
  // says why
  const covered = await page.evaluate(async () => {
    const live = window.__check.show.groupPool.groups.find((x) => x.name === 'Live');
    const c = (n) => live.cuePool.cues.find((x) => x.name === n);
    const mode = c('Cold Out').relative;
    c('Cold Out').relative = 1;
    c('Red Out').trigger();
    await new Promise((r) => { setTimeout(r, 300); });
    c('Cold Out').trigger();
    await new Promise((r) => { setTimeout(r, 500); });
    const el = [...document.querySelectorAll('.console_widget')]
      .find((e) => e.querySelector('.console_widget_label').textContent.trim().endsWith('Red Out'));
    const res = { covered: el.classList.contains('covered'), title: el.title, mode };
    const r = el.getBoundingClientRect();
    res.at = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    return res;
  });
  // A press on the covered key stops Red Out (its key goes up); a second plays it again on top,
  // Cold Out (Layer) still playing under it
  await page.mouse.click(covered.at.x, covered.at.y);
  await wait(400);
  covered.stopped = await page.evaluate(() => {
    const live = window.__check.show.groupPool.groups.find((x) => x.name === 'Live');
    const el = [...document.querySelectorAll('.console_widget')]
      .find((e) => e.querySelector('.console_widget_label').textContent.trim().endsWith('Red Out'));
    return !live.cuePool.cues.find((x) => x.name === 'Red Out').state
      && !el.classList.contains('lit');
  });
  await page.mouse.click(covered.at.x, covered.at.y);
  await wait(400);
  Object.assign(covered, await page.evaluate(async (mode) => {
    const live = window.__check.show.groupPool.groups.find((x) => x.name === 'Live');
    const c = (n) => live.cuePool.cues.find((x) => x.name === n);
    const el = [...document.querySelectorAll('.console_widget')]
      .find((e) => e.querySelector('.console_widget_label').textContent.trim().endsWith('Red Out'));
    const res = {
      onTop: !!c('Red Out').state && !!c('Red Out').heldFamilies[1] && !!c('Cold Out').state,
      keyOn: el.classList.contains('lit') && !el.classList.contains('covered'),
    };
    c('Cold Out').trigger();
    c('Red Out').trigger();
    c('Cold Out').relative = mode;
    window.__check.show.refreshSaveState();
    await new Promise((r) => { setTimeout(r, 300); });
    res.after = el.classList.contains('covered') || el.classList.contains('lit');
    return res;
  }, covered.mode));
  check(
    'a key whose cue is covered sleeps (dimmed, still down), its hover names what covers it; a press stops it, a second plays it on top again (the Layer cue still playing)',
    covered.covered && /Colour covered by Cold Out \(Live\)/.test(covered.title)
      && covered.stopped && covered.onTop && covered.keyOn && !covered.after,
    covered,
  );
  // A key's mode As the cue: a Temporary cue plays while the key is held; on a Toggle key a
  // second press lets it go
  const keyOf = (name) => page.evaluate((n) => {
    const el = [...document.querySelectorAll('.console_widget')]
      .find((e) => e.querySelector('.console_widget_label').textContent.trim().endsWith(n));
    const box = el.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }, name);
  const asCue = await page.evaluate(() => {
    const { show } = window.__check;
    const live = show.groupPool.groups.find((x) => x.name === 'Live');
    const c = live.cuePool.cues.find((x) => x.name === 'Red Out');
    const widget = show.console.pages[0].widgets.find((w) => w.target === `lighting.cue.${c.uid}`);
    const before = { style: c.triggerStyle, mode: widget.mode };
    c.triggerStyle = 1;
    widget.mode = 'cue';
    window.__asCue = { c, widget, before };
    return before;
  });
  await wait(200);
  let k = await keyOf('Red Out');
  await page.mouse.move(k.x, k.y);
  await page.mouse.down();
  await wait(300);
  const heldOn = await page.evaluate(() => !!window.__asCue.c.state);
  await page.mouse.up();
  await wait(300);
  const heldOff = await page.evaluate(() => !window.__asCue.c.state);
  await page.evaluate(() => { window.__asCue.widget.mode = 'toggle'; });
  await wait(200);
  k = await keyOf('Red Out');
  await page.mouse.click(k.x, k.y);
  await wait(300);
  const toggledOn = await page.evaluate(() => !!window.__asCue.c.state);
  await page.mouse.click(k.x, k.y);
  await wait(300);
  const toggledOff = await page.evaluate(() => {
    const { c, widget, before } = window.__asCue;
    const off = !c.state;
    c.triggerStyle = before.style;
    widget.mode = before.mode;
    window.__check.show.refreshSaveState();
    return off;
  });
  check(
    'a key As the cue holds a Temporary cue while pressed; on a Toggle key a second press lets it go',
    heldOn && heldOff && toggledOn && toggledOff,
    {
      asCue, heldOn, heldOff, toggledOn, toggledOff,
    },
  );
  // A Master row waiting for its chases' Quantize: lit, its LED blinking until they begin
  const slow = await page.evaluate(() => {
    const { show } = window.__check;
    const before = { bpm: show.bpm, quantize: [] };
    show.bpm = 30;
    show.groupPool.groups.forEach((g) => g.chasePool.chases.forEach((c) => {
      // eslint-disable-next-line no-underscore-dangle
      before.quantize.push([c, c._quantize]);
      // eslint-disable-next-line no-underscore-dangle, no-param-reassign
      c._quantize = 4;
    }));
    window.__slow = before;
    return before.bpm;
  });
  // The new tempo reaches the clock first (a tempo change starts what waits, by design)
  await wait(600);
  // Section 2 (the demo's Build)
  t = await tile('Build');
  await page.mouse.click(t.x, t.y);
  const leds = [];
  for (let i = 0; i < 6; i += 1) {
    await wait(130);
    leds.push(await page.evaluate(() => {
      // Its blink (an on/off animation; sampling colours can fall in step with it)
      const el = document.querySelector('.console_widget.waiting .console_widget_led');
      return el ? getComputedStyle(el).animationName : null;
    }));
  }
  await page.waitForFunction(() => !document.querySelector('.console_widget.waiting'), { timeout: 12000 })
    .catch(() => {});
  const begun = { lit: (await tile('Build')).lit, waiting: await page.evaluate(() => !!document.querySelector('.console_widget.waiting')) };
  await page.mouse.click(t.x, t.y);
  await page.evaluate(() => {
    const { show } = window.__check;
    show.bpm = window.__slow.bpm;
    // eslint-disable-next-line no-underscore-dangle, no-param-reassign
    window.__slow.quantize.forEach(([c, q]) => { c._quantize = q; });
  });
  await wait(300);
  check(
    'a Master row waiting for its Quantize blinks its LED, then stays lit once it begins',
    leds.every((name) => /console_led_blink/.test(name || '')) && begun.lit && !begun.waiting,
    { slow, leds, begun },
  );
  // A fader, dragged anywhere on it, drives its group's knob and follows it back; a knob is
  // dragged up and down, and scrolled
  const ringFader = await page.evaluate(() => {
    const el = [...document.querySelectorAll('.console_widget.fader')]
      .find((e) => /(^|› )Ring$/.test(e.querySelector('.console_widget_label').textContent.trim()));
    const r = el.getBoundingClientRect();
    const track = el.querySelector('.console_widget_fader').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, track: track.height };
  });
  await page.mouse.move(ringFader.x, ringFader.y);
  await page.mouse.down();
  await page.mouse.move(ringFader.x, ringFader.y + ringFader.track / 2, { steps: 6 });
  await page.mouse.up();
  await wait(300);
  const fader = await page.evaluate(async () => {
    const { show } = window.__check;
    const ring = show.groupPool.groups.find((x) => x.name === 'Ring');
    const set = ring.master;
    ring.master = 255;
    await new Promise((r) => { setTimeout(r, 200); });
    const el = [...document.querySelectorAll('.console_widget.fader')]
      .find((e) => /(^|› )Ring$/.test(e.querySelector('.console_widget_label').textContent.trim()));
    show.refreshSaveState();
    return {
      set, follows: Number(el.querySelector('input[type=range]').value), saved: show.saveState,
    };
  });
  check(
    'a fader dragged down half its track sets its group\'s knob to about half, follows the knob back, and the show stays saved',
    Math.abs(fader.set - 128) <= 16 && fader.follows === 255 && fader.saved,
    fader,
  );
  t = await page.evaluate(() => {
    const r = document.querySelector('.console_widget.knob').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  const bpmBefore = await page.evaluate(() => window.__check.show.bpm);
  await page.mouse.move(t.x, t.y);
  await page.mouse.down();
  await page.mouse.move(t.x, t.y - 32, { steps: 4 });
  await page.mouse.up();
  await wait(300);
  const dragged = await page.evaluate(() => window.__check.show.bpm);
  await page.mouse.wheel({ deltaY: -100 });
  await wait(300);
  const scrolled = await page.evaluate(() => window.__check.show.bpm);
  await page.evaluate((b) => { window.__check.show.bpm = b; }, bpmBefore);
  check(
    'the BPM knob follows a drag up (160 px sweep its range) and the wheel',
    Math.abs(dragged - (bpmBefore + 56)) <= 6 && scrolled > dragged,
    { bpmBefore, dragged, scrolled },
  );
  const label = () => page.evaluate(async () => {
    const History = (await window.__check.module('/src/models/DMX/history.js')).default;
    return History.undoStack[History.undoStack.length - 1]?.label || null;
  });
  // Unlocked: a right click opens the widget's popup (Cancel changes nothing), a press still plays
  const popupShown = () => page.evaluate(() => !!document.querySelector('.console_panel')?.offsetParent);
  const pressPopup = (text) => page.evaluate((txt) => {
    const b = [...document.querySelectorAll('.popup .uikit_button')]
      .find((x) => x.offsetParent && x.textContent.trim().toLowerCase() === txt);
    b.click();
  }, text);
  const typeLabel = async (text) => {
    const input = await page.$('.console_panel_text input');
    await input.click({ clickCount: 3 });
    await page.keyboard.type(text);
  };
  const widgetsNow = () => page.evaluate(() => window.__check.show.console.pages[0].widgets
    .map((w) => w.showData));
  const unlockedAtStart = await page.evaluate(() => !document.querySelector('#app').__vue_app__.config.globalProperties.$view.consoleLocked);
  const widgetsBefore = await widgetsNow();
  t = await tile('Red Out');
  await page.mouse.click(t.x, t.y, { button: 'right' });
  await wait(300);
  const opened1 = { popup: await popupShown(), selected: (await tile('Red Out')).selected };
  await typeLabel('Changed');
  await pressPopup('cancel');
  // The popup closes with its transition (slower on a loaded machine)
  await page.waitForFunction(() => !document.querySelector('.console_panel')?.offsetParent, { timeout: 5000 })
    .catch(() => {});
  const popupAfterCancel = await popupShown();
  const widgetsAfter = await widgetsNow();
  const changedWidgets = widgetsAfter
    .filter((w, i) => JSON.stringify(w) !== JSON.stringify(widgetsBefore[i]));
  const cancelled = !popupAfterCancel && !changedWidgets.length
    && widgetsAfter.length === widgetsBefore.length;
  await page.mouse.click(t.x, t.y);
  await wait(300);
  const stillPlays = await liveCue('Red Out');
  await page.mouse.click(t.x, t.y);
  await wait(300);
  check(
    'unlocked: a right click opens the widget\'s popup (outlined), Cancel changes nothing, a press still plays it',
    unlockedAtStart && opened1.popup && opened1.selected && cancelled && stillPlays,
    {
      unlockedAtStart, opened1, popupAfterCancel, changedWidgets, stillPlays,
    },
  );
  // A click on its top bar opens it too; OK applies the changes as one step "Edit Widget"
  const redOut = await tile('Red Out');
  await page.mouse.move(redOut.x, redOut.y);
  await wait(150);
  const head = await page.evaluate(() => {
    const el = [...document.querySelectorAll('.console_widget')]
      .find((e) => /(^|› )Red Out$/.test(e.querySelector('.console_widget_label').textContent.trim()));
    const r = el.querySelector('.console_widget_bar').getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await page.mouse.click(head.x, head.y);
  await wait(300);
  const opened2 = await popupShown();
  const playedFromBand = await liveCue('Red Out');
  await typeLabel('Red');
  await pressPopup('ok');
  await wait(300);
  const edited = { label: !!(await tile('Red')), step: await label() };
  check(
    'a click on its top bar opens the popup without playing; OK applies the new label as one step "Edit Widget"',
    opened2 && !playedFromBand && edited.label && edited.step === 'Edit Widget',
    { opened2, playedFromBand, edited },
  );
  // A double-click on the grid opens "New widget": Escape adds nothing; Create adds an unbound
  // button centred where the double-click was
  const count = () => page.evaluate(() => document.querySelectorAll('.console_widget').length);
  const n0 = await count();
  const point = await page.evaluate((unit) => {
    const r = document.querySelector('.console_body').getBoundingClientRect();
    return { x: r.x + 8 + unit * 10, y: r.y + 8 + unit * 50 };
  }, UNIT);
  await page.mouse.move(point.x, point.y);
  await wait(200);
  const ghost = await page.evaluate(() => {
    const el = document.querySelector('.console_ghost');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  check(
    'unlocked, the empty grid under the pointer shows where a new button would go, centred on the pointer',
    ghost && Math.abs(ghost.x - point.x) <= UNIT && Math.abs(ghost.y - point.y) <= UNIT,
    { ghost, point },
  );
  await page.mouse.click(point.x, point.y, { clickCount: 2 });
  await wait(300);
  const newPopup = await page.evaluate(() => [...document.querySelectorAll('.popup .header h3')]
    .some((h) => h.offsetParent && h.textContent.trim() === 'New widget'));
  await page.keyboard.press('Escape');
  await wait(300);
  const afterEscape = await count();
  await page.mouse.click(point.x, point.y, { clickCount: 2 });
  await wait(300);
  await pressPopup('create');
  await wait(300);
  const created = await page.evaluate(() => {
    const ws = window.__check.show.console.pages[0].widgets;
    const w = ws[ws.length - 1];
    return {
      kind: w.kind, target: w.target, col: w.col, row: w.row,
    };
  });
  const createdLabel = await label();
  check(
    'a double-click on the grid opens "New widget"; Escape adds nothing; Create adds an unbound button centred there ("Add Widget")',
    newPopup && afterEscape === n0 && (await count()) === n0 + 1 && created.kind === 'button'
      && created.target === null && createdLabel === 'Add Widget'
      && created.col === 7 && created.row === 47,
    {
      newPopup, afterEscape, created, createdLabel,
    },
  );
  const atSpot = created;
  // Move by the grip (on the grid's 14 px step), refused onto another, resized from the corner
  const lastTile = () => page.evaluate(() => {
    const els = [...document.querySelectorAll('.console_widget')];
    const el = els[els.length - 1];
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  const dragPart = async (part, dx, dy) => {
    const c = await lastTile();
    await page.mouse.move(c.x, c.y);
    await wait(150);
    const at = await page.evaluate((sel) => {
      const els = [...document.querySelectorAll('.console_widget')];
      const r = els[els.length - 1].querySelector(sel).getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }, part);
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await page.mouse.move(at.x + dx, at.y + dy, { steps: 5 });
    await page.mouse.up();
    await wait(300);
  };
  const last = () => page.evaluate(() => {
    const ws = window.__check.show.console.pages[0].widgets;
    const w = ws[ws.length - 1];
    return {
      col: w.col, row: w.row, w: w.w, h: w.h,
    };
  });
  await dragPart('.console_widget_bar', UNIT * 6, 0);
  const moved = await last();
  const movedLabel = await label();
  await dragPart('.console_widget_bar', -UNIT * 13, -UNIT * 47);
  const stayed = await last();
  await dragPart('.console_widget_corner', UNIT * 6, 0);
  const resized = await last();
  check(
    'a new button is 7 x 7; its top bar moves it on the 14 px grid ("Move Widget"), never onto another; the corner resizes it ("Resize Widget")',
    moved.col === atSpot.col + 6 && movedLabel === 'Move Widget' && stayed.col === moved.col
      && stayed.row === atSpot.row && moved.w === 7 && moved.h === 7 && resized.w === 13
      && (await label()) === 'Resize Widget',
    {
      atSpot, moved, movedLabel, stayed, resized,
    },
  );
  // Its delete icon deletes it ("Delete Widget"), Undo brings it back
  const before2 = await count();
  const lastAt = await lastTile();
  await page.mouse.move(lastAt.x, lastAt.y);
  await wait(150);
  await page.evaluate(() => {
    const els = [...document.querySelectorAll('.console_widget')];
    els[els.length - 1].querySelector('.console_widget_delete').click();
  });
  await wait(300);
  const deletedLabel = await label();
  const afterDeleteIcon = await count();
  await page.evaluate(async () => {
    const History = (await window.__check.module('/src/models/DMX/history.js')).default;
    History.undo();
  });
  await wait(300);
  check(
    'a widget\'s delete icon deletes it ("Delete Widget"), Undo brings it back',
    afterDeleteIcon === before2 - 1 && deletedLabel === 'Delete Widget'
      && (await count()) === before2,
    { before2, afterDeleteIcon, deletedLabel },
  );
  // The target picker: by section and category, a double-click picks; the field shows the path
  await page.mouse.click(t.x, t.y, { button: 'right' });
  await wait(300);
  await page.click('.console_panel_target');
  await wait(400);
  const clickRowText = (list, text) => page.evaluate((sel, txt) => {
    const row = [...document.querySelectorAll(`${sel} .uikit_list_item`)]
      .find((r) => r.textContent.trim() === txt || r.textContent.includes(txt));
    row.click();
  }, list, text);
  const tree = await page.evaluate(() => [...document.querySelectorAll('.target_picker_tree .uikit_list_item')]
    .map((r) => r.textContent.trim()));
  await clickRowText('.target_picker_tree', 'Ring');
  await wait(300);
  await clickRowText('.target_picker_tree', 'Cues · Colour');
  await wait(300);
  const colours = await page.evaluate(() => [...document.querySelectorAll('.target_picker_items .uikit_list_item')]
    .map((r) => r.textContent.trim()));
  await page.evaluate(() => {
    const row = [...document.querySelectorAll('.target_picker_items .uikit_list_item')]
      .find((r) => r.textContent.trim() === 'Cold');
    row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
  });
  // The picker closes with its transition (slower on a loaded machine)
  await page.waitForFunction(() => !document.querySelector('.target_picker')?.offsetParent, { timeout: 5000 })
    .catch(() => {});
  const picked = await page.evaluate(() => ({
    picker: !!document.querySelector('.target_picker')?.offsetParent,
    field: document.querySelector('.console_panel_target .uikit_select_textbox').textContent.trim(),
  }));
  await pressPopup('cancel');
  await wait(300);
  check(
    'the target picker lists All targets, Show and the groups; a group\'s Cues · Colour lists its colour cues; a double-click picks one and the field shows its path',
    tree[0] === 'All targets' && tree.includes('Show') && tree.includes('Ring')
      && colours.includes('Cold') && !colours.includes('Full') && !picked.picker
      && picked.field === 'Ring › Cues · Colour › Cold',
    {
      tree, colours, picked,
    },
  );
  // Unbound, then bound to a cue that gets deleted: Unbound again, and Undo binds it back
  const unbound = await page.evaluate(async () => {
    const { show } = window.__check;
    const { $view } = document.querySelector('#app').__vue_app__.config.globalProperties;
    const History = (await window.__check.module('/src/models/DMX/history.js')).default;
    const w = $view.consolePage.widgets.find((x) => x.target === null);
    const live = show.groupPool.groups.find((x) => x.name === 'Live');
    const cue = live.cuePool.cues.find((x) => x.name === 'Dim');
    const before = document.querySelectorAll('.console_widget.unbound').length;
    History.step('Widget Target', () => { w.target = `lighting.cue.${cue.uid}`; });
    await new Promise((r) => { setTimeout(r, 100); });
    const bound = document.querySelectorAll('.console_widget.unbound').length;
    History.step('Delete Cue', () => live.deleteCue(cue));
    await new Promise((r) => { setTimeout(r, 100); });
    const afterDelete = document.querySelectorAll('.console_widget.unbound').length;
    History.undo();
    await new Promise((r) => { setTimeout(r, 100); });
    return {
      before, bound, afterDelete, afterUndo: document.querySelectorAll('.console_widget.unbound').length,
    };
  });
  check(
    'a widget whose cue is deleted shows Unbound, and Undo binds it again',
    unbound.bound === unbound.before - 1 && unbound.afterDelete === unbound.bound + 2
      && unbound.afterUndo === unbound.bound,
    unbound,
  );
  // Pages: add page, rename by double-click, delete from the current tab after a confirmation
  await page.click('.console_add_page');
  await wait(300);
  const pagesAdded = await page.evaluate(() => window.__check.show.console.pages
    .map((p) => p.name));
  const tabs = await page.$$('.console_page');
  await tabs[tabs.length - 1].click({ clickCount: 2 });
  await wait(300);
  await page.keyboard.type('Encore');
  await page.keyboard.press('Enter');
  await wait(300);
  const renamed = await page.evaluate(() => document.querySelector('#app').__vue_app__.config.globalProperties.$view.consolePage.name);
  const renamedLabel = await label();
  await page.click('.console_page.selected .console_page_delete');
  await wait(400);
  await page.evaluate(() => {
    [...document.querySelectorAll('.popup_ok')].find((b) => b.offsetParent).click();
  });
  await wait(400);
  const afterDelete = await page.evaluate(() => ({
    pages: window.__check.show.console.pages.map((p) => p.name),
    layers: document.querySelector('#app').__vue_app__.config.globalProperties.$view.layers.length,
  }));
  const lastStays = await page.evaluate(async () => {
    const Console = (await window.__check.module('/src/models/DMX/console.model.js')).default;
    const c = new Console();
    return c.deletePage(c.pages[0]) === false && c.pages.length === 1;
  });
  check(
    'add page adds one, a double-click on its tab renames it ("Rename Page"), its tab\'s delete removes it after a confirmation, the last can\'t go',
    pagesAdded.length === 3 && renamed === 'Encore' && renamedLabel === 'Rename Page'
      && same(afterDelete.pages, ['Main', 'Sections']) && afterDelete.layers === 0 && lastStays,
    {
      pagesAdded, renamed, renamedLabel, afterDelete, lastStays,
    },
  );
  // Lock: nothing to move or add, no selection; buttons still play; kept on the device
  await page.click('.console_lock');
  await wait(300);
  t = await tile('Red');
  await page.mouse.click(t.x, t.y, { button: 'right' });
  await wait(200);
  const locked = await page.evaluate(() => ({
    grips: document.querySelectorAll('.console_widget_grip').length,
    corners: document.querySelectorAll('.console_widget_corner, .console_widget_delete').length,
    add: !!document.querySelector('.console_add_page'),
    panel: !!document.querySelector('.console_panel')?.offsetParent,
    selected: document.querySelectorAll('.console_widget.selected').length,
    lock: document.querySelector('.console_lock').textContent.trim().toLowerCase(),
  }));
  await page.mouse.click(t.x, t.y);
  await wait(300);
  const lockedPlays = await liveCue('Red Out');
  await page.mouse.click(t.x, t.y);
  check(
    'locked: no corners, delete icons or add page, a right click opens nothing, buttons still play',
    locked.grips === 0 && locked.corners === 0 && !locked.add && !locked.panel
      && locked.selected === 0 && locked.lock === 'locked' && lockedPlays,
    { locked, lockedPlays },
  );
  // Saved with the show (edits mark it unsaved), the lock kept on the device
  const before = await page.evaluate(async () => {
    const { show } = window.__check;
    show.refreshSaveState();
    const unsaved = !show.saveState;
    await show.persistLocally();
    return { unsaved, data: JSON.stringify(show.console.showData) };
  });
  await restart(page);
  const after = await page.evaluate(() => ({
    data: JSON.stringify(window.__check.show.console.showData),
    locked: document.querySelector('#app').__vue_app__.config.globalProperties.$view.consoleLocked,
  }));
  check(
    'console edits mark the show unsaved; after a save and reload the console is the same, and still locked',
    before.unsaved && after.data === before.data && after.locked,
    { unsaved: before.unsaved, locked: after.locked },
  );
  // Playing from the console doesn't block while the demo plays
  await page.evaluate(() => {
    window.__check.show.state = 1;
    window.__check.show.master.cueRow(1);
  });
  await wait(1500);
  await probe(page, 'resetLongTasks');
  for (const name of ['Red', 'Red', 'Build', 'Build', 'DBO', 'DBO']) {
    const at = await tile(name);
    await page.evaluate((n) => window.__check.step(n), name);
    await page.mouse.click(at.x, at.y);
    await wait(300);
  }
  const blocks = await page.evaluate((limit) => window.__check.blocks(limit), MAX_BLOCK_MS);
  const perStep = {};
  blocks.forEach((b) => {
    const step = b.replace(/^\d+ ms after /, '');
    perStep[step] = (perStep[step] || 0) + 1;
  });
  const repeated = Object.entries(perStep).filter(([, n]) => n >= 2).map(([step]) => step);
  check(`no console press blocks the main thread over ${MAX_BLOCK_MS} ms while the demo plays`, !repeated.length, blocks.join('; ') || 'none');
  // Live timing: the Fade master knob turns by steps and resets on a double-click
  const stepText = () => page.evaluate(() => [...document.querySelectorAll('.console_widget')]
    .find((e) => e.querySelector('.console_widget_label').textContent.trim() === 'Fade master')
    .querySelector('.console_widget_line').textContent.trim());
  const fadeKnob = await tile('Fade master');
  // The wheel never moves it (scrolling the page over it)
  await page.mouse.move(fadeKnob.x, fadeKnob.y);
  for (let i = 0; i < 3; i += 1) {
    await page.mouse.wheel({ deltaY: -100 });
    await wait(120);
  }
  await wait(300);
  const wheeled = await stepText();
  // Dragged up two steps (a knob sweeps its 6 steps over 160 px)
  await page.mouse.down();
  await page.mouse.move(fadeKnob.x, fadeKnob.y - 55, { steps: 6 });
  await page.mouse.up();
  await wait(300);
  const turned = await stepText();
  await page.mouse.click(fadeKnob.x, fadeKnob.y, { clickCount: 2 });
  await wait(300);
  const reset = await stepText();
  check(
    'the Fade master knob ignores the wheel, turns by steps when dragged ("¼ bar" two steps up) and a double-click puts it back at Cue',
    wheeled === 'Cue' && turned === '¼ bar' && reset === 'Cue',
    { wheeled, turned, reset },
  );
  // A Hold key keeps its cue's own fades, the master at 2 bars: Blinder Hit decays over 1 bar
  await page.evaluate(async () => {
    (await window.__check.module('/src/models/DMX/timing.js')).default.step = 5;
  });
  const hit = await tile('Blinder Hit');
  await page.mouse.move(hit.x, hit.y);
  await page.mouse.down();
  await wait(200);
  const hitIn = await page.evaluate(() => {
    const c = window.__check.show.groupPool.groups.find((x) => x.name === 'Live').cuePool.cues
      .find((x) => x.name === 'Blinder Hit');
    return { state: c.state, inMS: c.handInMS };
  });
  await page.mouse.up();
  await wait(100);
  const hitOut = await page.evaluate(async () => {
    const c = window.__check.show.groupPool.groups.find((x) => x.name === 'Live').cuePool.cues
      .find((x) => x.name === 'Blinder Hit');
    (await window.__check.module('/src/models/DMX/timing.js')).default.step = 0;
    const Live = (await window.__check.module('/src/models/DMX/live.model.js')).default;
    return { releasing: c.releasing, outBars: c.handOutMS / Live.barDuration };
  });
  check(
    'a Hold key keeps its cue\'s own fades whatever the Fade master: Blinder Hit comes in at once and decays over 1 bar',
    hitIn.state && hitIn.inMS === 0 && hitOut.releasing && Math.abs(hitOut.outBars - 1) < 0.01,
    { hitIn, hitOut },
  );
  // Set to follow the Fade master, the same Hold key comes in and goes out over the master's time
  const blinderHit = () => window.__check.show.groupPool.groups.find((x) => x.name === 'Live')
    .cuePool.cues.find((x) => x.name === 'Blinder Hit');
  await page.evaluate(async (find) => {
    // eslint-disable-next-line no-new-func
    const c = new Function(`return (${find})()`)();
    c.stopNow();
    window.__check.show.console.pages[0].widgets
      .find((w) => w.target === `lighting.cue.${c.uid}`).followFade = true;
    (await window.__check.module('/src/models/DMX/timing.js')).default.step = 5;
  }, blinderHit.toString());
  await wait(300);
  await page.mouse.move(hit.x, hit.y);
  await page.mouse.down();
  await wait(200);
  const followIn = await page.evaluate(async (find) => {
    // eslint-disable-next-line no-new-func
    const c = new Function(`return (${find})()`)();
    const Live = (await window.__check.module('/src/models/DMX/live.model.js')).default;
    return { state: c.state, inBars: c.handInMS / Live.barDuration };
  }, blinderHit.toString());
  await page.mouse.up();
  await wait(100);
  const followOut = await page.evaluate(async (find) => {
    // eslint-disable-next-line no-new-func
    const c = new Function(`return (${find})()`)();
    const Live = (await window.__check.module('/src/models/DMX/live.model.js')).default;
    const outBars = c.handOutMS / Live.barDuration;
    const { releasing } = c;
    c.stopNow();
    (await window.__check.module('/src/models/DMX/timing.js')).default.step = 0;
    const widget = window.__check.show.console.pages[0].widgets
      .find((w) => w.target === `lighting.cue.${c.uid}`);
    const saved = widget.showData.followFade;
    widget.followFade = false;
    return { releasing, outBars, saved };
  }, blinderHit.toString());
  check(
    'a Hold key set to follow the Fade master (saved with the widget) fades Blinder Hit in and out over the master\'s 2 bars',
    followIn.state && Math.abs(followIn.inBars - 2) < 0.01 && followOut.releasing
      && Math.abs(followOut.outBars - 2) < 0.01 && followOut.saved === true,
    { followIn, followOut },
  );
  // A key's LED follows its cue's fade: Blinder Swell (Hold, 4 bars in, 2 out) let go midway is
  // up, its LED part lit, until its fade-out ends
  const swell = await tile('Blinder Swell');
  await page.mouse.move(swell.x, swell.y);
  await page.mouse.down();
  await wait(2500);
  const swellIn = await tile('Blinder Swell');
  await page.mouse.up();
  await page.mouse.move(5, 5);
  await wait(300);
  const swellOut = await tile('Blinder Swell');
  await wait(4500);
  const swellDone = await tile('Blinder Swell');
  check(
    'a key\'s LED follows its cue\'s fade: Blinder Swell rises amber while held; let go midway, the key is up and its LED dims red until the fade-out ends',
    swellIn.rising && swellOut.falling && !swellOut.lit && swellOut.led !== swellIn.led
      && !swellDone.fading && !swellDone.lit,
    { swellIn, swellOut, swellDone },
  );
  // A key bound to a cue a chase plays stays unlit; a press plays it by hand and lights it
  const rebound = await page.evaluate(async () => {
    const { show } = window.__check;
    const group = show.groupPool.groups.find((g) => g.chasePool.chases.some((c) => c.cues
      .some((l) => l.items.length && l.cue.triggerStyle === 0)));
    const chase = group.chasePool.chases.find((c) => c.cues
      .some((l) => l.items.length && l.cue.triggerStyle === 0));
    const { cue } = chase.cues.find((l) => l.items.length && l.cue.triggerStyle === 0);
    if (!chase.state) group.toggleChase(chase);
    // The demo's Dim key, bound to it
    show.console.pages[0].widgets.find((w) => w.id === 11).target = `lighting.cue.${cue.uid}`;
    await new Promise((r) => { setTimeout(r, 2500); });
    return { name: cue.name, items: cue.chaseActive || cue.holdsItem };
  });
  await wait(300);
  const chased = await tile(rebound.name);
  await page.mouse.click(chased.x, chased.y);
  await wait(400);
  const pressedKey = await tile(rebound.name);
  await page.mouse.click(chased.x, chased.y);
  await wait(400);
  check(
    'a key bound to a cue a chase plays stays unlit; a press plays it by hand and lights the key',
    rebound.items && chased && !chased.lit && pressedKey.lit,
    { rebound, chased: chased && chased.lit, pressed: pressedKey && pressedKey.lit },
  );
  await page.evaluate(() => {
    localStorage.setItem('asls.app.mode', 'program');
    localStorage.removeItem('asls.console.locked');
  });
};

/**
 * The real demo show (public/demo/showfiles/demo.showfile.json), not the test show: it opens
 * clean, holds what it demonstrates, and plays every cue and every Master row without an error
 * or an unsaved mark. Keep it passing when a change touches the demo or what it uses
 */
SCENARIOS.demo = async (page) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).split('\n')[0]));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().split('\n')[0]); });
  // Opened as Studio opens it the first time (the query string skips the test show)
  await page.evaluate(async () => {
    const res = await fetch('/demo/showfiles/demo.showfile.json?demo');
    await window.__saved.write(await res.text());
  });
  await page.reload({ waitUntil: 'networkidle2' });
  await page.waitForFunction(() => {
    const show = document.querySelector('#app')?.__vue_app__?.config.globalProperties.$show;
    return show?.ready && show.visualizerHandle?.fixtureRenderer?.instances?.size > 0
      && ![...document.querySelectorAll('.splash_popup')].some((e) => e.offsetParent);
  }, { timeout: BOOT_MS, polling: 250 });
  await wait(1500);
  await page.evaluate(installProbes);

  const facts = await page.evaluate(() => {
    const { show } = window.__check;
    const { fixtures } = show.fixturePool;
    return {
      universes: show.universePool.universes.map((u) => u.fixturePool.fixtures.length),
      models: new Set(fixtures.map((f) => f.model)).size,
      groups: show.groupPool.groups.map((g) => ({
        name: g.name,
        fixtures: g.fixturePool.fixtures.length,
        families: [...new Set(g.cuePool.cues.map((c) => c.family))].sort(),
        color: g.color,
        chases: g.chasePool.chases.map((c) => ({
          id: c.id, name: c.name, color: c.color, bars: c.duration, loops: c.trigger === 0,
        })),
      })),
      // Each family's cue kinds across the show: "colour:0" a colour scene, "colour:1" an effect
      kinds: [...new Set(show.groupPool.groups.flatMap((g) => g.cuePool.cues
        .map((c) => `${c.family}:${c.type}`)))].sort(),
      presets: show.palettePool.palettes.map((p) => ({
        name: p.name, family: p.family, resolves: fixtures.some((f) => p.valuesFor(f)),
      })),
      popups: [...document.querySelectorAll('.uikit_popup')].filter((e) => e.offsetParent).length,
    };
  });
  // Groups with chases play the Master rows; a group with no chases holds live overrides
  const sections = facts.groups.filter((g) => g.chases.length);
  const rows = [...new Set(sections.flatMap((g) => g.chases.map((c) => c.id)))]
    .sort((a, b) => a - b);
  const onRow = (id) => sections.flatMap((g) => g.chases.filter((c) => c.id === id));
  check(
    'the demo opens with no error and no popup: a rig of several kinds on named universes',
    !errors.length && !facts.popups && facts.universes.length >= 2
      && facts.universes.every((n) => n > 0) && facts.models >= 2,
    {
      errors, popups: facts.popups, universes: facts.universes, models: facts.models,
    },
  );
  check(
    'every group has fixtures and cues in two families or more; eight Master rows or more of '
      + 'short looping chases (4 bars at most), each row in one colour that is not its groups\' '
      + 'own; an override group has no chases; scenes in all four families and effects in three',
    sections.length >= 3 && rows.length >= 8 && facts.groups.every((g) => g.fixtures > 0
      && g.families.length >= 2)
      && sections.every((g) => g.chases.every((c) => c.loops && c.bars <= 4 && c.color !== g.color))
      && rows.every((id) => new Set(onRow(id).map((c) => c.color)).size === 1)
      && facts.groups.some((g) => !g.chases.length)
      && ['intensity', 'colour', 'position', 'beam'].every((f) => facts.kinds.includes(`${f}:0`))
      && facts.kinds.filter((k) => k.endsWith(':1')).length >= 3,
    { groups: facts.groups, kinds: facts.kinds },
  );
  check(
    'every preset puts values on a demo fixture, Home, Down and Audience among them',
    facts.presets.every((p) => p.resolves)
      && ['Home', 'Down', 'Audience'].every((n) => facts.presets.some((p) => p.name === n)),
    facts.presets.filter((p) => !p.resolves),
  );

  // Colour previews of the Sharpys' wheel: rows and presets show the slot's colour, not black
  const colours = await page.evaluate(async (modules) => {
    const { show } = window.__check;
    const { sharedContent } = await window.__check.module(modules.previews);
    const { presetColour } = await window.__check.module(modules.presets);
    const ring = show.groupPool.groups.find((g) => g.name === 'Ring');
    // The first colour of a swatch (one colour, or a gradient through several)
    const rgb = (text) => {
      const first = /rgb\(([^)]*)\)/.exec(String(text));
      return first ? first[1].split(',').map(Number) : null;
    };
    const tile = (name) => {
      const cue = ring.cuePool.cues.find((c) => c.name === name);
      const preview = sharedContent(cue).previews.find((p) => p.kind === 'swatch');
      return preview ? rgb(preview.background) : null;
    };
    // A preset as saved from Sharpys only: its colour comes from their wheel
    const sharpyOnly = (name) => {
      const preset = show.palettePool.palettes.find((p) => p.name === name);
      const ids = ring.fixturePool.fixtures.map((f) => String(f.id));
      const values = Object.fromEntries(Object.entries(preset.values)
        .filter(([id]) => ids.includes(id)));
      return presetColour(show, { look: null, values, valuesFor: (f) => preset.valuesFor(f) });
    };
    return {
      red: tile('Red'), tungsten: tile('Tungsten'), white: tile('White'), preset: sharpyOnly('Tungsten'),
    };
  }, PAGE_MODULES);
  const reddish = (c) => !!c && c[0] > 150 && c[1] < 90 && c[2] < 90;
  const amber = (c) => !!c && c[0] > 200 && c[1] > 120 && c[2] < 130;
  check(
    'the Ring\'s wheel colours preview as they light: Red red, Tungsten amber, White white, and a '
      + 'Tungsten preset saved from Sharpys amber (not black)',
    reddish(colours.red) && amber(colours.tungsten) && !!colours.white
      && colours.white.every((v) => v > 240) && amber(colours.preset),
    colours,
  );

  // Every cue on its own, for a few ticks
  const cueErrors = await page.evaluate(async () => {
    const { show } = window.__check;
    const failed = [];
    show.state = 1;
    for (const group of show.groupPool.groups) {
      for (const cue of group.cuePool.cues) {
        try {
          cue.cue(true);
          await new Promise((r) => { setTimeout(r, 80); });
          if (cue.state) cue.cue(false);
        } catch (err) {
          failed.push(`${group.name}/${cue.name}: ${err.message}`);
        }
      }
      group.cuePool.cues.forEach((c) => { if (c.state) c.cue(false); });
    }
    return failed;
  });
  check('every cue plays and stops without an error', !cueErrors.length && !errors.length, { cueErrors, errors });

  // Each Master row: the groups with items light their fixtures
  for (const row of rows) {
    await page.evaluate((r) => window.__check.show.master.cueRow(r), row);
    await wait(3500);
    const seen = await page.evaluate((r) => {
      const { show } = window.__check;
      const playing = show.groupPool.groups
        .filter((g) => g.chasePool.chases.some((c) => c.id === r));
      return playing.map((g) => {
        const chase = g.chasePool.chases.find((c) => c.id === r);
        const planned = chase.cues.some((lane) => lane.items.length);
        const lit = g.fixturePool.fixtures.some((f) => {
          const { frame } = show.universePool.getFromId(f.universe);
          return frame.subarray(f.chStart, f.chStart + f.channels.length).some((v) => v > 0);
        });
        return { group: g.name, running: !!chase.state, ok: !planned || (!!chase.state && lit) };
      });
    }, row);
    check(`Master row ${row} (${onRow(row)[0].name}) plays each group's chase and lights its fixtures`, seen.every((s) => s.ok), seen);
    await page.evaluate((r) => window.__check.show.master.cueRow(r), row);
    await wait(500);
  }
  // A live override over a section: the Live group's Red Out takes the Ring's colour while it
  // plays, and the section's colour comes back when it is released
  const override = await page.evaluate(async (row) => {
    const { show } = window.__check;
    const ring = show.groupPool.groups.find((g) => g.name === 'Ring');
    const live = show.groupPool.groups.find((g) => !g.chasePool.chases.length);
    const colour = () => ring.fixturePool.fixtures.map((f) => f.channels
      .filter((c) => c.family === 1).map((c) => c.output).join(',')).join('|');
    const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });
    show.master.cueRow(row);
    await pause(3500);
    const before = colour();
    const red = live.cuePool.cues.find((c) => c.name === 'Red Out');
    red.cue(true);
    await pause(1500);
    const during = colour();
    red.cue(false);
    await pause(2500);
    const after = colour();
    show.master.cueRow(row);
    return {
      live: live && live.name, before, during, after,
    };
  }, rows[Math.min(2, rows.length - 1)]);
  check(
    'a live override takes over a playing section and hands it back: the Ring turns red under Red '
      + 'Out and gets its section colour back when it is released',
    override.during !== override.before && override.after === override.before,
    override,
  );
  const saved = await page.evaluate(() => {
    const { show } = window.__check;
    show.refreshSaveState();
    return show.isSaved;
  });
  check('after playing it all, the demo is still saved (no *) and nothing reported an error', saved && !errors.length, errors);
};

/**
 * Runs the selected scenarios, one fresh page each
 */
async function main() {
  const options = parseArgs();
  const server = options.url ? { url: options.url, stop: () => {} } : await startApp();
  const browser = await puppeteer.launch({
    executablePath: findChrome(),
    headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const names = options.only.length ? options.only : Object.keys(SCENARIOS);
    for (const name of names) {
      if (!SCENARIOS[name]) throw new Error(`unknown scenario: ${name}`);
      console.log(`\n${name}`);
      const page = await freshPage(browser, server.url);
      try {
        await SCENARIOS[name](page);
      } catch (err) {
        check(`${name} ran to the end`, false, err.message.split('\n')[0]);
      }
      await page.close();
    }
  } finally {
    await browser.close();
    server.stop();
  }
  console.log(`\n${passes} passed, ${failures} failed.`);
  console.log(failures ? 'FAILED' : 'ALL PASS');
  process.exitCode = failures ? 1 : 0;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
