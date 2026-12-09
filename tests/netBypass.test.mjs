import { createNetBypassApp, getNetBypassState } from "../js/apps/netBypass.js";
import assert from "node:assert/strict";

/* DOM factice : Proxy universel qui mémorise les écouteurs par sélecteur */
const handlers = {};
const mkStub = sel => new Proxy(function () {}, {
  get: (t, k) => {
    if (k === "classList") return { toggle() {}, add() {}, remove() {} };
    if (k === "querySelector") return s => mkStub(s);
    if (k === "closest") return () => null;
    if (k === "addEventListener") return (type, f) => { handlers[sel + ":" + type] = f; };
    if (k === "getAttribute") return () => null;
    if (k in t && k !== "name" && k !== "length") return t[k];
    return () => mkStub(sel);
  },
  set: () => true, apply: () => mkStub(sel),
});
let keyFn = null, tickFn = null;
globalThis.document = { createElementNS: () => mkStub("el"), createElement: () => mkStub("el"), getElementById: () => null, head: mkStub("head"), addEventListener: (_, f) => { keyFn = f; }, removeEventListener() {} };
globalThis.setInterval = f => { tickFn = f; return 1; };
globalThis.clearInterval = () => { tickFn = null; };

const ticks = n => { for (let i = 0; i < n && tickFn; i++) tickFn(); };
const press = (key, extra = {}) => keyFn({ key, preventDefault() {}, target: {}, ...extra });
const solve = (api, i) => { let g = 0; while (api.getState().rotations[i] !== 0 && g++ < 4) api.selectCell(i); };
/* Sélectionne le nœud (au moins un pivot) puis l'aligne : requis avant la touche A */
const focusAndSolve = (api, i) => { api.selectCell(i); solve(api, i); };
function boot(level) {
  const app = createNetBypassApp({ Audio: { sfx() {} }, store: { get: () => 0, set() {} } });
  app.render(mkStub("body"));
  handlers["#nb-level-select:change"]({ target: { value: String(level - 1) } });
  handlers["#nb-overlay button:click"]();
  return app.api;
}
let count = 0;
const ok = (name, f) => { f(); count++; console.log("GREEN", name); };

{ const api = boot(1);
  ok("N1 running, TTL 90", () => { assert.equal(api.getState().status, "running"); assert.equal(api.getState().ttlRemaining, 90); });
  [1, 2, 3].forEach(i => solve(api, i));
  ok("N1 gagné + bail DHCP", () => { const s = api.getState(); assert.equal(s.status, "won"); assert.equal(s.dhcpLease.ip, "192.168.1.100"); assert.deepEqual(s.completedLevels, [1]); });
  ok("getNetBypassState compatible", () => assert.equal(getNetBypassState().status, "won")); }

{ const api = boot(2);
  ok("N2 TTL 100", () => assert.equal(api.getState().ttlRemaining, 100));
  ticks(10);
  ok("TTL -1 s pour 10 ticks", () => assert.equal(api.getState().ttlRemaining, 99));
  api.pause(); const frozen = api.getState().ttlRemaining;
  ok("pause coupe l'horloge", () => { assert.equal(tickFn, null); assert.equal(api.getState().status, "paused"); });
  api.resume();
  ok("resume relance l'horloge", () => { assert.ok(tickFn); assert.equal(api.getState().ttlRemaining, frozen); });
  [4, 2].forEach(i => solve(api, i)); solve(api, 1);
  ok("N2 pas gagné avant ACL", () => assert.equal(api.getState().status, "running"));
  focusAndSolve(api, 3); press("a");
  ok("N2 ACL injectée -> gagné", () => { const s = api.getState(); assert.equal(s.status, "won"); assert.ok(s.unlocked.includes(3)); }); }

{ const api = boot(2); api.selectCell(1); ticks(121);
  ok("minuterie expirée -> rotation désalignée", () => { const r = api.getState().rotations[1]; assert.ok(r === 1 || r === 3); }); }

{ const api = boot(2); api.selectCell(1); ticks(50); api.pause(); const t = api.getState().ttlRemaining; ticks(500); api.resume(); ticks(60);
  ok("pause gèle la minuterie de nœud", () => assert.equal(api.getState().ttlRemaining, t - 6)); }

{ const api = boot(3);
  ok("N3 TTL 120", () => assert.equal(api.getState().ttlRemaining, 120));
  [1, 2, 7, 8, 9].forEach(i => solve(api, i)); focusAndSolve(api, 6);
  ok("VPN en négociation", () => assert.equal(api.getState().vpnPhase, "negotiating"));
  api.pause(); ticks(100);
  ok("pause fige la négociation VPN", () => assert.equal(api.getState().vpnPhase, "negotiating"));
  api.resume(); ticks(16);
  ok("VPN établi", () => { const s = api.getState(); assert.equal(s.vpnActive, true); assert.equal(s.vlanAccess[30], true); });
  focusAndSolve(api, 6); press("a"); focusAndSolve(api, 3); press("a");
  ok("2 pare-feux débloqués", () => { const u = api.getState().unlocked; assert.ok(u.includes(3) && u.includes(6)); });
  solve(api, 5);
  ok("non gagné sans l'entrée nord", () => assert.equal(api.getState().status, "running"));
  solve(api, 4);
  ok("N3 gagné (verrou 2/2)", () => assert.equal(api.getState().status, "won")); }

{ const api = boot(3); [1, 2].forEach(i => solve(api, i)); focusAndSolve(api, 3);
  ok("sans tunnel, FW-DMZ non alimenté", () => { assert.ok(!api.getState().visited.includes(3)); assert.equal(api.getState().vlanAccess[30], false); }); }

{ const api = boot(1); ticks(910);
  ok("TTL expiré -> lost", () => assert.equal(api.getState().status, "lost")); }

console.log(`\n${count} assertions GREEN`);
