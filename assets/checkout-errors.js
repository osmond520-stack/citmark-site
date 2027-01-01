/* Customer copy for checkout errors. Backend detail codes never reach the page:
   known codes map to copy here and everything else gets the generic line. */
(function () {
  "use strict";
  var GENERIC = "Couldn't start checkout. Please try again.";
  var COPY = {
    checkout_grant_used: "This checkout link has already been used. If you already paid, check your inbox for our email. If you didn't finish paying, start a new checkout — this link can't be used again.",
    invalid_email: "That email address doesn't look right — check it and try again.",
    invalid_customer_email: "That email address doesn't look right — check it and try again.",
    email_domain_unreachable: "We couldn't find a mail server for that domain — check the part after the @ and try again.",
    email_disposable_blocked: "Disposable email addresses can't be used for sign-up — please use a permanent email address."
  };

  function codeOf(data) {
    var detail = data && data.detail;
    if (detail && typeof detail === "object" && !Array.isArray(detail)) detail = detail.code || detail.reason;
    return typeof detail === "string" ? detail : "";
  }

  /* Some older endpoints answer with a full English sentence. Keep those, but
     nothing that could be an identifier or a framework default. */
  function isSentence(text) {
    return /^[A-Z][\x20-\x7e\u2013\u2014\u2018\u2019]{10,200}$/.test(text) && !/[_{}<>]/.test(text) && text.trim().split(/\s+/).length >= 4;
  }

  function seconds(header) {
    var value = parseInt(header || "", 10);
    return value > 0 ? Math.min(value, 60) : 5;
  }

  function describe(status, data, retryAfterHeader) {
    var code = codeOf(data);
    if (code === "checkout_temporarily_unavailable" || status === 503) {
      var wait = seconds(retryAfterHeader);
      return {
        text: "Checkout is busy right now. You haven't been charged. Please try again in " + wait + (wait === 1 ? " second." : " seconds."),
        retryAfter: wait,
        keepGrant: true
      };
    }
    var text = GENERIC;
    if (Object.prototype.hasOwnProperty.call(COPY, code)) text = COPY[code];
    else if (/^checkout_grant/.test(code)) text = "Your checkout session has expired. Please try again to start a new one.";
    else if (status === 429) text = "Too many attempts. Please wait a few minutes and try again.";
    else if (isSentence(code)) text = code;
    return { text: text, retryAfter: 0, keepGrant: false };
  }

  /* Keeps the button off for the Retry-After window. Returns a cancel function. */
  function hold(button, wait, done) {
    button.disabled = true;
    var timer = setTimeout(function () { button.disabled = false; done(); }, wait * 1000);
    return function () { clearTimeout(timer); button.disabled = false; };
  }

  window.CitMarkCheckoutErrors = { codeOf: codeOf, describe: describe, hold: hold };
})();
