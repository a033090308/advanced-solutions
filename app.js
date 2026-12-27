// פתרונות מתקדמים — PWA install + service worker
(function () {
  "use strict";

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () { /* offline support optional */ });
    });
  }

  var deferredPrompt = null;
  var installBtn = document.getElementById("installBtn");
  var installHelp = document.getElementById("installHelp");
  var isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true;

  function showHelp() {
    if (!installHelp) return;
    var ua = navigator.userAgent || "";
    var isIOS = /iPhone|iPad|iPod/i.test(ua);
    installHelp.innerHTML = isIOS
      ? "<strong>באייפון:</strong> לחצו על כפתור השיתוף בתחתית הדפדפן, ואז על \"הוספה למסך הבית\". הסמל של פתרונות מתקדמים יופיע במסך הבית כמו אפליקציה."
      : "<strong>להתקנה:</strong> פתחו את תפריט הדפדפן (שלוש הנקודות) ובחרו \"התקנת האפליקציה\" או \"הוספה למסך הבית\". הסמל של פתרונות מתקדמים יופיע במסך הבית כמו אפליקציה.";
    installHelp.hidden = false;
    installHelp.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  if (isStandalone && installBtn) {
    installBtn.textContent = "האפליקציה כבר מותקנת";
    installBtn.disabled = true;
  }

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredPrompt = e;
  });

  window.addEventListener("appinstalled", function () {
    deferredPrompt = null;
    if (installBtn) {
      installBtn.textContent = "האפליקציה הותקנה";
      installBtn.disabled = true;
    }
    if (installHelp) installHelp.hidden = true;
  });

  if (installBtn) {
    installBtn.addEventListener("click", function () {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function () { deferredPrompt = null; });
      } else {
        showHelp();
      }
    });
  }

  // Symmetric reveal: right column enters from the right, left column
  // from the left, centre from below; mirrored delays on both sides.
  // An item is only reset after it has fully left the viewport, so
  // anything visible is always exactly in place (opacity 1, no offset),
  // then it can enter again symmetrically on the way back.
  var revealEls = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var contactForm = document.getElementById("leadForm");
  function lockContact() {
    revealEls.forEach(function (el) {
      if (el.closest && el.closest(".contact")) {
        el.dataset.locked = "1";
        el.classList.add("in");
      }
    });
  }
  if (contactForm) {
    contactForm.addEventListener("focusin", lockContact);
    contactForm.addEventListener("input", lockContact);
  }
  function assignSymmetry() {
    var groups = {};
    revealEls.forEach(function (el) {
      var key = el.parentElement ? revealEls.indexOf(el.parentElement) : -1;
      var parent = el.parentElement;
      var id = parent ? (parent.className || parent.tagName) + "|" +
        Array.prototype.indexOf.call(document.querySelectorAll("*"), parent) : "none";
      (groups[id] = groups[id] || []).push(el);
    });
    Object.keys(groups).forEach(function (id) {
      groups[id].forEach(function (el, i) {
        var parent = el.parentElement;
        var dir = "from-bottom";
        if (parent) {
          var pr = parent.getBoundingClientRect();
          var r = el.getBoundingClientRect();
          if (pr.width > 0 && r.width > pr.width * 0.72) {
            // Full-width rows alternate in mirrored pairs.
            dir = i % 2 === 0 ? "from-right" : "from-left";
            if (el.matches("h2,.section-head,.contact-intro,.contact-trust,.direct-mail,.credit,.footer-mail,.footer-logo-link,.submit-btn")) dir = "from-bottom";
          } else if (pr.width > 0) {
            var rel = (r.left + r.width / 2 - pr.left) / pr.width;
            // RTL: rel > .5 is the visual right half.
            if (rel > 0.58) dir = "from-right";
            else if (rel < 0.42) dir = "from-left";
          }
        }
        el.classList.remove("from-right", "from-left", "from-bottom");
        el.classList.add(dir);
        // Mirrored delay: both sides together, centre first.
        el.style.setProperty("--reveal-delay", dir === "from-bottom" ? "0ms" : "90ms");
      });
    });
  }
  assignSymmetry();
  var resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(assignSymmetry, 150);
  });
  if (!reduceMotion && "IntersectionObserver" in window && revealEls.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var el = entry.target;
        if (entry.isIntersecting) {
          el.classList.add("in");
        } else if (!el.dataset.locked) {
          var r = el.getBoundingClientRect();
          var vh = window.innerHeight || document.documentElement.clientHeight;
          // Reset only once fully off-screen: never offset while visible.
          if (r.bottom < 0 || r.top > vh) el.classList.remove("in");
        }
      });
    }, { threshold: 0, rootMargin: "14% 0px 14% 0px" });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }

  // Lead form: sends straight to the business email, no mail app opens.
  var leadForm = document.getElementById("leadForm");
  if (leadForm) {
    var statusEl = document.getElementById("formStatus");
    var submitBtn = document.getElementById("submitBtn");
    var thanksCard = document.getElementById("thanksCard");
    var anotherBtn = document.getElementById("anotherBtn");
    leadForm.addEventListener("input", function () { leadForm.dataset.touched = "1"; });
    function setStatus(text, kind) {
      if (!statusEl) return;
      statusEl.textContent = text;
      statusEl.className = "form-status " + kind;
      statusEl.hidden = false;
    }
    leadForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = document.getElementById("f-name").value.trim();
      var phone = document.getElementById("f-phone").value.trim();
      if (!name || !phone) {
        setStatus("נא למלא שם מלא וטלפון.", "error");
        (!name ? document.getElementById("f-name") : document.getElementById("f-phone")).focus();
        return;
      }
      if (phone.replace(/\D/g, "").length < 9) {
        setStatus("נא לבדוק את מספר הטלפון.", "error");
        document.getElementById("f-phone").focus();
        return;
      }
      submitBtn.disabled = true;
      var submitLabel = submitBtn.innerHTML;
      submitBtn.textContent = "שולח...";
      statusEl.hidden = true;
      fetch("https://formsubmit.co/ajax/a033090308@gmail.com", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({
          "שם מלא": name,
          "טלפון": phone,
          "במה אתם מעוניינים": document.getElementById("f-topic").value,
          "הודעה": document.getElementById("f-msg").value.trim(),
          "_subject": "פנייה חדשה מהאתר - פתרונות מתקדמים",
          "_template": "table",
          "_honey": leadForm.querySelector('[name="_honey"]').value
        })
      }).then(function (res) {
        if (!res.ok) throw new Error("send failed");
        return res.json().catch(function () { return {}; });
      }).then(function () {
        leadForm.reset();
        statusEl.hidden = true;
        leadForm.hidden = true;
        if (thanksCard) {
          thanksCard.hidden = false;
          thanksCard.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }).catch(function () {
        setStatus("השליחה לא הצליחה. אפשר לנסות שוב, או לכתוב לנו ל-a033090308@gmail.com.", "error");
      }).finally(function () {
        submitBtn.disabled = false;
        submitBtn.innerHTML = submitLabel;
      });
    });
    if (anotherBtn) {
      anotherBtn.addEventListener("click", function () {
        if (thanksCard) thanksCard.hidden = true;
        leadForm.hidden = false;
        statusEl.hidden = true;
        document.getElementById("f-name").focus();
      });
    }
  }
})();
