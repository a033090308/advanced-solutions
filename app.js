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

  // Reveal-on-scroll: elements enter as they arrive and leave as they go,
  // with a light stagger. Text settles still and readable after entering.
  var revealEls = document.querySelectorAll(".reveal");
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  revealEls.forEach(function (el) {
    var siblings = el.parentElement
      ? Array.prototype.filter.call(el.parentElement.children, function (c) {
          return c.classList && c.classList.contains("reveal");
        })
      : [el];
    var idx = siblings.indexOf(el);
    el.style.setProperty("--reveal-delay", Math.min(idx, 5) * 70 + "ms");
  });
  function keepVisible(el) {
    // Never move the contact form while someone is filling it in.
    var contact = document.getElementById("contact");
    if (!contact || !contact.contains(el)) return false;
    var form = document.getElementById("leadForm");
    var thanks = document.getElementById("thanksCard");
    return contact.contains(document.activeElement) ||
      (form && form.dataset.touched === "1") ||
      (thanks && !thanks.hidden);
  }
  if (!reduceMotion && "IntersectionObserver" in window && revealEls.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
        } else if (!keepVisible(entry.target)) {
          entry.target.classList.remove("in");
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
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
