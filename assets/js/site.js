/* Memoire's Restaurant & Event Center — site script */
(function () {
  "use strict";

  /* Fallback address if the form service can't be reached. */
  var INQUIRY_EMAIL = "jspromo.memoires@gmail.com";
  var PHONE = "612.223.3679";

  var body = document.body;
  var head = document.querySelector(".site-head");

  /* Header shade on scroll */
  function onScroll() { if (head) head.classList.toggle("scrolled", window.scrollY > 30); }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* Mobile nav */
  var toggle = document.querySelector(".menu-toggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      var open = body.classList.toggle("nav-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }
  document.querySelectorAll(".has-sub > .sub-toggle").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var li = btn.parentElement;
      var open = li.classList.toggle("open");
      btn.setAttribute("aria-expanded", open ? "true" : "false");
    });
  });
  document.querySelectorAll(".nav a").forEach(function (a) {
    a.addEventListener("click", function () { body.classList.remove("nav-open"); });
  });

  /* Reveal on scroll */
  var els = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    els.forEach(function (el) { io.observe(el); });
  } else { els.forEach(function (el) { el.classList.add("in"); }); }

  /* Modals */
  var lastFocus = null;
  function openModal(m) {
    if (!m) return;
    lastFocus = document.activeElement;
    m.classList.add("open");
    m.setAttribute("aria-hidden", "false");
    var x = m.querySelector(".modal-x");
    if (x) setTimeout(function () { x.focus(); }, 50);
  }
  function closeModal(m) {
    m.classList.remove("open");
    m.setAttribute("aria-hidden", "true");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  document.querySelectorAll(".modal").forEach(function (m) {
    m.addEventListener("click", function (e) {
      if (e.target === m || e.target.closest(".modal-x") || e.target.closest("[data-close]")) closeModal(m);
    });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") document.querySelectorAll(".modal.open").forEach(closeModal);
  });

  /* Home page pop-up, once per visit */
  var promo = document.getElementById("promo");
  if (promo) {
    var seen = false;
    try { seen = sessionStorage.getItem("memoires-promo-1128") === "1"; } catch (e) {}
    if (!seen) {
      setTimeout(function () { openModal(promo); }, 1200);
      try { sessionStorage.setItem("memoires-promo-1128", "1"); } catch (e) {}
    }
  }
  document.querySelectorAll("[data-open-promo]").forEach(function (b) {
    b.addEventListener("click", function (e) { e.preventDefault(); openModal(promo); });
  });

  /* Flyer viewer */
  var viewer = document.getElementById("flyer");
  document.querySelectorAll("[data-flyer]").forEach(function (b) {
    b.addEventListener("click", function (e) {
      e.preventDefault();
      if (!viewer) return;
      var img = viewer.querySelector("img");
      img.src = b.getAttribute("data-flyer");
      img.alt = b.getAttribute("data-alt") || "Flyer";
      openModal(viewer);
    });
  });

  /* Forms: sent through /api/inquiry (Resend). If that fails, fall back to the visitor's email app. */
  document.querySelectorAll("form[data-inquiry]").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!form.reportValidity()) return;

      var subject = form.getAttribute("data-inquiry");
      var grouped = {};
      new FormData(form).forEach(function (v, k) {
        if (k === "website") return;
        v = String(v).trim();
        if (!v) return;
        if (grouped[k]) grouped[k] += ", " + v; else grouped[k] = v;
      });
      var hp = form.querySelector(".hp input");
      var msg = form.querySelector(".form-msg");
      var btn = form.querySelector("button[type=submit]");
      var label = btn ? btn.textContent : "";
      function show(html, ok) {
        if (!msg) return;
        msg.innerHTML = html;
        msg.classList.add("show");
        msg.classList.toggle("ok", !!ok);
        msg.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      function done() { if (btn) { btn.disabled = false; btn.textContent = label; } }
      function fallback() {
        done();
        var text = Object.keys(grouped).map(function (k) { return k + ": " + grouped[k]; }).join("\n");
        window.location.href = "mailto:" + INQUIRY_EMAIL +
          "?subject=" + encodeURIComponent(subject + " — " + (grouped["Name"] || "Website")) +
          "&body=" + encodeURIComponent(text);
        show("<strong>Almost done.</strong> We couldn’t send that automatically, so your email app should open with your request filled in. Just press send. Prefer to talk? Call <a href=\"tel:6122233679\">" + PHONE + "</a>.");
      }

      if (btn) { btn.disabled = true; btn.textContent = "Sending…"; }
      fetch("/api/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ form: form.getAttribute("data-form"), fields: grouped, website: hp ? hp.value : "" })
      }).then(function (r) {
        if (r.status === 422) {
          done();
          show("<strong>Please check the form.</strong> A required field is missing or the email address doesn’t look right.");
          return;
        }
        if (!r.ok) throw new Error("send failed");
        done();
        form.reset();
        form.classList.add("sent");
        show("<strong>Thank you, " + escapeHtml(grouped["Name"] || "friend") + ".</strong> Your message is on its way and we’ll reply soon. Need us sooner? Call <a href=\"tel:6122233679\">" + PHONE + "</a>.", true);
      }).catch(fallback);
    });
  });

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* Footer year */
  var y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();
})();
