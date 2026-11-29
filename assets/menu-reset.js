/* Close the mobile menu when the viewport grows past the breakpoint at which
   the hamburger is hidden, so stale open state cannot come back on shrink. */
(function () {
  var toggle = document.getElementById("navToggle") || document.getElementById("burger") || document.getElementById("burgerBtn");
  var menu = document.getElementById("mobileMenu") || document.getElementById("mmenu");
  if (!toggle || !menu) return;
  function sync() {
    if (getComputedStyle(toggle).display !== "none") return;
    menu.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
    if (toggle.id === "navToggle") toggle.setAttribute("aria-label", "Open menu");
  }
  window.addEventListener("resize", sync);
  window.addEventListener("orientationchange", sync);
  sync();
})();
