// A button that asks for his face, fingerprint or PIN is pressed once (found 2026-12-12 by the owner: after he approved,
// Approve looked untouched, and pressing it again said "A request is already pending"). While his device asks, the
// button is off and says so; once done() is called it stays off and says DONE; if the touch fails it comes back as it
// was. The approval page and the inbox both use this one copy.
var REF4REE_ASKING = "Waiting for your face, fingerprint or PIN…";

function ref4reeOnce(button, done, work) {
  return async function () {
    if (button.disabled) { return; }
    var was = Array.from(button.childNodes), finished = false;
    button.disabled = true;
    button.dataset.asking = "yes";
    button.replaceChildren(REF4REE_ASKING);
    try {
      await work(function () { finished = true; button.dataset.done = "yes"; button.replaceChildren(done); });
    } finally {
      delete button.dataset.asking;
      if (!finished) { button.replaceChildren.apply(button, was); button.disabled = false; }
    }
  };
}

// What his device said when it did not approve, in plain words (found 2026-12-16 by the owner: "Not approved:
// OperationError. A request is already pending."). The words are a placeholder, the owner's to set (DEVIATIONS.md);
// both pages use this one copy.
var REF4REE_WHY = {
  pending: "your device is already asking for your face, fingerprint or PIN, perhaps in another window. Answer or close that, then tap again.",
  refused: "it was cancelled, or your device waited too long. Tap again to try."
};
function ref4reeWhy(e) {
  var name = e && e.name, message = (e && e.message) || "";
  if (name === "OperationError" && /pending/i.test(message)) { return REF4REE_WHY.pending; }
  if (name === "NotAllowedError") { return REF4REE_WHY.refused; }
  return message || String(name || "something went wrong");
}
