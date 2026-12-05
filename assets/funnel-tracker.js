/* CitMark conversion funnel. Six events, one count per browser session.
   Pages do not load this file yet. Failures stay inside this file. */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.CitMarkFunnel = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var EVENTS = [
    "view_pricing",
    "click_checkout",
    "payment_completed",
    "open_report",
    "generate_share_link",
    "redeem_voucher"
  ];
  var ALLOWED = { path: true, plan: true, source: true };
  var PRIVATE_KEY = /email|e-mail|voucher|password|secret|token|phone/i;
  var EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
  var CREDIT_CODE = /\b[A-Z0-9]{4,}(?:-[A-Z0-9]{4,})+\b/;

  function create(options) {
    var settings = options || {};
    var endpoint = settings.endpoint || "/api/funnel";
    var memory = {};

    function provided(name, fallback) {
      if (Object.prototype.hasOwnProperty.call(settings, name)) return settings[name];
      return fallback();
    }

    function store() {
      return provided("storage", function () {
        try {
          if (typeof sessionStorage !== "undefined") return sessionStorage;
        } catch (err) {}
        return null;
      });
    }

    function once(name) {
      var key = "citmark.funnel." + name;
      var box = null;
      try {
        box = store();
      } catch (err) {
        box = null;
      }
      if (box) {
        try {
          if (box.getItem(key)) return false;
          box.setItem(key, "1");
          return true;
        } catch (err) {}
      }
      if (memory[name]) return false;
      memory[name] = true;
      return true;
    }

    function clean(name, detail) {
      var out = { event: name, path: "", plan: "", source: "" };
      try {
        if (!settings.storage && typeof location !== "undefined" && location && typeof location.pathname === "string") {
          out.path = location.pathname.slice(0, 120);
        }
      } catch (err) {}
      if (!detail || typeof detail !== "object") return out;
      var keys = Object.keys(detail);
      for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        if (!ALLOWED[key] || PRIVATE_KEY.test(key)) continue;
        var value = detail[key];
        if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") continue;
        var text = String(value);
        if (text.length > 120) continue;
        if (EMAIL.test(text) || CREDIT_CODE.test(text)) continue;
        out[key] = text;
      }
      return out;
    }

    function deliver(body) {
      var nav = provided("navigator", function () {
        return typeof navigator !== "undefined" ? navigator : null;
      });
      if (nav && typeof nav.sendBeacon === "function") {
        try {
          if (nav.sendBeacon(endpoint, body) === true) return "beacon";
        } catch (err) {}
      }
      var send = provided("fetch", function () {
        return typeof fetch === "function" ? fetch : null;
      });
      if (typeof send === "function") {
        try {
          var pending = send(endpoint, {
            method: "POST",
            body: body,
            headers: { "Content-Type": "application/json" },
            keepalive: true,
            credentials: "omit"
          });
          if (pending && typeof pending.catch === "function") pending.catch(function () {});
          return "fetch";
        } catch (err) {}
      }
      return "";
    }

    function track(name, detail) {
      try {
        if (EVENTS.indexOf(name) === -1) return { sent: false, reason: "unknown" };
        if (!once(name)) return { sent: false, reason: "duplicate" };
        var via = deliver(JSON.stringify(clean(name, detail)));
        if (!via) return { sent: false, reason: "offline" };
        return { sent: true, via: via };
      } catch (err) {
        return { sent: false, reason: "error" };
      }
    }

    return { track: track, events: EVENTS.slice(), create: create };
  }

  return create();
});
