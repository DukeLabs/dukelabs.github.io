/* ============================================================
   Trail — shared app JS
   - tiny DOM helpers
   - localStorage-backed state
   - shared sidebar rendering
   - icons (inline SVG)
   - toast notifications
   ============================================================ */

(function () {
  'use strict';

  /* --------- Storage --------- */
  const KEYS = {
    profile:    'trail.profile',
    platforms:  'trail.platforms',
    settings:   'trail.settings',
    history:    'trail.history',
    onboarded:  'trail.onboarded'
  };

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (_) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
  }
  function remove(key) { localStorage.removeItem(key); }

  /* --------- State getters/setters --------- */
  const State = {
    getProfile()   { return read(KEYS.profile,   { name: '', email: '', role: '', team: '' }); },
    setProfile(v)  { write(KEYS.profile, v); },

    getPlatforms() { return read(KEYS.platforms, []); }, // array of platform ids
    setPlatforms(list) { write(KEYS.platforms, list); },
    togglePlatform(id) {
      const list = State.getPlatforms();
      const i = list.indexOf(id);
      if (i === -1) list.push(id); else list.splice(i, 1);
      State.setPlatforms(list);
      return list;
    },
    hasPlatform(id) { return State.getPlatforms().indexOf(id) !== -1; },

    getSettings() {
      return read(KEYS.settings, {
        autoStrip: true,
        stripParams: ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid','gclid','msclkid','mc_cid','mc_eid'],
        concurrency: 3,
        timeoutMs: 12000,
        useProxies: ['allorigins', 'htmldriven'],
        defaultUtm: { source: '', medium: '', campaign: '' },
        theme: 'light'
      });
    },
    setSettings(v) { write(KEYS.settings, v); },

    getHistory() { return read(KEYS.history, []); }, // [{id, ts, count, ok, failed, items:[{in,out,status}]}]
    pushHistoryRun(run) {
      const list = State.getHistory();
      list.unshift(run);
      if (list.length > 50) list.length = 50;
      write(KEYS.history, list);
    },
    clearHistory() { write(KEYS.history, []); },

    isOnboarded() { return read(KEYS.onboarded, false) === true; },
    setOnboarded(v) { write(KEYS.onboarded, !!v); },

    wipeAll() {
      Object.values(KEYS).forEach(remove);
    }
  };

  /* --------- Platforms catalogue --------- */
  const Platforms = [
    { id: 'google-ads', name: 'Google Ads',      desc: 'Validate landing page URLs and UTMs for search & PMAX.', color: '#4285F4', letter: 'G' },
    { id: 'meta-ads',   name: 'Meta Ads',        desc: 'Check Facebook / Instagram tracking links after redirects.', color: '#1877F2', letter: 'M' },
    { id: 'tiktok-ads', name: 'TikTok Ads',      desc: 'Resolve smart-link and shortened creator URLs.', color: '#111', letter: 'T' },
    { id: 'linkedin',   name: 'LinkedIn Ads',    desc: 'Trace lnkd.in and campaign click-through URLs.', color: '#0A66C2', letter: 'L' },
    { id: 'klaviyo',    name: 'Klaviyo',         desc: 'Unwrap email-click tracking URLs and check UTMs.', color: '#5A2E8C', letter: 'K' },
    { id: 'mailchimp',  name: 'Mailchimp',       desc: 'Inspect mc_cid / mc_eid campaign links end-to-end.', color: '#FFE01B', letter: 'Mc' },
    { id: 'hubspot',    name: 'HubSpot',         desc: 'Resolve hs-links.com and tracking wrappers.', color: '#FF7A59', letter: 'H' },
    { id: 'bitly',      name: 'Bit.ly',          desc: 'Expand branded short links and capture final URL.', color: '#EE6123', letter: 'b' },
    { id: 'shopify',    name: 'Shopify',         desc: 'Validate collection / product landing pages resolve cleanly.', color: '#95BF47', letter: 'S' },
    { id: 'amazon',     name: 'Amazon Associates', desc: 'Unshorten a.co and amzn.to affiliate links.', color: '#FF9900', letter: 'A' },
    { id: 'jaycar',     name: 'Jaycar',          desc: 'Rebuild /p/<CODE> URLs with slug using catalogue mapping.', color: '#E53935', letter: 'J' },
    { id: 'custom',     name: 'Custom domain',   desc: 'Add your own domain to apply rules and defaults.', color: '#475467', letter: '+' }
  ];

  /* --------- Icons (inline SVG) --------- */
  const Icon = {
    dashboard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
    resolve:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7.07 0l-3 3A5 5 0 0 0 11 21.07l1.5-1.5"/></svg>',
    history:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 7v5l3 2"/></svg>',
    platforms: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    settings:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    plus:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    check:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
    copy:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    download:  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/></svg>',
    play:      '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.14v13.72L19 12 8 5.14z"/></svg>',
    chevron:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg>',
    chevronDown:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
    trash:     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z"/></svg>',
    link:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7.07 0l-3 3A5 5 0 0 0 11 21.07l1.5-1.5"/></svg>',
    sparkle:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M5.6 18.4l2.8-2.8M15.6 8.4l2.8-2.8"/></svg>',
    bolt:      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z"/></svg>',
    shield:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    filter:    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18M6 12h12M10 19h4"/></svg>'
  };

  /* --------- Sidebar rendering --------- */
  function renderSidebar(active) {
    const profile = State.getProfile();
    const initials = (profile.name || 'You').split(' ').map(s => s[0]).join('').slice(0,2).toUpperCase() || 'U';
    const email = profile.email || 'you@example.com';
    const name = profile.name || 'Your account';
    const platformCount = State.getPlatforms().length;
    const historyCount  = State.getHistory().length;

    const items = [
      { id: 'dashboard', href: 'dashboard.html', label: 'Dashboard', icon: Icon.dashboard },
      { id: 'resolve',   href: 'resolve.html',   label: 'Link Resolver', icon: Icon.resolve },
      { id: 'history',   href: 'history.html',   label: 'History', icon: Icon.history, badge: historyCount || '' },
      { id: 'platforms', href: 'platforms.html', label: 'Platforms', icon: Icon.platforms, badge: platformCount || '' },
      { id: 'settings',  href: 'settings.html',  label: 'Settings', icon: Icon.settings }
    ];

    return `
      <aside class="sidebar">
        <a class="sidebar__brand" href="dashboard.html" style="text-decoration:none;">
          <div class="brand-mark">T</div>
          <div>
            <div class="brand-name">Trail</div>
            <div class="brand-sub">by DukeLabs</div>
          </div>
        </a>
        <div class="sidebar__section">Workspace</div>
        ${items.map(it => `
          <a class="nav-item ${it.id === active ? 'is-active' : ''}" href="${it.href}">
            ${it.icon}
            <span>${it.label}</span>
            ${it.badge ? `<span class="nav-item__badge">${it.badge}</span>` : ''}
          </a>
        `).join('')}
        <div class="sidebar__foot">
          <a class="user-chip" href="settings.html" style="text-decoration:none;">
            <div class="user-avatar">${initials}</div>
            <div style="min-width:0;">
              <div class="user-name truncate">${escapeHtml(name)}</div>
              <div class="user-mail truncate">${escapeHtml(email)}</div>
            </div>
          </a>
        </div>
      </aside>
    `;
  }

  /* --------- Topbar rendering --------- */
  function renderTopbar(title, sub, actionsHtml) {
    return `
      <div class="topbar">
        <div class="topbar__inner">
          <div>
            <div class="topbar__title">${title}</div>
            ${sub ? `<div class="topbar__sub">${sub}</div>` : ''}
          </div>
          <div class="topbar__spacer"></div>
          <div class="topbar__actions">${actionsHtml || ''}</div>
        </div>
      </div>
    `;
  }

  /* --------- Mount shell --------- */
  function mountShell(opts) {
    const mount = document.getElementById('shell');
    if (!mount) return;
    mount.classList.add('app');
    mount.innerHTML = `
      ${renderSidebar(opts.active)}
      <main class="main">
        ${renderTopbar(opts.title, opts.sub || '', opts.actions || '')}
        <div id="page" class="page ${opts.wide ? 'page--wide' : ''}"></div>
      </main>
    `;
    return document.getElementById('page');
  }

  /* --------- Utilities --------- */
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
      .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }

  function toast(msg, variant) {
    let stack = document.querySelector('.toast-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.className = 'toast-stack';
      document.body.appendChild(stack);
    }
    const t = document.createElement('div');
    t.className = 'toast' + (variant ? ' toast--' + variant : '');
    t.textContent = msg;
    stack.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity 200ms'; }, 2200);
    setTimeout(() => t.remove(), 2500);
  }

  function copyText(text) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast('Copied to clipboard'));
    } else {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast('Copied to clipboard'); } catch (_) {}
      ta.remove();
    }
  }

  function formatTime(ts) {
    const d = new Date(ts);
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    if (sameDay) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' }) + ' · ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  function uid() { return 'r_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); }

  /* --------- Gate onboarding --------- */
  function requireOnboarded() {
    if (!State.isOnboarded()) {
      location.replace('onboarding.html');
    }
  }

  /* --------- Expose --------- */
  window.Trail = {
    State, Platforms, Icon,
    mountShell, renderSidebar, renderTopbar,
    escapeHtml, toast, copyText, formatTime, uid,
    requireOnboarded
  };
})();
