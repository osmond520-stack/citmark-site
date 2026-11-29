/* Mobile nav guard.
   The header swaps between the desktop link row and the hamburger at a media
   breakpoint, but the open/closed state of the mobile panel only changed on a
   click. Opening the panel on a phone and then widening the window left the
   panel open in the desktop layout, with the hamburger hidden so it could not
   be closed again. Whenever the hamburger stops being rendered (the header is
   back in its desktop layout) drop the open state, so crossing the breakpoint
   in either direction always lands on the correct state. */
(function () {
  var menu = document.getElementById('mobileMenu') || document.getElementById('mmenu');
  var toggle = document.getElementById('navToggle') || document.getElementById('burger');
  if (!menu || !toggle) return;

  function close() {
    if (!menu.classList.contains('open')) return;
    menu.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    if (toggle.hasAttribute('aria-label')) toggle.setAttribute('aria-label', 'Open menu');
  }

  function sync() {
    if (window.getComputedStyle(toggle).display === 'none') close();
  }

  window.addEventListener('resize', sync, { passive: true });
  window.addEventListener('orientationchange', sync);
  sync();
})();
