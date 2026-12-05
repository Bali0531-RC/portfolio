/* Portfolio v2 interactions: reveal, tilt, magnetic buttons, spotlight, counters. */

(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;

  /* ---------- year ---------- */
  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  /* ---------- nav state + mobile menu ---------- */
  const nav = document.getElementById('nav');
  const burger = document.querySelector('.burger');
  const menu = document.getElementById('mobile-menu');

  const onScroll = () => nav && nav.classList.toggle('scrolled', window.scrollY > 20);
  onScroll();
  addEventListener('scroll', onScroll, { passive: true });

  if (burger && menu) {
    const setMenu = (open) => {
      burger.setAttribute('aria-expanded', String(open));
      menu.hidden = !open;
    };
    burger.addEventListener('click', () => setMenu(menu.hidden));
    menu.addEventListener('click', (e) => { if (e.target.tagName === 'A') setMenu(false); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  }

  /* ---------- reveal on scroll ---------- */
  const revealables = document.querySelectorAll('.reveal');
  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealables.forEach((el) => el.classList.add('in'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry, i) => {
        if (!entry.isIntersecting) return;
        // Small stagger so a row of cards arrives in sequence rather than as a block.
        setTimeout(() => entry.target.classList.add('in'), i * 70);
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealables.forEach((el) => io.observe(el));
  }

  /* ---------- animated counters ---------- */
  const counters = document.querySelectorAll('[data-count]');
  if (counters.length) {
    const run = (el) => {
      const target = Number(el.dataset.count) || 0;
      if (reduceMotion) { el.textContent = String(target); return; }
      const started = performance.now();
      const dur = 1200;
      const step = (now) => {
        const p = Math.min(1, (now - started) / dur);
        // easeOutCubic
        el.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    if ('IntersectionObserver' in window) {
      const co = new IntersectionObserver((entries) => {
        entries.forEach((e) => { if (e.isIntersecting) { run(e.target); co.unobserve(e.target); } });
      }, { threshold: 0.5 });
      counters.forEach((el) => co.observe(el));
    } else {
      counters.forEach(run);
    }
  }

  /* ---------- cursor spotlight ---------- */
  const spotlight = document.querySelector('.spotlight');
  if (spotlight && fine && !reduceMotion) {
    let raf = 0, x = 0, y = 0;
    addEventListener('pointermove', (e) => {
      x = e.clientX; y = e.clientY;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        spotlight.style.setProperty('--mx', x + 'px');
        spotlight.style.setProperty('--my', y + 'px');
        raf = 0;
      });
    }, { passive: true });
  }

  /* ---------- card tilt ---------- */
  if (fine && !reduceMotion) {
    document.querySelectorAll('.tilt').forEach((card) => {
      let raf = 0;
      const move = (e) => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          const r = card.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width - 0.5;
          const py = (e.clientY - r.top) / r.height - 0.5;
          card.style.transform =
            `perspective(900px) rotateX(${(-py * 5).toFixed(2)}deg) rotateY(${(px * 5).toFixed(2)}deg) translateY(-6px)`;
          raf = 0;
        });
      };
      card.addEventListener('pointermove', move);
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
  }

  /* ---------- magnetic buttons ---------- */
  if (fine && !reduceMotion) {
    document.querySelectorAll('.magnetic').forEach((el) => {
      const strength = 0.28;
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        el.style.transform = `translate(${dx * strength}px, ${dy * strength}px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  }

  /* ---------- parallax on the aurora ---------- */
  if (fine && !reduceMotion) {
    const blobs = document.querySelectorAll('.blob');
    let raf = 0;
    addEventListener('pointermove', (e) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        const cx = e.clientX / innerWidth - 0.5;
        const cy = e.clientY / innerHeight - 0.5;
        blobs.forEach((b, i) => {
          const depth = (i + 1) * 12;
          b.style.marginLeft = (cx * depth) + 'px';
          b.style.marginTop = (cy * depth) + 'px';
        });
        raf = 0;
      });
    }, { passive: true });
  }

  /* ---------- live GitHub feed ---------- */
  const feedEl = document.getElementById('feed');
  const feedSec = document.getElementById('activity');
  if (feedEl && feedSec) {
    const KEY = 'gh-feed-v1';
    const render = (repos) => {
      const rows = repos
        .filter((r) => !r.fork && !r.archived && r.name !== 'Bali0531-RC' && r.name !== 'portfolio')
        .slice(0, 6);
      if (!rows.length) return;
      const ago = (iso) => {
        const d = Math.max(0, Math.round((Date.now() - new Date(iso)) / 864e5));
        return d === 0 ? 'today' : d === 1 ? 'yesterday' : d < 60 ? d + ' days ago' : Math.round(d / 30) + ' months ago';
      };
      feedEl.textContent = '';
      rows.forEach((r) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = r.html_url; a.target = '_blank'; a.rel = 'noopener noreferrer';
        const t = document.createElement('strong'); t.textContent = r.name;
        const d = document.createElement('span'); d.textContent = r.description || 'No description yet.';
        const m = document.createElement('small');
        m.textContent = [r.language, r.stargazers_count ? '★ ' + r.stargazers_count : '', 'pushed ' + ago(r.pushed_at)].filter(Boolean).join(' · ');
        a.append(t, d, m); li.append(a); feedEl.append(li);
      });
      feedSec.hidden = false;
      feedSec.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));
    };
    try {
      const cached = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      if (cached && Date.now() - cached.t < 36e5) render(cached.d);
      else throw 0;
    } catch {
      fetch('https://api.github.com/users/Bali0531-RC/repos?sort=pushed&per_page=20')
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d) => { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), d })); render(d); })
        .catch(() => {});
    }
  }

  /* ---------- contact form ---------- */
  const form = document.getElementById('contactForm');
  const status = document.getElementById('formStatus');
  if (form && status) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = form.querySelector('button[type="submit"]');
      const data = Object.fromEntries(new FormData(form).entries());

      if (!data.name || !data.email || !data.subject || !data.message) {
        status.className = 'form-status err';
        status.textContent = 'Please fill in every field.';
        return;
      }

      btn.disabled = true;
      status.className = 'form-status';
      status.textContent = 'Sending…';

      try {
        const res = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        const body = await res.json().catch(() => ({}));
        if (res.ok && body.success !== false) {
          status.className = 'form-status ok';
          status.textContent = body.message || 'Message sent. I will get back to you.';
          form.reset();
        } else {
          status.className = 'form-status err';
          status.textContent = body.error || 'Something went wrong. Try again later.';
        }
      } catch {
        status.className = 'form-status err';
        status.textContent = 'Network error. Try again later.';
      } finally {
        btn.disabled = false;
      }
    });
  }
})();
