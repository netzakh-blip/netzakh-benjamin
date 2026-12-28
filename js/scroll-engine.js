const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function createScrollEngine({ chapters, onFrame, onChapterChange } = {}) {
  const docEl = document.documentElement;
  const chapterList = chapters
    ? Array.from(chapters)
    : Array.from(document.querySelectorAll('.chapter'));

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarsePointerQuery = window.matchMedia('(pointer: coarse)');
  let isReducedMotion = reducedMotionQuery.matches;
  let isCoarsePointer = coarsePointerQuery.matches;

  let started = false;
  let destroyed = false;
  let rafId = 0;

  let targetScrollY = window.scrollY || window.pageYOffset || 0;
  let smoothScrollY = targetScrollY;
  let prevSmoothScrollY = targetScrollY;
  let smoothVelocity = 0;
  let targetPointerX = 0;
  let targetPointerY = 0;
  let smoothPointerX = 0;
  let smoothPointerY = 0;

  let currentProgress = 0;
  let activeChapter = -1;
  let lastTick = performance.now();
  let lastActivityTime = lastTick;
  let lastDocProgressStr = '';

  const chapterCache = chapterList.map(() => ({
    enter: '',
    shift: '',
    media: '',
    sealScale: '',
    sealRotate: ''
  }));

  function setPropIfChanged(el, prop, nextValue, cacheObj, key) {
    if (cacheObj[key] !== nextValue) {
      cacheObj[key] = nextValue;
      el.style.setProperty(prop, nextValue);
    }
  }

  function computeActiveChapter(rects, vh, maxScroll) {
    if (!rects.length) return 0;
    if (smoothScrollY <= 2 && rects[0].bottom > 0) return 0;
    if (smoothScrollY >= maxScroll - 2 && rects[rects.length - 1].top < vh) {
      return rects.length - 1;
    }

    const midY = vh * 0.5;
    let bestIdx = 0;
    let bestDist = Infinity;

    for (let i = 0; i < rects.length; i += 1) {
      const r = rects[i];
      if (r.top <= midY && r.bottom >= midY) {
        return i;
      }
      const dist = r.top > midY ? r.top - midY : midY - r.bottom;
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  function updateMetrics(now) {
    const vw = window.innerWidth || docEl.clientWidth || 1440;
    const vh = window.innerHeight || docEl.clientHeight || 900;
    const maxScroll = Math.max(1, docEl.scrollHeight - vh);
    const isMobile = vw <= 768;

    // Read all geometry before mutating styles to avoid layout thrashing
    const rects = chapterList.map((el) => el.getBoundingClientRect());

    const progress = clamp(smoothScrollY / maxScroll, 0, 1);
    currentProgress = progress;

    const progressStr = progress.toFixed(4);
    if (lastDocProgressStr !== progressStr) {
      lastDocProgressStr = progressStr;
      docEl.style.setProperty('--doc-progress', progressStr);
    }

    const nextActive = computeActiveChapter(rects, vh, maxScroll);
    if (nextActive !== activeChapter) {
      activeChapter = nextActive;
      if (typeof onChapterChange === 'function') {
        onChapterChange(activeChapter, chapterList[activeChapter] || null);
      }
    }

    for (let i = 0; i < chapterList.length; i += 1) {
      const el = chapterList[i];
      const cache = chapterCache[i];

      if (isReducedMotion) {
        setPropIfChanged(el, '--chapter-enter', '1', cache, 'enter');
        setPropIfChanged(el, '--chapter-shift', '0px', cache, 'shift');
        setPropIfChanged(el, '--media-shift', '0px', cache, 'media');
        setPropIfChanged(el, '--seal-scale', '1', cache, 'sealScale');
        setPropIfChanged(el, '--seal-rotate', '0deg', cache, 'sealRotate');
        continue;
      }

      const rect = rects[i];
      // Visibility Safety Invariant: never dim visible chapters, including tall mobile sections
      const enter =
        i === 0 || rect.top <= vh * 0.82
          ? 1
          : clamp((vh - rect.top) / (vh * 0.22), 0, 1);

      const span = Math.max(vh * 0.75, (rect.height + vh) * 0.5);
      const normOffset = clamp((rect.top + rect.height * 0.5 - vh * 0.5) / span, -1, 1);

      const shiftPx = normOffset * (isMobile ? 16 : 28);
      const mediaPx = normOffset * (isMobile ? -8 : -14);
      const sealScale = 0.86 + 0.14 * enter * (1 - Math.abs(normOffset) * 0.15);
      const sealRotate = -8 * (1 - enter) + normOffset * 6;

      setPropIfChanged(el, '--chapter-enter', enter.toFixed(4), cache, 'enter');
      setPropIfChanged(el, '--chapter-shift', `${shiftPx.toFixed(2)}px`, cache, 'shift');
      setPropIfChanged(el, '--media-shift', `${mediaPx.toFixed(2)}px`, cache, 'media');
      setPropIfChanged(el, '--seal-scale', sealScale.toFixed(4), cache, 'sealScale');
      setPropIfChanged(el, '--seal-rotate', `${sealRotate.toFixed(2)}deg`, cache, 'sealRotate');
    }

    if (typeof onFrame === 'function') {
      onFrame({
        progress: currentProgress,
        smoothScrollY,
        pointerX: isCoarsePointer ? 0 : smoothPointerX,
        pointerY: isCoarsePointer ? 0 : smoothPointerY,
        velocity: isReducedMotion ? 0 : smoothVelocity,
        time: now * 0.001,
        activeChapter,
        reducedMotion: isReducedMotion
      });
    }
  }

  function step(now) {
    rafId = 0;
    if (destroyed || !started || document.hidden || isReducedMotion) return;

    const dt = clamp(now - lastTick, 1, 64);
    lastTick = now;

    const alpha = 1 - Math.exp(-dt / 95);
    smoothScrollY += (targetScrollY - smoothScrollY) * alpha;
    const rawVelocity = clamp((smoothScrollY - prevSmoothScrollY) / Math.max(1, dt), -4.5, 4.5);
    prevSmoothScrollY = smoothScrollY;
    const velAlpha = 1 - Math.exp(-dt / 120);
    smoothVelocity += (rawVelocity - smoothVelocity) * velAlpha;

    if (isCoarsePointer) {
      targetPointerX = 0;
      targetPointerY = 0;
      smoothPointerX = 0;
      smoothPointerY = 0;
    } else {
      smoothPointerX += (targetPointerX - smoothPointerX) * alpha;
      smoothPointerY += (targetPointerY - smoothPointerY) * alpha;
    }

    const scrollDelta = Math.abs(targetScrollY - smoothScrollY);
    const pointerDeltaX = Math.abs(targetPointerX - smoothPointerX);
    const pointerDeltaY = Math.abs(targetPointerY - smoothPointerY);
    const velocityDelta = Math.abs(smoothVelocity);

    if (scrollDelta < 0.05) smoothScrollY = targetScrollY;
    if (pointerDeltaX < 0.0005) smoothPointerX = targetPointerX;
    if (pointerDeltaY < 0.0005) smoothPointerY = targetPointerY;
    if (velocityDelta < 0.001) smoothVelocity = 0;

    updateMetrics(now);

    const isSettled =
      scrollDelta < 0.05 &&
      pointerDeltaX < 0.0005 &&
      pointerDeltaY < 0.0005 &&
      velocityDelta < 0.001 &&
      now - lastActivityTime >= 1800;

    if (!isSettled) {
      rafId = window.requestAnimationFrame(step);
    }
  }

  function wake() {
    if (destroyed || !started) return;
    const now = performance.now();
    lastActivityTime = now;

    if (isReducedMotion) {
      smoothScrollY = window.scrollY || window.pageYOffset || 0;
      targetScrollY = smoothScrollY;
      updateMetrics(now);
      return;
    }

    if (!document.hidden && !rafId) {
      lastTick = now;
      rafId = window.requestAnimationFrame(step);
    }
  }

  function handleScroll() {
    targetScrollY = window.scrollY || window.pageYOffset || 0;
    if (isReducedMotion) {
      smoothScrollY = targetScrollY;
    }
    wake();
  }

  function handleResize() {
    targetScrollY = window.scrollY || window.pageYOffset || 0;
    if (isReducedMotion) {
      smoothScrollY = targetScrollY;
    }
    wake();
  }

  function handlePointerMove(event) {
    if (isCoarsePointer || event.pointerType === 'touch') {
      targetPointerX = 0;
      targetPointerY = 0;
      smoothPointerX = 0;
      smoothPointerY = 0;
      return;
    }
    const vw = Math.max(1, window.innerWidth || 1440);
    const vh = Math.max(1, window.innerHeight || 900);
    targetPointerX = clamp((event.clientX / vw) * 2 - 1, -1, 1);
    targetPointerY = clamp((event.clientY / vh) * 2 - 1, -1, 1);
    wake();
  }

  function handleCoarsePointerChange(event) {
    isCoarsePointer = event.matches;
    if (isCoarsePointer) {
      targetPointerX = 0;
      targetPointerY = 0;
      smoothPointerX = 0;
      smoothPointerY = 0;
    }
    wake();
  }

  function handleVisibilityChange() {
    if (document.hidden) {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else {
      wake();
    }
  }

  function handleReducedMotionChange(event) {
    isReducedMotion = event.matches;
    if (isReducedMotion && rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    targetScrollY = window.scrollY || window.pageYOffset || 0;
    smoothScrollY = targetScrollY;
    smoothPointerX = 0;
    smoothPointerY = 0;
    targetPointerX = 0;
    targetPointerY = 0;
    wake();
  }

  function scrollToTarget(target) {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return;

    const nav = document.getElementById('top-nav');
    const navHeight = nav ? nav.getBoundingClientRect().height : 0;
    const isFirstChapter = el.id === 'intro' || el === chapterList[0];

    let destTop = 0;
    if (!isFirstChapter) {
      const rect = el.getBoundingClientRect();
      const scrollTop = window.scrollY || window.pageYOffset || 0;
      destTop = Math.max(0, Math.round(scrollTop + rect.top - navHeight - 16));
    }

    window.scrollTo({
      top: destTop,
      behavior: isReducedMotion ? 'auto' : 'smooth'
    });
    wake();
  }

  function start() {
    if (started || destroyed) return;
    started = true;

    targetScrollY = window.scrollY || window.pageYOffset || 0;
    smoothScrollY = targetScrollY;

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    if (typeof reducedMotionQuery.addEventListener === 'function') {
      reducedMotionQuery.addEventListener('change', handleReducedMotionChange);
    }
    if (typeof coarsePointerQuery.addEventListener === 'function') {
      coarsePointerQuery.addEventListener('change', handleCoarsePointerChange);
    }

    const now = performance.now();
    lastTick = now;
    lastActivityTime = now;
    updateMetrics(now);

    if (!isReducedMotion && !document.hidden) {
      rafId = window.requestAnimationFrame(step);
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    started = false;

    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }

    window.removeEventListener('scroll', handleScroll);
    window.removeEventListener('resize', handleResize);
    window.removeEventListener('pointermove', handlePointerMove);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    if (typeof reducedMotionQuery.removeEventListener === 'function') {
      reducedMotionQuery.removeEventListener('change', handleReducedMotionChange);
    }
    if (typeof coarsePointerQuery.removeEventListener === 'function') {
      coarsePointerQuery.removeEventListener('change', handleCoarsePointerChange);
    }
  }

  function getProgress() {
    return currentProgress;
  }

  function getActiveChapter() {
    return activeChapter < 0 ? 0 : activeChapter;
  }

  return {
    start,
    destroy,
    scrollToTarget,
    getProgress,
    getActiveChapter,
    wake
  };
}
