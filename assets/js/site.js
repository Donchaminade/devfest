(function () {
  "use strict";

  document.documentElement.classList.add("js");

  var body = document.body;
  var toggle = document.querySelector("[data-nav-toggle]");
  var nav = document.querySelector("[data-nav]");
  var overlay = document.querySelector("[data-nav-overlay]");
  var drawerQuery = window.matchMedia("(max-width: 767px)");
  var lockedScrollY = 0;
  var navReturnFocus = null;

  function isDrawer() {
    return drawerQuery.matches;
  }

  function focusableIn(root) {
    var sel = "a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]), textarea:not([disabled])";
    return Array.prototype.filter.call(root.querySelectorAll(sel), function (el) {
      if (el.closest("[inert]")) return false;
      return el.getClientRects().length > 0;
    });
  }

  function lockPageScroll(lock) {
    if (lock) {
      lockedScrollY = window.scrollY || window.pageYOffset || 0;
      body.style.position = "fixed";
      body.style.top = "-" + lockedScrollY + "px";
      body.style.left = "0";
      body.style.right = "0";
      body.style.width = "100%";
      return;
    }
    body.style.position = "";
    body.style.top = "";
    body.style.left = "";
    body.style.right = "";
    body.style.width = "";
    var root = document.documentElement;
    var previousScroll = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, lockedScrollY);
    root.style.scrollBehavior = previousScroll;
  }

  function setNav(open, restoreFocus) {
    if (!nav || !toggle) return;
    if (open && !isDrawer()) open = false;
    if (restoreFocus === undefined) restoreFocus = true;
    var wasOpen = body.classList.contains("nav-open");
    if (open && !wasOpen) navReturnFocus = document.activeElement;
    body.classList.toggle("nav-open", open);
    nav.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    var toggleLabel = toggle.querySelector(".sr-only");
    if (toggleLabel) toggleLabel.textContent = open ? "Fermer le menu" : "Ouvrir le menu";
    if (isDrawer()) {
      if (open) {
        nav.removeAttribute("inert");
        nav.setAttribute("role", "dialog");
        nav.setAttribute("aria-modal", "true");
        nav.setAttribute("aria-label", "Menu");
        nav.setAttribute("aria-hidden", "false");
      } else {
        nav.setAttribute("inert", "");
        nav.removeAttribute("role");
        nav.removeAttribute("aria-modal");
        nav.setAttribute("aria-label", "Navigation principale");
        nav.setAttribute("aria-hidden", "true");
      }
    } else {
      nav.removeAttribute("inert");
      nav.removeAttribute("role");
      nav.removeAttribute("aria-modal");
      nav.removeAttribute("aria-hidden");
      nav.setAttribute("aria-label", "Navigation principale");
    }
    if (open !== wasOpen) lockPageScroll(open);
    if (open) {
      var closeBtn = nav.querySelector("[data-nav-close]");
      window.requestAnimationFrame(function () {
        if (closeBtn && body.classList.contains("nav-open")) closeBtn.focus();
      });
    } else if (restoreFocus && wasOpen && navReturnFocus && typeof navReturnFocus.focus === "function") {
      var back = navReturnFocus;
      navReturnFocus = null;
      back.focus();
    } else {
      navReturnFocus = null;
    }
  }

  if (toggle && nav) {
    if (isDrawer()) {
      nav.setAttribute("inert", "");
      nav.setAttribute("aria-hidden", "true");
    }
    nav.setAttribute("aria-label", "Navigation principale");
    toggle.addEventListener("mousedown", function (event) {
      event.preventDefault();
    });
    toggle.addEventListener("click", function () {
      setNav(!body.classList.contains("nav-open"));
    });
    var closeBtn = nav.querySelector("[data-nav-close]");
    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        setNav(false);
      });
    }
    if (overlay) {
      overlay.setAttribute("aria-hidden", "true");
      overlay.addEventListener("click", function () {
        setNav(false);
      });
    }
    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function (event) {
        var href = link.getAttribute("href") || "";
        var hashAt = href.indexOf("#");
        var samePage = false;
        try {
          var url = new URL(link.href, window.location.href);
          samePage = url.origin === window.location.origin && url.pathname === window.location.pathname;
        } catch (err) {
          samePage = false;
        }
        if (samePage && hashAt >= 0) {
          var id = decodeURIComponent(href.slice(hashAt + 1));
          var target = id ? document.getElementById(id) : null;
          if (target) {
            event.preventDefault();
            setNav(false, false);
            if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
            target.focus({ preventScroll: true });
            var y = target.getBoundingClientRect().top + window.pageYOffset - 96;
            window.scrollTo({ top: Math.max(0, y), behavior: prefersReducedMotion() ? "auto" : "smooth" });
            if (history.pushState) history.pushState(null, "", "#" + id);
            return;
          }
        }
        setNav(false);
      });
    });
    document.addEventListener("keydown", function (event) {
      if (!body.classList.contains("nav-open")) return;
      if (event.key === "Escape") {
        event.preventDefault();
        setNav(false);
        return;
      }
      if (event.key !== "Tab" || !isDrawer()) return;
      var items = focusableIn(nav);
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      var active = document.activeElement;
      if (event.shiftKey && (active === first || !nav.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      } else if (!nav.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    });
    var onDrawerChange = function () {
      if (!isDrawer()) setNav(false);
      else if (!body.classList.contains("nav-open")) {
        nav.setAttribute("inert", "");
        nav.setAttribute("aria-hidden", "true");
      }
    };
    if (drawerQuery.addEventListener) drawerQuery.addEventListener("change", onDrawerChange);
    else if (drawerQuery.addListener) drawerQuery.addListener(onDrawerChange);
  }

  var GOODY_SIZES = {
    "T-shirt": ["XS", "S", "M", "L", "XL", "XXL"],
    "Gourde": [],
    "Tasse": [],
    "Tote bag": [],
    "Stickers": [],
    "Casquette": []
  };

  var goodyForm = document.querySelector("[data-goody-form]");
  if (goodyForm) {
    var itemField = goodyForm.querySelector("[data-goody-item]");
    var sizeField = goodyForm.querySelector("[data-goody-size]");
    var sizeLabel = goodyForm.querySelector("[data-goody-size-label]");
    var qtyField = goodyForm.querySelector("[data-goody-qty]");
    var linesEl = goodyForm.querySelector("[data-goody-lines]");
    var waLink = goodyForm.querySelector("[data-goody-wa]");
    var mailLink = goodyForm.querySelector("[data-goody-mail]");
    var goodyLines = [];

    function syncSizes() {
      var sizes = GOODY_SIZES[itemField.value] || [];
      sizeField.innerHTML = "";
      if (!sizes.length) {
        sizeLabel.classList.add("is-hidden");
        sizeField.disabled = true;
        return;
      }
      sizeLabel.classList.remove("is-hidden");
      sizeField.disabled = false;
      sizes.forEach(function (size) {
        var option = document.createElement("option");
        option.value = size;
        option.textContent = size;
        if (size === "M") option.selected = true;
        sizeField.appendChild(option);
      });
    }

    function currentLine(commitQty) {
      var qty = parseInt(qtyField.value, 10);
      if (!qty || qty < 1) qty = 1;
      if (qty > 20) qty = 20;
      if (commitQty) qtyField.value = String(qty);
      return {
        item: itemField.value,
        size: sizeField.disabled ? "" : sizeField.value,
        qty: qty
      };
    }

    function lineLabel(line) {
      var text = line.item;
      if (line.size) text += ", taille " + line.size;
      text += ", quantité " + line.qty;
      return text;
    }

    function messageFrom(lines) {
      if (!lines.length) {
        return "Bonjour, je souhaite précommander des goodies pour le DevFest Lomé 2026. Merci de me confirmer les prix et la disponibilité.";
      }
      var text = "Bonjour,\n\nJe souhaite précommander les goodies suivants pour le DevFest Lomé 2026 :\n";
      lines.forEach(function (line) {
        text += "- " + lineLabel(line) + "\n";
      });
      text += "\nLes prix et la disponibilité seront confirmés avec vous.\nMerci.";
      return text;
    }

    function paintLines() {
      linesEl.innerHTML = "";
      goodyLines.forEach(function (line, index) {
        var li = document.createElement("li");
        var span = document.createElement("span");
        span.textContent = lineLabel(line);
        var remove = document.createElement("button");
        remove.type = "button";
        remove.className = "goody-remove";
        remove.textContent = "Retirer";
        remove.setAttribute("aria-label", "Retirer " + lineLabel(line));
        remove.addEventListener("click", function () {
          goodyLines.splice(index, 1);
          paintLines();
        });
        li.appendChild(span);
        li.appendChild(remove);
        linesEl.appendChild(li);
      });
      var lines = goodyLines.length ? goodyLines.slice() : [currentLine()];
      var message = messageFrom(lines);
      var subject = "Précommande goodies — DevFest Lomé 2026";
      waLink.href = "https://wa.me/22899181626?text=" + encodeURIComponent(message);
      mailLink.href = "mailto:info@gdglome.org?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(message);
    }

    itemField.addEventListener("change", function () {
      syncSizes();
      paintLines();
    });
    sizeField.addEventListener("change", paintLines);
    qtyField.addEventListener("input", paintLines);
    qtyField.addEventListener("change", function () {
      currentLine(true);
      paintLines();
    });
    goodyForm.addEventListener("submit", function (event) {
      event.preventDefault();
    });
    goodyForm.querySelector("[data-goody-add]").addEventListener("click", function () {
      goodyLines.push(currentLine(true));
      paintLines();
    });
    document.querySelectorAll("[data-goody-pick]").forEach(function (button) {
      button.addEventListener("click", function () {
        itemField.value = button.getAttribute("data-goody-pick");
        syncSizes();
        paintLines();
        goodyForm.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
        if (!sizeField.disabled) sizeField.focus();
        else qtyField.focus();
      });
    });
    syncSizes();
    paintLines();
  }

  var edition = document.querySelector("[data-edition]");
  if (edition) {
    edition.addEventListener("change", function () {
      var href = edition.value;
      if (href) window.location.href = href;
    });
  }

  var buttons = document.querySelectorAll("[data-day-btn]");
  var panels = document.querySelectorAll("[data-day-panel]");
  buttons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var day = btn.getAttribute("data-day-btn");
      buttons.forEach(function (b) {
        var active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      panels.forEach(function (panel) {
        var match = panel.getAttribute("data-day-panel") === day;
        panel.hidden = !match;
      });
      revealActiveDay();
    });
  });

  function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function columnCount(group, itemCount) {
    var style = window.getComputedStyle(group);
    if (style.display.indexOf("grid") !== -1 && style.gridTemplateColumns && style.gridTemplateColumns !== "none") {
      var tracks = style.gridTemplateColumns.split(" ").filter(Boolean);
      return Math.max(tracks.length, 1);
    }
    if ((style.display === "flex" || style.display === "inline-flex") && style.flexDirection.indexOf("column") !== 0) {
      return Math.max(itemCount, 1);
    }
    return 1;
  }

  function tagSpeakerCards() {
    document.querySelectorAll(".speaker-card").forEach(function (el) {
      if (!el.hasAttribute("data-aos")) el.setAttribute("data-aos", "fade-up");
    });
    document.querySelectorAll(".speaker-grid").forEach(function (grid) {
      if (!grid.hasAttribute("data-aos-stagger")) grid.setAttribute("data-aos-stagger", "50");
    });
  }

  function applyStagger() {
    document.querySelectorAll("[data-aos-stagger]").forEach(function (group) {
      var step = parseInt(group.getAttribute("data-aos-stagger"), 10);
      if (!step || step < 0) step = 50;
      step = Math.min(150, Math.round(step / 50) * 50);
      var kids = Array.prototype.filter.call(group.children, function (el) {
        return el.nodeType === 1 && el.hasAttribute("data-aos");
      });
      var cols = columnCount(group, kids.length);
      kids.forEach(function (el, index) {
        var delay = Math.min((index % cols) * step, 200);
        if (delay) el.setAttribute("data-aos-delay", String(delay));
        else el.removeAttribute("data-aos-delay");
      });
    });
  }

  function revealActiveDay() {
    if (typeof AOS === "undefined" || prefersReducedMotion()) return;
    var shown = document.querySelector("[data-day-panel]:not([hidden])");
    if (!shown) return;
    shown.querySelectorAll("[data-aos]").forEach(function (el) {
      el.classList.remove("aos-animate");
    });
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        AOS.refresh();
      });
    });
  }

  function armReveal() {
    document.querySelectorAll("[data-aos]").forEach(function (el) {
      if (!el.hasAttribute("data-aos-anchor-placement")) {
        el.setAttribute("data-aos-anchor-placement", "center-bottom");
      }
    });
  }

  if (typeof AOS !== "undefined") {
    if (prefersReducedMotion()) {
      AOS.init({ disable: true });
    } else {
      tagSpeakerCards();
      applyStagger();
      armReveal();
      var narrow = window.matchMedia("(max-width: 767px)").matches;
      var startReveal = function () {
        AOS.init({
          once: true,
          duration: narrow ? 700 : 900,
          easing: "ease-out-cubic",
          offset: 0,
          delay: 0
        });
        if (document.readyState === "complete") AOS.refresh();
        else window.addEventListener("load", function () { AOS.refresh(); });
      };
      // Laisser peindre l'état initial (opacité 0 + translation) avant
      // d'ajouter .aos-animate, y compris si la page s'ouvre déjà scrollée.
      requestAnimationFrame(function () {
        requestAnimationFrame(startReveal);
      });
      var staggerTimer;
      window.addEventListener("resize", function () {
        window.clearTimeout(staggerTimer);
        staggerTimer = window.setTimeout(function () {
          applyStagger();
          armReveal();
          AOS.refresh();
        }, 150);
      });
    }
  } else {
    document.documentElement.classList.add("aos-fallback");
  }

  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    document.querySelectorAll("[data-reveal]").forEach(function (el) {
      io.observe(el);
    });
  } else {
    document.querySelectorAll("[data-reveal]").forEach(function (el) {
      el.classList.add("is-visible");
    });
  }
})();
