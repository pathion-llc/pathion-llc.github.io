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
