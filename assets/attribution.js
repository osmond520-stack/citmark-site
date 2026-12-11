/* CitMark sample attribution (E1). One rule for capture and read, shared by
   the diagnosis landing, the signup checkout, the report upgrade checkout
   and the free email test.
   Storage: localStorage keys citmark_sample_src / citmark_sample_slot /
   citmark_sample_ts. Capture: a landing carrying src or slot overwrites
   both (an absent side clears) and refreshes the timestamp — last click
   wins. Read: a capture older than 90 days counts as absent; values are
   re-cleaned on read. Tokens only, never PII. */
(function () {
  var SRC_KEY = "citmark_sample_src";
  var SLOT_KEY = "citmark_sample_slot";
  var TS_KEY = "citmark_sample_ts";
  var MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;
  function token(value) {
    var v = String(value || "");
    return /^[A-Za-z0-9_-]{1,64}$/.test(v) ? v : "";
  }
  function capture(src, slot) {
    var s = token(src);
    var l = token(slot);
    if (!s && !l) return false;
    try {
      if (s) localStorage.setItem(SRC_KEY, s); else localStorage.removeItem(SRC_KEY);
      if (l) localStorage.setItem(SLOT_KEY, l); else localStorage.removeItem(SLOT_KEY);
      localStorage.setItem(TS_KEY, String(Date.now()));
      return true;
    } catch (e) { return false; }
  }
  function read() {
    var out = {};
    try {
      var ts = Number(localStorage.getItem(TS_KEY) || 0);
      if (!ts || Date.now() - ts > MAX_AGE_MS) return out;
      var s = token(localStorage.getItem(SRC_KEY));
      var l = token(localStorage.getItem(SLOT_KEY));
      if (s) out.src = s;
      if (l) out.slot = l;
    } catch (e) {}
    return out;
  }
  window.CitMarkAttribution = { capture: capture, read: read };
})();
