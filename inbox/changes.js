// What a change to a file does, as the owner reads it before approving (owner, 2026-12-11: a two-line change showed as
// the whole hundred-line file, "who reads all this?"). One copy for both pages that show one: the approvals page
// (pages/inbox/index.html) and the one-off approval page (pages/approve/index.html, which loads it from ../inbox/).
// A plain script, not a module, so the approval page's own plain script can use it; tests/test_inbox_page.py runs it.
(function (out) {
  // the changes in order, as they really are: a line moved is a line taken out and a line put in
  function lineChanges(oldLines, newLines) {
    var n = oldLines.length, m = newLines.length, i, j, same = [];
    for (i = 0; i <= n; i++) { same.push(new Uint32Array(m + 1)); }
    for (i = n - 1; i >= 0; i--) { for (j = m - 1; j >= 0; j--) {
      same[i][j] = oldLines[i] === newLines[j] ? same[i + 1][j + 1] + 1 : Math.max(same[i + 1][j], same[i][j + 1]);
    } }
    var rows = [];
    i = 0; j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && oldLines[i] === newLines[j]) { rows.push(["same", newLines[j]]); i++; j++; }
      else if (j < m && (i === n || same[i][j + 1] >= same[i + 1][j])) { rows.push(["add", newLines[j]]); j++; }
      else { rows.push(["del", oldLines[i]]); i++; }
    }
    return rows;
  }

  // in each run of changed lines the old lines come first, then the new ones that replace them, as a person reads a
  // change: what it was, then what it becomes
  function oldFirst(rows) {
    var out = [], run = [];
    function flush() {
      run.forEach(function (r) { if (r[0] === "del") { out.push(r); } });
      run.forEach(function (r) { if (r[0] === "add") { out.push(r); } });
      run = [];
    }
    rows.forEach(function (r) { if (r[0] === "same") { flush(); out.push(r); } else { run.push(r); } });
    flush();
    return out;
  }

  // only what changed, with AROUND unchanged line either side for context; every longer stretch of unchanged lines is
  // one ["gap", count] row. A file put in whole shows whole: every line of it is a change.
  var AROUND = 1;
  function fileChanges(oldText, newText) {
    var rows = oldFirst(lineChanges(oldText === "" ? [] : oldText.split("\n"), newText === "" ? [] : newText.split("\n")));
    var near = rows.map(function () { return false; });
    rows.forEach(function (r, i) {
      if (r[0] === "same") { return; }
      for (var k = Math.max(0, i - AROUND); k <= Math.min(rows.length - 1, i + AROUND); k++) { near[k] = true; }
    });
    var shown = [], gap = 0;
    rows.forEach(function (r, i) {
      if (near[i]) { if (gap) { shown.push(["gap", gap]); gap = 0; } shown.push(r); } else { gap++; }
    });
    if (gap) { shown.push(["gap", gap]); }
    return { shown: shown, all: rows,
             added: rows.filter(function (r) { return r[0] === "add"; }).length,
             removed: rows.filter(function (r) { return r[0] === "del"; }).length };
  }

  // the words on a gap row
  function gapWords(count) { return "\u22ef " + count + (count === 1 ? " line that stays the same" : " lines that stay the same"); }

  function lines(n) { return n + (n === 1 ? " line" : " lines"); }

  // the plain words above the lines: how much changes, and how to read the colours
  function summary(c) {
    if (!c.added && !c.removed) { return "Nothing in this file changes."; }
    var how = !c.removed ? lines(c.added) + " added." : !c.added ? lines(c.removed) + " removed."
      : c.added === c.removed ? lines(c.added) + " changed."
      : lines(c.removed) + " replaced by " + lines(c.added) + ".";
    var key = !c.removed ? " The new lines are in green." : !c.added ? " The removed lines are in red."
      : " Red shows the line as it was, green shows it as it will be.";
    return how + key;
  }

  // the change drawn on a page: the sentence, the changed lines, and a button for the whole file when lines are left out.
  // visible: the page's own way of naming letters a person cannot see.
  function fileView(c, visible) {
    var box = document.createElement("div"); box.className = "change";
    var say = document.createElement("p"); say.className = "changeSay"; say.textContent = summary(c); box.appendChild(say);
    var pre = document.createElement("pre"); box.appendChild(pre);
    function draw(rows) {
      pre.textContent = "";
      // the indent every line shown shares is left out, so a phone's narrow screen holds more of each line
      var cut = Math.min.apply(null, rows.filter(function (r) { return r[0] !== "gap" && r[1].trim(); })
        .map(function (r) { return r[1].length - r[1].replace(/^ +/, "").length; }).concat([Infinity]));
      if (cut === Infinity) { cut = 0; }
      rows.forEach(function (r) {
        if (r[0] !== "gap") { r = [r[0], r[1].slice(Math.min(cut, r[1].length - r[1].replace(/^ +/, "").length))]; }
        var s = document.createElement("span");
        if (r[0] !== "same") { s.className = r[0]; }
        s.textContent = r[0] === "gap" ? gapWords(r[1]) : (r[0] === "add" ? "New  " : r[0] === "del" ? "Was  " : "     ") + visible(r[1]);
        pre.appendChild(s);
      });
    }
    draw(c.shown);
    if (c.shown.some(function (r) { return r[0] === "gap"; })) {
      var whole = document.createElement("button"); whole.type = "button"; whole.className = "whole";
      whole.textContent = "Show the whole file";
      var open = false;
      whole.onclick = function () { open = !open; draw(open ? c.all : c.shown); whole.textContent = open ? "Show only the changes" : "Show the whole file"; };
      box.appendChild(whole);
    }
    return box;
  }

  out.ref4reeChanges = { lineChanges: lineChanges, fileChanges: fileChanges, gapWords: gapWords, summary: summary,
                         fileView: fileView };
})(typeof window !== "undefined" ? window : globalThis);
