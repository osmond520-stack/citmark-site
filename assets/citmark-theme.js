/* Load in the head to restore the theme before the first paint. */
(() => {
  const root = document.documentElement;
  const key = "citmark-theme";

  try {
    const saved = localStorage.getItem(key);
    if (saved === "dark" || saved === "light") root.dataset.cmTheme = saved;
  } catch {
    // The theme remains usable when browser storage is unavailable.
  }

  document.addEventListener("DOMContentLoaded", () => {
    const controls = document.querySelectorAll("[data-cm-theme-toggle]");
    function syncControls() {
      for (const control of controls) {
        control.setAttribute("aria-pressed", String(root.dataset.cmTheme === "dark"));
      }
    }

    syncControls();
    for (const control of controls) {
      control.hidden = false;
      control.addEventListener("click", () => {
        root.dataset.cmTheme = root.dataset.cmTheme === "dark" ? "light" : "dark";
        try {
          localStorage.setItem(key, root.dataset.cmTheme);
        } catch {
          // Keep this page's selection when persistence is unavailable.
        }
        syncControls();
      });
    }
  });
})();
