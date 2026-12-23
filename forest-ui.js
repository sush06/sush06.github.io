/* Page interactions below the hero: scroll reveals, count-up numbers,
 * the experience trail that fills with light, and case-study overlays. */
(() => {
  'use strict';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasIO = 'IntersectionObserver' in window;

  /* Reveal on scroll, staggered among siblings. */
  const reveals = [...document.querySelectorAll('.reveal')];
  reveals.forEach((el) => {
    const sibs = [...el.parentElement.children].filter((c) => c.classList.contains('reveal'));
    el.style.setProperty('--d', `${Math.min(sibs.indexOf(el), 6) * 0.09}s`);
  });
  if (!hasIO || reduce) {
    reveals.forEach((el) => el.classList.add('in'));
  } else {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('in');
          io.unobserve(e.target);
        }
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    reveals.forEach((el) => io.observe(el));
  }

  /* Count-up numbers. The final text is already in the HTML. */
  const counters = [...document.querySelectorAll('.stat-num[data-count]')];
  const runCount = (el) => {
    const end = Number(el.dataset.count);
    const suffix = el.dataset.suffix || '';
    if (!(end >= 10)) return; // "1st" counting from 0 reads oddly
    const start = performance.now();
    const dur = 1400;
    const tick = (now) => {
      const k = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - k, 3);
      el.textContent = `${Math.round(end * eased)}${suffix}`;
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if (hasIO && !reduce) {
    const cio = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          runCount(e.target);
          cio.unobserve(e.target);
        }
      }
    }, { threshold: 0.6 });
    counters.forEach((el) => cio.observe(el));
  }

  /* Experience trail: light fills down the path; stones light as it passes. */
  const trail = document.getElementById('trail');
  if (trail) {
    const stops = [...trail.querySelectorAll('.stop')];
    let queued = false;
    const update = () => {
      queued = false;
      const r = trail.getBoundingClientRect();
      const mark = window.innerHeight * 0.62;
      const p = Math.min(1, Math.max(0, (mark - r.top) / r.height));
      trail.style.setProperty('--p', p.toFixed(4));
      for (const s of stops) {
        s.classList.toggle('lit', s.getBoundingClientRect().top + 16 < mark);
      }
    };
    const queue = () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(update);
      }
    };
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    update();
  }

  /* Case-study overlays. */
  document.querySelectorAll('[data-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dlg = document.getElementById(btn.dataset.open);
      if (dlg && typeof dlg.showModal === 'function') dlg.showModal();
    });
  });
  document.querySelectorAll('dialog.case').forEach((dlg) => {
    // Clicking the dimmed backdrop (outside the panel) closes it.
    dlg.addEventListener('click', (e) => {
      if (e.target !== dlg || e.detail === 0) return;
      const r = dlg.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!inside) dlg.close();
    });
  });
})();
