// Ref4ree's notices on the owner's device (docs/OWNER_LIST.md A36). Pathion's service sends a sealed notice when a
// builder needs his yes; this shows it. A notice says only how many wait, never what. Tapping it opens his approvals.

function noticeShown(data) {
  // a test he sent himself from the inbox page: it says so, and never stands in for a real one
  if (data && data.test === true) return { title: "Ref4ree", options: { body: "Test notification: notifications reach this device.", tag: "ref4ree-test", icon: "home-192.png", badge: "icon.png" } };
  const n = Math.max(0, Math.floor(Number(data && data.waiting) || 0));
  const body = n === 1 ? "1 approval is waiting for you." : n > 1 ? `${n} approvals are waiting for you.` : "Something is waiting for you.";
  return { title: "Ref4ree", options: { body, tag: "ref4ree-waiting", renotify: true, icon: "home-192.png", badge: "icon.png" } };
}

self.addEventListener("push", (event) => {
  let data = null;
  try { data = event.data ? event.data.json() : null; } catch { data = null; }
  const { title, options } = noticeShown(data);
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (open.length) return open[0].focus();
    return self.clients.openWindow("./");
  })());
});
