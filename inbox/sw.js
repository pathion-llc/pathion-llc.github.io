// Ref4ree's notices on the owner's device (docs/OWNER_LIST.md A36). Pathion's service sends a sealed notice when a
// builder needs his yes; this shows it. A notice says only how many wait, never what. Tapping it opens his approvals.

function noticeShown(data) {
  // a test he sent himself from the inbox page: it says so, and never stands in for a real one
  if (data && data.test === true) return { title: "Ref4ree", options: { body: "Test notification: notifications reach this device.", tag: "ref4ree-test", icon: "home-192.png", badge: "icon.png" } };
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
  event.waitUntil((async () => {
    if (!(await wanted(data, options.tag))) return;
    await self.registration.showNotification(title, options);
    await sayShown(data);
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (open.length) return open[0].focus();
    return self.clients.openWindow("./");
  })());
});
