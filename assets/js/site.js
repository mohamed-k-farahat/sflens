// SF Lens website: theme, menu, the hero lens, docs search, contents highlight, screenshot zoom.
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const base = (document.querySelector('link[rel=stylesheet][href*="site.css"]')?.getAttribute('href') || '/').replace(/assets\/css\/site\.css.*$/, '');

  // ---- theme ----
  const root = document.documentElement;
  const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  $('.theme-toggle')?.addEventListener('click', () => {
    const next = isDark() ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('sflens-site-theme', next); } catch {}
  });

  // ---- top bar ----
  const bar = $('.topbar');
  const onScroll = () => bar?.classList.toggle('scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  const menuBtn = $('.menu-toggle');
  const mobile = $('#mobile-nav');
  menuBtn?.addEventListener('click', () => {
    const open = menuBtn.getAttribute('aria-expanded') !== 'true';
    menuBtn.setAttribute('aria-expanded', String(open));
    mobile.hidden = !open;
  });

  // ---- the lens: follows the pointer over the record page, drifts by itself when idle ----
  const stage = $('.stage');
  if (stage) {
    let x = 0.62, y = 0.46, tx = x, ty = y, idle = true, t0 = performance.now(), raf = 0;
    const r = () => Math.max(74, Math.min(132, stage.clientWidth * 0.2));
    const apply = () => {
      stage.style.setProperty('--x', `${(x * 100).toFixed(2)}%`);
      stage.style.setProperty('--y', `${(y * 100).toFixed(2)}%`);
      stage.style.setProperty('--r', `${r()}px`);
    };
    const tick = (now) => {
      if (idle) {
        const t = (now - t0) / 1000;
        tx = 0.5 + 0.27 * Math.sin(t * 0.42) + 0.06 * Math.sin(t * 1.3);
        ty = 0.5 + 0.22 * Math.sin(t * 0.61 + 1.2);
      }
      x += (tx - x) * 0.12;
      y += (ty - y) * 0.12;
      apply();
      raf = requestAnimationFrame(tick);
    };
    const move = (e) => {
      const b = stage.getBoundingClientRect();
      tx = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width));
      ty = Math.min(1, Math.max(0, (e.clientY - b.top) / b.height));
      idle = false;
    };
    stage.addEventListener('pointermove', move);
    stage.addEventListener('pointerdown', move);
    stage.addEventListener('pointerleave', () => { idle = true; t0 = performance.now() - 2000; });
    apply();
    if (!reduced) {
      // only animate while the hero is on screen
      new IntersectionObserver(([en]) => {
        cancelAnimationFrame(raf);
        if (en.isIntersecting) raf = requestAnimationFrame(tick);
      }).observe(stage);
    } else {
      stage.addEventListener('pointermove', () => { x = tx; y = ty; apply(); });
    }
    addEventListener('resize', apply);
  }

  // ---- docs: the sidebar on phones ----
  const navToggle = $('.docs-nav-toggle');
  navToggle?.addEventListener('click', () => {
    const nav = $('.docs-nav');
    const open = !nav.classList.contains('open');
    nav.classList.toggle('open', open);
    navToggle.setAttribute('aria-expanded', String(open));
  });

  // ---- docs: search ----
  const input = $('.docs-search input');
  const results = $('.docs-results');
  if (input && results) {
    let index = null;
    let active = -1;
    const load = async () => {
      if (index) return index;
      try { index = await (await fetch(`${base}docs/search.json`)).json(); } catch { index = []; }
      return index;
    };
    const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const snippet = (text, words) => {
      const lower = text.toLowerCase();
      const at = Math.max(0, ...words.map((w) => lower.indexOf(w)).filter((i) => i >= 0).slice(0, 1));
      const start = Math.max(0, at - 50);
      return (start ? '…' : '') + text.slice(start, start + 130) + '…';
    };
    const search = async () => {
      const q = input.value.trim().toLowerCase();
      if (q.length < 2) { results.hidden = true; return; }
      const words = q.split(/\s+/);
      const docs = await load();
      const scored = docs
        .map((d) => {
          const t = d.t.toLowerCase(), s = d.s.toLowerCase(), x = d.x.toLowerCase();
          let score = 0;
          for (const w of words) {
            if (t.includes(w)) score += 10;
            if (s.includes(w)) score += 4;
            if (x.includes(w)) score += 1 + Math.min(4, x.split(w).length - 2);
            else if (!t.includes(w) && !s.includes(w)) return null;
          }
          return { d, score };
        })
        .filter(Boolean)
        .sort((a, b) => b.score - a.score)
        .slice(0, 8);
      active = -1;
      results.innerHTML = scored.length
        ? scored.map(({ d }) => `<a href="${d.u}"><b>${escapeHtml(d.t)}</b><small>${escapeHtml(d.g)} · ${escapeHtml(snippet(d.x, words))}</small></a>`).join('')
        : `<p>Nothing in the docs matches “${escapeHtml(input.value.trim())}”. Try a tool name, like SOQL or flow.</p>`;
      results.hidden = false;
    };
    input.addEventListener('input', search);
    input.addEventListener('focus', () => { load(); if (input.value.trim().length > 1) search(); });
    input.addEventListener('keydown', (e) => {
      const links = $$('a', results);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        active = (active + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
        links.forEach((a, i) => a.classList.toggle('active', i === active));
      } else if (e.key === 'Enter' && links.length) {
        location.href = (links[active] || links[0]).href;
      } else if (e.key === 'Escape') {
        results.hidden = true;
      }
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.docs-search')) results.hidden = true; });
    addEventListener('keydown', (e) => {
      if (e.key === '/' && !/input|textarea/i.test(document.activeElement?.tagName || '')) { e.preventDefault(); input.focus(); }
    });
  }

  // ---- docs: highlight the section you're reading ----
  const toc = $$('.docs-toc a');
  if (toc.length) {
    const heads = toc.map((a) => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
    const mark = () => {
      let cur = heads[0];
      for (const h of heads) if (h.getBoundingClientRect().top < 120) cur = h;
      toc.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === `#${cur?.id}`));
    };
    addEventListener('scroll', mark, { passive: true });
    mark();
  }

  // ---- screenshots: click to enlarge ----
  const box = $('.lightbox');
  if (box) {
    const img = $('img', box);
    let opener = null;
    const close = () => { box.hidden = true; img.src = ''; opener?.focus(); };
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-zoom]');
      if (b) {
        opener = b;
        img.src = b.dataset.zoom;
        img.alt = b.querySelector('img')?.alt || '';
        box.hidden = false;
        $('.lightbox-close', box).focus();
      } else if (!box.hidden && (e.target === box || e.target.closest('.lightbox-close') || e.target === img)) {
        close();
      }
    });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && !box.hidden) close(); });
  }

  // ---- report page: build the issue from the form ----
  const form = $('#report-form');
  if (form) {
    const repo = form.dataset.repo;
    const out = $('#report-preview');
    const text = () => {
      const f = new FormData(form);
      const lines = [
        `**What I did**\n${f.get('steps') || '_(not filled in)_'}`,
        `**What I expected**\n${f.get('expected') || '_(not filled in)_'}`,
        `**What happened**\n${f.get('actual') || '_(not filled in)_'}`,
        `**Details**\n- SF Lens version: ${f.get('version') || 'not given'}\n- Where: ${f.get('tool') || 'not given'}\n- Org: ${f.get('org') || 'not given'}\n- Browser: ${navigator.userAgent.match(/(Edg|Chrome)\/[\d.]+/)?.[0] || 'not given'}`
      ];
      return lines.join('\n\n');
    };
    const title = () => {
      const f = new FormData(form);
      const t = String(f.get('title') || '').trim();
      return t || `Problem in ${f.get('tool') || 'SF Lens'}`;
    };
    const update = () => { if (out) out.textContent = text(); };
    form.addEventListener('input', update);
    update();
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const url = `${repo}/issues/new?labels=${encodeURIComponent('problem')}&title=${encodeURIComponent(title())}&body=${encodeURIComponent(text())}`;
      window.open(url, '_blank', 'noopener');
    });
    const copyBtn = $('#report-copy');
    copyBtn?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(`${title()}\n\n${text()}`);
        copyBtn.textContent = 'Copied';
        setTimeout(() => { copyBtn.textContent = 'Copy the report'; }, 1800);
      } catch {}
    });
  }
})();

// looping demo videos: still for reduced motion, and only playing while on screen
(() => {
  const vids = [...document.querySelectorAll('video.loop')];
  if (!vids.length) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { vids.forEach((v) => { v.removeAttribute('autoplay'); v.pause(); v.controls = true; }); return; }
  const io = new IntersectionObserver((entries) => entries.forEach((e) => (e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause())), { threshold: 0.25 });
  vids.forEach((v) => io.observe(v));
})();
