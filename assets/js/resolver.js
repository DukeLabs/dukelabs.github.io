/* ============================================================
   Trail — Resolver
   Ports the original URL-redirect crawler to a module-like API
   with proxy fallback, UTM stripping, and concurrency.
   ============================================================ */

(function () {
  'use strict';

  const S = Trail.State;

  const JaycarProducts = {
    'MB3764': '12v-850a-jump-starter-and-powerbank-with-10w-wireless-qi-charger',
    'MB4100': 'rovin-600w-512wh-portable-power-station',
    'XC4490': 'raspberry-pi-5-8gb',
    'ZB3437': 'eco-flow-wave-2-portable-air-conditioner-for-camping-and-outdoors'
  };

  function ensureProtocol(u) {
    if (!/^https?:\/\//i.test(u)) return 'https://' + u;
    return u;
  }

  function stripParams(url, keys) {
    try {
      const u = new URL(url);
      let changed = false;
      keys.forEach(k => {
        if (u.searchParams.has(k)) { u.searchParams.delete(k); changed = true; }
      });
      return { url: u.toString(), changed };
    } catch (_) {
      return { url, changed: false };
    }
  }

  function detectPlatform(url) {
    try {
      const h = new URL(url).hostname.toLowerCase();
      if (/bit\.ly$/.test(h) || /bitly\./.test(h)) return 'bitly';
      if (/lnkd\.in/.test(h) || /linkedin\.com/.test(h)) return 'linkedin';
      if (/t\.co$/.test(h)) return 'twitter';
      if (/a\.co$/.test(h) || /amzn\.to$/.test(h) || /amazon\./.test(h)) return 'amazon';
      if (/facebook\.com|fb\.me/.test(h)) return 'meta-ads';
      if (/tiktok\.com|tiktok/.test(h)) return 'tiktok-ads';
      if (/klaviyo|kx\.email/.test(h)) return 'klaviyo';
      if (/mailchimp|mc\.us/.test(h) || /list-manage\.com$/.test(h)) return 'mailchimp';
      if (/hs-links\.com$|hubspot/.test(h)) return 'hubspot';
      if (/jaycar\.com\.au$/.test(h)) return 'jaycar';
      if (/shopify|myshopify\.com$/.test(h)) return 'shopify';
      if (/google\.|googleusercontent|doubleclick/.test(h)) return 'google-ads';
      return null;
    } catch (_) { return null; }
  }

  async function viaAllOrigins(url, timeoutMs) {
    const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(url)}&follow_redirects=true`;
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const r = await fetch(proxyUrl, { signal: ctl.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const data = await r.json();
      if (data && data.contents) {
        const html = data.contents;
        const canonical = html.match(/<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']/i);
        if (canonical && canonical[1]) {
          try { return new URL(canonical[1], url).href; } catch { return canonical[1]; }
        }
        const meta = html.match(/<meta[^>]*http-equiv=["']refresh["'][^>]*content=["'][^"']*url=([^"']+)["']/i);
        if (meta && meta[1]) {
          try { return new URL(meta[1], url).href; } catch { return meta[1]; }
        }
        if (url.includes('jaycar.com.au/p/')) {
          const pm = url.match(/\/p\/([A-Z0-9]+)/i);
          if (pm) {
            const title = html.match(/<title>([^<|]+)(?:\s*\|[^<]+)?<\/title>/i);
            if (title && title[1]) {
              const slug = title[1].trim().toLowerCase()
                .replace(/[^\w\s-]/g,'').replace(/[\s_-]+/g,'-').replace(/^-+|-+$/g,'');
              return `https://www.jaycar.com.au/${slug}/p/${pm[1]}`;
            }
          }
        }
      }
      return url;
    } finally { clearTimeout(t); }
  }

  async function viaHtmlDriven(url, timeoutMs) {
    const proxyUrl = `https://cors-proxy.htmldriven.com/?url=${encodeURIComponent(url)}`;
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const r = await fetch(proxyUrl, { signal: ctl.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const data = await r.json();
      if (data && data.headers) {
        const loc = data.headers.find(h => String(h.name).toLowerCase() === 'location');
        if (loc && loc.value) {
          try { return new URL(loc.value, url).href; } catch { return loc.value; }
        }
      }
      if (data && data.body) {
        const m = data.body.match(/<link[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["']/i);
        if (m && m[1]) {
          try { return new URL(m[1], url).href; } catch { return m[1]; }
        }
      }
      return url;
    } finally { clearTimeout(t); }
  }

  async function viaJaycarStatic(url) {
    if (!url.includes('jaycar.com.au/p/')) throw new Error('not-jaycar');
    const pm = url.match(/\/p\/([A-Z0-9]+)/i);
    if (pm && JaycarProducts[pm[1]]) {
      return `https://www.jaycar.com.au/${JaycarProducts[pm[1]]}/p/${pm[1]}`;
    }
    throw new Error('no-mapping');
  }

  async function resolveOne(rawUrl, settings) {
    const url = ensureProtocol(rawUrl.trim());
    const order = settings.useProxies || ['allorigins','htmldriven','jaycar-static'];
    const timeout = settings.timeoutMs || 12000;
    let finalUrl = url;
    let err = null;

    for (const key of order) {
      try {
        if (key === 'allorigins')    finalUrl = await viaAllOrigins(url, timeout);
        else if (key === 'htmldriven') finalUrl = await viaHtmlDriven(url, timeout);
        else if (key === 'jaycar-static') finalUrl = await viaJaycarStatic(url);
        if (finalUrl && finalUrl !== url) break;
      } catch (e) { err = e; }
    }

    let stripped = { url: finalUrl, changed: false };
    if (settings.autoStrip) {
      stripped = stripParams(finalUrl, settings.stripParams || []);
    }

    return {
      input: rawUrl,
      url,
      final: stripped.url,
      beforeStrip: finalUrl,
      stripped: stripped.changed,
      platform: detectPlatform(finalUrl) || detectPlatform(url),
      status: (finalUrl && finalUrl !== url) ? 'resolved' : (err ? 'error' : 'unchanged'),
      error: err ? String(err.message || err) : null,
      ts: Date.now()
    };
  }

  async function resolveMany(urls, settings, onProgress) {
    const concurrency = Math.max(1, Math.min(6, settings.concurrency || 3));
    const queue = urls.slice();
    const results = new Array(urls.length);
    let done = 0;

    async function worker() {
      while (queue.length) {
        const idx = urls.length - queue.length;
        const u = queue.shift();
        try {
          results[idx] = await resolveOne(u, settings);
        } catch (e) {
          results[idx] = { input: u, url: u, final: u, status: 'error', error: String(e.message || e), ts: Date.now() };
        }
        done += 1;
        if (onProgress) onProgress(done, urls.length, results[idx]);
      }
    }

    const workers = Array.from({ length: concurrency }, worker);
    await Promise.all(workers);
    return results;
  }

  window.Trail.Resolver = { resolveOne, resolveMany, detectPlatform, stripParams, ensureProtocol };
})();
