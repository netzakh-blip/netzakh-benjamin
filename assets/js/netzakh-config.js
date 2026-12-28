/**
 * NETZAKH.SPACE — CENTRAL CONFIGURATION & ASSET MAPPER
 * Edit this file to swap in custom artwork plates, adjust motion physics,
 * toggle post-processing, or update credentials/copy without touching engine code.
 */
export const NETZAKH_CONFIG = {
  theme: "esoterica",        // "esoterica" | "sanctuary" | "sephirah" | "high-contrast"
  quality: "cinematic",      // "cinematic" | "balanced" | "calm"
  language: "en",            // "en" | "fr"

  motion: {
    lenisLerp: 0.075,        // Virtual scroll smoothness (0.05 = weighty folio, 0.12 = brisk)
    wheelMultiplier: 0.92,
    cameraBanking: 0.055,    // Subtle 3D curve roll during scroll flight
    pointerGimbal: 0.052,    // Mouse parallax camera tilt strength
    springStiffness: 42.0,   // Harmonic spring stiffness for censers/scales/gimbal
    springDamping: 8.5,
  },

  postProcessing: {
    enabled: true,
    bloomStrength: 0.32,     // Restrained candlelit bloom (never neon)
    bloomRadius: 0.55,
    bloomThreshold: 0.62,
    grainAmount: 0.042,
    vignetteStrength: 0.52,
    chromaticAberration: 0.0022,
    warmth: 0.45,
  },

  audio: {
    enabledByDefault: false, // Strictly opt-in (never autoplays)
    masterVolume: 0.16,
    baseFrequencyHz: 73.42,  // D2 — meditative warm cello/organ fifths (D2 + A2 + F#3)
  },

  /**
   * DROP-IN CUSTOM ARTWORK OVERRIDES
   * Set any value to a real path (e.g. "assets/art/gate-foreground.webp") to replace
   * the procedural WebGL fallback artwork automatically. Leave null to render
   * the built-in procedural basalt/brass canvas & 3D sculptures.
   */
  assets: {
    gateForeground: "assets/gate-foreground.webp",
    midgroundShards: "assets/midground-shards.webp",
    deepColonnade: "assets/deep-colonnade.webp",
    emblemKashrut: "assets/sanctuary.webp",
    emblemChuppah: "assets/sphere.webp",
    emblemRoots: "assets/study.webp",
    emblemNetzakhTree: "assets/tree.webp",
    emblemTzedek: "assets/arch.webp",
    photos: {
      kitchen: "assets/hospitality.webp",
      bar: "assets/ouriel-baruch-nessah.webp",
      tefillah: "assets/jewish-learning.webp",
      university: "assets/diaspora-yeshiva.webp",
    },
  },

  /* 3D Catmull-Rom Camera Flight Waypoints (gentle S-curve through the sanctuary) */
  splinePoints: [
    [0.0,  0.15,   7.5],
    [-0.35, 0.25,  -4.0],
    [0.45,  0.10, -18.0],
    [-0.40, 0.20, -33.0],
    [0.35,  0.10, -48.0],
    [0.0,   0.05, -63.0],
  ],

  /* Bilingual Dictionary for Instant EN / FR Switching */
  i18n: {
    en: {
      navKashrut: "Kashrut",
      navLife: "Jewish Life",
      navRoots: "Roots & Study",
      navEthics: "Ethics",
      navWriting: "Writing",
      navContact: "Contact",
      heroTitle: "Rabbi Ouriel Baruch Netzakh",
      heroSub: "Kashrut supervision, hospitality craft, Jewish life-cycle guidance, archival genealogy, and critical scholarship — between Amsterdam, London, and the archive.",
      ctaExplore: "Enter the Index",
      ctaEnquire: "Discuss the Work",
    },
    fr: {
      navKashrut: "Cacherout",
      navLife: "Vie Juive",
      navRoots: "Racines & Études",
      navEthics: "Éthique",
      navWriting: "Écrits",
      navContact: "Contact",
      heroTitle: "Rabbin Ouriel Baruch Netzakh",
      heroSub: "Surveillance de cacherout, hôtellerie, accompagnement communautaire, généalogie d'archives et recherche critique — entre Amsterdam, Londres et l'archive.",
      ctaExplore: "Ouvrir l'Index",
      ctaEnquire: "Discuter d'un Projet",
    },
  },
};
