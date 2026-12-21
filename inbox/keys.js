// Which passkey signs, and whether Ref4ree trusts it: known before anything is sent (PRESSURE_TEST 493, 2026-12-21: his
// phone had gained a second passkey, which looks just like the first, and offered that one; the page said "Approved", the
// request left his inbox, and each computer refused the answer without a word to him). His device is asked for a passkey
// Ref4ree trusts, by name, so no other is offered; an answer no trusted passkey signed is refused here, and the request
// goes on waiting. The approval page, the inbox and the workspace page all use this one copy.

// Pathion's own devices, public halves only: a computer that does not yet send its trusted passkeys with a request
// (before the release after 2026-12-21) says nothing of whom it trusts, so for Pathion's own projects they are here.
var REF4REE_LISTED = [
  { id: "HtLypIYhWCxyfDBA3xJNjg", publicKey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEbKYKbggwFgAe7OYsb4r1Lpl+s97M+1U97Q5MqAErU3SbzOeakBYzrZEdbBDlYhSmHMr36Q9yB7VuXpNtqv2q8w==" },
  { id: "cLJEGi6I3xHJ2zslc0zYeQ", publicKey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEvM9K3VcQ6DYneAtyCWpmE9wfW5gQtZLsTbJcR7I0CfTadKM0akqXebfUmxJTVFMtYwp3bpZ0ZOQ7xV8nyBJBmw==" },
  { id: "u6fSiTa2AJ4zvRRw0UmZVF1o9gs", publicKey: "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEgZHTRZsthb+oYy+cTaUNVOVFmftoUpYSm6hs+gQARkTKhEjyYCa5wVNonXIuIMfB+iauQO8PyEYn9I+Z23ipIg==" }
];
var REF4REE_LISTED_FOR = /^(waltrsimmons-cell|pathion-llc)\//;
var REF4REE_STRANGER = "your device used a passkey Ref4ree does not trust. Nothing was sent, and the request still waits for you. Tap again and choose another Ref4ree passkey, or approve on another of your devices.";

function ref4reeRemembered() {                  // the ids of passkeys that signed here and were trusted, newest first
  try { var k = JSON.parse(localStorage.getItem("ref4ree-trusted")); return Array.isArray(k) ? k : []; } catch (e) { return []; }
}

// What is known of the passkeys that count for these requests: their public keys (null: not known), and the ids to ask for
function ref4reeTrusted(whats) {
  var keys = [], known = false;
  whats.forEach(function (w) {
    if (w && Array.isArray(w.trusted) && w.trusted.length) { known = true; keys = keys.concat(w.trusted); }
    else if (w && REF4REE_LISTED_FOR.test(w.project || "")) { known = true; keys = keys.concat(REF4REE_LISTED.map(function (k) { return k.publicKey; })); }
  });
  var ids = ref4reeRemembered().concat(REF4REE_LISTED).filter(function (k) { return known ? keys.indexOf(k.publicKey) >= 0 : REF4REE_LISTED.indexOf(k) < 0; });
  return { keys: known ? keys : null, ids: ids.map(function (k) { return k.id; }).filter(function (id, i, all) { return all.indexOf(id) === i; }) };
}

function ref4reeBytes(s) { return Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), function (c) { return c.charCodeAt(0); }); }
function ref4reeText(buf) { var s = "", a = new Uint8Array(buf); for (var i = 0; i < a.length; i++) { s += String.fromCharCode(a[i]); } return btoa(s); }

// a signature comes in one form (DER) and the browser checks another (two fixed-length numbers)
function ref4reeRaw(der) {
  var d = new Uint8Array(der), at = 2, out = new Uint8Array(64);
  if (d[1] & 0x80) { at += d[1] & 0x7f; }
  [0, 32].forEach(function (to) {
    var len = d[at + 1], v = d.slice(at + 2, at + 2 + len);
    at += 2 + len;
    while (v.length > 32 && v[0] === 0) { v = v.slice(1); }
    out.set(v, to + 32 - v.length);
  });
  return out;
}

async function ref4reeSignedBy(publicKey, response) {
  try {
    var key = await crypto.subtle.importKey("spki", ref4reeBytes(publicKey), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    var auth = new Uint8Array(response.authenticatorData), client = new Uint8Array(await crypto.subtle.digest("SHA-256", response.clientDataJSON));
    var signed = new Uint8Array(auth.length + client.length); signed.set(auth, 0); signed.set(client, auth.length);
    return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, ref4reeRaw(response.signature), signed);
  } catch (e) { return false; }                 // one damaged key must not stop the others being tried
}

// One touch of his device over CHALLENGE for the requests WHATS: { authData, clientData, signature }, base64. Throws
// REF4REE_STRANGER, with nothing sent, when it is known whom to trust and none of them signed.
// ASK_DEVICE: the page's own call to its device, when it makes one.
async function ref4reeTouch(challenge, whats, ask_device) {
  var trusted = ref4reeTrusted(whats || []);
  var ask = { rpId: location.hostname, challenge: challenge, userVerification: "required" };
  if (trusted.ids.length) { ask.allowCredentials = trusted.ids.map(function (id) { return { type: "public-key", id: ref4reeBytes(id) }; }); }
  var g = await (ask_device ? ask_device({ publicKey: ask }) : navigator.credentials.get({ publicKey: ask }));
  if (trusted.keys) {
    var by = null;
    for (var i = 0; i < trusted.keys.length && !by; i++) { if (await ref4reeSignedBy(trusted.keys[i], g.response)) { by = trusted.keys[i]; } }
    if (!by) { throw new Error(REF4REE_STRANGER); }
    var id = ref4reeText(g.rawId).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    try { localStorage.setItem("ref4ree-trusted", JSON.stringify([{ id: id, publicKey: by }].concat(ref4reeRemembered().filter(function (k) { return k.id !== id; })).slice(0, 8))); } catch (e) {}
  }
  return { authData: ref4reeText(g.response.authenticatorData), clientData: ref4reeText(g.response.clientDataJSON), signature: ref4reeText(g.response.signature) };
}
