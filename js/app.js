import { createWebGLStage } from './webgl-stage.js';
import { createScrollEngine } from './scroll-engine.js';

class SanctuaryAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.filter = null;
    this.isPlaying = false;
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.0001;

    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 340;
    this.filter.Q.value = 1.4;

    const delay = this.ctx.createDelay(1.0);
    delay.delayTime.value = 0.42;
    const fb = this.ctx.createGain();
    fb.gain.value = 0.32;
    delay.connect(fb);
    fb.connect(delay);

    this.filter.connect(this.master);
    this.filter.connect(delay);
    delay.connect(this.master);
    this.master.connect(this.ctx.destination);

    // Warm detuned harmonics (D2, A2, D3)
    const baseHz = 73.42;
    const ratios = [1.0, 1.498, 2.004, 2.996];
    const gains = [0.42, 0.28, 0.16, 0.09];
    ratios.forEach((ratio, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.value = baseHz * ratio;
      g.gain.value = gains[idx];
      osc.connect(g);
      g.connect(this.filter);
      osc.start();
    });
  }

  toggle() {
    this.init();
    if (!this.ctx || !this.master) return false;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(Math.max(this.master.gain.value, 0.0001), now);

    if (!this.isPlaying) {
      this.master.gain.exponentialRampToValueAtTime(0.08, now + 1.2);
      this.isPlaying = true;
    } else {
      this.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
      this.isPlaying = false;
    }
    return this.isPlaying;
  }

  modulateByDepth(progress, velocity) {
    if (!this.isPlaying || !this.filter || !this.ctx) return;
    const targetFreq = 260 + progress * 240 + Math.min(Math.abs(velocity) * 2.5, 220);
    this.filter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.18);
  }
}

const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
const DEFAULT_CHAPTER_TITLES = [
  'Practice & Sanctuary',
  'Kashrut & Hospitality',
  'Jewish Life & Family',
  'Roots & Resettlement',
  'Education & Advising',
  'Ethics & Eco-Kashrut',
  'Credentials & Writing',
  'Direct Contact'
];

function initApp() {
  const docEl = document.documentElement;
  const canvas = document.getElementById('stage-canvas');
  const topNav = document.getElementById('top-nav');
  const menuToggle = document.getElementById('menu-toggle');
  const mobileDrawer = document.getElementById('mobile-drawer');
  const progressBar = document.getElementById('scroll-progress');
  const folioHud = document.getElementById('folio-hud');
  const mobileDock = document.getElementById('mobile-dock');
  const dockPrevBtn = mobileDock ? mobileDock.querySelector('[data-dock-prev]') : null;
  const dockNextBtn = mobileDock ? mobileDock.querySelector('[data-dock-next]') : null;
  const dockIndexBtn = mobileDock ? mobileDock.querySelector('[data-dock-index]') : null;
  const dockFolioEl = mobileDock ? mobileDock.querySelector('.dock-folio') : null;

  const chapters = Array.from(document.querySelectorAll('.chapter'));
  const totalChapters = chapters.length || 8;
  const totalRoman = ROMAN_NUMERALS[totalChapters - 1] || String(totalChapters);

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let rendererMode = reducedMotionQuery.matches ? 'reduced' : 'poster';
  let webglStage = null;
  let scrollEngine = null;
  let currentChapterIndex = 0;
  const sanctuaryAudio = new SanctuaryAudio();
  const soundToggle = document.getElementById('sound-toggle');

  if (soundToggle) {
    soundToggle.addEventListener('click', () => {
      const playing = sanctuaryAudio.toggle();
      soundToggle.setAttribute('aria-pressed', String(playing));
      soundToggle.classList.toggle('is-active', playing);
      soundToggle.textContent = playing ? 'Sound · On' : 'Sound · Off';
    });
  }

  function setRendererMode(mode) {
    rendererMode = mode;
    docEl.dataset.renderer = mode;
  }

  function switchToPoster() {
    if (webglStage) {
      try {
        webglStage.dispose();
      } catch (_) {
        // Ignore disposal errors on lost context
      }
      webglStage = null;
    }
    setRendererMode(reducedMotionQuery.matches ? 'reduced' : 'poster');
  }

  function initWebGL() {
    if (reducedMotionQuery.matches) {
      switchToPoster();
      return;
    }
    if (!canvas || webglStage) return;

    try {
      webglStage = createWebGLStage(canvas, {
        onContextLost: switchToPoster,
        onTextureLoad: () => {
          if (scrollEngine) scrollEngine.wake();
        }
      });
      webglStage.resize(window.innerWidth, window.innerHeight);
      setRendererMode('webgl');
    } catch (_) {
      webglStage = null;
      setRendererMode('poster');
    }
  }

  // Mobile drawer state & interactions
  let drawerOpen = false;
  let drawerTriggerEl = menuToggle;

  function setDrawerOpen(nextOpen, triggerEl) {
    if (!mobileDrawer || !menuToggle) return;
    drawerOpen = Boolean(nextOpen);
    if (triggerEl) drawerTriggerEl = triggerEl;

    menuToggle.setAttribute('aria-expanded', String(drawerOpen));
    if (dockIndexBtn) {
      dockIndexBtn.setAttribute('aria-expanded', String(drawerOpen));
    }

    mobileDrawer.hidden = !drawerOpen;
    mobileDrawer.setAttribute('aria-hidden', String(!drawerOpen));
    mobileDrawer.classList.toggle('is-open', drawerOpen);
    docEl.classList.toggle('drawer-open', drawerOpen);

    if (drawerOpen) {
      const closeBtn = mobileDrawer.querySelector('#drawer-close');
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    }
  }

  if (menuToggle && mobileDrawer) {
    setDrawerOpen(false);

    menuToggle.addEventListener('click', (event) => {
      event.stopPropagation();
      setDrawerOpen(!drawerOpen, menuToggle);
    });

    if (dockIndexBtn) {
      dockIndexBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        setDrawerOpen(!drawerOpen, dockIndexBtn);
      });
    }

    mobileDrawer.addEventListener('click', (event) => {
      if (event.target === mobileDrawer) {
        setDrawerOpen(false);
        return;
      }
      const closeBtn = event.target.closest('[data-drawer-close]');
      if (closeBtn) {
        setDrawerOpen(false);
        if (drawerTriggerEl) drawerTriggerEl.focus({ preventScroll: true });
      }
    });

    document.addEventListener('click', (event) => {
      if (!drawerOpen) return;
      const clickedToggle =
        menuToggle.contains(event.target) ||
        (dockIndexBtn && dockIndexBtn.contains(event.target));
      if (!mobileDrawer.contains(event.target) && !clickedToggle) {
        setDrawerOpen(false);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && drawerOpen) {
        setDrawerOpen(false);
        if (drawerTriggerEl) drawerTriggerEl.focus();
      }
    });
  }

  function updateFolioHud(index, chapterEl) {
    const safeIdx = Math.max(0, Math.min(totalChapters - 1, index));
    currentChapterIndex = safeIdx;
    docEl.dataset.activeChapter = String(safeIdx);

    const roman = ROMAN_NUMERALS[safeIdx] || String(safeIdx + 1);
    const title =
      (chapterEl && (chapterEl.dataset.title || chapterEl.dataset.shortTitle)) ||
      DEFAULT_CHAPTER_TITLES[safeIdx] ||
      '';
    const counterText = `${roman} / ${totalRoman}`;

    if (folioHud) {
      const indexEl = folioHud.querySelector('.folio-num, .folio-index, [data-folio-index]');
      const titleEl = folioHud.querySelector('.folio-title, .folio-label, [data-folio-title]');
      if (indexEl && titleEl) {
        indexEl.textContent = counterText;
        titleEl.textContent = title;
      } else if (indexEl) {
        indexEl.textContent = counterText;
      } else {
        folioHud.textContent = title ? `${counterText} · ${title}` : counterText;
      }
    }

    // Synchronize Mobile Bottom Thumb Dock
    if (dockFolioEl) {
      dockFolioEl.textContent = counterText;
    }
    if (dockPrevBtn) {
      dockPrevBtn.disabled = safeIdx <= 0;
    }
    if (dockNextBtn) {
      dockNextBtn.disabled = safeIdx >= totalChapters - 1;
    }

    // Highlight active chapter anchor in #top-nav and #mobile-drawer
    const activeId = chapterEl ? chapterEl.id : '';
    const navLinks = document.querySelectorAll('#top-nav a[href^="#"], #mobile-drawer a[href^="#"]');
    for (const link of navLinks) {
      const href = link.getAttribute('href');
      const isMatch = Boolean(activeId && href === `#${activeId}`);
      link.classList.toggle('is-active', isMatch);
      if (isMatch) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    }
  }

  // Credentials & Establishments Ledger Filtering + Reveal Choreography
  function initCredentialsLedger() {
    const ledger = document.getElementById('credentials-ledger');
    if (!ledger) return;

    const filterButtons = Array.from(ledger.querySelectorAll('[data-ledger-filter]'));
    const cards = Array.from(ledger.querySelectorAll('.brand-card'));

    function applyFilter(filterKey) {
      ledger.dataset.filtered = 'true';
      for (const btn of filterButtons) {
        const isActive = btn.dataset.ledgerFilter === filterKey;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
      }

      let visibleOrder = 0;
      for (const card of cards) {
        const matches = filterKey === 'all' || card.dataset.category === filterKey;
        card.hidden = !matches;
        card.classList.toggle('is-filtered-out', !matches);
        if (matches) {
          card.style.setProperty('--reveal-delay', `${Math.min(visibleOrder * 36, 240)}ms`);
          card.classList.add('is-revealed');
          visibleOrder += 1;
        }
      }

      if (scrollEngine) {
        scrollEngine.wake();
      }
    }

    for (let i = 0; i < filterButtons.length; i += 1) {
      const btn = filterButtons[i];
      btn.addEventListener('click', () => {
        applyFilter(btn.dataset.ledgerFilter || 'all');
      });

      btn.addEventListener('keydown', (event) => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
          event.preventDefault();
          const next = filterButtons[(i + 1) % filterButtons.length];
          next.focus();
          applyFilter(next.dataset.ledgerFilter || 'all');
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
          event.preventDefault();
          const prev = filterButtons[(i - 1 + filterButtons.length) % filterButtons.length];
          prev.focus();
          applyFilter(prev.dataset.ledgerFilter || 'all');
        }
      });
    }

    // IntersectionObserver fallback for brand-arrival choreography
    if (reducedMotionQuery.matches || typeof IntersectionObserver !== 'function') {
      cards.forEach((card) => card.classList.add('is-revealed'));
    } else {
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-revealed');
              observer.unobserve(entry.target);
            }
          }
        },
        { threshold: 0.12, rootMargin: '0px 0px -4% 0px' }
      );
      cards.forEach((card, idx) => {
        card.style.setProperty('--reveal-delay', `${Math.min(idx * 40, 280)}ms`);
        observer.observe(card);
      });
    }
  }

  initWebGL();

  scrollEngine = createScrollEngine({
    chapters,
    onChapterChange: (index, chapterEl) => {
      updateFolioHud(index, chapterEl);
    },
    onFrame: ({ progress, pointerX, pointerY, velocity, time, reducedMotion }) => {
      if (progressBar && progressBar.getAttribute('role') === 'progressbar') {
        progressBar.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
      }
      if (webglStage && !reducedMotion) {
        webglStage.render(progress, pointerX, pointerY, time, velocity);
      }
      sanctuaryAudio.modulateByDepth(progress, velocity);
    }
  });

  if (dockPrevBtn) {
    dockPrevBtn.addEventListener('click', () => {
      const targetIdx = Math.max(0, currentChapterIndex - 1);
      const targetEl = chapters[targetIdx];
      if (targetEl) {
        scrollEngine.scrollToTarget(targetEl);
        if (window.history && typeof window.history.replaceState === 'function') {
          window.history.replaceState(null, '', `#${targetEl.id}`);
        }
      }
    });
  }

  if (dockNextBtn) {
    dockNextBtn.addEventListener('click', () => {
      const targetIdx = Math.min(totalChapters - 1, currentChapterIndex + 1);
      const targetEl = chapters[targetIdx];
      if (targetEl) {
        scrollEngine.scrollToTarget(targetEl);
        if (window.history && typeof window.history.replaceState === 'function') {
          window.history.replaceState(null, '', `#${targetEl.id}`);
        }
      }
    });
  }

  // Smooth anchor jump handling for #top-nav, #mobile-drawer, and internal jump links
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    const hash = link.getAttribute('href');
    if (!hash || hash === '#') return;

    const target = document.querySelector(hash);
    if (!target) return;

    event.preventDefault();
    if (drawerOpen) {
      setDrawerOpen(false);
    }
    scrollEngine.scrollToTarget(target);

    if (window.history && typeof window.history.replaceState === 'function') {
      window.history.replaceState(null, '', hash);
    }
  });

  window.addEventListener(
    'resize',
    () => {
      if (webglStage) {
        webglStage.resize(window.innerWidth, window.innerHeight);
      }
      if (drawerOpen && window.innerWidth >= 901) {
        setDrawerOpen(false);
      }
    },
    { passive: true }
  );

  if (typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', (event) => {
      if (event.matches) {
        switchToPoster();
      } else {
        initWebGL();
        scrollEngine.wake();
      }
    });
  }

  // Expose read-only observability hook for verification and testing
  const stageApi = Object.freeze({
    getProgress: () => (scrollEngine ? scrollEngine.getProgress() : 0),
    getCameraZ: () => (webglStage ? webglStage.getCameraZ() : null),
    getActiveChapter: () => (scrollEngine ? scrollEngine.getActiveChapter() : 0),
    getRenderer: () => rendererMode
  });

  Object.defineProperty(window, '__NETZAKH_STAGE__', {
    value: stageApi,
    writable: false,
    configurable: false,
    enumerable: true
  });

  initCredentialsLedger();
  updateFolioHud(0, chapters[0] || null);
  scrollEngine.start();

  // Keep reference to topNav height CSS variable for responsive anchor spacing if needed
  if (topNav) {
    const updateNavHeightVar = () => {
      docEl.style.setProperty('--nav-height', `${Math.round(topNav.getBoundingClientRect().height)}px`);
    };
    updateNavHeightVar();
    window.addEventListener('resize', updateNavHeightVar, { passive: true });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp, { once: true });
} else {
  initApp();
}
