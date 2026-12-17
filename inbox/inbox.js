// The working parts of the owner's approval inbox (owner, 2026-12-10: A34, A35), apart from the page so a test can run
// them: opening what a computer sealed for this device, working out what each item's approval signs from what is shown,
// and the one list his one touch signs. Ref4ree on each computer checks the same texts (ref4ree.py: seal,
// _signed_text, _list_text); tests/test_inbox_page.py runs this file against it.

export const SERVICE = "https://ref4ree-service.pathion.workers.dev";
const enc = new TextEncoder();

export const b64 = (buf) => { let s = ""; for (const v of new Uint8Array(buf)) s += String.fromCharCode(v); return btoa(s); };
export const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const sha = (data) => crypto.subtle.digest("SHA-256", data);
export const hex = (buf) => Array.from(new Uint8Array(buf), (v) => v.toString(16).padStart(2, "0")).join("");
const join = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };

async function hmac(key, data) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}

// What this device's reading key is confirmed with: the owner's device signs exactly this, and each computer checks it.
export async function readingKeyText(spki) {
  return enc.encode(`ref4ree reading-key\n\nreading-key\n${hex(await sha(spki))}\n`);
}

// Open a sealed item with this device's reading key; refuses one that was altered or not sealed for this device.
export async function openItem(sealed, privateKey, spki) {
  const box = JSON.parse(sealed);
  if (box.v !== 1) throw new Error("unknown seal");
  const mine = box.to.find((t) => b64(spki) === t.key);
  if (!mine) return null;
  const eph = unb64(box.e);
  const theirs = await crypto.subtle.importKey("raw", eph, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: theirs }, privateKey, 256));
  const kek = await hmac(shared, join(enc.encode("ref4ree seal 1 key"), eph, spki));
  const content = unb64(mine.k).map((v, i) => v ^ kek[i]);
  const encKey = await hmac(content, enc.encode("ref4ree seal 1 enc"));
  const macKey = await hmac(content, enc.encode("ref4ree seal 1 mac"));
  const sealedBytes = unb64(box.c);
  const tag = await hmac(macKey, join(eph, sealedBytes));
  const want = unb64(box.t);
  if (tag.length !== want.length || tag.some((v, i) => v !== want[i])) throw new Error("altered");
  const out = new Uint8Array(sealedBytes.length);
  for (let i = 0; i < sealedBytes.length; i += 32) {
    const block = await hmac(encKey, (() => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(i)); return b; })());
    for (let j = 0; j < 32 && i + j < sealedBytes.length; j++) out[i + j] = sealedBytes[i + j] ^ block[j];
  }
  return JSON.parse(new TextDecoder().decode(out));
}

// What this item's approval covers, worked out from what is shown, as the approval page does: an excuse's words and the
// change it covers; a file's new content, or its removal.
export async function itemHash(what) {
  if (what.words !== undefined) {
    if (what.purpose === "excuse" && what.change_fp !== undefined) {
      if (!/^[0-9a-f]{64}$/.test(what.change_fp)) throw new Error("no change");
      if (typeof what.change === "string" && hex(await sha(enc.encode(what.change))) !== what.change_fp) throw new Error("change altered");
      return hex(await sha(enc.encode(what.words.trim() + "\n" + what.change_fp)));
    }
    return hex(await sha(enc.encode(what.words.trim())));
  }
  if (what.new === null) return "deleted";
  return hex(await sha(unb64(what.new)));
}

export function itemText(what, h) {
  if (!["file", "excuse"].includes(what.purpose)) throw new Error("unknown purpose");
  return enc.encode(`ref4ree ${what.purpose}\n${what.project}\n${what.key}\n${h}\n`);
}

// An ask from outside a project (a release, a licence, a new device: what.open) is approved here as it is on the
// approval page (owner, 2026-12-16: "Why the fuck would I have a second page I have to hit?"): its own text, signed
// with one touch, in the one form every copy of Ref4ree already checks for these, and sent to the box the builder's
// command waits on. Nothing a computer checks changes, so no copy of Ref4ree needs a new release for it.
export function askText(what, h) {
  if (!["file", "excuse", "licence", "setting", "device"].includes(what.purpose)) throw new Error("unknown purpose");
  return enc.encode(`ref4ree ${what.purpose}\n${what.project}\n${what.key}\n${h}\n`);
}
export function askCode(what, h, assertion) {
  return JSON.stringify({ key: what.key, h, authData: assertion.authData, clientData: assertion.clientData, signature: assertion.signature });
}

// The list one touch approves: each ticked item's own text, by its SHA-256, a line each.
export async function listOf(whats) {
  const items = [];
  for (const what of whats) {
    const h = await itemHash(what);
    items.push({ what, h, line: hex(await sha(itemText(what, h))) });
  }
  return { items, text: enc.encode("ref4ree list\n" + items.map((i) => i.line + "\n").join("")) };
}

// Each computer's approval code from the one touch: its own item, the whole list, and his device's signature.
export function codes(list, assertion) {
  const lines = list.items.map((i) => i.line);
  return list.items.map((i) => ({ number: i.what.number, code: JSON.stringify({ key: i.what.key, h: i.h, list: lines, ...assertion }) }));
}

// The session the service handed back after #, taken only if it carries the mark this page made when it sent him to
// sign in: a link carrying someone else's session cannot sign this device in as them.
export function takeSession(hash, mark) {
  const got = new URLSearchParams(hash.replace(/^#/, ""));
  const session = got.get("session");
  if (!session || !mark || got.get("ps") !== mark || !/^[A-Za-z0-9_-]{20,100}$/.test(session)) return null;
  return session;
}

export function newMark() {
  const b = new Uint8Array(24);
  crypto.getRandomValues(b);
  return b64(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// What the page shows of the owner's linked computers: how many of his licence's places are used, and each computer,
// oldest first, with when it was linked.
export function computersShown(listed) {
  const rows = [...listed.computers].sort((a, b) => a.created_at - b.created_at)
    .map((c) => ({ id: c.id, name: c.name, since: "Linked " + new Date(c.created_at * 1000).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }) }));
  return { heading: `${rows.length} of ${listed.most} computers linked`, rows };
}

// A sign-in this page started is also kept by the service for this page to collect by its own mark: an iPhone's Home
// Screen app keeps its storage apart from Safari, where GitHub's sign-in comes back. store is the page's localStorage.
// Answers "signed-in", "waiting", "expired" (the service keeps it ten minutes) or "none" (nothing to collect).
export async function collectSignIn(service, store, nowMs) {
  const mark = store.getItem("ref4ree-signin");
  if (store.getItem("ref4ree-session") || !mark) return "none";
  if (nowMs - Number(store.getItem("ref4ree-signin-at") || 0) > 11 * 60 * 1000) { store.removeItem("ref4ree-signin"); return "expired"; }
  const r = await fetch(service + "/inbox/claim", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ps: mark }) }).catch(() => null);
  if (r && r.ok) {
    store.setItem("ref4ree-session", (await r.json()).session);
    store.removeItem("ref4ree-signin");
    return "signed-in";
  }
  if (r && r.status === 400) store.removeItem("ref4ree-signin");
  return "waiting";
}

// The notices switch on this device (docs/OWNER_LIST.md A36): what it says and what its button offers.
// last: what this device's push service answered to the latest notice, as the service kept it (PRESSURE_TEST 343).
export function noticesShown({ pushable, standalone, iphone, permission, on, last }) {
  if (on && last && last.last_at && !(last.last_status >= 200 && last.last_status < 300)) {
    const said = last.last_status ? `answered ${last.last_status}${last.last_said ? ": " + last.last_said : ""}` : `could not be reached${last.last_said ? ": " + last.last_said : ""}`;
    return { say: `Your last notification did not reach this device: its push service ${said.replace(/\.$/, "")}. Until this is fixed, open this page to see what is waiting.`, button: "Turn off notifications" };
  }
  if (!pushable && iphone && !standalone) return { say: "To get notifications on an iPhone, add Ref4ree to your Home Screen: tap the Share button, then Add to Home Screen. Then open Ref4ree from your Home Screen and turn them on there.", button: null };
  if (!pushable) return { say: "This browser cannot show notifications. Open this page in Chrome, Edge or Safari.", button: null };
  if (permission === "denied") return { say: "Notifications are blocked for this page. Allow them for pathion-llc.github.io in this browser's settings, then come back here.", button: null };
  if (on) return { say: "Notifications are on for this device. They say only how many approvals are waiting, never what.", button: "Turn off notifications" };
  return { say: "Get a notification on this device when a builder needs your yes. It says only how many are waiting, never what.", button: "Turn on notifications" };
}

// What the page says after he sends a test notification: what this device's push service answered, and when.
// sent: the service's answer, one entry per device with notifications on; endpoint: this device's address.
export function testShown(sent, endpoint, at) {
  const mine = (sent || []).find((s) => s.endpoint === endpoint);
  const time = at(mine ? mine.sent_at : 0);
  if (!mine) return { say: "No test was sent to this device: the service has no notifications turned on for it. Turn notifications off and on again here.", good: false };
  if (mine.status >= 200 && mine.status < 300) return { say: `Sent at ${time}. This device's push service took it. It should appear here within a minute; if it does not, the delay is between the push service and this device.`, good: true };
  const said = mine.status ? `answered ${mine.status}${mine.said ? ": " + mine.said : ""}` : `could not be reached${mine.said ? ": " + mine.said : ""}`;
  return { say: `Not delivered: at ${time} this device's push service ${said.replace(/\.$/, "")}.`, good: false };
}

export const fromB64u = (s) => unb64(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));

// Which requests wait for him (PLAN.md 2026-12-17, A40): a tick box for each kind a setting can let through. "Says you
// approved", "Business rule" and changes to Ref4ree's own settings or GitHub check always ask, so they have none.
// ref4ree.py holds the same list (DECLARATIONS_NEED_APPROVAL); tests/test_choices.py keeps the two the same.
export const CHOOSABLE = ["no-test", "coverage-only", "new-feature", "version-label", "changes-expectation",
  "removes-test", "runner-config", "new-history", "proven-on"];
export const CHOICE_KEY = "workspace:excuses.json";

// The choice as his computers read it: the kinds ticked for every project, in Ref4ree's own order.
export function choiceData(ticked, at) {
  return JSON.stringify({ at, projects: {}, workspace: CHOOSABLE.filter((k) => ticked.includes(k)) });
}

// The kinds a kept choice ticks: every kind when there is none yet, as Ref4ree asks of every kind until he chooses.
export function choiceTicked(data) {
  let rec = null;
  try { rec = JSON.parse(data); } catch (e) { rec = null; }
  const w = rec && rec.workspace;
  if (Array.isArray(w)) return CHOOSABLE.filter((k) => w.includes(k));
  if (w === "risky") return ["no-test", "coverage-only", "changes-expectation", "removes-test", "runner-config"];
  if (w === "none") return [];
  return CHOOSABLE.slice();
}

// What his device signs for it: the text every copy of Ref4ree checks a setting against, for this very file.
export async function choiceText(data) {
  const h = hex(await sha(enc.encode(data.replace(/\r\n/g, "\n").trim())));
  return { h, text: enc.encode(`ref4ree setting\n\n${CHOICE_KEY}\n${h}\n`) };
}
export function choiceCode(h, assertion) {
  return JSON.stringify({ key: CHOICE_KEY, h, ...assertion });
}

// This device's reading key and other things kept in the browser, by NAME; with VALUE, keeps it. The private half of a
// reading key can never be taken out of the browser. The approvals page and the workspace page both read it here.
export async function kept(name, value) {
  const db = await new Promise((ok, fail) => {
    const r = indexedDB.open("ref4ree-inbox", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("keys");
    r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
  });
  return new Promise((ok, fail) => {
    const t = db.transaction("keys", value === undefined ? "readonly" : "readwrite").objectStore("keys");
    const r = value === undefined ? t.get(name) : t.put(value, name);
    r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
  });
}
