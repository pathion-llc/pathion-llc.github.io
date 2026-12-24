// His workspace on his screen (PLAN.md 2026-12-17, step 3): the workspace page his PC shows, with its Home, Computers,
// Projects and History, drawn here from each linked computer's latest report as it opened on this device. Every word
// about a project or a card is the computer's own, worked out there by the code the PC page uses (ref4ree.py
// workspace_view); this file only puts the computers together and says times as of now. The few rules it holds itself
// are the PC page's, copied, and tests/test_workspace_screen.py holds each copy to the original.

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
  "November", "December"];
const pad = (n) => String(n).padStart(2, "0");
const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const daysBetween = (d, now) => Math.round((midnight(now) - midnight(d)) / 86400000);
const clock = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

// ref4ree.py _ws_when: "Today 15:14", "Yesterday 17:05", "Wednesday 13:02" within a week, else "21 Oct 13:02"
export function when(t, now) {
  if (t === null || t === undefined) return "never";
  const d = new Date(t * 1000), days = daysBetween(d, now);
  const day = days === 0 ? "Today" : days === 1 ? "Yesterday" : days > 1 && days < 7 ? DAYS[d.getDay()]
    : `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
  return `${day} ${clock(d)}`;
}

// ref4ree.py _ws_in_sentence
export const inSentence = (text) => text.startsWith("Today") || text.startsWith("Yesterday")
  ? text[0].toLowerCase() + text.slice(1) : text;

// ref4ree.py _ws_group
export function group(t, now) {
  const d = new Date(t * 1000), days = daysBetween(d, now);
  return days <= 0 ? "Today" : days === 1 ? "Yesterday" : days < 7 ? "Earlier this week"
    : `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

// the time beside an event in History: the clock today and yesterday, the weekday too further back
export function histTime(t, g) {
  const d = new Date(t * 1000);
  return g === "Today" || g === "Yesterday" ? clock(d) : `${DAYS[d.getDay()].slice(0, 3)} ${clock(d)}`;
}

// ref4ree.py _ws_subline: never "every project is protected" while something is switched off, or not on GitHub
export function subline(n, off, unguarded, computers = 1) {
  if (!computers) return "No computer has reported to your workspace yet, so nothing here is shown as checked.";
  if (n) return "Everything else is checked and up to date." + (off ? ` ${off} switched off: see below.` : "");
  if (off) return `Nothing needs you, but ${off} ${off === 1 ? "is" : "are"} switched off: commits there are not checked.`;
  if (unguarded) {
    const one = unguarded === 1;
    return `Nothing needs you. Every commit is checked on its computer; ${unguarded} ${one ? "project is" : "projects are"} `
      + `not on GitHub, so nothing checks ${one ? "its" : "their"} pushes a second time.`;
  }
  return "Every computer is checking and every project is protected.";
}

// The card a computer silent too long gets (ref4ree.py, the page's "silent" card): made here, as a silent computer
// sends nothing. Its words about what it last ran and how to update it are the computer's own.
// ref4ree.py _ws_since: "since Monday 20:38"
export function since(c, now) {
  return "since " + inSentence(when(c.at, now));
}

function neverCard(w, now) {
  return [["chip", "Never reported"], ["h3", `${w.name} has never reported`],
    ["where", `Linked: ${when(w.linked_at, now)}`],
    ["p", "It is linked to your account, but nothing has come from it since. Check it is switched on and Ref4ree is "
      + "still installed and running on it."]];
}

function silentCard(c, now) {
  return [["chip", "No news"], ["h3", `No news from ${c.name} ${since(c, now)}`],
    ["where", `Last heard from: ${when(c.at, now)}`],
    ["p", "Check it is switched on and Ref4ree is still installed." + c.silent_said],
    ["fixline", `Fix: update it. On ${c.name}, run:`], ["cmd", c.update_cmd],
    ["after", "It updates only the computer it runs on. If it is off, switch it on first."]];
}

// What is using his GitHub minutes (PLAN.md 2026-12-18; PRESSURE_TEST 438), from the service's /minutes. A card when GitHub
// would not start a project's last run, so pushes there are no longer checked on GitHub, and a warning once the month's
// minutes reach the level the service gives. Each names every workflow's minutes, largest first, so he sees whether it
// is Ref4ree's check or the project's own work: found 2026-12-18, VeriSeam's own release workflow had used about 2,140
// minutes and Ref4ree's check 2, and only the workshop could tell.
const n = (x) => Number(x).toLocaleString("en-US");
function spentOn(p) {
  return p.workflows.map((w) => `${w.name}: ${n(w.minutes)} minute${w.minutes === 1 ? "" : "s"}, ${n(w.runs)} run${w.runs === 1 ? "" : "s"}`).join("\n");
}
function ours(p) {
  const r = p.workflows.find((w) => w.name === "Ref4ree");
  return r ? r.minutes : 0;
}
export function minutesCards(minutes, now) {
  if (!minutes || !minutes.read || !Array.isArray(minutes.projects)) return [];
  const cards = [];
  for (const p of minutes.projects) {
    if (!p.refused) continue;
    const top = p.workflows[0];
    cards.push([["chip", "GitHub minutes"], ["h3", `${p.repo}: GitHub has stopped running its checks`],
      ["where", `Since: ${when(p.refused.at, now)}`],
      ["p", `Pushes to ${p.repo} are not being checked on GitHub. GitHub said: "${p.refused.said}"`],
      ["p", `This month's GitHub minutes, by workflow:`], ["pre", spentOn(p)],
      ["p", `Ref4ree's check used ${n(ours(p))} of them.` + (top && top.name !== "Ref4ree"
        ? ` Most went to ${top.name}, the project's own workflow.` : "")
        + " Commits on your computers are still checked by Ref4ree."],
      ["fixline", "Fix: on GitHub, Settings, Billing and licensing: raise the spending limit or wait for next month's"
        + " minutes." + (top && top.name !== "Ref4ree" ? ` Or have ${top.name} run less often.` : "")]]);
  }
  // Ref4ree's GitHub check switched off on GitHub itself, not with his switch: pushes there go unchecked, and he did
  // not choose it (PLAN.md 2026-12-18, "A GitHub tab")
  for (const p of minutes.projects) {
    if (!p.check || p.check.state === "active" || p.check.state === "none" || p.check.off_by_owner) continue;
    cards.push([["chip", "GitHub check"], ["h3", `${p.repo}: Ref4ree's GitHub check was switched off on GitHub`],
      ["p", `Pushes to ${p.repo} are not checked on GitHub. It was switched off on GitHub itself, not with your switch`
        + " in Ref4ree. Anyone who can change the project on GitHub can do that, an AI builder signed in as you included."
        + " Commits on your computers are still checked by Ref4ree."],
      ["fixline", "Fix: in the GitHub tab, turn it back on, or keep it off there with your own switch."]]);
  }
  // Ref4ree's GitHub check ran on his last push and did not pass (PLAN.md 2026-12-18, "A failed Ref4ree check reaches
  // his screen"): found that day, Ref4ree's own check failed on every push for a day and nothing told him. A run
  // GitHub would not start for billing is the card above, not this one
  for (const p of minutes.projects) {
    if (!checkFailed(p)) continue;
    const r = p.last_run, why = failedWhy(p);
    cards.push([["chip", "GitHub check"], ["h3", why.h3],
      ["where", r.title ? `Push: ${r.title}, ${when(r.at, now)}` : `Ran ${when(r.at, now)}`],
      ["p", why.p + " Until a push passes, GitHub shows that project's latest work as failing. Commits on your"
        + " computers are still checked by Ref4ree."],
      ["fixline", why.fix],
      ...(why.builder ? [["builder", why.builder]] : []),
      ["link", r.url, WORDS.checkFailedOpen]]);
  }
  return cards;
}

// What the failed-check card says, from why GitHub's record says it failed (PLAN.md 2026-12-18, "A failed check says
// why"): every card said "a commit was refused, or the tests failed", which was wrong for most (PRESSURE_TEST 456)
export function failedWhy(p) {
  const r = p.last_run, repo = p.repo, why = String(r.why || "");
  if (r.kind === "not_started" && !why) return {
    h3: `${repo}: GitHub did not run Ref4ree's check on the last push`,
    p: "GitHub stopped the check before it started, so the push was not judged. No commit was refused, and there is"
      + " nothing to approve. GitHub does not let Ref4ree read why. The usual reason is that the month's Actions budget"
      + " is used up.",
    fix: "Fix: on GitHub, Settings, Billing and licensing, Budgets and alerts: if the Actions budget is used up, raise"
      + " it. Then open the check on GitHub and tap Re-run all jobs." };
  if (r.kind === "not_started") return {
    h3: `${repo}: GitHub did not run Ref4ree's check on the last push`,
    p: `GitHub stopped the check before it started, so the push was not judged. GitHub said: "${why}"`,
    fix: /budget|spending limit|payments|billing/i.test(why)
      ? "Fix: on GitHub, Settings, Billing and licensing: raise the Actions budget or spending limit, then push again."
      : "Fix: open it on GitHub to see why GitHub did not start it, then push again." };
  if (r.kind === "fetch") return {
    h3: `${repo}: Ref4ree's GitHub check could not start`,
    p: `This project has an old copy of Ref4ree's GitHub check. It fetches Ref4ree from a place GitHub cannot reach`
      + ` (GitHub said: "${why}"), so the push was not judged.`,
    fix: "Fix: tap Fix all on Home. Ref4ree replaces the old check with the current one on the computer that has this"
      + " project; you approve it once in Approvals, and it is pushed." };
  if (r.kind === "licence") return {
    h3: `${repo}: Ref4ree on GitHub has no licence for this project`,
    p: "Ref4ree on GitHub would not judge the push, because it has no valid licence for this project: "
      + why.replace(/^.*no valid licen[cs]e:\s*/, "").replace(/\s*Ask Ref4ree's owner.*$/, ""),
    fix: "Fix: tap Fix all on Home. Ref4ree gives the project's GitHub check a licence of its own from your account, and"
      + " the next push is judged." };
  if (r.kind === "tests") {
    const m = why.match(/(\d+) of (\d+) test files? fail/);
    const names = (why.split(": ").slice(1).join(": ") || "").split("; ").map((x) => x.replace(/\s*\(.*$/, "")).filter(Boolean);
    return {
      h3: `${repo}: the project's own tests fail on GitHub`,
      p: "No commit was refused. " + (m ? `At the pushed commit, ${m[1]} of the project's ${m[2]} test files fail on GitHub`
        : "Some of the project's tests fail on GitHub") + (names.length ? `, for example ${names.slice(0, 3).join(", ")}` : "")
        + ". Some may need things only your computers have, such as a browser or a live website.",
      fix: "Fix: the project's builder makes those tests pass on GitHub, then pushes again.",
      builder: `Ref4ree's GitHub check fails on ${repo}` + (r.url ? ` (${r.url})` : "") + `: ${why}. Make those tests pass`
        + " on GitHub: install what they need in the check's PROJECT SETUP, or, for a test that only works on your"
        + " computer, take it out of \"tests\" in .ref4ree.json with a one-line reason. Commit through Ref4ree, push, and"
        + " confirm the GitHub run passes." };
  }
  if (r.kind === "refused") return {
    h3: `${repo}: Ref4ree refused a commit in the last push`,
    p: `Ref4ree's check on GitHub refused a commit in the last push. It said: "${why}"`,
    fix: "Fix: the project's builder fixes that commit, then pushes again.",
    builder: `Ref4ree's GitHub check refused a commit on ${repo}` + (r.url ? ` (${r.url})` : "") + `: ${why}. Fix that`
      + " commit so Ref4ree allows it, never claiming an approval the owner has not given on his device. Commit through"
      + " Ref4ree, push, and confirm the GitHub run passes." };
  return {
    h3: `${repo}: Ref4ree's GitHub check failed on the last push`,
    p: why ? `Ref4ree's check on GitHub did not pass. GitHub said: "${why}"`
      : "Ref4ree's check on GitHub did not pass, and GitHub has not yet said why.",
    fix: "Fix: open the check on GitHub to see what failed, then fix that and push again." };
}

// Ref4ree's check ran on the last push and did not pass; a run GitHub would not start for billing is told apart
const FAILED = ["failure", "timed_out", "startup_failure"];
export function checkFailed(p) {
  const r = p.last_run;
  if (!r || !FAILED.includes(r.conclusion)) return false;
  if (p.check && p.check.state !== "active") return false;       // switched off: no push is checked to fail
  return !(p.refused && p.refused.at >= r.at);
}

// The GitHub tab (owner, 2026-12-18: "it needs to have its own tab ... it shouldn't be buried"): this month's minutes
// per project and workflow, and Ref4ree's GitHub check switched off and on per project, the cost of each said at it.
function checkRow(p, m) {
  const c = p.check;
  if (!c) return h("p", { class: "gnote" }, WORDS.checkUnread);
  if (c.state === "none") return h("p", { class: "gnote" }, WORDS.checkNone);
  const on = c.state === "active";
  const row = h("div", { class: "gcheck" },
    h("div", { class: "gstate" }, h("span", { class: "pill " + (on ? "p-ison" : "p-isoff") }, on ? WORDS.checkPillOn : WORDS.checkPillOff),
      h("span", { class: "gsay" + (on ? "" : " goff") },
        on ? WORDS.checkOn : c.off_by_owner ? WORDS.checkOffByYou(when(c.switched_at, m.now)) : WORDS.checkOffOutside)),
    on ? null : h("p", { class: "gnote" }, WORDS.checkOnGain));
  if (m.githubSwitch) {
    const b = h("button", { class: "switchgo " + (on ? "go-off" : "go-on"), type: "button" }, on ? WORDS.checkTurnOff : WORDS.checkTurnOn);
    b.onclick = () => m.githubSwitch(p.repo, !on, b);
    row.append(b);
    if (!on && !c.off_by_owner) {
      const keep = h("button", { class: "switchgo go-off", type: "button" }, WORDS.checkKeepOff);
      keep.onclick = () => m.githubSwitch(p.repo, false, keep);
      row.append(keep);
    }
  }
  return row;
}

// one project on the GitHub tab: its name and minutes large, a bar of its share of the month with Ref4ree's part in
// amber, each workflow's minutes, and the switch with what it costs (owner, 2026-12-18: "easy to read, easy to
// understand, easy functionality if a button needs to be pushed")
function githubCard(p, m, all) {
  const total = p.workflows.reduce((t, w) => t + w.minutes, 0), mine = ours(p);
  const share = all ? Math.max(total ? 2 : 0, Math.round((100 * total) / all)) : 0;
  const off = p.check && p.check.state !== "active" && p.check.state !== "none";
  return h("article", { class: "comp gproj" + (off ? " isoff" : p.refused || checkFailed(p) ? " silent" : "") },
    p.refused ? h("div", { class: "offband", style: "background:#FFB020" }, WORDS.githubStopped) : null,
    h("div", { class: "ghead" },
      h("div", { class: "gname" }, h("h3", null, p.repo.split("/").pop()), h("span", { class: "gowner" }, p.repo),
        p.private === null ? null : h("span", { class: "pill p-grey", style: "align-self:flex-start" }, p.private ? WORDS.private_ : WORDS.public_)),
      h("div", { class: "gmins" }, h("b", null, n(total)), h("span", null, WORDS.minutesWord(total)))),
    all && total ? h("div", { class: "gbar", role: "img", "aria-label": WORDS.shareSaid(share, n(mine)) },
      h("div", { style: `width:${share}%` }, h("div", { class: "gours", style: `width:${total ? Math.round((100 * mine) / total) : 0}%` }))) : null,
    p.workflows.length ? h("div", { class: "gflows" }, p.workflows.map((w) => h("div", { class: "gflow" + (w.name === "Ref4ree" ? " gref" : "") },
      h("span", { class: "gdot" }), h("span", null, `${w.name}: ${n(w.minutes)} minute${w.minutes === 1 ? "" : "s"}, ${n(w.runs)} run${w.runs === 1 ? "" : "s"}`)))) : null,
    p.private === false && total ? h("p", { class: "gnote" }, WORDS.publicFree) : null,
    checkFailed(p) ? h("div", { class: "gfail" }, h("span", { class: "gsay goff" }, WORDS.checkFailedSay(when(p.last_run.at, m.now), failedWhy(p).h3.slice(p.repo.length + 2))),
      /^https:\/\/github\.com\//.test(p.last_run.url)
        ? h("a", { class: "golink", href: p.last_run.url, target: "_blank", rel: "noopener" }, WORDS.checkFailedOpen) : null) : null,
    checkRow(p, m));
}

export function githubView(m) {
  const g = m.minutes;
  const out = [h("section", { class: "top" }, h("div", null, h("h1", { class: "big" }, "GitHub"),
    h("p", { class: "intro" }, WORDS.githubIntro)))];
  if (!g || !g.read || !Array.isArray(g.projects)) return [...out, h("p", { class: "intro" }, WORDS.githubUnread)];
  const total = (p) => p.workflows.reduce((t, w) => t + w.minutes, 0);
  const priv = g.projects.filter((p) => p.private);
  const ref = priv.reduce((t, p) => t + ours(p), 0), own = g.used - ref;
  const checks = g.projects.filter((p) => p.check && p.check.state !== "none");
  const offN = checks.filter((p) => p.check.state !== "active").length;
  const month = MONTHS[Number(g.month.slice(5, 7)) - 1] + " " + g.month.slice(0, 4);
  const over = g.used > g.included;
  const tile = (label, count, small, cls) => h("div", { class: "card" + (cls || "") }, h("span", { class: "label" }, label),
    h("span", { class: "n64" }, count), h("small", null, small));
  out.push(h("section", { class: "summary gsum", "aria-label": "GitHub minutes" },
    h("div", { class: "panel " + (over ? "need" : "clear") },
      h("span", { class: "label" }, WORDS.githubBig),
      h("span", { class: "n88" }, n(g.used)),
      h("span", { style: "font-size:17px;font-weight:700" }, WORDS.githubUsed(month)),
      h("span", { style: "font-size:14px;font-weight:500;line-height:1.45" }, WORDS.githubPlan(n(g.included)), " ",
        h("a", { href: "https://github.com/settings/billing", target: "_blank", rel: "noopener",
          style: "color:inherit;font-weight:800" }, WORDS.githubBill))),
    tile(WORDS.tileOurs, n(ref), WORDS.tileOursSmall(g.used ? Math.round((100 * ref) / g.used) : 0), " gtref"),
    tile(WORDS.tileOwn, n(own), WORDS.tileOwnSmall),
    tile(WORDS.tileChecks, `${checks.length - offN} on`, offN ? WORDS.tileChecksOff(offN) : WORDS.tileChecksAll, offN ? " offc" : "")));
  if (!g.complete) out.push(h("p", { class: "body", style: "color:#FFB020" }, WORDS.githubReading));
  const shown = g.projects.filter((p) => total(p) >= 10 || (p.check && p.check.state !== "none") || p.refused)
    .sort((a, b) => total(b) - total(a) || (a.repo < b.repo ? -1 : 1));
  const top = shown.length ? total(shown[0]) : 0;
  out.push(h("section", { class: "sec", "aria-labelledby": "went" }, h("h2", { id: "went" }, WORDS.githubWent),
    h("p", { class: "body", style: "color:#A8A8A4;margin-top:-6px" }, WORDS.githubWentSay),
    shown.length ? h("div", { class: "cards" }, shown.map((p) => githubCard(p, m, top))) : h("p", { class: "intro" }, WORDS.githubNothing)));
  const quiet = g.projects.filter((p) => !shown.includes(p)).map((p) => p.repo.split("/").pop() + (total(p) ? ` (${n(total(p))})` : ""));
  if (quiet.length) out.push(h("p", { class: "gnote" }, WORDS.githubQuiet(quiet.join(", "))));
  return out;
}

// Everything the four views show, from the reports as they opened here (view null: this device could not open it)
// and the computers linked to his account. NOW: a Date.
// SWITCHED: his switch list as the service keeps it ({off: [records], at}), or null. A computer switched off is "Off",
// and what its last report said needs him is not counted: Ref4ree is not checking there (owner, 2026-12-17).
export function switchedOff(switched, now, projects = false) {
  const off = new Map();
  for (const x of (switched && Array.isArray(switched.off) ? switched.off : [])) {
    const r = typeof x === "string" ? { target: x, until: null } : x || {};
    if (typeof r.target !== "string" || r.target.includes(":") !== projects) continue;
    if (r.until && Date.parse(r.until) <= now.getTime()) continue;
    off.set(r.target, r);
  }
  return off;
}

// what leaves the "Fixing" list on Home: the one place to change it (proposed decision, awaiting owner, 2026-12-20)
export const FIXING_HIDES = ["fixed"];

export function workspaceModel(opened, linked, now, switched = null, fixList = null, minutes = null) {
  const computers = [], projects = [], cards = [], history = [], unread = [];
  const off = switchedOff(switched, now), offProjects = switchedOff(switched, now, true);
  for (const r of opened) {
    const v = r.view;
    if (!v || v.v !== 2) { unread.push({ name: r.computer, at: r.at, off: off.get(r.computer) || null }); continue; }
    const c = { ...v.computer, name: r.computer, off: off.get(r.computer) || null };
    c.silent = c.at !== null && now.getTime() / 1000 - c.at >= v.silent_after_h * 3600;
    c.quiet = c.at !== null && now.getTime() / 1000 - c.at >= v.quiet_after_h * 3600;
    computers.push(c);
    // a project he switched off since this report is off on his screen too, and counts nothing (PRESSURE_TEST 427)
    const isOff = (p) => !!c.off || (typeof p.target === "string" && offProjects.has(p.target));
    // its badge says it is off, never the warning its last report gave, and it is listed after the projects that are
    // checked (found 2026-12-17: inocula-design, switched off, still wore "GitHub check missing" at the top of its list)
    const mine = v.projects.map((p) => ({ ...p, computer: c.name, stale: c.quiet,
      ...(isOff(p) ? { attn: false, off: true, fix: null, protected: false, unguarded: false,
        chips: [["c-isoff", WORDS.projectOff]], local: [WORDS.projectOffLocal, "#FF7A70"] } : {}) }));
    projects.push(...mine.filter((p) => !p.off), ...mine.filter((p) => p.off));
    const offNames = new Set(v.projects.filter(isOff).map((p) => p.name));
    const forOff = (card) => [...offNames].some((n) => card.some((x) => x[0] === "h3" && String(x[1]).startsWith(n + ":")));
    if (!c.off) for (const card of v.cards) if (!forOff(card)) cards.push({ computer: c.name, parts: card });
    for (const e of v.history) history.push({ ...e, computer: e.computer || c.name });
  }
  computers.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  // an approval only ever moves forward, so the computer that reported last knows the newest one: a computer whose own
  // last report came before it is not "current", whatever that report said (found 2026-12-17: every card said f5f75b4
  // "current" after 171a310 was approved; PRESSURE_TEST 424)
  const latest = computers.filter((c) => c.approved && c.at !== null).sort((a, b) => b.at - a.at)[0];
  for (const c of computers) {
    if (latest && c.approved && c.approved !== latest.approved && c.version !== latest.approved && !c.behind) {
      c.approved = latest.approved;
      c.behind = 1;
      c.version_words = WORDS.olderThan(c.version, latest.approved);
    }
  }
  for (const c of computers) if (c.silent) cards.push({ computer: c.name, parts: silentCard(c, now) });
  history.sort((a, b) => (b.at || 0) - (a.at || 0));
  const reported = new Set([...computers, ...unread].map((c) => c.name));
  // a linked computer that has never reported needs him once it is as late as a silent one (PRESSURE_TEST 425)
  const silentAfter = (opened.find((r) => r.view && r.view.silent_after_h) || { view: { silent_after_h: 2 } }).view.silent_after_h;
  const waiting = (linked || []).filter((l) => !reported.has(l.name)).map((l) => ({ name: l.name, off: off.get(l.name) || null,
    linked_at: l.created_at || null,
    never: !off.get(l.name) && !!l.created_at && now.getTime() / 1000 - l.created_at >= silentAfter * 3600 }));
  for (const w of waiting) if (w.never) cards.push({ computer: w.name, parts: neverCard(w, now) });
  for (const parts of minutesCards(minutes, now)) cards.push({ computer: "GitHub", parts });
  const offs = projects.filter((p) => p.off);
  // what "Fix all" fixes: what Ref4ree can fix by itself and is not already fixing (PLAN.md 2026-12-17)
  // one he has already asked for shows as being prepared at once, never as a button to tap again, until its computer
  // says where it is (found 2026-12-17 testing "Fix all": the button stayed until the next report)
  const asked = new Set(fixList && Array.isArray(fixList.fix) ? fixList.fix : []);
  for (const p of projects) if (!p.fixing && asked.has(p.target) && p.fixable) p.fixing = { state: "preparing", words: WORDS.fixPreparing };
  // a fix is never "Fixed" while the check it put on GitHub fails there (found 2026-12-20 on moeshun: "Fixed" under
  // Fixing, its failed check a card further down; PRESSURE_TEST 483)
  const runs = new Map((minutes && minutes.read && Array.isArray(minutes.projects) ? minutes.projects : [])
    .map((g) => [String(g.repo || "").toLowerCase(), g]));
  for (const p of projects) {
    const g = p.fixing && p.fixing.state === "fixed" && typeof p.repo === "string" && runs.get(p.repo.toLowerCase());
    if (g && checkFailed(g)) p.fixing = { state: "check_failing", words: WORDS.fixCheckFailing };
  }
  const fixable = projects.filter((p) => p.fixable && !p.off && !p.stale && typeof p.target === "string"
    && !(p.fixing && ["preparing", "waiting", "fixed"].includes(p.fixing.state)));
  // "Fixing" lists only what is still under way: a finished fix leaves it (found 2026-12-20 by the owner: every
  // finished project stayed there saying "Fixed"; PRESSURE_TEST 481). Proposed decision, awaiting owner: DEVIATIONS.md
  const fixing = projects.filter((p) => p.fixing && !p.off && !FIXING_HIDES.includes(p.fixing.state));
  return {
    computers, projects, cards, history, unread, waiting, now, minutes,
    attention: cards.length,
    protectedCount: projects.filter((p) => p.protected).length,
    unguarded: projects.filter((p) => p.unguarded).length,
    off: offs.length,
    fixable, fixing,
  };
}

// the line under the Computers count (ref4ree.py, the Home tab's "cnote")
export function computersNote(m) {
  const recent = m.computers.filter((c) => c.at !== null && !c.quiet).length;
  return `${recent} reported today` + m.computers.filter((c) => c.quiet).map((c) => ` · ${c.name} `
    + (c.silent ? `silent ${since(c, m.now)}` : when(c.at, m.now).split(" ")[0])).join("");
}

// ref4ree.py _ws_why_behind: the line under "N of M computers current"
export function whyBehind(computers) {
  const behind = computers.filter((c) => c.behind), unsaid = computers.filter((c) => !c.approved && !c.behind);
  const out = [];
  if (behind.length) {
    const one = behind.length === 1;
    out.push(`${behind.map((c) => c.name).join(", ")} ${one ? "is" : "are"} behind: ${one ? "it has" : "they have"} not committed since the approval.`);
  }
  if (unsaid.length) {
    const one = unsaid.length === 1;
    out.push(`${unsaid.map((c) => c.name).join(", ")} ${one ? "does" : "do"} not say which version ${one ? "it runs" : "they run"} `
      + `against the approval, so ${one ? "it is" : "they are"} not counted as current.`);
  }
  return out.join(" ") || "Every computer runs it.";
}

// the pill beside a computer (ref4ree.py, the Computers and Projects tabs)
export function pillOf(c, now) {
  // off and on are each unmissable (owner, 2026-12-17: "I need to be able to visually see that something is off and on")
  if (c.off) return ["p-isoff", WORDS.offPill, false];
  return c.silent ? ["p-amber", `No news ${since(c, now)}`, true]
    : c.quiet ? ["p-grey", `Last heard from: ${when(c.at, now)}`, false] : ["p-ison", WORDS.onPill, false];
}

// what History lists: every event and commit never checked; every commit too when asked; one project's when chosen
export function historyShown(m, { all = false, project = "", computer = "" } = {}) {
  const items = project ? m.history.filter((e) => e.project === project && (!computer || e.computer === computer))
    : m.history.filter((e) => all || e.kind === "event" || e.kind === "unjudged");
  const groups = [];
  for (const e of items) {
    if (e.at === null || e.at === undefined) continue;
    const g = group(e.at, m.now);
    if (!groups.length || groups[groups.length - 1].name !== g) groups.push({ name: g, items: [] });
    groups[groups.length - 1].items.push({ ...e, time: histTime(e.at, g) });
  }
  return groups;
}

// ---- Drawing. Everything a computer sent is set as text, never as markup.

const SVG = "http://www.w3.org/2000/svg";
function icon(paths, size = 22, color = "#A8A8A4", width = "1.8") {
  const s = document.createElementNS(SVG, "svg");
  for (const [k, v] of Object.entries({ width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color,
    "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) s.setAttribute(k, v);
  for (const [tag, attrs] of paths) {
    const e = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    s.appendChild(e);
  }
  return s;
}
export const monitor = () => icon([["rect", { x: 3, y: 4, width: 18, height: 12, rx: 2 }], ["path", { d: "M8 20h8" }],
  ["path", { d: "M12 16v4" }]]);

function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "style") e.setAttribute("style", v);
    else if (k.startsWith("on")) e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid !== null && kid !== undefined && kid !== false)
    e.appendChild(typeof kid === "string" || typeof kid === "number" ? document.createTextNode(String(kid)) : kid);
  return e;
}
const amber = () => h("img", { src: "ref-amber.png", alt: "" });

// a command with its Copy button, as on the PC page
function command(cmd, label) {
  const code = h("code", { class: "cmd" }, cmd);
  const said = h("span", { class: "blocked", role: "status", hidden: true },
    "Your browser blocked copying. The command above is selected: press Ctrl+C, or ⌘C on a Mac.");
  const go = h("button", { type: "button", class: "white" }, label || "Copy the command");
  go.onclick = async () => {
    try { await navigator.clipboard.writeText(cmd); go.textContent = "Copied"; setTimeout(() => { go.textContent = label || "Copy the command"; }, 2000); }
    catch (e) {
      const r = document.createRange(); r.selectNodeContents(code);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r); said.hidden = false;
    }
  };
  return [code, go, said];
}

function chip(cls, words) {
  return h("span", { class: "chip " + cls }, cls === "c-amber" ? amber() : null, words);
}

// one card of what needs attention, in the PC page's layout: chips, title and where; what it is; the fix
function attentionCard(card, now) {
  const chips = [], mid = [], side = [];
  let title = "", where = "";
  const parts = card.parts;
  for (let i = 0; i < parts.length; i++) {
    const [kind, text] = parts[i];
    if (kind === "when") continue;
    const next = parts[i + 1];
    const said = next && next[0] === "when" ? text + inSentence(when(Date.parse(next[1]) / 1000, now)) : text;
    if (kind.startsWith("chip")) chips.push(chip(kind.split(" ")[1] || "c-amber", said));
    else if (kind === "h3") title = said;
    else if (kind === "where") where = said;
    else if (kind === "p") mid.push(h("p", { class: "body" }, said));
    else if (kind === "ids") mid.push(h("code", { class: "ids" }, said));
    else if (kind === "pre") mid.push(h("pre", { class: "ids", style: "white-space:pre-wrap;overflow-x:auto;max-height:420px;overflow-y:auto" }, said));
    else if (kind === "fixline") side.push(h("span", { class: "fixline" }, said));
    else if (kind === "cmd") side.push(...command(said, "Copy the command"));
    // the words for the project's builder, copied with one tap (PRESSURE_TEST 482)
    else if (kind === "builder") side.push(...command(said, "Copy for your builder"));
    else if (kind === "after") side.push(h("span", { class: "after" }, said));
    else if (kind === "link" && /^https:\/\/github\.com\//.test(text))
      side.push(h("a", { class: "golink", href: text, target: "_blank", rel: "noopener" }, parts[i][2]));
  }
  return h("article", { class: "att" }, h("div", { class: "attbox" }, amber()),
    h("div", { class: "mid" }, h("div", { class: "chips" }, chips),
      h("div", { class: "titlerow" }, h("h3", null, title), where ? h("span", { class: "where" }, where) : null), mid),
    side.length ? h("div", { class: "side" }, side) : null);
}

function homeView(m) {
  const n = m.attention;
  const panel = h("div", { class: "panel " + (n ? "need" : "clear") },
    n ? h("img", { class: "ref", src: "ref-black.png", alt: "" }) : null,
    h("span", { class: "label" }, n ? "Needs you" : m.computers.length ? "All clear" : "Waiting"),
    h("h1", { style: "display:flex;flex-direction:column;gap:6px" }, h("span", { class: "n88" }, n),
      h("span", { style: "font-size:17px;font-weight:700" }, n === 1 ? "thing needs you" : "things need you")),
    h("span", { style: "font-size:14px;font-weight:500;line-height:1.45" }, subline(n, m.off, m.unguarded, m.computers.length)));
  const tile = (label, count, small, href, cls) => h("a", { class: "card" + (cls || ""), href }, h("span", { class: "label" }, label),
    h("span", { class: "n64" }, count), h("small", null, small));
  const out = [h("section", { class: "summary", "aria-label": "Summary" }, panel,
    tile("Computers", m.computers.length, computersNote(m), "#computers"),
    tile("Projects", m.projects.length, `${m.protectedCount} fully protected`, "#projects"),
    tile("Switched off", m.off, m.off ? "listed below" : "every commit is checked", "#projects/off", m.off ? " offc" : ""))];
  if (m.fixable.length && m.fixAll) {
    const b = h("button", { class: "switchgo go-on", type: "button" }, WORDS.fixAll(m.fixable.length));
    b.onclick = () => m.fixAll(m.fixable.map((p) => p.target), b);
    out.push(h("section", { class: "sec fixall", "aria-label": "Fix all" }, b, h("p", { class: "body" }, WORDS.fixAllSay)));
  }
  if (m.fixing.length) out.push(h("section", { class: "sec", "aria-labelledby": "fixing" }, h("h2", { id: "fixing" }, "Fixing"),
    h("div", { class: "list" }, m.fixing.map((p) => h("div", { class: "fixrow" }, h("strong", null, p.name),
      h("span", { style: "color:#A8A8A4" }, ` on ${p.computer}: `), h("span", null, p.fixing.words))))));
  if (n) out.push(h("section", { class: "sec", "aria-labelledby": "att" }, h("h2", { id: "att" }, "Needs attention"),
    m.cards.map((c) => attentionCard(c, m.now))));
  if (!m.computers.length && !m.unread.length) out.push(h("p", { class: "intro" }, WORDS.noneYet));
  return out;
}

function computersView(m) {
  const all = m.computers;
  const approved = (all.find((c) => c.approved) || {}).approved || "";
  const current = all.filter((c) => c.approved && !c.behind), behind = all.filter((c) => c.behind);
  const pct = all.length ? Math.round((100 * current.length) / all.length) : 0;
  const out = [h("section", { class: "top" }, h("div", null, h("h1", { class: "big" }, "Computers"),
    h("p", { class: "intro" }, "Every computer that checks your commits, what it runs, and whether it is current.")))];
  if (approved) {
    const why = whyBehind(all);
    out.push(h("section", { class: "upd", "aria-labelledby": "upd" },
      h("div", { style: "flex:999 1 420px;display:flex;flex-direction:column;gap:6px" },
        h("h2", { id: "upd", style: "font-size:18px;font-weight:600" }, `Approved version: Ref4ree ${approved}`),
        h("p", { class: "body" }, "Each computer takes it by itself after a commit, at most once an hour, and never moves backwards.")),
      h("div", { style: "flex:1 1 260px;display:flex;flex-direction:column;gap:10px" },
        h("div", { style: "display:flex;justify-content:space-between;font-size:14px" },
          h("span", null, `${current.length} of ${all.length} computers current`), h("span", { style: "color:#A8A8A4" }, `${pct}%`)),
        h("div", { class: "bar", role: "progressbar", "aria-label": "Computers on the approved version", "aria-valuenow": current.length,
          "aria-valuemin": 0, "aria-valuemax": all.length }, h("div", { style: `width:${pct}%` })),
        h("span", { style: "font-size:13px;color:#A8A8A4" }, why))));
  }
  const cards = all.map((c) => {
    const ps = m.projects.filter((p) => p.computer === c.name), k = ps.filter((p) => p.attn).length;
    const [pc, pw, warn] = pillOf(c, m.now);
    const update = c.update_at !== null ? when(c.update_at, m.now) + (c.update_from ? `, from ${c.update_from}` : "") : "never";
    const parts = [h("div", { class: "ch" }, monitor(), h("h3", null, c.name), h("div", { style: "flex:1 1 auto" }),
      h("span", { class: "pill " + pc }, warn ? amber() : null, pw)),
    h("dl", null, c.system ? h("div", null, h("dt", null, "System"), h("dd", null, c.system)) : null,
      h("div", null, h("dt", null, "Last report"), h("dd", null, when(c.at, m.now))),
      h("div", null, h("dt", null, "Ref4ree"), h("dd", c.behind && c.silent ? { style: "color:#FFB020" } : null, c.version_words)),
      h("div", null, h("dt", null, "Last update"), h("dd", null, update))),
    h("div", { class: "cs" }, h("a", { class: "projline", style: "text-decoration:none", href: "#projects/all/" + encodeURIComponent(c.name) },
      h("span", null, `${ps.length} project${ps.length === 1 ? "" : "s"}${c.quiet ? " · as of last report" : ""}`),
      k ? h("span", { class: "badge" }, amber(), `${k} need${k === 1 ? "s" : ""} attention`) : null,
      h("span", { style: "margin-left:auto;font-weight:600;color:#FFFFFF;text-decoration:underline;text-underline-offset:3px" }, "See projects")))];
    if (c.behind) parts.push(h("div", { class: "cs" }, h("p", { style: "font-size:14px;color:#D6D6D2;line-height:1.5" },
      "It catches up by itself after a commit, at most once an hour. To bring it current now:"),
    h("span", { class: "fixline" }, `On ${c.name}, run:`), ...command(c.update_cmd, "Copy the update command")));
    parts.push(switchRow(c, m));
    if (c.off) parts.unshift(h("div", { class: "offband" }, WORDS.offBand));
    return h("article", { class: "comp" + (c.off ? " isoff" : c.silent ? " silent" : "") }, parts);
  });
  for (const u of m.unread) cards.push(h("article", { class: "comp silent" }, h("div", { class: "ch" }, monitor(), h("h3", null, u.name)),
    h("p", { class: "body" }, WORDS.unread)));
  for (const w of m.waiting) cards.push(h("article", { class: "comp" + (w.off ? " isoff" : "") }, w.off ? h("div", { class: "offband" }, WORDS.offBand) : null,
    h("div", { class: "ch" }, monitor(), h("h3", null, w.name),
    h("div", { style: "flex:1 1 auto" }), w.off ? h("span", { class: "pill p-isoff" }, WORDS.offPill)
      : w.never ? h("span", { class: "pill p-amber" }, amber(), WORDS.neverPill) : h("span", { class: "pill p-grey" }, WORDS.notYetPill)),
  h("p", { class: "body" }, w.never ? WORDS.never(when(w.linked_at, m.now)) : WORDS.notYet), switchRow(w, m)));
  out.push(cards.length ? h("section", { class: "cards", "aria-label": "Computers" }, cards) : h("p", { class: "intro" }, WORDS.noneYet));
  return out;
}

// Ref4ree off or on for one computer, from his own screen (owner, 2026-12-17: "I ask you if there is a turn referee off,
// and I don't see that"). The page signs it with his device; the computer follows at its next look, within 5 minutes.
function switchRow(c, m) {
  const say = c.off ? WORDS.offSay : WORDS.onSay;
  const row = h("div", { class: "onrow" }, h("span", { style: "font-size:14px;color:#D6D6D2;flex:1 1 auto" }, say));
  if (m.switchTo) {
    const b = h("button", { class: "switchgo " + (c.off ? "go-on" : "go-off"), type: "button" }, c.off ? WORDS.turnOn : WORDS.turnOff);
    b.onclick = () => m.switchTo(c.name, !c.off, b);
    row.append(b);
  }
  return row;
}

function projectRow(p, m, go) {
  const left = [];
  if (p.never) left.push(h("div", { class: "njb" }, h("b", null, amber(), p.never[0]),
    h("p", { style: "font-size:14px;line-height:1.55;color:#D6D6D2" }, p.never[1]), h("code", { class: "ids" }, p.never[2]),
    h("span", { class: "fixline" }, p.never[3])));
  if (p.explain) left.push(h("p", { style: "font-size:15px;line-height:1.55;color:#D6D6D2" }, p.explain));
  if (p.hook) left.push(h("p", { style: "font-size:13px;line-height:1.5;color:#A8A8A4" }, p.hook));
  if (p.fix) left.push(h("div", { style: "display:flex;flex-direction:column;gap:8px" }, h("span", { class: "fixline" }, p.fix.line),
    p.fix.cmd ? command(p.fix.cmd, p.fix.copy) : null, p.fix.after ? h("span", { class: "after" }, p.fix.after) : null));
  const last = p.last_at !== null ? `${when(p.last_at, m.now)} · ${p.last_said}` : "None";
  const recent = m.history.filter((e) => e.computer === p.computer && (e.project === p.name || (!e.project && e.text.includes("switched")))).slice(0, 5);
  const dl = h("dl", null,
    h("div", null, h("dt", null, "On this computer"), h("dd", { style: `font-weight:600;color:${p.local[1]}` }, p.local[0])),
    h("div", null, h("dt", null, "On GitHub"), h("dd", { style: `font-weight:600;color:${p.github[1]}` }, p.github[0])),
    h("div", null, h("dt", null, "Last commit judged"), h("dd", null, last)),
    p.never_n ? h("div", null, h("dt", null, "Never checked"), h("dd", { style: "color:#FFB020;font-weight:600" },
      `${p.never_n} commit${p.never_n === 1 ? "" : "s"}`)) : null,
    p.loosened ? h("div", { class: "full" }, h("dt", null, "Settings loosened"), h("dd", null, p.loosened)) : null,
    h("div", { class: "full" }, h("dt", null, "Made on another computer"), h("dd", { style: "display:flex;flex-direction:column;gap:4px" },
      p.elsewhere ? [h("span", null, `${p.elsewhere} commits`), h("span", { style: "font-size:12px;line-height:1.45;color:#A8A8A4" },
        "Ref4ree judges commits on the computer where they are made. This computer holds no judgment of these; GitHub's check judges them when pushed.")] : "None")),
    h("div", { class: "full" }, h("dt", null, "Folder"), h("dd", { class: "mono", style: "font-size:13px;overflow-wrap:anywhere" }, p.path)));
  const full = h("a", { style: "font-size:13px;align-self:flex-start", href: "#history" }, `Full history for ${p.name}`);
  full.onclick = (e) => { e.preventDefault(); go("history", { project: p.name, computer: p.computer }); };
  return h("details", { class: p.attn ? "a" : p.off ? "o" : "", open: p.attn },
    h("summary", null, h("span", { class: "tri", "aria-hidden": "true" }, "▶"), h("span", { class: "pname" }, p.name),
      p.chips.map(([cls, words]) => chip(cls, words)), h("div", { style: "flex:1 1 auto" }),
      h("span", { style: "font-size:13px;color:#A8A8A4" }, p.not_seen ? "Ref4ree cannot see commits here" : "Last commit: " + last)),
    h("div", { class: "panelgrid" }, h("div", { class: "col" }, left),
      h("div", { class: "col", style: "gap:16px" }, dl, h("div", { class: "recent", style: "display:flex;flex-direction:column;gap:6px" },
        h("h3", null, "Recent"), h("ol", null, recent.length ? recent.map((e) => h("li", null, h("span", null, when(e.at, m.now)),
          h("span", { style: "min-width:0;color:#D6D6D2" }, `${e.who} ${e.text}`))) : h("li", { style: "color:#A8A8A4" }, "Nothing recorded yet.")),
        full))));
}

function projectsView(m, state, go) {
  const flt = ["all", "attention", "off"].includes(state.filter) ? state.filter : "all";
  const counts = { all: m.projects.length, attention: m.projects.filter((p) => p.attn).length, off: m.off };
  const search = h("input", { class: "search", id: "q", type: "search", placeholder: "Find a project", value: state.q || "" });
  const list = h("div", { style: "display:flex;flex-direction:column;gap:16px" });
  const fill = () => {
    const text = search.value.trim().toLowerCase();
    const match = (p) => (flt !== "attention" || p.attn) && (flt !== "off" || p.off)
      && (!text || `${p.name} ${p.computer} ${p.path}`.toLowerCase().includes(text));
    const groups = [];
    for (const c of m.computers) {
      if (state.computer && c.name !== state.computer) continue;
      const allp = m.projects.filter((p) => p.computer === c.name), vis = allp.filter(match);
      if (!vis.length) continue;
      const k = allp.filter((p) => p.attn).length, [pc, pw, warn] = pillOf(c, m.now);
      groups.push(h("section", { class: "grp" + (k ? " attn" : ""), id: "grp-" + c.name, "aria-label": c.name },
        h("div", { class: "gh" }, monitor(), h("h2", null, c.name), h("span", { style: "font-size:14px;color:#A8A8A4" }, c.system),
          h("div", { style: "flex:1 1 auto" }), h("span", { style: "font-size:14px;color:#A8A8A4" }, `${allp.length} project${allp.length === 1 ? "" : "s"}`),
          k ? h("span", { class: "badge" }, amber(), `${k} need${k === 1 ? "s" : ""} attention`) : null, h("span", { class: "pill " + pc }, warn ? amber() : null, pw)),
        c.quiet ? h("div", { class: "stale" }, `Shown as of its last report, ${inSentence(when(c.at, m.now))}.`) : null,
        vis.map((p) => projectRow(p, m, go))));
    }
    list.replaceChildren(...(groups.length ? groups : [h("div", { class: "list", style: "padding:24px 20px;color:#A8A8A4" }, "No projects match.")]));
  };
  search.oninput = () => { state.q = search.value; fill(); };
  fill();
  return [h("section", { style: "display:flex;flex-direction:column;gap:6px" }, h("h1", { class: "big" }, "Projects"),
    h("p", { class: "intro" }, "A project is protected when both guards are on: Ref4ree checks each commit on the computer, and GitHub's check judges each push, wherever it came from.")),
  h("div", { class: "filters" }, h("div", { role: "group", "aria-label": "Show", style: "display:flex;gap:6px;flex-wrap:wrap" },
    [["all", "All"], ["attention", "Needs attention"], ["off", "Switched off"]].map(([k, label]) => {
      const b = h("button", { class: "fchip", type: "button", "aria-pressed": String(flt === k) }, `${label} · ${counts[k]}`);
      b.onclick = () => go("projects", { filter: k, computer: "" }); return b;
    })), h("div", { style: "flex:1 1 auto" }), h("label", { for: "q", class: "sr" }, "Find a project"), search),
  list, h("p", { style: "font-size:13px;color:#A8A8A4" }, "Ref4ree's own install folder is never listed as a project.")];
}

function historyView(m, state, go) {
  const groups = historyShown(m, state);
  const control = state.project
    ? [h("span", { style: "font-size:14px;color:#D6D6D2" }, "Showing ", h("strong", { style: "color:#FFFFFF" }, `everything for ${state.project}`)),
      h("button", { class: "fchip", type: "button", onclick: () => go("history", {}) }, "Show all history")]
    : [h("button", { class: "fchip", type: "button", "aria-pressed": String(!!state.all), onclick: () => go("history", { all: !state.all }) }, "Include every commit")];
  return [h("section", { style: "display:flex;flex-direction:column;gap:6px" }, h("h1", { class: "big" }, "History"),
    h("p", { class: "intro" }, "Who did what, and when: approvals, updates, computers joining, and every switch off or on with its reason."),
    h("div", { style: "display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:10px" }, control)),
  h("div", { class: "hist" }, groups.length ? groups.map((g) => [h("h2", null, g.name), h("ol", null, g.items.map((e) =>
    h("li", null, h("span", null, e.time), h("div", null, h("span", null, h("strong", { style: "font-weight:600" }, e.who), " " + e.text),
      e.detail ? h("small", null, e.detail) : null))))]) : h("p", { style: "padding:16px 24px;color:#A8A8A4" }, "Nothing recorded yet."))];
}

// The words this screen says of its own, about reports rather than projects: placeholders (DEVIATIONS.md 2026-12-17)
export const WORDS = {
  noneYet: "No computer has reported yet. Each reports within the hour once Ref4ree is running on it.",
  unread: "Its report could not be opened on this device. It sends a new one within the hour.",
  notYet: "Linked to your account. Its first report comes within the hour.",
  neverPill: "Never reported",
  never: (at) => `Linked ${at}, and nothing has come from it since. Check it is switched on and Ref4ree is still installed and running on it.`,
  notYetPill: "Not reported yet",
  // placeholders, awaiting owner (DEVIATIONS.md 2026-12-17): the off and on switch on each computer card
  offPill: "OFF",
  fixAll: (n) => `Fix all ${n}`,
  fixAllSay: "Ref4ree adds the missing GitHub checks and settings itself, on each computer, within 5 minutes. Then one "
    + "touch in Approvals approves them all, and each computer commits and pushes them.",
  confirmFix: (n) => `Let Ref4ree fix ${n} project${n === 1 ? "" : "s"} itself? Nothing is committed until you approve in Approvals.`,
  fixPreparing: "Being prepared",
  fixCheckFailing: "Its check is on GitHub but did not pass there: see its card",
  fixSent: "Sent. Each computer starts within 5 minutes; this page shows where each fix is.",
  projectOff: "OFF · not checked",
  projectOffLocal: "Ref4ree is switched off for this project: its commits are not checked",
  onPill: "ON · Checking",
  offBand: "Ref4ree is OFF here: commits on this computer are not checked",
  onSay: "Checks every commit on this computer",
  offSay: "Ref4ree is off on this computer: commits go through unchecked",
  turnOff: "Turn Ref4ree off",
  turnOn: "Turn Ref4ree on",
  confirmOff: (name) => `Turn Ref4ree off on ${name}? Commits there go through unchecked until you turn it back on.`,
  confirmOn: (name) => `Turn Ref4ree back on for ${name}? It checks every commit there again.`,
  switching: "Confirm with your face, fingerprint or PIN",
  olderThan: (mine, newest) => `${mine} · not yet on ${newest}`,
  changedMeanwhile: "another switch was made since this page loaded, and this would undo it. Reload and try again.",
  switched: (name, off) => `Ref4ree is ${off ? "off" : "on"} for ${name}. It follows within 5 minutes.`,
  failed: "Your workspace could not be loaded just now. Tap Refresh to try again.",
  // the GitHub tab: placeholders, awaiting owner (DEVIATIONS.md 2026-12-18)
  githubIntro: "What uses your GitHub minutes this month, and Ref4ree's GitHub check on each project.",
  githubUnread: "Nothing read from GitHub yet. Ref4ree's GitHub App reads your projects' runs within minutes of being installed.",
  githubBig: "GitHub minutes",
  githubUsed: (month) => `minutes used on your private projects in ${month}`,
  githubPlan: (included) => `GitHub Free includes ${included} a month; paid plans more, and GitHub charges for the rest.`
    + " Ref4ree cannot see your plan or bill.",
  githubBill: "See your GitHub bill",
  tileOurs: "Ref4ree's check",
  tileOursSmall: (pct) => `${pct}% of your minutes`,
  tileOwn: "Your own workflows",
  tileOwnSmall: "builds, releases and the rest",
  tileChecks: "Ref4ree on GitHub",
  tileChecksAll: "every Ref4ree check is on",
  tileChecksOff: (k) => `${k} switched off: pushes there are not checked`,
  githubWent: "Where the minutes went",
  checkFailedSay: (ago, what) => `${what ? what[0].toUpperCase() + what.slice(1) : "Ref4ree's check failed on the last push"} (${ago}).`,
  checkFailedOpen: "See what failed on GitHub",
  githubWentSay: "Biggest first. The amber part of each bar is Ref4ree's GitHub check: it checks every push again on GitHub,"
    + " where an AI builder cannot reach it. Turning it off for a project stops its minutes, but a commit that skipped"
    + " Ref4ree on a computer (for example an AI builder using --no-verify) is then not caught. Commits made through Ref4ree"
    + " on your computers are still checked.",
  githubStopped: "GitHub has stopped running checks on this project",
  minutesWord: (k) => (k === 1 ? "minute" : "minutes"),
  shareSaid: (pct, mine) => `${pct}% of this month's minutes; Ref4ree's check ${mine} of them`,
  publicFree: "A public project's minutes are free.",
  checkPillOn: "ON",
  checkPillOff: "OFF",
  githubReading: "Still reading some projects from GitHub. The numbers fill in within minutes.",
  githubNothing: "No project used GitHub minutes this month.",
  githubQuiet: (names) => `Little or nothing used this month, and no Ref4ree check on GitHub: ${names}.`,
  private_: "Private",
  public_: "Public",
  checkUnread: "Ref4ree's GitHub check: not read from GitHub yet.",
  checkNone: "This project has no Ref4ree check on GitHub.",
  checkOn: "Every push is checked again on GitHub.",
  checkOffByYou: (at) => `You turned it off ${at}. Pushes are not checked on GitHub.`,
  checkOffOutside: "Switched off on GitHub itself, not by you here. Pushes are not checked on GitHub.",
  checkOnGain: "Turned back on, every push is checked on GitHub again, and it uses GitHub minutes again.",
  checkTurnOff: "Turn off GitHub check",
  checkTurnOn: "Turn GitHub check back on",
  checkKeepOff: "Keep it off",
  confirmCheckOff: (repo) => `Turn off Ref4ree's GitHub check for ${repo}? It stops using GitHub minutes, but a commit `
    + "that skipped Ref4ree on a computer is then not caught on GitHub.",
  confirmCheckOn: (repo) => `Turn Ref4ree's GitHub check back on for ${repo}? Every push is checked on GitHub again, using GitHub minutes.`,
  checkSwitched: (repo, on) => `Ref4ree's GitHub check is ${on ? "on" : "off"} for ${repo}.`,
};

// draw one view into MAIN; GO(view, state) moves to another
export function draw(main, m, view, state, go) {
  const kids = view === "computers" ? computersView(m) : view === "projects" ? projectsView(m, state, go)
    : view === "history" ? historyView(m, state, go) : view === "github" ? githubView(m) : homeView(m);
  main.replaceChildren(...kids.flat(Infinity));
}
