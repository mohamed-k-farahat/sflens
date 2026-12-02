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
        // a phone shows one column of fields: stay over the left side, where their text is
        const narrow = stage.clientWidth < 560;
        tx = narrow ? 0.36 + 0.14 * Math.sin(t * 0.42) + 0.04 * Math.sin(t * 1.3) : 0.5 + 0.27 * Math.sin(t * 0.42) + 0.06 * Math.sin(t * 1.3);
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

  // ---- search: every page, from the top bar (Ctrl K or /) ----
  const dlg = $('.search-dlg');
  if (dlg) {
    const input = $('input', dlg);
    const list = $('.search-results', dlg);
    let index = null;
    let shown = [];
    let active = 0;
    let opener = null;
    const load = async () => {
      if (index) return index;
      try {
        index = (await (await fetch(`${base}search.json`)).json()).map((d) => ({ ...d, lt: d.t.toLowerCase(), lp: d.p.toLowerCase(), lx: d.x.toLowerCase() }));
      } catch {
        index = [];
      }
      return index;
    };
    const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const mark = (text, words) => {
      let html = escapeHtml(text);
      // only at the start of a word: "set" marks "sets", not the "Set" in "Setup"… nor inside a tag
      for (const w of words) html = html.replace(new RegExp(`(^|[^\\w<&/])(${reEsc(escapeHtml(w))})(?![\\w-]*>)`, 'gi'), (m, pre, hit) => `${pre}<mark>${hit}</mark>`);
      return html;
    };
    const snippet = (d, words) => {
      const at = Math.min(...words.map((w) => d.lx.indexOf(w)).filter((i) => i >= 0), Infinity);
      if (at === Infinity) return d.x.slice(0, 140) + (d.x.length > 140 ? '…' : '');
      const start = Math.max(0, d.x.lastIndexOf(' ', Math.max(0, at - 50)));
      return (start ? '…' : '') + d.x.slice(start, start + 160).trim() + (start + 160 < d.x.length ? '…' : '');
    };
    // Words that say nothing about the topic, and a light stem so "fails" finds "fail" and "failed"
    const STOP = new Set('a an and are can cant do does dont for from get how i in is it my of on or the this to was what when where which who why with you your'.split(' '));
    const stem = (w) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w);
    const keywords = (q) => {
      const all = q.split(/[\s,?!.]+/).map((w) => w.replace(/['’]/g, '')).filter(Boolean);
      const kept = all.filter((w) => !STOP.has(w));
      return (kept.length ? kept : all).map(stem);
    };
    const score = (d, words, allowMiss = 0) => {
      let s = 0;
      let miss = 0;
      for (const w of words) {
        const inT = d.lt.includes(w), inP = d.lp.includes(w), inX = d.lx.includes(w);
        if (!inT && !inP && !inX) {
          if (++miss > allowMiss) return 0;
          continue;
        }
        if (inT) s += d.lt.startsWith(w) ? 14 : 10;
        if (inP) s += 5;
        if (inX) s += 1 + Math.min(4, d.lx.split(w).length - 2);
      }
      if (d.k) s += 3; // a page's own entry first when it matches as well
      if (d.g === "What's new") s -= 4; // releases only when nothing better matches
      return s;
    };
    const render = () => {
      active = Math.min(active, Math.max(0, shown.length - 1));
      list.querySelectorAll('[role=option]').forEach((el, i) => el.setAttribute('aria-selected', String(i === active)));
      const el = list.querySelector('[aria-selected=true]');
      if (el) { el.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', el.id); }
    };
    const SUGGEST = ['SOQL', 'permission set', 'debug log', 'flow', 'install', 'production'];
    const run = async () => {
      const q = input.value.trim().toLowerCase();
      if (q.length < 2) {
        shown = [];
        input.setAttribute('aria-expanded', 'false');
        list.innerHTML = `<div class="search-empty"><p>Try</p><div class="search-try">${SUGGEST.map((s) => `<button type="button" data-q="${escapeHtml(s)}">${escapeHtml(s)}</button>`).join('')}</div></div>`;
        return;
      }
      const words = keywords(q);
      const docs = await load();
      const find = (miss) =>
        docs
          .map((d) => ({ d, s: score(d, words, miss) }))
          .filter((r) => r.s > 0)
          .sort((a, b) => b.s - a.s)
          .slice(0, 12)
          .map((r) => r.d);
      // every word first; with three or more words, one may be missing when that finds too little
      shown = find(0);
      if (shown.length < 3 && words.length >= 3) shown = [...shown, ...find(1).filter((d) => !shown.includes(d))].slice(0, 12);
      active = 0;
      input.setAttribute('aria-expanded', String(shown.length > 0));
      list.innerHTML = shown.length
        ? shown
            .map((d, i) => `<a id="sr${i}" role="option" href="${escapeHtml(d.u)}"><span class="sr-where">${escapeHtml(d.g)}${d.p !== d.t && d.p !== 'Questions' ? ` · ${escapeHtml(d.p)}` : ''}</span><b>${mark(d.t, words)}</b><small>${mark(snippet(d, words), words)}</small></a>`)
            .join('')
        : `<div class="search-empty"><p>Nothing matches “${escapeHtml(input.value.trim())}”. Try a tool name, like SOQL or flows, or <a href="${base}report.html">ask us</a>.</p></div>`;
      render();
    };
    const open = (from) => {
      opener = from || document.activeElement;
      if (!dlg.open) dlg.showModal();
      document.documentElement.classList.add('search-on');
      input.select();
      load();
      run();
    };
    const close = () => { if (dlg.open) dlg.close(); };
    dlg.addEventListener('close', () => { document.documentElement.classList.remove('search-on'); opener?.focus?.(); });
    $$('.search-open').forEach((b) => b.addEventListener('click', () => open(b)));
    $('.search-close', dlg).addEventListener('click', close);
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) close();
      const t = e.target.closest('[data-q]');
      if (t) { input.value = t.dataset.q; input.focus(); run(); }
      if (e.target.closest('a[role=option]')) close();
    });
    input.addEventListener('input', run);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (shown.length) { active = (active + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length; render(); }
      } else if (e.key === 'Enter' && shown.length) {
        e.preventDefault();
        const href = list.querySelector('[aria-selected=true]')?.getAttribute('href');
        close();
        if (href) location.href = href;
      }
    });
    list.addEventListener('mousemove', (e) => {
      const a = e.target.closest('a[role=option]');
      if (a) { const i = [...list.querySelectorAll('a[role=option]')].indexOf(a); if (i !== active) { active = i; render(); } }
    });
    addEventListener('keydown', (e) => {
      const typing = /input|textarea|select/i.test(document.activeElement?.tagName || '') || document.activeElement?.isContentEditable;
      if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) { e.preventDefault(); dlg.open ? close() : open(); }
      else if (e.key === '/' && !typing && !dlg.open) { e.preventDefault(); open(); }
    });
    // Mac keyboards say ⌘ K
    if (/Mac|iPhone|iPad/.test(navigator.platform)) $$('.search-open kbd').forEach((k) => { if (k.textContent === 'Ctrl K') k.textContent = '⌘ K'; });
  }

  // a link to a question opens it
  const openHash = () => {
    const el = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (el?.tagName === 'DETAILS') el.open = true;
  };
  addEventListener('hashchange', openHash);
  openHash();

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

// Styled dropdowns: a menu in the site's own look in front of each <select class="…"> in a form.
// The real select stays (hidden) so the form reads it as before; the menu sets its value.
(() => {
  let uid = 0;
  const chevron = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const check = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M20 6 9 17l-5-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  for (const select of document.querySelectorAll('form select')) {
    const id = `sel${++uid}`;
    const wrap = document.createElement('div');
    wrap.className = 'sel';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sel-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', `${id}-list`);
    const list = document.createElement('div');
    list.className = 'sel-list';
    list.id = `${id}-list`;
    list.setAttribute('role', 'listbox');
    list.tabIndex = -1;
    list.hidden = true;
    const label = select.closest('label');
    if (label) {
      const text = [...label.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
      if (text) list.setAttribute('aria-label', text.textContent.trim());
    }
    // options, with each optgroup as a heading
    const opts = [];
    for (const node of select.children) {
      if (node.tagName === 'OPTGROUP') {
        const head = document.createElement('div');
        head.className = 'sel-group';
        head.textContent = node.label;
        head.setAttribute('role', 'presentation');
        list.append(head);
        for (const o of node.children) opts.push(o);
        for (const o of node.children) list.append(makeOpt(o));
      } else {
        opts.push(node);
        list.append(makeOpt(node));
      }
    }
    function makeOpt(o) {
      const el = document.createElement('div');
      el.className = 'sel-opt';
      el.setAttribute('role', 'option');
      el.id = `${id}-o${[...select.options].indexOf(o)}`;
      el.dataset.value = o.value;
      el.innerHTML = `<span></span>${check}`;
      el.firstChild.textContent = o.textContent;
      if (!o.value) el.classList.add('sel-empty');
      return el;
    }
    const items = () => [...list.querySelectorAll('.sel-opt')];
    let active = -1;
    const show = () => {
      const o = select.options[select.selectedIndex];
      btn.innerHTML = `<span class="${o && o.value ? '' : 'sel-placeholder'}"></span>${chevron}`;
      btn.firstChild.textContent = o ? o.textContent : '';
      items().forEach((el) => el.setAttribute('aria-selected', String(el.dataset.value === select.value)));
    };
    const setActive = (i) => {
      const all = items();
      active = Math.max(0, Math.min(all.length - 1, i));
      all.forEach((el, k) => el.classList.toggle('active', k === active));
      list.setAttribute('aria-activedescendant', all[active].id);
      all[active].scrollIntoView({ block: 'nearest' });
    };
    const open = () => {
      document.querySelectorAll('.sel-list:not([hidden])').forEach((l) => l !== list && l.dispatchEvent(new Event('sel-close')));
      list.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      wrap.classList.toggle('up', btn.getBoundingClientRect().bottom + 300 > innerHeight && btn.getBoundingClientRect().top > 320);
      setActive(Math.max(0, items().findIndex((el) => el.dataset.value === select.value)));
      list.focus();
    };
    const close = (focus = true) => {
      list.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      if (focus) btn.focus();
    };
    const choose = (i) => {
      select.value = items()[i].dataset.value;
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
      show();
      close();
    };
    list.addEventListener('sel-close', () => close(false));
    btn.addEventListener('click', () => (list.hidden ? open() : close()));
    btn.addEventListener('keydown', (e) => {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); open(); }
    });
    let typed = '', typedAt = 0;
    list.addEventListener('keydown', (e) => {
      const n = items().length;
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
      else if (e.key === 'Home' || e.key === 'PageUp') { e.preventDefault(); setActive(0); }
      else if (e.key === 'End' || e.key === 'PageDown') { e.preventDefault(); setActive(n - 1); }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'Tab') close(false);
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
        // type a few letters to jump to an option
        typed = performance.now() - typedAt > 700 ? e.key.toLowerCase() : typed + e.key.toLowerCase();
        typedAt = performance.now();
        const k = items().findIndex((el) => el.textContent.trim().toLowerCase().startsWith(typed));
        if (k >= 0) setActive(k);
      }
    });
    list.addEventListener('click', (e) => {
      const el = e.target.closest('.sel-opt');
      if (el) choose(items().indexOf(el));
    });
    list.addEventListener('mousemove', (e) => {
      const el = e.target.closest('.sel-opt');
      if (el) setActive(items().indexOf(el));
    });
    document.addEventListener('pointerdown', (e) => { if (!list.hidden && !wrap.contains(e.target)) close(false); });
    select.addEventListener('change', show);
    select.form?.addEventListener('reset', () => setTimeout(show));
    select.classList.add('sel-native');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');
    select.before(wrap);
    wrap.append(btn, list, select);
    show();
  }
})();

// code blocks: a Copy button
(() => {
  for (const pre of document.querySelectorAll('pre.code')) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'copy-code';
    b.textContent = 'Copy';
    b.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(pre.querySelector('code')?.textContent || pre.textContent);
        b.textContent = 'Copied';
        setTimeout(() => (b.textContent = 'Copy'), 1500);
      } catch {}
    });
    pre.append(b);
  }
})();
