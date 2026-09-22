(function () {
  "use strict";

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
    });
  });

  if (typeof AOS !== "undefined") {
    AOS.init({
      once: true,
      duration: 800,
      easing: "ease-out-cubic",
      offset: 60,
      disable: function () {
        return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      }
    });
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
