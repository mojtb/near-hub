/* SHARE A CHART AS AN IMAGE. The share icon under a chart opens a sheet with the picture: the chart drawn again at a
   fixed size inside the site's frame (the site's mark and name, the subject, the question and its finding or, in Chart
   only, just the chart's name, axis titles, a key to its event lines, the question's key figure when the finding does not
   already give it, and the chart's address on nearhub.tech). A chart zoomed on the page is drawn over the same stretch of
   time. The sheet offers three shapes (one sized to the chart), two grounds and the two headings, and saves, copies or
   shares the picture as a PNG. The picture is built in the page and drawn to a PNG by html-to-image, which is fetched the
   first time a picture is made. It reads the page's own globals: ANALYSES, subj, curChart, linkFor, pageOf, pageKeyOf,
   pathOf, readHtml, VZ, LC. */
(function () {
  const LIB = 'https://cdnjs.cloudflare.com/ajax/libs/html-to-image/1.11.11/html-to-image.min.js';
  const FORMATS = {
    wide: { w: 720, h: 405, out: [2400, 1350], name: 'Wide', hint: '16:9, for X', lines: 2, sizes: [21, 20, 19, 18, 17], key: [34, 30, 26, 22] },
    square: { w: 600, h: 600, out: [2160, 2160], name: 'Square', hint: '1:1, Instagram', lines: 3, sizes: [27, 25, 23, 21.5], key: [40, 36, 32, 28] },
    /* Fit: as wide as the chart is on the page and as tall as it needs, so a grid or table that Wide and Square would
       squeeze or cut is shown whole. w and h are measured on the picture itself. */
    fit: { fit: true, w: 0, h: 0, out: [0, 0], name: 'Fit', hint: 'The whole chart', lines: 2, sizes: [21, 20, 19, 18, 17], key: [34, 30, 26, 22] },
  };
  /* Fit's limits: its width (from the chart's width on the page, plus the frame), how much wider it may grow when what it
     holds is wider still, how tall it may be against its width before the old shrink-and-cut takes over, and the most
     pixels its PNG may hold (Safari draws nothing past about 16 million; X takes files up to 5 MB). */
  const FIT = { min: 760, max: 1200, widest: 1400, tall: 2.5, frame: 100, pixels: 9e6, outW: 2400 };
  /* The question's place on the page: its article carries the question's id */
  const artOf = (a) => document.getElementById(a.id);
  function fitWidth(a) {
    const art = artOf(a), fig = art && art.querySelector('.fig');
    return Math.round(Math.min(FIT.max, Math.max(FIT.min, (fig ? fig.clientWidth : 700) + FIT.frame)));
  }
  /* The picture's size in the page and in the PNG */
  function sizeOf(card, F) {
    if (!F.fit) return { w: F.w, h: F.h, R: F.out[0] / F.w, out: F.out };
    const w = card.offsetWidth, h = Math.ceil(card.offsetHeight);
    const R = Math.min(FIT.outW / w, Math.sqrt(FIT.pixels / (w * h)));
    return { w, h, R, out: [Math.round(w * R), Math.round(h * R)] };
  }
  const freeFit = (card) => card.classList.contains('f-fit') && !card.classList.contains('fit-cap');
  const TONES = { night: { name: 'Night', hint: 'The site after dark' }, day: { name: 'Day', hint: 'Light ground' } };
  /* What stands over the chart: the question and its finding, or nothing but the chart and its name */
  const WORDS = { finding: { name: 'Finding', hint: 'Question and answer' }, chart: { name: 'Chart only', hint: 'No headline' } };
  const SAFARI = /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let lib = null, fontCss = null;
  /* The site's font, carried inside the picture. html-to-image cannot read Google's stylesheet from the page, so the
     faces are fetched here (Latin and Latin Extended only) and handed to it as data. */
  const toData = (blob) => new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); });
  const fontFaces = async () => {
    const href = [...document.querySelectorAll('link[href*="fonts.googleapis.com/css"]')].map((l) => l.href)[0];
    if (!href) return '';
    const css = await (await fetch(href)).text(), files = new Map();
    const faces = css.split('@font-face').slice(1).map((b) => '@font-face' + b.slice(0, b.indexOf('}') + 1)).filter((b) => /U\+0000-00FF|U\+0100-02/.test(b));
    const out = await Promise.all(faces.map(async (b) => {
      const m = b.match(/url\((https:[^)]+)\)/); if (!m) return '';
      if (!files.has(m[1])) files.set(m[1], fetch(m[1]).then((r) => r.blob()).then(toData));
      return b.replace(m[1], await files.get(m[1]));
    }));
    return out.join('\n');
  };
  const loadLib = () => lib || (lib = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = LIB; s.onload = () => res(window.htmlToImage); s.onerror = () => { lib = null; rej(new Error('html-to-image did not load')); };
    document.head.append(s);
  }));

  /* The site's mark, carried whole inside the picture, so it draws without the page's sprite */
  const TILE = 'M10 0H22C28.8 0 32 3.2 32 10V22C32 28.8 28.8 32 22 32H10C3.2 32 0 28.8 0 22V10C0 3.2 3.2 0 10 0Z';
  const STEPS = 'M5.2 22.2H10V17.4H14.8V12.6H19.6V7.8H26.8V10.2H22V15H17.2V19.8H12.4V24.6H5.2Z';
  const mark = (size) => `<svg width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="shl-f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#66fbca"/><stop offset=".42" stop-color="#00ec97"/><stop offset="1" stop-color="#00b377"/></linearGradient><radialGradient id="shl-s" cx=".26" cy=".1" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></radialGradient><linearGradient id="shl-k" gradientUnits="userSpaceOnUse" x1="0" y1="7" x2="0" y2="25"><stop offset="0" stop-color="#0f2a20"/><stop offset="1" stop-color="#040c09"/></linearGradient></defs><path d="${TILE}" fill="url(#shl-f)"/><path d="${TILE}" fill="url(#shl-s)"/><path d="${STEPS}" fill="url(#shl-k)" stroke="url(#shl-k)" stroke-width="1" stroke-linejoin="round"/></svg>`;

  /* AXIS TITLES. Read from the chart: the step of a chart over time names the horizontal axis, and the series' names and
     number format name the vertical ones. Written here by hand where that reading falls short: amounts of NEAR, which the
     charts write without their unit, rates and indexes, daily means, and names too long to stand beside a plot. A new
     chart that is read well needs nothing here. */
  const AXES = {
    /* NEAR Intents */
    'market-share--share': { y: 'Share of DEX volume' },
    'market-share--index': { y: 'Index, start = 100' },
    'intents-volume--swaps': { y: 'Swaps', y2: 'Average swap, USD' },
    'intents-volume--volume': { y: 'Volume, USD' },
    'intents-volume--big': { y: "Large swaps' share" },
    'where-swaps-go--groups': { y: 'Share of volume' },
    'where-swaps-go--months': { y: 'Share of 1Click volume' },
    'which-volume-pays--shares': { y: "1Click's share" },
    'which-volume-pays--rates': { y: 'Fee per $10,000, USD' },
    'who-pays--months': { y: 'App fees, USD' },
    'who-pays--breadth': { y: 'Partners' },
    'revenue-drivers--received': { y: 'Fee per $10,000, USD' },
    'how-confidential--fee': { y: 'Fee per $10,000, USD' },
    'how-confidential--split': { y: 'Volume, USD' },
    'intents-capital': { y: 'Capital held, USD' },
    /* Revenue */
    'what-reaches': { y: 'Reached the token, USD' },
    'wallet-use': { y: 'NEAR' },
    'issuance-share--share': { y: 'Share of new NEAR' },
    'issuance-share--index': { y: 'Index, start = 100' },
    /* Supply */
    'supply-curve--new-near': { y: 'NEAR' },
    'supply-curve--rate': { y: 'Rate a year' },
    'burn--burn-weeks': { y: 'NEAR' },
    'treasury-share--balance': { y: 'NEAR held' },
    'treasury-share--split': { y: 'NEAR' },
    'holder-return--yield': { y: 'Rate a year' },
    'holder-return--stake': { y: 'NEAR staked' },
    'unlocks--locked': { y: 'NEAR' },
    /* Usage */
    'accounts--lines': { y: 'Accounts a day (log scale)' },
    'stripes--signers': { y: 'Transactions a day' },
    'clean-usage': { y: 'Transactions a day' },
    'who-uses--families': { y: 'Share of transactions' },
    'who-signs--days': { y: 'Accounts a day (log scale)' },
    'intents-traffic--share': { y: 'Share of transactions' },
    'intents-traffic--senders': { y: 'Share of transactions' },
    'come-back--first-time': { y: 'Accounts' },
    'volume-and-users--footprint': { y: 'Transactions or swaps a day' },
    /* Capital */
    'tvl-history--in-near': { y: 'NEAR' },
    'tvl-history--in-dollars': { y: 'Value locked, USD' },
    'tvl-history--use': { y: 'Accounts' },
    'near-at-work--staying': { y: 'NEAR' },
    'near-at-work--tokens': { y: 'NEAR' },
    'dollars--senders': { y: 'Accounts a day' },
    'capital-at-work': { y: 'Turnover per 30 days' },
    /* Market */
    'price--peers': { y: 'Price index (log scale)' },
    'rerating--fees': { y: 'Times a year of app fees' },
    'rerating--token': { y: 'Times income (log scale)' },
    /* Developers */
    'core-team': { y: 'Authors a week' },
    'code-on-chain--deploys': { y: 'Deploys or accounts a day' },
    /* ETF */
    'etf-absorption--weeks': { y: 'NEAR a week' },
    'etf-absorption--since': { y: 'NEAR, running total' },
    /* Governance */
    'decision-size--minted': { y: 'NEAR a day' },
    /* Security */
    'concentration--top10': { y: 'Share of stake' },
    'concentration--third': { y: 'Pools' },
    'stake-owners': { y: 'Share of stake' },
    'validator-count': { y: 'Pools' },
    'stake-stays': { y: 'Percent' },
    'mpc--set': { y: 'Signers' },
  };
  const STEP_X = { day: 'Day', week: 'Week, from Monday', month: 'Month', quarter: 'Quarter', year: 'Year' };
  const UNIT = { usd: 'USD', near: 'NEAR' };
  const unitOf = (f) => { let s = ''; try { s = typeof f === 'function' ? String(f(1234567)) : ''; } catch (e) { s = ''; } return s.includes('$') ? 'usd' : s.includes('%') ? 'pct' : /NEAR/.test(s) ? 'near' : ''; };
  const yTitle = (list, f) => {
    if (!list.length) return '';
    const u = unitOf(f);
    if (list.length === 1) {
      const n = list[0].name || '';
      if (u === 'pct') return /%|share|percent|rate/i.test(n) ? n : `${n}, %`;
      return u && !new RegExp(UNIT[u], 'i').test(n) ? `${n}, ${UNIT[u]}` : n;
    }
    return u === 'pct' ? 'Share of the total' : u ? UNIT[u] : '';
  };
  const stepOf = (view, spec) => {
    if (view && view.start) { const ok = view.steps ? view.steps() : [view.start]; return view.step && ok.includes(view.step) ? view.step : view.start; }
    const x = spec && spec.x;
    if (!x || x.length < 2 || !/^\d{4}-\d\d-\d\d$/.test(x[0])) return null;
    const d = (Date.parse(x[1]) - Date.parse(x[0])) / 864e5;
    return d <= 1 ? 'day' : d <= 7 ? 'week' : d <= 31 ? 'month' : d <= 92 ? 'quarter' : 'year';
  };
  const specOf = (view) => { try { return view && typeof view.spec === 'function' ? view.spec() : null; } catch (e) { return null; } };
  function axesOf(a, ch) {
    const spec = specOf(ch.view), hand = AXES[ch === a ? a.id : `${a.id}--${ch.id}`] || {};
    const out = { x: '', y: '', y2: '' };
    if (spec && spec.series) {
      const left = spec.series.filter((s) => s.axis !== 'right'), right = spec.series.filter((s) => s.axis === 'right');
      /* A lone series named in the panel's own title needs only its unit beside the axis */
      const named = left.length === 1 && ch !== a && ch.label && left[0].name && ch.label.toLowerCase() === left[0].name.toLowerCase();
      const u = unitOf(spec.yFmt);
      const base = named && u ? { usd: 'USD', near: 'NEAR', pct: 'Percent' }[u] : yTitle(left, spec.yFmt);
      out.y = spec.log ? (base ? `${base} (log scale)` : 'Log scale') : base;
      out.y2 = right.length ? yTitle(right, right[0].yFmt || right[0].fmt) : '';
      const st = stepOf(ch.view, spec);
      out.x = st ? STEP_X[st] : '';
    }
    return { ...out, ...hand, spec };
  }

  /* Which chart a share icon stands for: the chosen tab, the stacked figure it sits under, or both charts of a pair */
  const chartsOf = (a, cid) => (!a.charts ? [a] : a.layout === 'tabs' ? [curChart(a)] : a.layout === 'stack' ? [a.charts.find((x) => x.id === cid) || a.charts[0]] : a.charts);
  const plainText = (h) => { const d = document.createElement('div'); d.innerHTML = String(h).replace(/\u2060/g, ''); return d.textContent.replace(/\s+/g, ' ').trim(); };
  /* The figures a text shows, each with its decimals and scale, so a rounded figure can be matched to an exact one */
  const MULT = { k: 1e3, m: 1e6, b: 1e9, bn: 1e9, thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };
  const figures = (s) => [...String(s).matchAll(/(\d[\d,]*(?:\.\d+)?)(%|bn\b|[kKmMbB]\b|\s?(?:trillion|billion|million|thousand)\b)?/g)].map((m) => {
    const raw = m[1].replace(/,/g, ''), u = (m[2] || '').trim().toLowerCase();
    return { n: +raw, unit: (MULT[u] || 1) / 10 ** ((raw.split('.')[1] || '').length), mult: MULT[u] || 1, pct: u === '%' };
  });
  /* Two figures say the same when the coarser is the finer one rounded: 62.9% and 63%, $1,969 and $2.0k. Signs are
     left out, since a finding says "down 47%" where the figure says -47.1%. */
  const sameFigure = (a, b) => {
    if (a.pct !== b.pct) return false;
    const [lo, hi] = a.unit >= b.unit ? [a, b] : [b, a];
    return Math.abs(Math.round((hi.n * hi.mult) / lo.unit) * lo.unit - lo.n * lo.mult) < lo.unit / 1e6;
  };
  const dayName = (d) => (d ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).replace('Sept', 'Sep') : '');

  /* The stretch of time a reader has zoomed the chart on the page to, read from the chart there, so the picture shows the
     same stretch. Null when the chart shows all of its time, has no zoom, or the picture holds two charts. */
  function pageWindow(a, list) {
    if (list.length !== 1 || !window.echarts) return null;
    const art = artOf(a), c = list[0];
    const scope = art && (c === a ? art : art.querySelector(`[data-c="${c.id}"]`));
    const d = scope && scope.querySelector('[_echarts_instance_]'), ec = d && echarts.getInstanceByDom(d);
    const z = ec && (ec.getOption().dataZoom || [])[0];
    if (!z || z.startValue == null || (z.start <= 0.01 && z.end >= 99.99)) return null;
    return { start: z.start, end: z.end, sv: z.startValue, ev: z.endValue };
  }
  /* The window's ends as words, in the chart's own step: days for a daily or weekly chart, months and longer otherwise.
     A window that runs to the newest point ends on the day the data runs to. */
  const isoOf = (v, spec) => (v > 1e11 ? new Date(v).toISOString().slice(0, 10) : spec && spec.x ? spec.x[Math.round(v)] : null);
  function windowWords(win, spec, step, through) {
    const x = spec && spec.x, last = x && x.length ? x[x.length - 1] : null;
    const from = isoOf(win.sv, spec), to0 = isoOf(win.ev, spec);
    if (!from || !to0) return '';
    const atEnd = last && to0 >= last, coarse = step === 'month' || step === 'quarter' || step === 'year';
    const mon = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }).replace('Sept', 'Sep');
    const to = atEnd && through ? dayName(through) : coarse ? mon(to0) : dayName(to0);
    return `From ${coarse ? mon(from) : dayName(from)} to ${to}`;
  }

  /* The chart's address on nearhub.tech, as the page's Copy link gives it: its subject's page, then the question's place
     on it (/revenue/#revenue-sources), as the page's own routes write it, whether the page was opened from the site or
     from a file */
  const addressOf = (a, cId) => { const key = linkFor(a, cId).slice(1), p = pageOf(pageKeyOf(key)); return (p ? pathOf(p) : '/') + '#' + key; };

  function cardHtml(a, list, F, tone, ax, words, win) {
    const s = subj(a.subject) || { short: '', hue: '#00ec97' };
    const through = (ax.spec && ax.spec.through) || (LC.windows && LC.windows.last);
    const span = win ? windowWords(win, ax.spec, stepOf(list[0].view, ax.spec), through) : '';
    const link = addressOf(a, list[0] === a ? '' : list[0].id);
    const one = list.length === 1 ? list[0] : null;
    const bare = words === 'chart';
    /* Without the headline the chart still needs a name: its own label, or the question when it is the only chart */
    const label = (one && one !== a ? one.label : '') || (bare && one ? a.q : '');
    const ans = Array.isArray(a.ans) && a.ans[0] ? a.ans : null;
    return `<div class="shc-bg"></div><div class="shc-grain"></div>
      <header class="shc-top"><span class="shc-brand">${mark(26)}<span><span class="q">NEAR</span> Hub</span></span><span class="shc-subj"><i></i>${esc(s.short || s.name)}</span></header>
      ${bare ? '' : `<div class="shc-t"><div class="shc-tx"><p class="shc-q">${esc(a.q)}</p><h2 class="shc-f">${readHtml(String(a.f).replace(/\u2060/g, '').replace(/[\s:;,]+$/, ''))}</h2></div>${ans ? `<div class="shc-k"><b>${esc(plainText(ans[0]))}</b><span>${esc(plainText(ans[1] || ''))}</span></div>` : ''}</div>`}
      <div class="shc-p"><div class="shc-lg">${label ? `<span class="shc-cl">${bare ? esc(label).replace(/\?$/, '<span class="qm">?</span>') : esc(label)}</span>` : ''}<span class="shc-nt"></span><span class="shc-keys"></span></div>
        <span class="shc-y">${esc(one ? ax.y : '')}</span><div class="shc-body${list.length > 1 ? ' pair' : ''}"></div><span class="shc-y2">${esc(one ? ax.y2 : '')}</span><div class="shc-x">${esc(one ? ax.x : '')}</div></div>
      <footer class="shc-foot"><span class="shc-date">${span ? `<i></i>${esc(span)}` : through ? `<i></i>Data to ${dayName(through)}` : ''}</span><span class="shc-url">nearhub.tech<u>${esc(link)}</u></span></footer>`;
  }

  /* The finding takes the largest size that fits its lines */
  /* The finding is never cut. The key figure stands beside it only when it adds a number the finding does not already
     give, rounded or not, and the finding still fits its lines beside it; otherwise the finding takes the whole width, and as a last
     resort one more line. */
  function fitTitle(card, F) {
    const f = card.querySelector('.shc-f'), box = card.querySelector('.shc-k'), k = box && box.querySelector('b');
    if (!f) return;
    const fits = () => f.scrollHeight <= f.clientHeight + 1;
    const tryAt = (sizes, lines) => { f.style.setProperty('--lines', lines); for (const px of sizes) { f.style.setProperty('--fs', px + 'px'); if (fits()) return true; } return false; };
    const norm = (s) => s.replace(/(\d)\.0+(?!\d)/g, '$1').replace(/[\s,]/g, '').toLowerCase();
    const kf = box && figures(k.textContent)[0];
    if (box && (norm(f.textContent).includes(norm(k.textContent)) || (kf && figures(f.textContent).some((x) => sameFigure(kf, x))))) box.remove();
    if (box && box.isConnected) {
      for (const px of F.key) { k.style.setProperty('--ks', px + 'px'); if (k.scrollWidth <= (F === FORMATS.square ? 540 : 172)) break; }
      if (!tryAt(F.sizes.slice(0, 3), F.lines)) box.remove();
    }
    if (!tryAt(F.sizes, F.lines)) tryAt(F.sizes.slice(-2), F.lines + 1);
  }

  /* Draw the chart into the picture, then give its drawing all the room the frame leaves */
  function mount(card, a, list) {
    const body = card.querySelector('.shc-body'), lg = card.querySelector('.shc-lg'), nt = card.querySelector('.shc-nt'), keys = card.querySelector('.shc-keys');
    const stops = [];
    /* The row over the plot is kept only where something can fill it, before the chart is drawn, so a form drawn in HTML
       is sized to the room it really has */
    if (list.length > 1 || (!lg.querySelector('.shc-cl') && !specOf(list[0].view))) lg.style.display = 'none';
    const hosts = list.length > 1 ? list.map((c) => { const col = document.createElement('div'); col.className = 'shc-col'; col.innerHTML = `<b>${esc(c.label)}</b><div></div>`; body.append(col); return col.lastChild; }) : [body];
    list.forEach((c, i) => { try { stops.push(c.view(hosts[i])); } catch (e) { hosts[i].innerHTML = '<p class="view-err">This chart could not be drawn.</p>'; } });
    if (list.length === 1) {
      const legend = body.querySelector('.lcc-legend');
      if (legend && !legend.hidden && legend.textContent.trim()) keys.append(legend);
      const note = body.querySelector('.gnote');
      if (note && !note.hidden) nt.textContent = note.textContent;
    }
    if (!lg.textContent.trim()) lg.style.display = 'none';
    lines(lg);
    const fill = () => {
      /* Fit leaves every form at its own size; the card grows to hold it */
      if (freeFit(card)) return;
      hosts.forEach((h) => {
        const box = h.querySelector('.lcc-box,.vz-ec');
        if (box && h.querySelectorAll('.lcc-box,.vz-ec').length === 1) {
          let top = 0, n = box; while (n && n !== h && n !== body) { top += n.offsetTop; n = n.offsetParent; }
          /* The chart takes the room it has: a chart taller than its room loses its dates and its lowest names to the cut */
          box.classList.add('shc-fill'); box.style.setProperty('--fill', Math.max(80, h.clientHeight - top) + 'px');
        } else if (!box) {
          h.classList.add('dom');
          /* A chart drawn in HTML keeps its own size: it shrinks to fit, down to two thirds, and past that it is cut with a fade */
          const inner = h.firstElementChild;
          if (!inner) return;
          const k = Math.max(0.66, Math.min(1, h.clientHeight / inner.scrollHeight));
          if (k < 1) { inner.style.transformOrigin = '0 0'; inner.style.transform = `scale(${k})`; inner.style.width = `${100 / k}%`; }
          if (inner.scrollHeight * k > h.clientHeight + 2) h.insertAdjacentHTML('beforeend', '<div class="body-cut"></div>');
        }
      });
    };
    /* Boxes that scroll on the page show what they hold: a picture cannot be scrolled */
    const unscroll = () => body.querySelectorAll('*').forEach((n) => {
      const cs = getComputedStyle(n);
      if (/auto|scroll/.test(cs.overflowX + cs.overflowY)) { n.style.overflow = 'visible'; n.style.maxHeight = 'none'; }
    });
    /* Fit grows wider when what it holds is wider than its body (a grid with set column widths) */
    const widen = () => {
      if (!freeFit(card)) return;
      const over = Math.max(0, ...[...body.querySelectorAll(':scope > *, :scope > .shc-col > div > *')].map((n) => n.scrollWidth - body.clientWidth));
      if (over > 1) card.style.width = Math.min(FIT.widest, card.offsetWidth + Math.ceil(over) + 2) + 'px';
    };
    requestAnimationFrame(() => { unscroll(); widen(); fill(); });
    card._fill = fill;
    return () => stops.forEach((r) => { if (typeof r === 'function') r(); else if (r && r.destroy) r.destroy(); });
  }

  /* EVENT MARKS. The picture keeps every one of a chart's event lines and numbers them when the page would: when their
     names, centred over their lines, would not all stand in one row at the picture's width (LCC.markRows, the page's
     own rule). The lines are then numbered in order of date, as on the page, with the names as a key in the row over
     the chart. Otherwise each name stands as a flag: its line rises a little above the plot and the name stands beside
     the top of the line, to the right where there is room, else to the left, clear of every other name, every other
     line and the chart's own text; a name that cannot numbers them all. */
  const EV = { gap: 10, pad: 5, row: 17, badge: 15, bgap: 4, lead: 14 };
  function eventsOf(card) {
    const doms = card.querySelectorAll('.shc-body [_echarts_instance_]');
    if (doms.length !== 1 || !window.echarts) return null;
    const d = doms[0], ec = echarts.getInstanceByDom(d); if (!ec) return null;
    const o = ec.getOption(), ml = ((o.series || [])[0] || {}).markLine;
    const items = ((ml && ml.data) || []).filter((m) => m && !Array.isArray(m) && m.name && m.label && m.label.show === false);
    if (!items.length) return null;
    let rect = null;
    try { rect = ec.getModel().getComponent('grid', 0).coordinateSystem.getRect(); } catch (e) { return null; }
    const list = items.map((m) => ({ name: m.name, x: ec.convertToPixel({ xAxisIndex: 0 }, m.xAxis) }))
      .filter((m) => Number.isFinite(m.x) && m.x >= rect.x - 1 && m.x <= rect.x + rect.width + 1).sort((p, q) => p.x - q.x);
    return list.length ? { ec, d, rect, list, obs: textAbove(ec, rect), line: (ml.lineStyle && ml.lineStyle.color) || 'rgba(128,128,128,.5)', ink: (ml.label && ml.label.color) || 'currentColor' } : null;
  }
  /* Text the chart itself draws that reaches above the plot (names at the ends of lines pushed up to keep apart, the
     top number of the value axis): a flag must keep clear of it. Boxes in the chart's own pixels. */
  function textAbove(ec, rect) {
    const out = [];
    try {
      ec.getZr().storage.getDisplayList(true).forEach((el) => {
        if ((el.type !== 'tspan' && el.type !== 'text') || el.invisible || el.ignore || !el.style || !el.style.text) return;
        const b = el.getBoundingRect().clone(); if (el.transform) b.applyTransform(el.transform);
        if (b.width > 0 && b.y < rect.y - 1) out.push({ l: b.x, r: b.x + b.width, t: b.y, b: b.y + b.height });
      });
    } catch (e) { /* no boxes: flags then rely on the other rules */ }
    return out;
  }
  /* Numbered events are spread as the page spreads its own: shared/charts.js */
  const spread = (...args) => window.LCC.spread(...args);
  /* Names beside their lines, left to right, all in the row over the plot: each to the right of the top of its line
     where there is room, else to the left. Null when one name fits nowhere. */
  function placeNames(items, L, R, obs, t) {
    const b = t + EV.row - 3, placed = [], hits = (l, r, s) => l < s.r + EV.gap && r > s.l - EV.gap;
    for (const it of items) {
      it.l = null;
      for (const side of ['right', 'left']) {
        const l = side === 'right' ? it.x + EV.pad : it.x - EV.pad - it.w, r = l + it.w;
        if (l < L || r > R || placed.some((s) => hits(l, r, s))) continue;
        if (obs.some((o) => l < o.r + 6 && r > o.l - 6 && t < o.b && b > o.t)) continue;
        if (items.some((o) => o !== it && l < o.x + 3 && r > o.x - 3)) continue;
        it.l = l; placed.push({ l, r });
        break;
      }
      if (it.l == null) return null;
    }
    return items;
  }
  /* Names (or numbers) over the plot. Returns 'named', 'numbered' or '' when nothing could be set. */
  function drawEvents(card, numbered) {
    card.querySelectorAll('.shc-ev').forEach((n) => n.remove());
    const ev = eventsOf(card); if (!ev) return '';
    const { d, rect, list } = ev, host = d.parentNode, W = d.clientWidth, L = 0, R = W - 2;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    const layer = document.createElement('div');
    layer.className = 'shc-ev';
    const H = Math.ceil(rect.y + rect.height) + 2;
    layer.style.cssText = `left:${d.offsetLeft}px;top:${d.offsetTop}px;width:${W}px;height:${H}px`;
    host.append(layer);
    const measure = (name) => { const s = document.createElement('span'); s.className = 'shc-evl'; s.textContent = name; layer.append(s); const w = s.offsetWidth; s.remove(); return w; };
    const top = Math.max(0, rect.y - EV.row);
    /* Names only where the page would set them all in one row at this width, and only if each then fits as a flag */
    const pageNames = !numbered && window.LCC.markRows(list.map((m) => ({ cx: m.x, label: m.name })), W, window.LCC.theme(d).font).every((p) => p.row === 0);
    const named = pageNames ? placeNames(list.map((m) => ({ ...m, w: measure(m.name) })), L, R, ev.obs, top) : null;
    const paths = [];
    let marks = '', mode = 'named';
    if (named) {
      named.forEach((m) => {
        marks += `<span class="shc-evl" style="left:${m.l.toFixed(1)}px;top:${top}px;color:${ev.ink}">${esc(m.name)}</span>`;
        paths.push(`M${m.x.toFixed(1)} ${(top + 2).toFixed(1)}L${m.x.toFixed(1)} ${rect.y.toFixed(1)}`);
      });
    } else {
      mode = 'numbered';
      const widths = list.map(() => EV.badge), lefts = spread(list.map((m) => m.x), widths, EV.bgap, Math.max(0, rect.x - 6), R);
      if (!lefts) { layer.remove(); return ''; }
      const top = Math.max(0, rect.y - EV.badge - EV.lead), y0 = top + EV.badge + 2;
      list.forEach((m, i) => {
        marks += `<span class="shc-evb" style="left:${lefts[i].toFixed(1)}px;top:${top}px;color:${ev.ink};box-shadow:0 0 0 1px ${ev.line} inset">${i + 1}</span>`;
        paths.push(`M${lefts[i] + EV.badge / 2} ${y0}L${m.x} ${rect.y - 0.5}`);
      });
    }
    layer.innerHTML = `<svg width="${W}" height="${H}" aria-hidden="true"><g fill="none" stroke="${ev.line}" stroke-width="1" stroke-linecap="round"><path d="${paths.join('')}"/></g></svg>${marks}`;
    layer.dataset.mode = mode;
    layer._names = list.map((m) => m.name);
    return mode;
  }
  /* The key for numbered events goes into the row over the chart, which then takes its height from the chart */
  function eventKey(card, names, line) {
    const lg = card.querySelector('.shc-lg');
    const key = document.createElement('span');
    key.className = 'shc-evk';
    key.innerHTML = names.map((n, i) => `<span><b style="box-shadow:0 0 0 1px ${line} inset">${i + 1}</b>${esc(n)}</span>`).join('');
    lg.querySelector('.shc-keys').append(key); lg.style.display = ''; lines(lg);
  }
  /* With the chart's name in the row, the keys (legend, numbered events) take a line of their own under it */
  const lines = (lg) => lg.classList.toggle('two', !!lg.querySelector('.shc-cl') && !!lg.querySelector('.shc-keys').children.length);

  /* Wait for every ECharts drawing in the picture to finish, including the names that appear once the lines are whole */
  const settle = (card, win) => new Promise((res) => {
    const start = performance.now();
    const look = () => {
      const ecs = [...card.querySelectorAll('[_echarts_instance_]')].map((d) => window.echarts && echarts.getInstanceByDom(d)).filter(Boolean);
      const want = card.querySelectorAll('.lcc-box,.vz-ec').length;
      if (ecs.length < want && performance.now() - start < 4000) return setTimeout(look, 60);
      /* a chart's first drawing ends with its line names going on; until then the names over the plot cannot be placed */
      if ([...card.querySelectorAll('.lcc-box')].some((x) => !x.dataset.drawn) && performance.now() - start < 5000) return setTimeout(look, 60);
      /* A picture cannot be zoomed: the zoom bar under a chart is put away and the plot takes its room */
      ecs.forEach((ec) => {
        const o = ec.getOption(), dz = o.dataZoom || [];
        if (dz.some((z) => z.type === 'slider')) ec.setOption({ dataZoom: dz.map((z) => (z.type === 'slider' ? { show: false } : {})), grid: (o.grid || []).map((g) => ({ bottom: Math.min(+g.bottom || 0, 4) })) });
        /* The stretch of time the reader zoomed to on the page; the chart's own zoom event moves its marks and labels */
        if (win && dz.length) ec.dispatchAction({ type: 'dataZoom', dataZoomIndex: 0, startValue: win.sv, endValue: win.ev });
      });
      /* Done once no chart has moved for three looks in a row: the first drawing, the names that follow it and the
         stretch to the frame's height each animate */
      let still = 0;
      const tick = () => {
        const moving = ecs.some((ec) => !ec.isDisposed() && !ec.getZr().animation.isFinished());
        still = moving ? 0 : still + 1;
        if (still >= 3 || performance.now() - start > 6000) return res();
        setTimeout(tick, 110);
      };
      tick();
    };
    setTimeout(look, 80);
  });

  /* The picture as a PNG at the size of its shape. ECharts draws its own canvases again at that size first, so lines and
     labels are as sharp as the words around them. */
  async function render(card, F) {
    const h2i = await loadLib();
    const D = sizeOf(card, F), R = D.R, undo = [];
    card.querySelectorAll('[_echarts_instance_]').forEach((d) => {
      const ec = echarts.getInstanceByDom(d); if (!ec) return;
      const img = new Image(); img.src = ec.getDataURL({ type: 'png', pixelRatio: R, backgroundColor: 'rgba(0,0,0,0)' });
      img.alt = ''; img.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;z-index:3';
      const kids = [...d.children]; kids.forEach((k) => { k.style.visibility = 'hidden'; }); d.append(img);
      undo.push(() => { img.remove(); kids.forEach((k) => { k.style.visibility = ''; }); });
    });
    try {
      await Promise.all([...card.querySelectorAll('img')].map((i) => (i.decode ? i.decode().catch(() => {}) : null)));
      if (fontCss == null) { try { fontCss = await fontFaces(); } catch (e) { fontCss = ''; } }
      const opts = { pixelRatio: R, width: D.w, height: D.h, style: { transform: 'none', left: '0', top: '0' }, fontEmbedCSS: fontCss, skipFonts: !fontCss, cacheBust: false };
      if (SAFARI) await h2i.toBlob(card, opts);
      return await h2i.toBlob(card, opts);
    } finally { undo.forEach((f) => f()); }
  }

  /* THE SHEET */
  const ICON = (d, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I_DOWN = ICON('<path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/>');
  const I_COPY = ICON('<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6A1.5 1.5 0 0 0 14 4.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>');
  const I_SHARE = ICON('<path d="M12 15V4"/><path d="m8 8 4-4 4 4"/><path d="M5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12"/>');
  const I_X = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.36 5.77L17.75 3Zm-1.08 16.18h1.7L7.4 4.73H5.58l11.09 14.45Z"/></svg>';
  const I_DONE = ICON('<path d="m5 12.5 4.5 4.5L19 7.5"/>');
  const I_CLOSE = ICON('<path d="M6 6l12 12M18 6 6 18"/>', 18);

  /* runs counts every drawing the page has started, so a drawing left over from a sheet that was closed or redrawn
     can never take the place of the one the sheet now shows */
  let dlg = null, state = null, runs = 0;
  const prefsNow = () => { try { return JSON.parse(localStorage.getItem('nearhub.share') || '{}') || {}; } catch (e) { return {}; } };
  const savePrefs = () => { try { localStorage.setItem('nearhub.share', JSON.stringify({ format: state.format, tone: state.tone, words: state.words })); } catch (e) {} };

  function sheet() {
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.className = 'shs';
    dlg.setAttribute('aria-labelledby', 'shs-title');
    dlg.innerHTML = `<div class="shs-h"><b id="shs-title">Share this chart</b><small id="shs-sub"></small><button class="shs-x" type="button" aria-label="Close" data-shs="close">${I_CLOSE}</button></div>
      <div class="shs-in"><div class="shs-view"><div class="shs-stage" id="shs-stage"><div class="shs-busy" id="shs-busy"><i></i><span>Drawing the picture</span></div></div></div>
        <div class="shs-side">
          <div class="shs-f"><span>Shape</span><div class="shs-seg" role="group" aria-label="Shape">${Object.entries(FORMATS).map(([k, f]) => `<button type="button" data-format="${k}" aria-pressed="false">${f.name}<small>${f.hint}</small></button>`).join('')}</div></div>
          <div class="shs-f"><span>Ground</span><div class="shs-seg" role="group" aria-label="Ground">${Object.entries(TONES).map(([k, t]) => `<button type="button" data-tone="${k}" aria-pressed="false">${t.name}<small>${t.hint}</small></button>`).join('')}</div></div>
          <div class="shs-f"><span>Headline</span><div class="shs-seg" role="group" aria-label="Headline">${Object.entries(WORDS).map(([k, w]) => `<button type="button" data-words="${k}" aria-pressed="false">${w.name}<small>${w.hint}</small></button>`).join('')}</div></div>
          <div class="shs-acts">
            <button class="shs-b main" type="button" data-shs="download">${I_DOWN}<span>Download PNG</span></button>
            <button class="shs-b" type="button" data-shs="copy">${I_COPY}<span>Copy image</span></button>
            <button class="shs-b" type="button" data-shs="share" hidden>${I_SHARE}<span>Share…</span></button>
            <button class="shs-b" type="button" data-shs="x">${I_X}<span>Post on X</span></button>
          </div>
          <p class="shs-note" id="shs-note"></p>
        </div></div>`;
    document.body.append(dlg);
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) return close();
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.shs === 'close') return close();
      if (b.dataset.format && b.dataset.format !== state.format) { state.format = b.dataset.format; savePrefs(); draw(); }
      if (b.dataset.tone && b.dataset.tone !== state.tone) { state.tone = b.dataset.tone; savePrefs(); draw(); }
      if (b.dataset.words && b.dataset.words !== state.words) { state.words = b.dataset.words; savePrefs(); draw(); }
      if (b.dataset.shs && act[b.dataset.shs]) act[b.dataset.shs](b);
    });
    dlg.addEventListener('close', () => { if (!dlg.open) clear(); });
    addEventListener('resize', () => { if (state && state.card) scale(); });
    return dlg;
  }
  const close = () => { if (dlg && dlg.open) dlg.close(); };
  const clear = () => { if (!state) return; if (state.ro) state.ro.disconnect(); if (state.stop) state.stop(); if (state.card) state.card.remove(); state = null; };
  const scale = () => {
    const F = FORMATS[state.format], st = dlg.querySelector('#shs-stage'), W = st.parentNode.clientWidth;
    const fw = F.fit ? state.card.offsetWidth : F.w, fh = F.fit ? Math.max(1, state.card.offsetHeight) : F.h;
    const k = Math.min(W / fw, Math.max(240, innerHeight - 200) / fh);
    st.style.width = Math.round(fw * k) + 'px';
    st.style.height = Math.round(fh * k) + 'px';
    state.card.style.transform = `scale(${k})`;
  };

  async function draw() {
    const F = FORMATS[state.format], { a, list } = state, my = state.run = ++runs;
    dlg.querySelectorAll('[data-format]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.format === state.format));
    dlg.querySelectorAll('[data-tone]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tone === state.tone));
    dlg.querySelectorAll('[data-words]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.words === state.words));
    if (state.ro) { state.ro.disconnect(); state.ro = null; }
    if (state.stop) { state.stop(); state.stop = null; }
    if (state.card) state.card.remove();
    state.blob = null;
    busy(true);
    const card = document.createElement('div');
    card.className = `shc f-${state.format} t-${state.tone} w-${state.words}`;
    card.style.setProperty('--hue', (subj(a.subject) || {}).hue || '#00ec97');
    const ax = axesOf(a, list[0]);
    card.innerHTML = cardHtml(a, list, F, state.tone, ax, state.words, state.win);
    if (F.fit) card.style.width = fitWidth(a) + 'px';
    dlg.querySelector('#shs-stage').append(card);
    state.card = card; scale();
    /* The finding is fitted by measuring it, so the site's font must be in first (a sheet opened as the page loads) */
    if (document.fonts && document.fonts.status !== 'loaded') { await document.fonts.ready; if (!state || my !== state.run) return; }
    fitTitle(card, F);
    state.stop = mount(card, a, list);
    const note = () => {
      const D = sizeOf(card, F);
      dlg.querySelector('#shs-note').innerHTML = `<b>${F.fit && !D.h ? 'Sized to the chart' : `${D.out[0]} × ${D.out[1]} PNG`}.</b> ${state.win ? 'It shows the stretch of time you zoomed to, and links' : 'It links'} back to this chart on nearhub.tech.`;
    };
    note();
    /* The picture can grow as it is drawn (Fit takes the height of what it holds, and a key to numbered events comes
       last), so the sheet fits its view of the picture again whenever the picture's size changes */
    state.ro = new ResizeObserver(() => { if (state && state.card === card) { scale(); note(); } });
    state.ro.observe(card);
    await settle(card, state.win);
    if (!state || my !== state.run) return;
    /* Fit: a picture far taller than it is wide falls back to a set height, its form shrunk and cut as in the other shapes */
    if (F.fit && card.offsetHeight > FIT.tall * card.offsetWidth) {
      card.classList.add('fit-cap'); card.style.height = Math.round(FIT.tall * card.offsetWidth) + 'px'; card._fill();
      await settle(card, null);
      if (!state || my !== state.run) return;
    }
    if (F.fit) { scale(); note(); }
    /* Event names: in one row if they fit near their lines, else numbers over the plot and a key over the chart, after
       which the chart is fitted to its smaller room and settles again */
    if (drawEvents(card) === 'numbered') {
      const layer = card.querySelector('.shc-ev'), names = layer._names, line = layer.querySelector('g').getAttribute('stroke');
      /* The chart keeps a taller strip over its plot for numbers: shared/charts.js plans it again with the card marked */
      layer.remove(); card.classList.add('ev-num'); eventKey(card, names, line); card._fill();
      const d = card.querySelector('.shc-body .lcc-box'); if (d && d.lccReplan) d.lccReplan();
      await settle(card, null);
      if (!state || my !== state.run) return;
      drawEvents(card, true);
    }
    let blob = null;
    try { blob = await render(card, F); } catch (e) { console.error('share', e); }
    if (state && my === state.run) { state.blob = blob; busy(false); }
  }
  const busy = (on) => { dlg.querySelector('#shs-busy').classList.toggle('on', on); dlg.querySelectorAll('[data-shs="download"],[data-shs="copy"],[data-shs="share"],[data-shs="x"]').forEach((b) => { b.disabled = on; }); };
  const fileName = () => `nearhub-${state.a.id}${state.list.length === 1 && state.list[0] !== state.a ? '-' + state.list[0].id : ''}-${state.format}${state.words === 'chart' ? '-chart' : ''}.png`;
  const pageLink = () => 'https://nearhub.tech' + addressOf(state.a, state.list[0] === state.a ? '' : state.list[0].id);
  const plain = (html) => { const d = document.createElement('div'); d.innerHTML = String(html).replace(/\u2060/g, ''); return d.textContent.replace(/\s+/g, ' ').trim(); };
  /* The words that go with the picture: the finding, or with a bare chart its name */
  const postText = () => (state.words === 'chart' ? (state.list.length === 1 && state.list[0] !== state.a ? `${state.a.q} ${state.list[0].label}` : state.a.q) : plain(readHtml(state.a.f)));
  const flash = (b, label) => {
    const keep = b.innerHTML; b.classList.add('done'); b.innerHTML = `${I_DONE}<span>${label}</span>`;
    setTimeout(() => { b.classList.remove('done'); b.innerHTML = keep; }, 1800);
  };
  const copyBlob = (blob) => (navigator.clipboard && window.ClipboardItem ? navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]) : Promise.reject(new Error('no clipboard')));
  const act = {
    download(b) {
      if (!state.blob) return;
      const url = URL.createObjectURL(state.blob), link = Object.assign(document.createElement('a'), { href: url, download: fileName() });
      document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
      flash(b, 'Saved');
    },
    copy(b) { if (state.blob) copyBlob(state.blob).then(() => flash(b, 'Image copied'), () => flash(b, 'Copying is blocked here')); },
    share() {
      if (!state.blob) return;
      const file = new File([state.blob], fileName(), { type: 'image/png' });
      navigator.share({ files: [file], title: state.a.q, text: `${postText()}\n${pageLink()}` }).catch(() => {});
    },
    x(b) {
      /* X cannot take a picture through its link, so the picture goes to the clipboard first, ready to paste into the post */
      const text = `${postText()}\n\nvia NEAR Hub`;
      const go = () => open(`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(pageLink())}`, '_blank', 'noopener');
      if (state.blob) copyBlob(state.blob).then(() => flash(b, 'Image copied, paste it in'), () => {}).finally(go); else go();
    },
  };

  function openFor(aId, cId) {
    const a = ANALYSES.find((x) => x.id === aId); if (!a) return;
    sheet(); clear();
    const list = chartsOf(a, cId), prefs = prefsNow();
    state = { a, list, format: FORMATS[prefs.format] ? prefs.format : 'wide', tone: TONES[prefs.tone] ? prefs.tone : 'night', words: WORDS[prefs.words] ? prefs.words : 'finding', win: pageWindow(a, list), run: 0 };
    dlg.querySelector('#shs-sub').textContent = list.length === 1 && list[0] !== a ? `${a.q} · ${list[0].label}` : a.q;
    const file = new File([new Blob()], 'x.png', { type: 'image/png' });
    /* Where the device can hand a picture to its own share sheet (most phones), that is the first button */
    const can = !!(navigator.canShare && navigator.canShare({ files: [file] })), sb = dlg.querySelector('[data-shs="share"]'), db = dlg.querySelector('[data-shs="download"]');
    sb.hidden = !can; sb.classList.toggle('main', can); db.classList.toggle('main', !can);
    if (can) sb.parentNode.prepend(sb); else db.parentNode.prepend(db);
    dlg.showModal();
    draw();
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-act="share"]');
    if (b) openFor(b.dataset.a, b.dataset.c);
  });
  /* state: the open sheet's choices and the picture it holds, for a tool that reads the picture; axesOf: the axis titles
     a picture of a chart carries, for a tool that checks them */
  window.LCShare = { open: openFor, FORMATS, WORDS, AXES, axesOf, state: () => state };
})();
