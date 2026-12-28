/**
 * NETZAKH.SPACE — INTERACTIVE UI, SMART INQUIRY ROUTER & DIRECTOR STUDIO
 */
export function initNetzakhUI(engine) {
  const { cfg, lenis } = engine;

  // 1. Smart Contextual Inquiry Routing (Pre-selects topic & reveals domain-specific fields)
  const topicSelect = document.getElementById("inquiry-topic");
  const extraHospitality = document.getElementById("extra-hospitality");
  const extraGenealogy = document.getElementById("extra-genealogy");
  const inquiryForm = document.getElementById("inquiry-form");
  const inquiryStatus = document.getElementById("inquiry-status");

  const syncContextualFields = () => {
    if (!topicSelect) return;
    const v = topicSelect.value;
    extraHospitality?.classList.toggle("is-shown", v.includes("Kashrut") || v.includes("Hospitality") || v.includes("Eco-Kashrut"));
    extraGenealogy?.classList.toggle("is-shown", v.includes("Archival") || v.includes("Genealogy"));
  };

  topicSelect?.addEventListener("change", syncContextualFields);
  syncContextualFields();

  document.querySelectorAll("[data-inquiry-topic]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const topic = btn.dataset.inquiryTopic;
      if (topicSelect && topic) {
        topicSelect.value = topic;
        syncContextualFields();
      }
      const contactEl = document.getElementById("contact");
      if (contactEl) lenis.scrollTo(contactEl, { offset: -72, duration: 1.25 });
    });
  });

  // Smooth anchor scrolling for all nav & quick-route buttons
  document.querySelectorAll('a[href^="#"], [data-scroll-to]').forEach((el) => {
    el.addEventListener("click", (e) => {
      const selector = el.dataset.scrollTo || el.getAttribute("href");
      if (!selector || selector === "#") return;
      const target = document.querySelector(selector);
      if (target) {
        e.preventDefault();
        lenis.scrollTo(target, { offset: -68, duration: 1.25 });
      }
    });
  });

  // Form submission -> Structured mailto fallback (zero backend required; swap for Formspree/Worker easily)
  inquiryForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = new FormData(inquiryForm);
    const topic = data.get("topic") || "General Inquiry";
    const name = data.get("name") || "";
    const email = data.get("email") || "";
    const details = data.get("message") || "";
    const venue = data.get("venue") || "";
    const surnames = data.get("surnames") || "";

    const bodyLines = [
      `Topic: ${topic}`,
      `From: ${name} (${email})`,
      venue ? `Venue / Dates: ${venue}` : "",
      surnames ? `Family Surnames / Regions: ${surnames}` : "",
      "",
      details,
    ].filter(Boolean).join("\n");

    const subject = encodeURIComponent(`[netzakh.space] ${topic} — ${name}`);
    const body = encodeURIComponent(bodyLines);
    if (inquiryStatus) {
      inquiryStatus.textContent = "Opening your email client with structured details (or copy directly for your records).";
    }
    window.location.href = `mailto:ouriel@netzakh.space?subject=${subject}&body=${body}`;
  });

  // 2. Opt-in Audio Button
  const audioBtn = document.getElementById("btn-audio");
  audioBtn?.addEventListener("click", () => {
    const active = engine.toggleAudio();
    audioBtn.setAttribute("aria-pressed", String(active));
    audioBtn.textContent = active ? "Sound: On" : "Sound: Off";
  });

  // 3. EN / FR Language Switcher
  const langBtn = document.getElementById("btn-lang");
  const applyLang = (lang) => {
    const dict = cfg.i18n[lang] || cfg.i18n.en;
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach((node) => {
      const key = node.dataset.i18n;
      if (dict[key]) node.textContent = dict[key];
    });
    if (langBtn) langBtn.textContent = lang === "en" ? "FR" : "EN";
  };
  langBtn?.addEventListener("click", () => {
    cfg.language = cfg.language === "en" ? "fr" : "en";
    applyLang(cfg.language);
  });

  // 4. Calm / Reduced-Motion Toggle
  const calmBtn = document.getElementById("btn-calm");
  calmBtn?.addEventListener("click", () => {
    const next = calmBtn.getAttribute("aria-pressed") !== "true";
    calmBtn.setAttribute("aria-pressed", String(next));
    calmBtn.textContent = next ? "Motion: Calm" : "Motion: Full";
    engine.setCalmMode(next);
  });

  // 5. Director Studio Drawer (Live Visual & Flexibility Controls)
  const studioBtn = document.getElementById("btn-studio");
  const studioDrawer = document.getElementById("studio-drawer");
  const toggleStudio = (force) => {
    const open = typeof force === "boolean" ? force : !studioDrawer.classList.contains("is-open");
    studioDrawer?.classList.toggle("is-open", open);
    studioBtn?.setAttribute("aria-pressed", String(open));
  };
  studioBtn?.addEventListener("click", () => toggleStudio());
  if (new URLSearchParams(window.location.search).get("studio") === "1") toggleStudio(true);

  document.getElementById("ctrl-theme")?.addEventListener("change", (e) => engine.setTheme(e.target.value));
  document.getElementById("ctrl-bloom")?.addEventListener("input", (e) => engine.setPostParam("bloomStrength", parseFloat(e.target.value)));
  document.getElementById("ctrl-grain")?.addEventListener("input", (e) => engine.setPostParam("grainAmount", parseFloat(e.target.value)));
  document.getElementById("ctrl-vignette")?.addEventListener("input", (e) => engine.setPostParam("vignetteStrength", parseFloat(e.target.value)));
  document.getElementById("ctrl-fog")?.addEventListener("input", (e) => engine.setPostParam("fogDensity", parseFloat(e.target.value)));
  document.getElementById("ctrl-post")?.addEventListener("change", (e) => engine.setPostParam("postEnabled", e.target.checked));

  document.getElementById("btn-export-cfg")?.addEventListener("click", async () => {
    const json = engine.exportConfigJSON();
    try {
      await navigator.clipboard.writeText(json);
      document.getElementById("btn-export-cfg").textContent = "Copied Config JSON!";
      setTimeout(() => { document.getElementById("btn-export-cfg").textContent = "Copy Config JSON"; }, 1800);
    } catch {
      console.log(json);
    }
  });

  // 6. Mobile Thumb Pill Reveal After Hero + Darkroom Photo Center-Focus Illumination
  const mobilePill = document.querySelector(".mobile-pill");
  window.addEventListener("scroll", () => {
    if (mobilePill) mobilePill.classList.toggle("is-visible", window.scrollY > window.innerHeight * 0.85);
  }, { passive: true });

  const photos = document.querySelectorAll(".darkroom-figure");
  if ("IntersectionObserver" in window) {
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((e) => e.target.classList.toggle("is-focused", e.isIntersecting));
    }, { threshold: 0.55 });
    photos.forEach((p) => obs.observe(p));
  }
}
