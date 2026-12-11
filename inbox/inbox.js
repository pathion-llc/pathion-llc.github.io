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
