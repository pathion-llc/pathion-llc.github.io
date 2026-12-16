// One approval as the owner reads it (owner, 2026-12-14: "It's not plain English"): which project asks, large and in its
// own colour, which builder on which computer, a plain title and a few plain sentences; the builder's own words and the
// code open with one button. One copy for both pages that show one: the approvals page (pages/inbox/index.html) and the
// one-off approval page (pages/approve/index.html, which loads it from ../inbox/). A plain script, as changes.js is.
(function (out) {
  // what Ref4ree itself says of each kind of ask: a short label and one sentence, which a builder cannot change, so he
  // can check the builder's words against it at a glance (owner, 2026-12-14, and the wording). ref4ree.py holds the same words (ASKS)
  var KINDS = {
    "no-test": ["No test", "Code is changing with no test to prove it works."],
    "coverage-only": ["Test proves nothing new", "The test passes on the old code too, so it doesn't prove this change."],
    "new-feature": ["New feature", "The test failed before only because the feature didn't exist yet."],
    "version-label": ["Version name only", "The test noticed only a new version name, not a change in how things work."],
    "changes-expectation": ["Changed test", "An existing test will now expect a different result."],
    "removes-test": ["Removed test", "An existing test will no longer run."],
    "runner-config": ["Test settings", "The settings that control how tests run are changing."],
    "new-history": ["History restarted", "The project's history starts over, so there's nothing to compare with."],
    "proven-on": ["Proof still to come", "This can't be proven on the builder's computer, so GitHub has to prove it."],
    "owner-approved": ["Says you approved", "The builder says you already approved this. Ref4ree can't confirm it."],
    "business-rule": ["Business rule", "The builder is setting a rule for your business, such as a price or a limit."]
  };
  // the question already in the box when he sends an ask back, to send as it is, add to or replace (owner, 2026-12-14:
  // "yes, build it with those starting messages filled in"). Each begins with the ask's own title
  var QUESTIONS = {
    "business-rule": "why is this needed? Show me what it is now, what it would become, and what you based it on. Don't change it until I approve.",
    "no-test": "why can't this be tested? Write a test, or show me what you tried.",
    "coverage-only": "what does this change fix? Add a test that proves it.",
    "new-feature": "what does this add, and did I ask for it?",
    "version-label": "what else changed besides the name?",
    "changes-expectation": "why was the old result wrong? Show me the old and new results.",
    "removes-test": "what did this test protect, and what protects it now?",
    "runner-config": "why change these settings? Will any test stop running?",
    "new-history": "why start over, and what would be lost?",
    "proven-on": "why can't you prove it on your computer? What happens if GitHub's check fails?",
    "owner-approved": "when did I approve this? Show me my exact words.",
    "file": "why does this file need to change? What happens if it doesn't?",
    "file-removed": "why remove this file? What still uses it?"
  };
  function question(what) {
    var kind = what.purpose === "excuse" ? kindOf(what) : what.new === null ? "file-removed" : "file";
    return "About \"" + words(what).title + "\": " + (QUESTIONS[kind] || "why is this needed?");
  }
  function kindOf(what) { return what.key.replace("declaration:", ""); }
  // a Ref4ree release is asked by Ref4ree itself, with no builder's note
  function isRelease(what) { return what.project === "pathion-llc/ref4ree-release" && what.key === "release.txt"; }
  // asked by Ref4ree itself, outside any project: a release, a licence, a new device
  function isOwn(what) { return isRelease(what) || what.purpose === "licence" || what.purpose === "device"; }
  function ours(what) {
    if (isRelease(what)) { return ["New Ref4ree release", "Once approved, every project's GitHub check runs this release."]; }
    if (what.purpose === "licence") { return ["Ref4ree licence", "A product licence. Whoever holds it can use Ref4ree without paying."]; }
    if (what.purpose === "device") { return ["New device", "Another device that approves as you do. Approve only if you set it up yourself just now."]; }
    if (what.purpose === "excuse") { return KINDS[kindOf(what)] || ["Exception", "The builder asks Ref4ree to let this change through."]; }
    return what.new === null ? ["Protected file removed", "A file you protected is being deleted."]
      : ["Protected file", "A file you protected is changing."];
  }

  // a project that gave no name is called by its folder or GitHub name, made readable
  function readable(id) {
    var last = String(id || "").replace(/^local:/, "").split("/").pop().replace(/[-_.]+/g, " ").trim();
    return last ? last.charAt(0).toUpperCase() + last.slice(1) : "A project";
  }

  // everything the top of an ask says. from: the computer and the time (seconds) as the service has them, when it has them
  function words(what, from) {
    var who = what.who || {}, plain = what.plain || {};
    from = from || {};
    return {
      name: who.name || (isOwn(what) && !isRelease(what) ? "Ref4ree" : readable(what.project)),
      what: who.what || String(what.project || "").replace(/^local:/, ""),
      builder: isOwn(what) ? "Ref4ree" : (who.builder || "A builder") + " on " + (from.computer || who.computer || "a computer"),
      at: from.at || who.at || 0,
      title: plain.title || ours(what)[0],
      say: plain.say || (isOwn(what) ? "" : "This builder sent no plain explanation."),
      label: ours(what)[0], sure: ours(what)[1]
    };
  }

  // each project its own colour, the same each time on this device: its name picks one, and a project whose colour
  // another already has takes the next free one
  var COLOURS = ["#FFB020", "#5BB8FF", "#62D394", "#FF8FB1", "#C39BFF", "#4FD8D0", "#FF9466", "#C6D94A"];
  var SEED = 183;
  function colour(project, store) {
    var sum = SEED, i, had = {};
    for (i = 0; i < project.length; i++) { sum = (Math.imul(sum, 33) ^ project.charCodeAt(i)) >>> 0; }
    var at = (sum >>> 13) % COLOURS.length;
    try { had = JSON.parse(store.getItem("ref4ree-colours")) || {}; } catch (e) { had = {}; }
    if (Object.prototype.hasOwnProperty.call(had, project) && COLOURS[had[project]]) { return COLOURS[had[project]]; }
    var taken = Object.keys(had).map(function (k) { return had[k]; });
    for (i = 0; i < COLOURS.length && taken.indexOf(at) >= 0; i++) { at = (at + 1) % COLOURS.length; }
    had[project] = at;
    try { store.setItem("ref4ree-colours", JSON.stringify(had)); } catch (e) { /* not kept: the colour still shows */ }
    return COLOURS[at];
  }

  function when(at, now) {
    if (!at) { return ""; }
    var d = new Date(at * 1000), time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    return d.toDateString() === now.toDateString() ? time
      : d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + ", " + time;
  }

  function make(tag, className, text) {
    var e = document.createElement(tag);
    if (className) { e.className = className; }
    if (text) { e.textContent = text; }
    return e;
  }

  function lines(rows, visible) {
    var pre = make("pre");
    rows.forEach(function (r) { pre.appendChild(make("span", r[0], visible(r[1]))); });
    return pre;
  }

  // a change as Git shows it: each line marked as put in, taken out, or file and position headings
  function change(text, visible) {
    return lines(text.split("\n").map(function (l) {
      return [/^(diff --git|index |--- |\+\+\+ |@@)/.test(l) ? "head" : l.charAt(0) === "+" ? "add" : l.charAt(0) === "-" ? "del" : "", l];
    }), visible);
  }

  // the full message: the builder's own words, and the exact change
  function full(what, visible) {
    var box = make("div", "full");
    if (what.purpose === "excuse") {
      box.appendChild(make("p", "label", "The builder's exact words, as " + visible(kindOf(what))));
      box.appendChild(make("blockquote", "", visible(what.words)));
      if (typeof what.change === "string") {
        box.appendChild(make("p", "", what.change.trim() ? "Your approval covers exactly this change, and no other. Green lines are put in, red lines are taken out."
          : "Your approval covers a commit that changes no file."));
        if (what.change.trim()) { box.appendChild(change(what.change, visible)); }
      } else if (what.change_files) {
        box.appendChild(make("p", "", "Your approval covers exactly this change, and no other. The change is too long to show here; these are the files it changes:"));
        box.appendChild(lines(what.change_files.map(function (f) { return ["", String(f[0]) + "   +" + Number(f[1]) + " \u2212" + Number(f[2])]; }), visible));
      }
    } else if (what.words !== undefined) {
      box.appendChild(make("p", "label", "Your approval covers exactly these words"));
      var said = make("blockquote", "", visible(what.words)); said.style.whiteSpace = "pre-wrap"; box.appendChild(said);
    } else {
      box.appendChild(make("p", "label", "The file"));
      box.appendChild(make("p", "file", visible(what.key)));
      if (what.new === undefined) {
        // a change too long for a link (2026-11-08): named by its fingerprint and its line counts
        var n = (what.file_lines || []).map(Number);
        box.appendChild(make("p", "", "This change is too long to show here. The file will have " + n[0] + " lines: " + n[1] +
          " put in or changed, " + n[2] + " taken out. Your approval covers exactly this content and no other."));
      } else if (what.new === null) {
        box.appendChild(make("p", "", "This file is removed."));
      } else {
        var bytes = Uint8Array.from(atob(what.new), function (c) { return c.charCodeAt(0); });
        box.appendChild(ref4reeChanges.fileView(ref4reeChanges.fileChanges(what.old, new TextDecoder().decode(bytes)), visible));
      }
    }
    if (what.project) { box.appendChild(make("p", "meta", "Project: " + visible(String(what.project)))); }
    return box;
  }

  // the whole ask, drawn. opts: visible (the page's way of naming letters a person cannot see), from (words above),
  // tick (the inbox's checkbox), and box, anything to show in place of the full message
  function view(what, opts) {
    var visible = opts.visible, w = words(what, opts.from), card = make("div", "ask");
    var band = make("div", "proj"), names = make("div");
    try { card.style.setProperty("--c", colour(String(what.project), localStorage)); } catch (e) { /* the style keeps its own colour */ }
    var dot = make("div", "dot", visible(Array.from(w.name)[0].toUpperCase())); dot.setAttribute("aria-hidden", "true");
    names.appendChild(make("div", "pname", visible(w.name))); names.appendChild(make("div", "pkind", visible(w.what)));
    band.appendChild(dot); band.appendChild(names); card.appendChild(band);
    var who = make("div", "who");
    who.appendChild(make("b", "", visible(w.builder))); who.appendChild(make("span", "", when(w.at, new Date()))); card.appendChild(who);
    var said = make(opts.tick ? "label" : "div", "said"), text = make("div", "saidText");
    if (opts.tick) { said.appendChild(opts.tick); }
    text.appendChild(make("h2", "", visible(w.title))); 
    // an ask he sent back before: what he wrote, and what the builder answers
    (Array.isArray(what.before) ? what.before : []).forEach(function (b) {
      text.appendChild(make("p", "label", "You sent it back")); text.appendChild(make("p", "say yours", visible(String(b.said))));
    });
    if (what.answer) { text.appendChild(make("p", "label", "The builder answers")); text.appendChild(make("p", "say", visible(String(what.answer)))); }
    if (w.say) { text.appendChild(make("p", "label", "The builder says")); text.appendChild(make("p", "say", visible(w.say))); }
    text.appendChild(make("p", "label ours", "Ref4ree says: " + w.label)); text.appendChild(make("p", "say", w.sure));
    said.appendChild(text); card.appendChild(said);
    var more = make("button", "more", "Show the full message"), whole = full(what, visible);
    more.type = "button"; more.setAttribute("aria-expanded", "false"); whole.hidden = true;
    more.onclick = function () {
      whole.hidden = !whole.hidden;
      more.textContent = whole.hidden ? "Show the full message" : "Hide the full message";
      more.setAttribute("aria-expanded", String(!whole.hidden));
    };
    card.appendChild(more); card.appendChild(whole);
    // approved on the approval page, on its own: the one form every copy of Ref4ree checks for these
    if (what.open && /^https:\/\/pathion-llc\.github\.io\/approve\/#/.test(what.open)) {
      var go = make("a", "send", "Open to approve"); go.href = what.open; go.target = "_blank"; go.rel = "noopener"; card.appendChild(go);
    }
    // only a computer that can open his message gives the key it is sealed with
    if (opts.back && what.reply) { sendBack(card, what, opts); }
    return card;
  }

  // "Send back": a no with a message. opts.draft keeps what he has typed if the page draws its list again; opts.back
  // sends it, and says itself what came of it
  var MESSAGE_MOST = 1000;
  function sendBack(card, what, opts) {
    var draft = opts.draft || {}, codex = (what.who || {}).builder === "Codex";
    var open = make("button", "more", "Send back"), box = make("div", "back"), text = make("textarea");
    var send = make("button", "send", "Send back to the builder"), result = make("p", "result");
    open.type = send.type = "button"; text.maxLength = MESSAGE_MOST; text.setAttribute("aria-label", "Your message to the builder");
    text.value = draft.text === undefined ? question(what) : draft.text;
    function set() { box.hidden = !draft.open; open.textContent = draft.open ? "Don't send back" : "Send back"; open.setAttribute("aria-expanded", String(!!draft.open)); }
    open.onclick = function () { draft.open = !draft.open; set(); };
    text.oninput = function () { draft.text = text.value; };
    send.onclick = async function () {
      if (send.disabled) { return; }
      var said = text.value.trim();
      if (!said) { result.className = "result bad"; result.textContent = "Write something for your builder first."; return; }
      send.disabled = text.disabled = true; send.textContent = "Sending\u2026"; result.textContent = "";
      try { await opts.back(await sealReply(what, said), words(what)); send.textContent = "Sent back"; open.hidden = true; }
      catch (e) {
        send.disabled = text.disabled = false; send.textContent = "Send back to the builder";
        result.className = "result bad"; result.textContent = "Not sent: " + e.message;
      }
    };
    box.appendChild(make("h2", "", "Send it back")); box.appendChild(text);
    box.appendChild(make("p", "", codex ? "This is a no. Nothing is approved. Codex gets your message the next time you write to it."
      : "This is a no. Nothing is approved, and your builder starts on your message."));
    box.appendChild(send); box.appendChild(result); set();
    card.appendChild(open); card.appendChild(box);
  }

  // his message, sealed with the key that came inside the ask, so only the computer that asked can read it; tied to this
  // ask's number, so it cannot be handed over as the answer to another. ref4ree.py opens it (_opened_reply)
  function bytes(text) { return Uint8Array.from(atob(text), function (c) { return c.charCodeAt(0); }); }
  function base64(b) { var s = ""; b.forEach(function (v) { s += String.fromCharCode(v); }); return btoa(s); }
  function joined(a, b) { var all = new Uint8Array(a.length + b.length); all.set(a); all.set(b, a.length); return all; }
  async function hmac(key, data) {
    var k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
  }
  async function sealReply(what, said) {
    var enc = new TextEncoder(), key = bytes(what.reply), nonce = crypto.getRandomValues(new Uint8Array(16)), text = enc.encode(said);
    var stream = await hmac(key, joined(enc.encode("ref4ree reply 1 enc"), nonce)), out = new Uint8Array(text.length), i, j;
    for (i = 0; i < text.length; i += 32) {
      var at = new Uint8Array(8); new DataView(at.buffer).setUint32(4, i);
      var block = await hmac(stream, at);
      for (j = 0; j < 32 && i + j < text.length; j++) { out[i + j] = text[i + j] ^ block[j]; }
    }
    var tag = await hmac(await hmac(key, enc.encode("ref4ree reply 1 mac")), joined(joined(enc.encode(what.number || what.box), nonce), out));
    return JSON.stringify({ back: base64(out), n: base64(nonce), t: base64(tag) });
  }

  out.ref4reeAsk = { words: words, colour: colour, when: when, view: view, full: full, question: question };
})(typeof window !== "undefined" ? window : globalThis);
