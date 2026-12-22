// Ref4ree's notices on the owner's device (docs/OWNER_LIST.md A36). Pathion's service sends a sealed notice when a
// builder needs his yes; this shows it. A notice says only how many wait, never what. Tapping it opens his approvals.

function noticeShown(data) {
  // a test he sent himself from the inbox page: it says so, and never stands in for a real one
  if (data && data.test === true) return { title: "Ref4ree", options: { body: "Test notification: notifications reach this device.", tag: "ref4ree-test", icon: "home-192.png", badge: "icon.png" } };
  // a computer that stopped reporting (2026-12-17): its name and when it last reported; tapping it opens his workspace.
  // Wording: proposed decision, awaiting owner
  if (data && data.silent && typeof data.silent.computer === "string") {
    const gone = Math.max(0, Date.now() / 1000 - Number(data.silent.since || 0));
    const hours = Math.floor(gone / 3600), days = Math.floor(gone / 86400);
    const long = days >= 2 ? `${days} days` : hours === 1 ? "1 hour" : `${hours} hours`;
    const name = data.silent.computer.slice(0, 80);
    const body = data.silent.never
      ? `${name} has never reported since it was linked ${long} ago. Check it is switched on and Ref4ree is still running.`
      : `No news from ${name} for ${long}. Check it is switched on and Ref4ree is still running.`;
    return { title: "Ref4ree", options: { body,
                                          tag: "ref4ree-silent-" + name.replace(/[^A-Za-z0-9_-]/g, "-"), renotify: true,
                                          icon: "home-192.png", badge: "icon.png", data: { open: "workspace.html" } } };
  }
  const n = Math.max(0, Math.floor(Number(data && data.waiting) || 0));
  const body = n === 1 ? "1 approval is waiting for you." : n > 1 ? `${n} approvals are waiting for you.` : "Something is waiting for you.";
  // each request its own notice on screen, so one never takes another's place (PRESSURE_TEST 374)
  const item = data && typeof data.item === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(data.item) ? data.item : null;
  // answered on another device: put in place of the notice that asked, quietly, saying so (PRESSURE_TEST 394). Shown
  // rather than only closed: a phone stops taking notices from a page whose notice showed nothing.
  const ANSWERED = { approved: "Approved.", sentback: "Sent back.", withdrawn: "No longer waiting.", expired: "Expired, no longer waiting." };
  if (data && Object.prototype.hasOwnProperty.call(ANSWERED, data.answered) && item) {
    const rest = n === 1 ? "1 more approval is waiting." : n > 1 ? `${n} more approvals are waiting.` : "Nothing else is waiting.";
    return { title: "Ref4ree", options: { body: `${ANSWERED[data.answered]} ${rest}`, tag: `ref4ree-${item}`, renotify: false, silent: true,
                                          icon: "home-192.png", badge: "icon.png" } };
  }
  return { title: "Ref4ree", options: { body, tag: item ? `ref4ree-${item}` : "ref4ree-waiting", renotify: true, icon: "home-192.png", badge: "icon.png" } };
}

// the number on Ref4ree's icon on his home screen: how many approvals wait for him (owner, 2026-12-17: for every
// customer). Every notice from the service carries that count; a test notice is not one, and changes nothing.
function badgeOf(data) {
  if (!data || data.test === true || data.waiting === undefined) return null;
  return Math.max(0, Math.floor(Number(data.waiting) || 0));
}

async function setBadge(n) {
  try {
    if (n === null || !self.navigator || !self.navigator.setAppBadge) return;
    if (n > 0) await self.navigator.setAppBadge(n); else await self.navigator.clearAppBadge();
  } catch { /* the icon keeps its number; the notice still shows */ }
}

const SERVICE = "https://ref4ree-service.pathion.workers.dev";

// says to the service that this device showed the request's notice; never in the way of showing it
async function sayShown(data) {
  try {
    if (!data || data.test === true || data.answered || typeof data.item !== "string") return;
    const sub = await self.registration.pushManager.getSubscription();
    if (!sub) return;
    await fetch(SERVICE + "/inbox/notices/shown", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: sub.endpoint, item: data.item }) });
  } catch { /* the notice showed; only the record of it is missing */ }
}

// a notice that it was answered is shown only where it stands in for one still on screen, or where nothing would else
// show (a browser that shows a notice of its own when a page shows none); the page he answered on, open and in front,
// needs none. A phone (Apple) must show one for every notice it takes, or it stops taking them.
async function wanted(data, tag) {
  if (!data || !data.answered) return true;
  try {
    const sub = await self.registration.pushManager.getSubscription();
    if (!sub || /^https:\/\/web\.push\.apple\.com\//.test(sub.endpoint)) return true;
    if ((await self.registration.getNotifications({ tag })).length) return true;
    const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    return !open.some((c) => c.focused);
  } catch { return true; }
}

self.addEventListener("push", (event) => {
  let data = null;
  try { data = event.data ? event.data.json() : null; } catch { data = null; }
  const { title, options } = noticeShown(data);
  // one at a time: a phone that wakes hands over every notice it held at once, and two for the same request, each
  // looking before the other had shown, both alerted him (PRESSURE_TEST 537)
  const showing = turn.then(() => showIt(data, title, options));
  turn = showing.catch(() => {});
  event.waitUntil(showing.then((shown) => shown && sayShown(data)));
});

let turn = Promise.resolve();

async function showIt(data, title, options) {
  await setBadge(badgeOf(data));
  if (!(await wanted(data, options.tag))) return false;
  // a request sent once more because this device never said it showed it: when it did show it after all, the new
  // one takes its place quietly, so he never sees the same request twice (found 2026-12-17 on his iPhone, which
  // said "shown" late and so got every request twice). A phone must still show one for each notice it takes.
  let before = [];
  if (data && data.resend === true) {
    try { before = await self.registration.getNotifications({ tag: options.tag }); } catch { before = []; }
    if (before.length) Object.assign(options, { silent: true, renotify: false });
  }
  await self.registration.showNotification(title, options);
  for (const old of before) { try { old.close(); } catch { /* it is replaced by the one just shown */ } }
  return true;
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const to = event.notification.data && event.notification.data.open === "workspace.html" ? "workspace.html" : "./";
    if (open.length) {
      if (to !== "./" && open[0].navigate) return open[0].navigate(to).then((c) => (c || open[0]).focus());
      return open[0].focus();
    }
    return self.clients.openWindow(to);
  })());
});
