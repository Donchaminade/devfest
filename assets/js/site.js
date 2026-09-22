(function () {
  "use strict";

  document.documentElement.classList.add("js");

  var body = document.body;
  var toggle = document.querySelector("[data-nav-toggle]");
  var nav = document.querySelector("[data-nav]");

  function setNav(open) {
    if (!nav || !toggle) return;
    body.classList.toggle("nav-open", open);
    nav.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
  }

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      setNav(!nav.classList.contains("open"));
    });
    nav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        setNav(false);
      });
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") setNav(false);
    });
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
