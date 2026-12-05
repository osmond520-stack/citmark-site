/* Product mega panel + mobile menu. Keeps menu-reset.js ids (navToggle, mobileMenu). */
(function () {
  var hdr = document.getElementById("hdr");
  var pd = document.getElementById("pd");
  var btn = document.getElementById("pdBtn");
  var panel = document.getElementById("pdPanel");
  var scrim = document.getElementById("scrim");
  var toggle = document.getElementById("navToggle");
  var menu = document.getElementById("mobileMenu");
  var mprod = document.getElementById("mProd");
  var macc = document.getElementById("mAcc");
  if (!hdr || !pd || !btn || !panel || !toggle || !menu) return;

  var ht, ct;
  var hoverOpenedAt = 0;
  var fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  function deskItems() {
    return Array.prototype.slice.call(panel.querySelectorAll("a"));
  }
  function mobItems() {
    return macc ? Array.prototype.slice.call(macc.querySelectorAll("a")) : [];
  }
  function move(list, dir) {
    if (!list.length) return;
    var i = list.indexOf(document.activeElement);
    var n = i + dir;
    if (i < 0) n = dir > 0 ? 0 : list.length - 1;
    if (n < 0) n = list.length - 1;
    if (n >= list.length) n = 0;
    list[n].focus();
  }

  function setDesk(open) {
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    pd.classList.toggle("open", open);
    if (scrim) {
      scrim.classList.toggle("on", open);
      scrim.setAttribute("aria-hidden", open ? "false" : "true");
    }
    hdr.classList.toggle("is-open", open || toggle.getAttribute("aria-expanded") === "true");
  }
  function setInert(on) {
    var nodes = document.body.children;
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el === hdr || el === scrim || el === menu) continue;
      var tag = el.tagName;
      if (tag === "SCRIPT" || tag === "STYLE" || tag === "LINK") continue;
      if (on) el.setAttribute("inert", "");
      else el.removeAttribute("inert");
    }
  }
  function setMob(open) {
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    menu.classList.toggle("open", open);
    hdr.classList.toggle("is-open", open || pd.classList.contains("open"));
    document.body.style.overflow = open ? "hidden" : "";
    setInert(open);
  }
  function setAcc(open) {
    if (!mprod || !macc) return;
    mprod.setAttribute("aria-expanded", open ? "true" : "false");
    macc.classList.toggle("open", open);
  }

  btn.addEventListener("click", function () {
    /* A hover-open and the click that follows it are one gesture. Don't toggle shut. */
    if (fine && btn.getAttribute("aria-expanded") === "true" && Date.now() - hoverOpenedAt < 450) return;
    setDesk(btn.getAttribute("aria-expanded") !== "true");
  });
  btn.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setDesk(true);
      var list = deskItems();
      if (!list.length) return;
      (e.key === "ArrowUp" ? list[list.length - 1] : list[0]).focus();
    }
  });
  panel.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      e.preventDefault();
      move(deskItems(), 1);
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      e.preventDefault();
      move(deskItems(), -1);
    } else if (e.key === "Home") {
      e.preventDefault();
      var list = deskItems();
      if (list[0]) list[0].focus();
    } else if (e.key === "End") {
      e.preventDefault();
      var listEnd = deskItems();
      if (listEnd.length) listEnd[listEnd.length - 1].focus();
    }
  });
  if (fine) {
    pd.addEventListener("mouseenter", function () {
      clearTimeout(ct);
      ht = setTimeout(function () { hoverOpenedAt = Date.now(); setDesk(true); }, 90);
    });
    pd.addEventListener("mouseleave", function () {
      clearTimeout(ht);
      ct = setTimeout(function () { setDesk(false); }, 180);
    });
  }
  pd.addEventListener("focusout", function (e) {
    if (!pd.contains(e.relatedTarget)) setDesk(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (pd.classList.contains("open")) {
      setDesk(false);
      btn.focus({ preventScroll: true });
    }
    if (menu.classList.contains("open")) {
      setMob(false);
      toggle.focus({ preventScroll: true });
    }
  });
  if (scrim) scrim.addEventListener("click", function () { setDesk(false); });
  document.addEventListener("click", function (e) {
    if (!pd.contains(e.target) && !(scrim && scrim.contains(e.target))) setDesk(false);
  });

  toggle.addEventListener("click", function () {
    setMob(toggle.getAttribute("aria-expanded") !== "true");
  });
  if (mprod) {
    mprod.addEventListener("click", function () {
      setAcc(mprod.getAttribute("aria-expanded") !== "true");
    });
    mprod.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setAcc(true);
        var first = mobItems()[0];
        if (first) first.focus();
      }
    });
  }
  if (macc) {
    macc.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault();
        move(mobItems(), 1);
      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        move(mobItems(), -1);
      }
    });
  }
  menu.querySelectorAll("a").forEach(function (link) {
    link.addEventListener("click", function () { setMob(false); });
  });

  window.matchMedia("(min-width: 901px)").addEventListener("change", function (m) {
    if (m.matches) setMob(false);
    else setDesk(false);
  });

  function norm(p) {
    var x = p || "/";
    x = x.split("#")[0].split("?")[0];
    x = x.replace(/index\.html$/, "");
    if (x === "") return "/";
    if (x.charAt(x.length - 1) !== "/" && x.indexOf(".") === -1) x += "/";
    return x;
  }
  var here = norm(location.pathname);
  function sectionOn(target) {
    if (here === target) return true;
    if (target === "/product/" || target === "/sample-report/") return false;
    return target !== "/" && here.indexOf(target) === 0;
  }
  document.querySelectorAll("#pdPanel a, #mobileMenu a, .hdr .nav-links > a").forEach(function (a) {
    var href = a.getAttribute("href") || "";
    if (href.charAt(0) !== "/") return;
    if (sectionOn(norm(href))) {
      a.classList.add("on");
      a.setAttribute("aria-current", "page");
    }
  });
  var productHere = here.indexOf("/product/") === 0 || here.indexOf("/diagnosis/") === 0 || here.indexOf("/tools/") === 0;
  if (productHere) btn.classList.add("on");
})();
