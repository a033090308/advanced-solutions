// YMG פתרונות מתקדמים — PWA install + service worker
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
      ? "<strong>באייפון:</strong> לחצו על כפתור השיתוף בתחתית הדפדפן, ואז על \"הוספה למסך הבית\". הסמל של YMG פתרונות מתקדמים יופיע במסך הבית כמו אפליקציה."
      : "<strong>להתקנה:</strong> פתחו את תפריט הדפדפן (שלוש הנקודות) ובחרו \"התקנת האפליקציה\" או \"הוספה למסך הבית\". הסמל של YMG פתרונות מתקדמים יופיע במסך הבית כמו אפליקציה.";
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
    // Group by parent element directly (Map), cache each parent rect:
    // avoids a full-document scan and repeated layout reads per element.
    var groups = new Map();
    revealEls.forEach(function (el) {
      var parent = el.parentElement || document.body;
      if (!groups.has(parent)) groups.set(parent, []);
      groups.get(parent).push(el);
    });
    groups.forEach(function (els, parent) {
      var pr = parent.getBoundingClientRect();
      els.forEach(function (el, i) {
        var dir = "from-bottom";
        if (parent) {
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

  // Performance: pause CSS animations in sections that are off-screen
  // and pause everything while the tab is hidden, so the many gentle
  // animations only cost CPU/GPU when actually visible.
  if ("IntersectionObserver" in window) {
    var animSections = document.querySelectorAll(".hero,main>section,.footer");
    var animIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        entry.target.classList.toggle("anim-paused", !entry.isIntersecting);
      });
    }, { threshold: 0, rootMargin: "120px 0px 120px 0px" });
    animSections.forEach(function (s) { animIO.observe(s); });
  }
  document.addEventListener("visibilitychange", function () {
    document.body.classList.toggle("tab-hidden", document.hidden);
  });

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
        setStatus("יש למלא שם מלא ומספר טלפון.", "error");
        (!name ? document.getElementById("f-name") : document.getElementById("f-phone")).focus();
        return;
      }
      if (phone.replace(/\D/g, "").length < 9) {
        setStatus("מספר הטלפון אינו תקין. יש לבדוק ולנסות שוב.", "error");
        document.getElementById("f-phone").focus();
        return;
      }
      submitBtn.disabled = true;
      var submitLabel = submitBtn.innerHTML;
      submitBtn.textContent = "שולח את הפנייה...";
      statusEl.hidden = true;
      fetch("https://formsubmit.co/ajax/a033090308@gmail.com", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({
          "שם מלא": name,
          "טלפון": phone,
          "במה אתם מעוניינים": document.getElementById("f-topic").value,
          "הודעה": document.getElementById("f-msg").value.trim(),
          "_subject": "פנייה חדשה מהאתר - YMG פתרונות מתקדמים",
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
        setStatus("השליחה לא הצליחה. ניתן לנסות שוב, או לפנות אלינו בדוא״ל: a033090308@gmail.com.", "error");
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

/* Accessibility widget: settings + Hebrew page reading (v35) */
(function () {
  "use strict";
  var fab = document.getElementById("a11yFab");
  var panel = document.getElementById("a11yPanel");
  if (!fab || !panel) return;
  var closeBtn = document.getElementById("a11yClose");
  var fontValue = document.getElementById("a11yFontValue");
  var status = document.getElementById("a11yStatus");
  var speakBtn = document.getElementById("a11ySpeak");
  var stopBtn = document.getElementById("a11yStop");
  var KEY = "advanced-solutions-a11y-v1";
  var defaults = { font: 100, contrast: false, grayscale: false, links: false, motion: false, readable: false };
  var settings = Object.assign({}, defaults);
  try {
    var saved = JSON.parse(localStorage.getItem(KEY) || "{}");
    Object.keys(defaults).forEach(function (k) { if (k in saved) settings[k] = saved[k]; });
  } catch (e) { /* storage optional */ }
  settings.font = Math.min(150, Math.max(80, Number(settings.font) || 100));

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ }
  }
  function apply() {
    var root = document.documentElement;
    root.classList.toggle("a11y-contrast", !!settings.contrast);
    root.classList.toggle("a11y-grayscale", !!settings.grayscale);
    root.classList.toggle("a11y-links", !!settings.links);
    root.classList.toggle("a11y-no-motion", !!settings.motion);
    root.classList.toggle("a11y-readable", !!settings.readable);
    ["main", ".footer"].forEach(function (sel) {
      var el = document.querySelector(sel);
      if (el) el.style.zoom = settings.font === 100 ? "" : String(settings.font / 100);
    });
    if (fontValue) fontValue.textContent = settings.font + "%";
    panel.querySelectorAll(".a11y-toggle").forEach(function (btn) {
      btn.setAttribute("aria-pressed", settings[btn.dataset.a11y] ? "true" : "false");
    });
    save();
  }

  function setOpen(open) {
    panel.hidden = !open;
    fab.setAttribute("aria-expanded", open ? "true" : "false");
    fab.setAttribute("aria-label", open ? "סגירת תפריט נגישות" : "פתיחת תפריט נגישות");
    if (open && closeBtn) closeBtn.focus();
    if (!open) fab.focus();
  }
  fab.addEventListener("click", function () { setOpen(panel.hidden); });
  if (closeBtn) closeBtn.addEventListener("click", function () { setOpen(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !panel.hidden) setOpen(false);
  });
  document.addEventListener("click", function (e) {
    if (!panel.hidden && !e.target.closest("#a11yWidget")) {
      panel.hidden = true;
      fab.setAttribute("aria-expanded", "false");
      fab.setAttribute("aria-label", "פתיחת תפריט נגישות");
    }
  });

  document.getElementById("a11yFontUp").addEventListener("click", function () {
    settings.font = Math.min(150, settings.font + 10); apply();
  });
  document.getElementById("a11yFontDown").addEventListener("click", function () {
    settings.font = Math.max(80, settings.font - 10); apply();
  });
  panel.querySelectorAll(".a11y-toggle").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var key = btn.dataset.a11y;
      settings[key] = !settings[key];
      apply();
    });
  });
  document.getElementById("a11yReset").addEventListener("click", function () {
    settings = Object.assign({}, defaults);
    apply();
    if (status) status.textContent = "הגדרות הנגישות אופסו לברירת המחדל.";
  });

  /* Page reading in Hebrew */
  var speaking = false;
  function setSpeechState(on, message) {
    speaking = on;
    if (stopBtn) stopBtn.disabled = !on;
    if (speakBtn) speakBtn.disabled = on;
    if (status && message !== undefined) status.textContent = message;
  }
  function pageText() {
    var parts = [];
    var seen = {};
    document.querySelectorAll("main h1, main h2, main h3, main p, main li, footer p").forEach(function (el) {
      if (el.closest("#a11yWidget")) return;
      var text = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
      if (text.length < 2 || seen[text]) return;
      seen[text] = true;
      parts.push(text);
    });
    return parts.join(". ");
  }
  function chunks(text) {
    var sentences = text.split(/(?<=[.!?؟])\s+/);
    var out = [], current = "";
    sentences.forEach(function (sentence) {
      if ((current + " " + sentence).length > 190 && current) { out.push(current); current = sentence; }
      else current = current ? current + " " + sentence : sentence;
    });
    if (current) out.push(current);
    return out;
  }
  function stopSpeaking(message) {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeechState(false, message || "");
  }
  if (speakBtn) speakBtn.addEventListener("click", function () {
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      if (status) status.textContent = "ההקראה אינה נתמכת בדפדפן זה.";
      return;
    }
    window.speechSynthesis.cancel();
    var list = chunks(pageText());
    if (!list.length) { if (status) status.textContent = "לא נמצא טקסט להקראה."; return; }
    var voices = window.speechSynthesis.getVoices() || [];
    var hebrewVoice = voices.filter(function (v) { return /^he/i.test(v.lang || ""); })[0] || null;
    setSpeechState(true, "מקריא את הדף בעברית.");
    list.forEach(function (text, index) {
      var utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "he-IL";
      utterance.rate = 0.95;
      if (hebrewVoice) utterance.voice = hebrewVoice;
      if (index === list.length - 1) {
        utterance.onend = function () { if (speaking) setSpeechState(false, "ההקראה הסתיימה."); };
        utterance.onerror = function () { if (speaking) setSpeechState(false, "ההקראה נעצרה."); };
      }
      window.speechSynthesis.speak(utterance);
    });
  });
  if (stopBtn) stopBtn.addEventListener("click", function () { stopSpeaking("ההקראה נעצרה."); });
  window.addEventListener("pagehide", function () { stopSpeaking(""); });
  if ("speechSynthesis" in window && window.speechSynthesis.addEventListener) {
    window.speechSynthesis.addEventListener("voiceschanged", function () { /* voices load async */ });
  }

  apply();
})();
