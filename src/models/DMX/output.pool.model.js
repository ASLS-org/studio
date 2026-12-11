import WscGateway, {
  DEFAULT_REMOTE_ADDRESS, DEFAULT_WSC_PORT, GATEWAY_STATUS,
} from '@/plugins/wsc.connection';
import { WscTransport } from '@asls/wsc-sdk';
import DmxRoute, { universeRange } from './route.model';
import { DMX_UNIVERSE_LENGTH as FRAME_LENGTH } from './universe.model';
import { markRaw, reactive, toRaw } from '../utils/reactivity';
import History from './history';

/**
 * What the toolbar indicator shows
 *
 * @enum {String}
 */
export const OUTPUT_STATE = Object.freeze({
  IDLE: 'idle',
  SENDING: 'sending',
  CONNECTING: 'connecting',
  BUSY: 'busy',
  LOST: 'lost',
});

/**
 * An unchanged universe is sent again this often (ms), so receivers keep it
 *
 * @constant {Number} REFRESH_MS
 */
export const REFRESH_MS = 1000;

const nextId = (items) => items.reduce((max, item) => Math.max(max, Number(item.id)), -1) + 1;

/**
 * @class OutputPool
 * @classdesc The show's gateways (WSC servers, saved as `outputs`) and its DMX routes (a
 * universe sent through a gateway). It sends every packed universe frame on its enabled routes.
 */
class OutputPool {
  constructor() {
    /**
     * Gateways
     *
     * @type {WscGateway[]}
     */
    this.outputs = [];
    /**
     * DMX routes
     *
     * @type {DmxRoute[]}
     */
    this.routes = [];
    /**
     * Ids of the enabled routes that collide with another one (reactive on its own: route
     * changes refresh it from the raw pool)
     *
     * @type {Set<Number>}
     */
    this.conflicts = reactive(new Set());
    // universe id → { last, changedAt, entries: [{ route, gateway, pending, sentAt, session }] }
    // (raw): what the per-tick sender walks. `last` is the frame last seen, kept across refreshes
    this._sending = markRaw(new Map());
    // The gateways with routes (raw), and the tick's time
    this._gateways = markRaw([]);
    this._now = 0;
    this._onRouteChange = (route) => toRaw(this).refresh(route);
  }

  /**
   * Gateways saved with the show
   *
   * @readonly
   * @type {Object[]}
   */
  get showData() {
    return this.outputs.map((output) => ({
      id: output.id,
      name: output.name,
      color: output.color,
      remote: output.remote,
      port: output.port,
      autoConnect: output.autoConnect,
    }));
  }

  /**
   * Routes saved with the show
   *
   * @readonly
   * @type {Object[]}
   */
  get routesData() {
    return this.routes.map((route) => route.showData);
  }

  /**
   * What the toolbar indicator shows. Gateways the operator disconnected don't count.
   *
   * @readonly
   * @type {String} one of OUTPUT_STATE
   */
  get state() {
    const active = this.outputs.filter((gateway) => gateway.session.status !== GATEWAY_STATUS.IDLE
      && this.routes.some((route) => route.enabled && route.gatewayId === gateway.id));
    if (!active.length) return OUTPUT_STATE.IDLE;
    if (active.some((g) => g.session.errored || g.session.lost
      || g.session.status === GATEWAY_STATUS.ERROR)) return OUTPUT_STATE.LOST;
    if (active.some((g) => g.session.status === GATEWAY_STATUS.CONNECTED
      && g.session.traffic?.skipped > 0)) return OUTPUT_STATE.BUSY;
    if (active.some((g) => g.session.status !== GATEWAY_STATUS.CONNECTED)) {
      return OUTPUT_STATE.CONNECTING;
    }
    return OUTPUT_STATE.SENDING;
  }

  /**
   * Returns a gateway from its id
   *
   * @public
   * @param {Number} id
   * @return {WscGateway}
   */
  getFromId(id) {
    const output = this.outputs.find((u) => u.id === Number(id));
    if (output) return output;
    throw new Error('Cannot find output in pool');
  }

  /**
   * Adds a gateway
   *
   * @public
   * @param {Object} outputData name, remote, port, autoConnect (id kept when loading)
   * @return {WscGateway}
   */
  addRaw(outputData = {}) {
    const id = outputData.id !== undefined && !this.outputs.some((o) => o.id === outputData.id)
      ? Number(outputData.id)
      : nextId(this.outputs);
    const output = new WscGateway({
      remote: DEFAULT_REMOTE_ADDRESS,
      port: DEFAULT_WSC_PORT,
      name: `Gateway ${this.outputs.length + 1}`,
      ...outputData,
      id,
    });
    const index = this.outputs.length;
    History.change(
      () => reactive(this).delete(output),
      () => reactive(this).insertGateway(output, index),
      () => this.outputs.push(output),
      'Add Gateway',
    );
    return this.outputs[this.outputs.length - 1];
  }

  /**
   * Puts a gateway back at an index (Undo of a delete, Redo of an add); it comes back
   * disconnected
   *
   * @public
   * @param {Object} output WscGateway
   * @param {Number} index
   */
  insertGateway(output, index) {
    this.outputs.splice(Math.min(index, this.outputs.length), 0, output);
    this.refresh();
  }

  /**
   * Replaces the route list, as an undoable change (adds and deletes)
   *
   * @private
   * @param {Array<Object>} routes
   * @param {String} label the step's name ('Add Route')
   */
  setRoutes(routes, label) {
    const before = this.routes;
    History.change(
      () => reactive(this).restoreRoutes(before),
      () => reactive(this).restoreRoutes(routes),
      () => { this.routes = routes; },
      label,
    );
    this.refresh();
  }

  /**
   * Puts a route list back (Undo, Redo)
   *
   * @public
   * @param {Array<Object>} routes
   */
  restoreRoutes(routes) {
    this.routes = routes;
    this.refresh();
  }

  /**
   * Deletes a gateway: closes its session and deletes its routes
   *
   * @public
   * @param {WscGateway} output
   */
  delete(output) {
    const index = this.outputs.findIndex((item) => item.id === output.id);
    if (index < 0) throw new Error('Could not find output in output pool');
    this.outputs[index].disconnect();
    // Its routes go with it (recorded first: Undo brings the gateway back, then its routes)
    this.setRoutes(this.routes.filter((route) => route.gatewayId !== output.id), 'Delete Gateway');
    History.change(
      () => reactive(this).insertGateway(output, index),
      () => reactive(this).delete(output),
      () => this.outputs.splice(index, 1),
      'Delete Gateway',
    );
    this.refresh();
  }

  /**
   * Deletes every route and gateway
   *
   * @public
   */
  clearAll() {
    this.routes = [];
    for (let i = this.outputs.length - 1; i >= 0; i--) this.delete(this.outputs[i]);
    this.refresh();
  }

  /**
   * Adds a route. What isn't given is prefilled: the first gateway, Art-Net, the protocol's
   * first interface and port at `127.0.0.1`, the universe number after the highest one that
   * protocol uses (else its first).
   *
   * @public
   * @param {Object} data route data (`universe` = universe id)
   * @return {DmxRoute}
   */
  addRoute(data = {}) {
    const protocol = Number(data.protocol ?? WscTransport.Protocol.ARTNET);
    const same = this.routes.filter((r) => r.protocol === protocol);
    const route = new DmxRoute({
      output: this.outputs[0]?.id ?? 0,
      universeNumber: same.length
        ? Math.max(...same.map((r) => r.universeNumber)) + 1
        : universeRange(protocol).min,
      ...data,
      protocol,
      id: data.id !== undefined && !this.routes.some((r) => r.id === data.id)
        ? Number(data.id)
        : nextId(this.routes),
    }, this._onRouteChange);
    this.setRoutes([...this.routes, route], 'Add Route');
    return this.routes[this.routes.length - 1];
  }

  /**
   * Deletes a route
   *
   * @public
   * @param {DmxRoute} route
   */
  deleteRoute(route) {
    this.setRoutes(this.routes.filter((r) => r.id !== route.id), 'Delete Route');
  }

  /**
   * Deletes a universe's routes (the universe is gone)
   *
   * @public
   * @param {Number} universeId
   */
  deleteUniverseRoutes(universeId) {
    this.setRoutes(this.routes.filter((r) => r.universeId !== Number(universeId)), 'Delete Universe');
  }

  /**
   * A universe's routes
   *
   * @public
   * @param {Number} universeId
   * @return {DmxRoute[]}
   */
  routesOf(universeId) {
    return this.routes.filter((r) => r.universeId === Number(universeId));
  }

  /**
   * Rebuilds what the sender walks and the conflicts, after any route or gateway change
   *
   * @public
   */
  refresh() {
    const raw = toRaw(this);
    const sending = raw._sending;
    sending.forEach((universe) => { universe.entries = []; });
    const gateways = raw._gateways;
    gateways.length = 0;
    raw.outputs.forEach((g) => { toRaw(g).traffic.universes = []; });
    const keys = new Map();
    const { conflicts } = raw;
    conflicts.clear();
    raw.routes.forEach((r) => {
      const route = toRaw(r);
      if (!route.enabled) return;
      const found = raw.outputs.find((g) => g.id === route.gatewayId);
      if (!found) return;
      const gateway = toRaw(found);
      const key = route.conflictKey;
      if (keys.has(key)) {
        conflicts.add(route.id);
        conflicts.add(keys.get(key));
      } else keys.set(key, route.id);
      let universe = sending.get(route.universeId);
      if (!universe) {
        universe = markRaw({
          last: new Uint8Array(FRAME_LENGTH), changedAt: -Infinity, entries: [],
        });
        sending.set(route.universeId, universe);
      }
      // A route (re)built sends at once
      universe.entries.push(markRaw({
        route, gateway, pending: true, sentAt: -Infinity, session: gateway.traffic.session,
      }));
      if (!gateways.includes(gateway)) gateways.push(gateway);
      const { universes } = gateway.traffic;
      if (!universes.includes(universe)) universes.push(universe);
    });
    sending.forEach((universe, id) => {
      if (!universe.entries.length) sending.delete(id);
    });
  }

  /**
   * Starts a tick's sending (called by the universe pool before its universes): notes the time
   * and decides, once per gateway, whether it can take frames this tick. Per tick, on raw
   * objects.
   *
   * @public
   * @param {Number} now performance.now()
   */
  startFrame(now) {
    this._now = now;
    const gateways = this._gateways;
    for (let i = 0; i < gateways.length; i++) {
      const gateway = gateways[i];
      gateway.traffic.busy = gateway.isConnected && gateway.busy(now);
    }
  }

  /**
   * Sends a packed universe frame on the universe's enabled routes whose gateway is connected:
   * when it changed, else once a second; a route just built or a gateway just (re)connected
   * sends at once. A busy gateway's frames are skipped (the newest goes once it takes frames
   * again), and a send the connection refuses is a skip. Per tick, on raw objects.
   *
   * @public
   * @param {Number} universeId
   * @param {Uint8Array} frame
   */
  forward(universeId, frame) {
    const universe = this._sending.get(universeId);
    if (!universe) return;
    const { last, entries } = universe;
    let changed = false;
    for (let i = 0; i < FRAME_LENGTH; i++) {
      if (last[i] !== frame[i]) {
        changed = true;
        break;
      }
    }
    const now = this._now;
    if (changed) {
      last.set(frame);
      universe.changedAt = now;
    }
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const { route, gateway } = entry;
      const { traffic } = gateway;
      if (changed) entry.pending = true;
      if (entry.session !== traffic.session) {
        entry.session = traffic.session;
        entry.pending = true;
      }
      if (route.transport && gateway.isConnected
        && (entry.pending || now - entry.sentAt >= REFRESH_MS)) {
        if (traffic.busy) {
          entry.pending = true;
          traffic.skipped += 1;
        } else {
          try {
            route.forward(gateway.client, frame);
            entry.pending = false;
            entry.sentAt = now;
            traffic.sent += 1;
          } catch (err) {
            // The connection refused it (its queue is full): the next tick sends the newest
            entry.pending = true;
            traffic.skipped += 1;
          }
        }
      }
    }
  }

  /**
   * Connects the gateways set to connect when the show opens
   *
   * @public
   */
  connectOnLoad() {
    this.outputs.forEach((gateway) => {
      if (gateway.autoConnect) gateway.connect();
    });
  }
}

export default OutputPool;
