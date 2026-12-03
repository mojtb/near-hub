/* Shared helpers for NEAR Hub: formatters, the issuance model and the ECharts-based time chart.
   Charts read every colour from CSS custom properties, so the page themes them with its own tokens. */
(function () {
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const css = (el, name) => getComputedStyle(el).getPropertyValue(name).trim();
  const resolve = (el, c) => (c && c.startsWith('--') ? css(el, c) : c);
  const rgba = (c, a) => { const k = d3.color(c); if (!k) return c; k.opacity = a; return k.formatRgb(); };
  /* The width a label will take, measured the way the canvas will draw it */
  const textWidth = (() => { let c = null; return (text, font) => { c = c || document.createElement('canvas').getContext('2d'); c.font = font; return c.measureText(text).width; }; })();
  /* True where the main pointer is a finger */
  const COARSE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  /* The height of one row of mark names above a plot */
  const MARK_ROW = 17;
  /* The room kept over the plot of a chart in a shared picture for its event marks (shared/share.js): one row of names,
     or numbers with the short leaders that run down to their lines */
  const PIC_STRIP = { name: 22, num: 32 };
  /* Boxes of the given widths, kept in order, placed as near their anchors as they can be without touching and inside
     [L, R]: neighbours that would touch move as one block, centred on their anchors. Null when they cannot all fit. Used
     for the numbers of event marks, here and in a shared picture (shared/share.js). */
  function spread(anchors, widths, gap, L, R) {
    if (widths.reduce((s, w) => s + w, 0) + gap * (widths.length - 1) > R - L) return null;
    const blocks = [], place = (b) => { b.left = Math.min(Math.max(b.sum / b.n, L), R - b.w); };
    anchors.forEach((a, i) => {
      const b = { first: i, last: i, w: widths[i], sum: a - widths[i] / 2, n: 1 };
      place(b); blocks.push(b);
      while (blocks.length > 1) {
        const p = blocks[blocks.length - 2], c = blocks[blocks.length - 1];
        if (p.left + p.w + gap <= c.left + 0.01) break;
        p.sum += c.sum - c.n * (p.w + gap); p.n += c.n; p.w += gap + c.w; p.last = c.last;
        blocks.pop(); place(p);
      }
    });
    const lefts = [];
    blocks.forEach((b) => { let x = b.left; for (let i = b.first; i <= b.last; i++) { lefts[i] = x; x += widths[i] + gap; } });
    return lefts;
  }
  /* Names of event lines as the page sets them: each centred over its line, or ending (starting) at it near the chart's
     right (left) edge, a row up when it would come within 6px of the name before it. items: { cx, label } in order of
     x, in a chart W wide. Returns each name's row and alignment. A chart whose names do not all stand in row 0 numbers
     its lines instead, here and in a shared picture (shared/share.js). */
  function markRows(items, W, font) {
    const ends = [];
    return items.map(({ cx, label }) => {
      const w = textWidth(label, `12px ${font}`) + 12;
      let l = cx - w / 2, r = cx + w / 2, align = 'center', row = 0;
      if (r > W - 2 && cx - w > 0) { align = 'right'; r = cx + 2; l = r - w; } else if (l < 2) { align = 'left'; l = cx - 2; r = l + w; }
      while (row < 3 && ends[row] != null && l < ends[row] + 6) row++;
      ends[row] = Math.max(ends[row] == null ? -Infinity : ends[row], r);
      return { row, align };
    });
  }
  const escHtml = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* A series colour pulled toward the text colour, so a name can wear its line's colour and still read as text */
  const tint = (c, ink, k = 0.4) => (d3.color(c) && d3.color(ink) ? d3.interpolateRgb(c, ink)(k) : ink);

  /* Formatters */
  const compact = (v, digits = 1) => {
    if (v == null || isNaN(v)) return '–';
    if (v === 0) return '0';
    const a = Math.abs(v);
    /* Asking for 0 digits means "as few as this value needs", so axis ticks never round to duplicates */
    const d = (x) => {
      if (digits !== 0) return digits;
      const clean = (k) => Math.abs(x * k - Math.round(x * k)) < 1e-9;
      if (clean(1)) return 0;
      if (clean(10)) return 1;
      return clean(100) && Math.abs(x) < 10 ? 2 : 0;
    };
    if (a >= 1e12) return (v / 1e12).toFixed(d(v / 1e12)) + 'T';
    if (a >= 1e9) return (v / 1e9).toFixed(d(v / 1e9)) + 'B';
    if (a >= 1e6) return (v / 1e6).toFixed(d(v / 1e6)) + 'M';
    if (a >= 1e3) return (v / 1e3).toFixed(d(v / 1e3)) + 'K';
    return a >= 100 ? v.toFixed(0) : a >= 1 ? v.toFixed(d(v)) : v.toFixed(Math.max(d(v), 2));
  };
  const fmt = {
    compact,
    usd: (v, d = 1) => (v == null || isNaN(v) ? '–' : (v < 0 ? '-$' : '$') + compact(Math.abs(v), d)),
    near: (v, d = 1) => (v == null || isNaN(v) ? '–' : compact(v, d) + ' NEAR'),
    pct: (v, d = 1) => (v == null || isNaN(v) ? '–' : (v * 100).toFixed(d) + '%'),
    signedPct: (v, d = 2) => (v == null || isNaN(v) ? '–' : (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(d) + '%'),
    int: (v) => (v == null || isNaN(v) ? '–' : Math.round(v).toLocaleString('en-US')),
    date: (s) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }),
    month: (s) => new Date(s + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }),
  };

  /* The issuance model used on every page. It starts from the break-even scenario for current issuance at the
     measured capture rate, worked out as gold.fct_deflation_scenarios works it out (tools/horizon.break_even_sql) but
     over the 30 days to the newest day with fees, so it opens on the figures the Supply page prints. */
  const LC = window.LC;
  const S0 = LC.thesis.scenarios.find((r) => r.scenario_id === 'current' && r.capture_case === 'measured');
  const DN0 = LC.thesis.dilutionNow;
  const baseline = {
    supply: (DN0.minted_30d_near * 365) / 30 / DN0.gross_inflation_rate,
    rate: DN0.gross_inflation_rate,
    price: S0.price_usd,
    burnYear: S0.burn_near_per_day * 365,
    volYear: S0.volume_usd_per_day * 365,
    feeYear: S0.volume_usd_per_day * 365 * S0.fee_rate,
    revYear: S0.volume_usd_per_day * 365 * S0.fee_rate * S0.capture_rate,
    mintedYearObserved: S0.issuance_near_per_day * 365,
  };
  baseline.takeBps = S0.fee_rate * S0.capture_rate * 1e4;
  /* Burn stays at its measured level, as in the warehouse: gas burned does not rise with swap volume */
  function model({ rate = baseline.rate, volMult = 1, takeBps = baseline.takeBps, price = baseline.price } = {}) {
    const minted = baseline.supply * rate;
    const burn = baseline.burnYear;
    const revUsd = baseline.volYear * volMult * (takeBps / 1e4);
    const bought = revUsd / price;
    const offset = burn + bought;
    const net = minted - offset;
    const breakEven = (minted - burn) / ((baseline.volYear * (takeBps / 1e4)) / price);
    return { rate, volMult, takeBps, price, minted, burn, revUsd, bought, offset, net, netRate: net / baseline.supply, covered: offset / minted, breakEven };
  }

  /* Run once an element is near the viewport, so each chart draws itself as it arrives.
     The timer is the fallback for hidden tabs and thumbnails, where nothing ever intersects. */
  function whenVisible(el, fn) {
    let done = false;
    const go = () => { if (done) return; done = true; io.disconnect(); clearTimeout(t); fn(); };
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) go(); }, { rootMargin: '120px' });
    io.observe(el);
    const t = setTimeout(go, 2200);
    return () => { done = true; io.disconnect(); clearTimeout(t); };
  }
  /* index.html fetches ECharts after its first draw, so the page's words and figures draw before the library arrives.
     A chart waits for both: its place near the viewport, and ECharts. The tag that fetches ECharts calls echartsArrived
     when it loads, which draws the charts that were waiting; a chart that comes into view later draws at once. */
  const ecWaiting = [];
  const echartsArrived = () => { ecWaiting.splice(0).forEach((f) => f()); };
  function whenDrawable(el, fn) {
    let live = true;
    const stop = whenVisible(el, () => { if (window.echarts) fn(); else ecWaiting.push(() => { if (live) fn(); }); });
    return () => { live = false; stop(); };
  }

  /* Everything a chart needs from the design's tokens */
  const theme = (el) => ({
    ink: css(el, '--chart-ink'), grid: css(el, '--chart-grid'), surface: css(el, '--chart-surface'), strong: css(el, '--chart-strong'), mark: css(el, '--chart-mark'),
    tipBg: css(el, '--tip-bg'), tipInk: css(el, '--tip-ink'), font: css(el, '--chart-font') || 'sans-serif',
  });
  /* Dismiss active ECharts tooltips on page scroll, so a tooltip never rides along over the sticky header */
  const tipCharts = new Set();
  const trackTip = (box, ec) => {
    const mark = () => { tipCharts.add(ec); };
    box.addEventListener('pointerenter', mark, { passive: true });
    box.addEventListener('pointermove', mark, { passive: true });
    box.addEventListener('pointerdown', mark, { passive: true });
    return () => {
      tipCharts.delete(ec);
      box.removeEventListener('pointerenter', mark);
      box.removeEventListener('pointermove', mark);
      box.removeEventListener('pointerdown', mark);
    };
  };
  addEventListener('scroll', () => {
    if (!tipCharts.size) return;
    tipCharts.forEach((ec) => {
      if (ec && !ec.isDisposed()) {
        ec.dispatchAction({ type: 'hideTip' });
        ec.dispatchAction({ type: 'updateAxisPointer', currTrigger: 'leave' });
      }
    });
    tipCharts.clear();
  }, { passive: true });

  const tooltipBase = (t) => ({
    backgroundColor: t.tipBg, borderWidth: 0, padding: [9, 11], confine: true, textStyle: { color: t.tipInk, fontSize: 12.5, fontFamily: t.font },
    extraCssText: 'border-radius:10px;box-shadow:0 12px 34px rgba(0,0,0,.28);z-index:10;',
  });
  const baseOption = (t) => ({ animation: !reduce(), animationDuration: 850, animationEasing: 'cubicOut', animationDurationUpdate: 480, animationEasingUpdate: 'cubicInOut', useUTC: true, textStyle: { fontFamily: t.font } });
  const axisText = (t) => ({ color: t.ink, fontSize: 12, fontFamily: t.font });
  const gradient = (top, bottom) => new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: top }, { offset: 1, color: bottom }]);
  /* A date label names a year, a month or a day, whichever is the finest step the axis shows */
  const dateFmt = [d3.utcFormat('%Y'), d3.utcFormat("%b '%y"), d3.utcFormat('%-d %b')];
  const tierOf = (days) => (days > 900 ? 0 : days > 200 ? 1 : 2);
  const UNITS = ['year', 'month', 'day'];

  /* Time series as line, area, bars or stacked bars. Same call everywhere; update() morphs to new data. */
  function timeChart(host, opts) {
    host.classList.add('lcc');
    let o = opts;
    const legend = document.createElement('div'); legend.className = 'lcc-legend';
    const box = document.createElement('div'); box.className = 'lcc-box'; box.style.width = '100%';
    /* The key to numbered event marks: its own row, just over the plot, so it stays where the legend is moved to a row of
       its own with the chart's controls */
    const evKeys = document.createElement('div'); evKeys.className = 'lcc-evkeys'; evKeys.hidden = true;
    host.append(legend, evKeys, box);
    let ec = null;
    const ts = (d) => Date.parse(d + 'T00:00:00Z');

    /* Bars label the first bar of each year or two-month block, or every few weeks, by the span in view,
       so zooming in moves the labels from years to months to weeks. A bar chart keeps its plan in `bars`. */
    let bars = null;
    const barLabels = (i0, i1) => {
      const tier = tierOf((ts(o.x[i1]) - ts(o.x[i0])) / 864e5);
      const step = Math.max(1, Math.ceil((i1 - i0 + 1) / 6));
      const key = tier === 0 ? (d) => d.slice(0, 4) : tier === 1 ? (d) => d.slice(0, 4) + Math.floor((+d.slice(5, 7) - 1) / 2) : null;
      const keep = new Set();
      o.x.forEach((d, i) => { if (key ? !i || key(d) !== key(o.x[i - 1]) : (o.x.length - 1 - i) % step === 0) keep.add(i); });
      return { keep, tier, sig: key ? String(tier) : 'w' + step };
    };
    const barAxisLabel = (b) => ({ interval: (i) => b.keep.has(i), formatter: (v) => dateFmt[b.tier](new Date(ts(v))) });
    /* The zoom event arrives after ECharts has drawn the new window, so a changed plan draws once more in the same frame */
    const syncBars = () => {
      if (!ec || !bars) return;
      const z = (ec.getOption().dataZoom || [])[0];
      if (!z) return;
      const n = o.x.length - 1;
      const next = barLabels(Math.max(0, Math.floor(((z.start || 0) / 100) * n)), Math.min(n, Math.ceil(((z.end == null ? 100 : z.end) / 100) * n)));
      if (next.sig !== bars.sig) { bars = next; ec.setOption({ xAxis: { axisLabel: barAxisLabel(bars) } }); }
    };

    /* Event marks print their names above the plot, each in one row beside its own line, and a name that would cross an
       edge is set against its line instead of centred on it. Names that cannot all stand in that one row (two events
       close together, or a narrow screen) would have to stack, and a stacked name is easily read against the wrong
       line, so the lines are numbered instead: a number over each line, in date order, and the names in a key over the
       chart. Positions come from the drawn chart once there is one, and from the box's width before that. */
    let markSig = '', markPlan = null;
    /* Names at the line ends wait for the first draw to finish. While a line is still being drawn its name rides the
       line's tip, where the names cannot be kept apart; once the lines are whole the names appear in their places. */
    let namesOn = false;
    const planMarks = (isBar, t) => {
      const list = (o.marks || []).filter((m) => m.d >= o.x[0] && m.d <= o.x[o.x.length - 1])
        .map((m) => ({ label: m.label, d: m.d, at: isBar ? o.x.reduce((best, d) => (d <= m.d ? d : best), o.x[0]) : ts(m.d), t: ts(m.d), row: 0, align: 'center' }))
        .sort((a, b) => a.t - b.t);
      if (!list.length) return { list, rows: 0, sig: '' };
      const W = box.clientWidth || 640, left = 44, right = o.endLabels ? (o.compact ? 54 : 74) : 16;
      const x0 = ts(o.x[0]), x1 = ts(o.x[o.x.length - 1]);
      const where = (m) => {
        let px = NaN;
        if (ec) { try { px = ec.convertToPixel({ xAxisIndex: 0 }, m.at); } catch (e) { px = NaN; } }
        return Number.isFinite(px) ? px : left + ((m.t - x0) / Math.max(1, x1 - x0)) * (W - left - right);
      };
      /* Only lines inside the plot count: one just off its edge in a zoomed chart is not drawn */
      let lo = 0, hi = W;
      if (ec) { try { const r = ec.getModel().getComponent('grid', 0).coordinateSystem.getRect(); lo = r.x - 1; hi = r.x + r.width + 1; } catch (e) { lo = 0; hi = W; } }
      const shown = list.map((m) => ({ m, cx: where(m), label: m.label })).filter((k) => k.cx >= lo && k.cx <= hi).sort((a, b) => a.cx - b.cx);
      markRows(shown, W, t.font).forEach(({ row, align }, i) => Object.assign(shown[i].m, { row, align }));
      /* In a shared picture the event lines stay but their names do not: shared/share.js sets them over the plot, in a
         strip of room kept for them. Numbers need the taller strip: where the page would number them, or where the
         picture has had to (class ev-num, set by share.js) */
      if (box.closest && box.closest('.shc')) {
        const picNum = list.some((m) => m.row > 0) || !!box.closest('.shc.ev-num');
        return { list, rows: 0, sig: picNum ? 'pic-num' : 'pic', pic: true, picNum };
      }
      if (list.some((m) => m.row > 0)) return { list, rows: 0, sig: 'num', num: true };
      return { list, rows: 0, sig: list.map((m) => m.align[0]).join('') };
    };

    /* What a screen reader, or an agent reading the page, is told about the chart: its form, how many points it holds,
       and each series' first, newest and highest value with their dates, in the chart's own number and date formats.
       The library's own description prints dates as milliseconds and calls an area or bar chart a line chart. */
    const describe = () => {
      const day = o.tipDate || fmt.date;
      const form = o.type === 'stack' ? 'Stacked bar chart' : o.type === 'bar' ? 'Bar chart'
        : o.type === 'area' || o.series.some((s) => s.area) ? 'Area chart' : 'Line chart';
      const parts = o.series.map((s) => {
        const f = s.fmt || o.tipFmt || o.yFmt || compact;
        const ix = []; s.values.forEach((v, i) => { if (v != null && !isNaN(v)) ix.push(i); });
        if (!ix.length) return `${s.name}: no values`;
        const a = ix[0], b = ix[ix.length - 1], hi = ix.reduce((m, i) => (s.values[i] > s.values[m] ? i : m), a);
        return `${s.name}: first ${f(s.values[a])} (${day(o.x[a])}), newest ${f(s.values[b])} (${day(o.x[b])}), highest ${f(s.values[hi])} (${day(o.x[hi])})`;
      });
      const marks = (o.marks || []).filter((m) => m && m.label && m.d >= o.x[0] && m.d <= o.x[o.x.length - 1])
        .map((m) => `${String(m.label).replace(/\s+/g, ' ')} on ${fmt.date(m.d)}`);
      const soFar = o.open && o.through ? ` The last point is the period so far, to ${fmt.date(o.through)}.` : '';
      const soft = o.softDays && o.settled && o.x[o.x.length - 1] > o.settled ? ` Figures after ${fmt.date(o.settled)} can still be revised.` : '';
      return `${form}, ${o.x.length} points, ${day(o.x[0])} to ${day(o.x[o.x.length - 1])}. ${parts.join('. ')}.${marks.length ? ` Marked: ${marks.join('; ')}.` : ''}${soFar}${soft}`;
    };

    const build = () => {
      const t = theme(host);
      const isBar = o.type === 'bar' || o.type === 'stack';
      const fmtY = o.yFmt || compact;
      const span = (ts(o.x[o.x.length - 1]) - ts(o.x[0])) / 864e5;
      /* ECharts tags each time tick with the unit it falls on and how many finer levels of tick share the axis,
         so every label names the finest step in view: years at full span, then months, then days as you zoom in */
      const timeLabel = (v, _, x) => {
        const tm = x && x.time;
        const u = tm ? UNITS.indexOf(tm.lowerTimeUnit) : -1;
        return dateFmt[tm ? (u < 0 ? 2 : Math.min(2, u + (tm.level || 0))) : tierOf(span)](new Date(v));
      };
      bars = isBar ? barLabels(0, o.x.length - 1) : null;
      /* Zooming stops at eight points, so a weekly chart never shows hours */
      const minZoom = { minValueSpan: isBar ? Math.min(7, o.x.length - 1) : Math.min(8, o.x.length - 1) * ((ts(o.x[o.x.length - 1]) - ts(o.x[0])) / Math.max(1, o.x.length - 1)) };
      box.style.height = (o.height || 300) + 'px';
      const colours = o.series.map((s) => resolve(host, s.color));
      const lastIdx = o.series.map((s) => { let i = s.values.length - 1; while (i > 0 && s.values[i] == null) i--; return i; });
      const plan = planMarks(isBar, t);
      markSig = plan.sig; markPlan = plan;
      const markLine = plan.list.length ? {
        silent: true, symbol: 'none', animation: false,
        lineStyle: { color: t.mark, width: 1, type: 'solid' },
        label: { position: 'end', color: t.strong, fontSize: 12, fontFamily: t.font, formatter: (p) => p.name, backgroundColor: t.surface, padding: [2, 5], borderRadius: 4 },
        data: plan.list.map((m) => ({ name: m.label, xAxis: m.at, label: plan.pic || plan.num ? { show: false } : { distance: 5 + MARK_ROW * m.row, ...(m.align === 'center' ? {} : { align: m.align }) } })),
      } : undefined;

      /* Bars get gradient columns, with the latest one brightest; lines get a soft glow and a fading area */
      const barCount = o.x.length;
      /* Days after the settled day, in a view by day: their figures can still be revised, so they are drawn apart */
      const softN = o.softDays && o.settled ? o.x.filter((d) => d > o.settled).length : 0, softK = softN < barCount ? softN : 0;
      const radius = barCount > 70 ? 1.5 : barCount > 30 ? 3 : 4;
      const series = o.series.map((s, si) => {
        const c = colours[si];
        /* A bar chart can carry a series as a line on its own axis at the right, for a measure in another unit
           (a rate or an average beside a count). It sits on the bars' categories, so its points line up with them. */
        if (isBar && s.axis === 'right') {
          return {
            type: 'line', name: s.name, yAxisIndex: 1, data: s.values.map((v) => (v == null ? null : v)), smooth: 0.22, connectNulls: false, z: 6,
            showSymbol: barCount <= 40, symbol: 'circle', symbolSize: 6,
            lineStyle: { width: 2.25, color: c, cap: 'round', join: 'round', shadowColor: rgba(c, 0.38), shadowBlur: 9, shadowOffsetY: 3 },
            itemStyle: { color: c, borderColor: t.surface, borderWidth: 1.5 }, emphasis: { disabled: true },
          };
        }
        if (isBar) {
          const top = o.type === 'bar' || si === o.series.length - 1;
          return {
            type: 'bar', name: s.name, stack: o.type === 'stack' ? 's' : undefined, barMaxWidth: 26, barCategoryGap: barCount > 70 ? '12%' : '24%',
            /* A period still in progress is a lighter bar, so a short week or month is not read as a fall */
            data: s.values.map((v, i) => ({ value: v, itemStyle: (s.open && i === barCount - 1) || i >= barCount - softK ? { opacity: 0.4 } : o.type === 'bar' && i < barCount - 1 ? { opacity: 0.82 } : undefined })),
            itemStyle: { color: gradient(c, rgba(c, 0.58)), borderRadius: top ? [radius, radius, 0, 0] : 0 },
            emphasis: { focus: 'none', itemStyle: { opacity: 1, shadowBlur: 12, shadowColor: rgba(c, 0.4) } },
            markLine: si === 0 ? markLine : undefined,
          };
        }
        const hasArea = s.area || o.type === 'area';
        const pts = o.x.map((d, i) => [ts(d), s.values[i] == null || (o.log && s.values[i] <= 0) ? null : s.values[i]]);
        /* A total for a period still in progress, or days whose figures can still be revised: the line stops at the
           last firm point, and a dashed stretch leads on to a hollow dot */
        const n = pts.length, tail = softK || (s.open ? 1 : 0);
        const soFar = tail > 0 && n > tail && pts.slice(n - tail - 1).every((p) => p[1] != null);
        const stretch = soFar ? pts.slice(n - tail).map((p, j) => [{ coord: pts[n - tail - 1 + j], symbol: 'none', lineStyle: { color: c, width: 2, type: [4, 4] }, label: { show: false } }, { coord: p, symbol: 'none' }]) : [];
        const lines = si === 0 && markLine ? { ...markLine, data: [...markLine.data, ...stretch] } : stretch.length ? { silent: true, symbol: 'none', animation: false, data: stretch } : undefined;
        return {
          type: 'line', name: s.name, data: soFar ? [...pts.slice(0, n - tail), ...pts.slice(n - tail).flatMap((p, j) => [[(pts[n - tail - 1 + j][0] + p[0]) / 2, null], p])] : pts,
          smooth: o.step ? false : 0.22, step: o.step ? 'end' : false, showSymbol: false, symbol: 'circle', symbolSize: 9, connectNulls: false, z: 3 + si,
          lineStyle: { width: s.width || 2.25, color: c, cap: 'round', join: 'round', shadowColor: rgba(c, 0.38), shadowBlur: 9, shadowOffsetY: 3, type: s.dash ? 'dashed' : 'solid' },
          itemStyle: { color: c, borderColor: t.surface, borderWidth: 2 },
          areaStyle: hasArea ? { color: gradient(rgba(c, o.areaOpacity || 0.3), rgba(c, 0.01)) } : undefined,
          emphasis: { disabled: true },
          /* A name sits at the end of its line. Lines that end close together would print their names on top of each
             other, so the names move apart, up and down, with air between them (the line height), and each wears a tint of
             its line's colour, which still says whose it is once it has moved. */
          endLabel: { show: !!o.endLabels && namesOn, formatter: () => (s.label != null ? s.label : s.name), color: tint(c, t.strong), fontSize: 12, lineHeight: 17, fontWeight: 600, fontFamily: t.font, distance: 9 },
          labelLayout: o.endLabels ? { moveOverlap: 'shiftY' } : undefined,
          markPoint: { silent: true, symbol: 'circle', symbolSize: 9, itemStyle: soFar ? { color: t.surface, borderColor: c, borderWidth: 2 } : { color: c, borderColor: t.surface, borderWidth: 2 }, label: { show: false }, animation: false, data: [{ coord: [ts(o.x[lastIdx[si]]), s.values[lastIdx[si]]] }] },
          markLine: lines,
        };
      });

      return {
        ...baseOption(t),
        grid: { left: 4, right: o.endLabels ? (o.compact ? 54 : 74) : 16, top: plan.list.length ? (plan.pic ? PIC_STRIP[plan.picNum ? 'num' : 'name'] : plan.num ? 38 : 26 + MARK_ROW * plan.rows) : 10, bottom: o.zoom && !(box.closest && box.closest('.shc')) ? 46 : 2, containLabel: true },
        tooltip: {
          ...tooltipBase(t), trigger: 'axis',
          axisPointer: isBar ? { type: 'shadow', shadowStyle: { color: rgba(t.strong, 0.06) } } : { type: 'line', lineStyle: { color: t.mark, width: 1, type: [3, 3] } },
          formatter: (ps) => {
            const list = Array.isArray(ps) ? ps : [ps];
            const raw = isBar ? list[0].axisValue : new Date(list[0].value[0]).toISOString().slice(0, 10);
            const value = (p) => (isBar ? (p.value && p.value.value !== undefined ? p.value.value : p.value) : p.value[1]);
            const rows = list.filter((p) => value(p) != null).map((p) => {
              const s = o.series[p.seriesIndex];
              return `<div class="lcc-tip-row"><i style="background:${colours[p.seriesIndex]}"></i><span>${s.name}</span><b>${(s.fmt || o.tipFmt || fmtY)(value(p))}</b></div>`;
            }).join('');
            const total = o.type === 'stack' ? `<div class="lcc-tip-row lcc-tip-total"><span>Total</span><b>${(o.tipFmt || fmtY)(d3.sum(list, value))}</b></div>` : '';
            const soFar = o.open && o.through && raw === o.x[o.x.length - 1] ? `, to ${new Date(o.through + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}` : '';
            const soft = softK && raw > o.settled ? ', can still be revised' : '';
            return `<div class="lcc-tip-head">${(o.tipDate || fmt.date)(raw)}${soFar}${soft}</div>${rows}${total}`;
          },
        },
        xAxis: isBar
          ? { type: 'category', data: o.x, axisLine: { lineStyle: { color: t.grid } }, axisTick: { show: false }, axisLabel: { ...axisText(t), ...barAxisLabel(bars), hideOverlap: true } }
          : { type: 'time', boundaryGap: false, axisLine: { lineStyle: { color: t.grid } }, axisTick: { show: false }, splitLine: { show: false }, splitNumber: o.compact ? 3 : 6, axisLabel: { ...axisText(t), formatter: timeLabel, hideOverlap: true } },
        yAxis: (() => {
          const left = {
            type: o.log ? 'log' : 'value', logBase: 10, min: o.yDomain ? o.yDomain[0] : o.floor, max: o.yDomain ? o.yDomain[1] : undefined, interval: o.yStep, splitNumber: o.compact ? 3 : 4,
            axisLine: { show: false }, axisTick: { show: false }, splitLine: { lineStyle: { color: t.grid, width: 1 } }, axisLabel: { ...axisText(t), formatter: (v) => fmtY(v), hideOverlap: true },
          };
          /* hideOverlap: a plot left short (a long finding in a shared picture) drops the labels that would touch */
          const second = isBar && o.series.find((s) => s.axis === 'right');
          if (!second) return left;
          /* The second axis has no grid lines of its own, and starts at zero as the bars do */
          return [left, { type: 'value', position: 'right', min: 0, splitNumber: o.compact ? 3 : 4, axisLine: { show: false }, axisTick: { show: false }, splitLine: { show: false }, axisLabel: { ...axisText(t), formatter: (v) => (second.yFmt || second.fmt || fmtY)(v), hideOverlap: true } }];
        })(),
        dataZoom: o.zoom ? [
          /* Zoom takes the wheel only with Ctrl held, which is also how a trackpad pinch arrives. Under a finger a drag
             moves the chart without stopping the page, so a swipe that starts on the plot still scrolls. */
          { type: 'inside', zoomOnMouseWheel: 'ctrl', moveOnMouseWheel: false, moveOnMouseMove: true, preventDefaultMouseMove: !COARSE, ...minZoom },
          { type: 'slider', show: !(box.closest && box.closest('.shc')), ...minZoom, height: 24, bottom: 4, borderColor: 'transparent', backgroundColor: rgba(t.strong, 0.04), fillerColor: rgba(colours[0], 0.14), handleStyle: { color: t.surface, borderColor: t.mark }, moveHandleSize: 0, showDetail: false, dataBackground: { lineStyle: { color: rgba(colours[0], 0.5), width: 1 }, areaStyle: { color: rgba(colours[0], 0.14) } }, selectedDataBackground: { lineStyle: { color: colours[0], width: 1 }, areaStyle: { color: rgba(colours[0], 0.3) } }, labelFormatter: '' },
        ] : [],
        aria: { enabled: true, label: { description: o.alt || (() => { try { return describe(); } catch (e) { return undefined; } })() } },
        series,
      };
    };

    const paintLegend = () => {
      legend.innerHTML = o.series.length > 1 && !o.noLegend ? o.series.map((s) => `<span class="lcc-key"><i style="background:${resolve(host, s.color)}"></i>${s.name}</span>`).join('') : '';
      legend.hidden = !legend.innerHTML;
    };
    /* The marks numbered over the plot that are in view, each with its number and name */
    const paintKey = (shown) => {
      evKeys.innerHTML = shown.map((m) => `<span class="lcc-ev" data-n="${m.n}"><b>${m.n}</b>${escHtml(m.label)}</span>`).join('');
      evKeys.hidden = !shown.length;
    };
    /* A number pointed at, or its name in the key, shows the mark's day and name in a tip under the number. On a phone a
       tap shows it; a tap elsewhere or a scroll puts it away. */
    let evTip = null, badgeAt = new Map();
    const hideEv = () => { if (evTip) evTip.hidden = true; };
    const showEv = (b) => {
      if (!b) return hideEv();
      if (!evTip) { evTip = document.createElement('div'); evTip.className = 'lcc-evtip'; evTip.setAttribute('role', 'tooltip'); box.append(evTip); }
      evTip.innerHTML = `<div class="lcc-evtip-day">${fmt.date(b.m.d)}</div><div class="lcc-evtip-row"><b>${b.m.n}</b><span>${escHtml(b.m.label)}</span></div>`;
      evTip.hidden = false;
      const w = evTip.offsetWidth;
      evTip.style.left = Math.round(Math.min(Math.max(b.cx - w / 2, 2), Math.max(2, box.clientWidth - w - 2))) + 'px';
      evTip.style.top = Math.round(b.cy + 14) + 'px';
      addEventListener('scroll', hideEv, { passive: true, once: true });
    };
    evKeys.addEventListener('mouseover', (e) => { const s = e.target.closest && e.target.closest('.lcc-ev'); showEv(s && badgeAt.get(+s.dataset.n)); });
    evKeys.addEventListener('mouseleave', hideEv);
    /* Numbered marks: each number in a row of its own above the plot, joined by a fine line to the top of its line.
       Numbers that would touch move apart, kept in order, and their joins slant to their lines. They are drawn on the
       chart's own canvas, in a group of their own that is emptied and filled again whenever the marks move (a zoom, a
       resize, a new time step, a new theme), so nothing of an earlier drawing is carried into the next. Only the marks in
       view are numbered on the plot and named in the key. */
    let evGroup = null, keyed = '';
    const paintBadges = () => {
      if (!ec || ec.isDisposed()) return;
      const shown = [], kids = [], G = echarts.graphic;
      hideEv(); badgeAt = new Map();
      if (markPlan && markPlan.num) {
        const t = theme(host);
        let rect = null;
        try { rect = ec.getModel().getComponent('grid', 0).coordinateSystem.getRect(); } catch (e) { rect = null; }
        if (rect) {
          const vis = [];
          markPlan.list.forEach((m, i) => {
            let x = NaN;
            try { x = ec.convertToPixel({ xAxisIndex: 0 }, m.at); } catch (e) { x = NaN; }
            if (Number.isFinite(x) && x >= rect.x - 1 && x <= rect.x + rect.width + 1) vis.push({ n: i + 1, x, label: m.label, d: m.d });
          });
          const B = 16, top = Math.max(0, rect.y - 34);
          let lefts = vis.length ? spread(vis.map((m) => m.x), vis.map(() => B), 4, Math.max(0, rect.x - 6), Math.min(box.clientWidth - 2, rect.x + rect.width + 8)) : null;
          /* More numbers than the width can hold apart: each stands over its own line, touching its neighbours */
          if (!lefts && vis.length) lefts = vis.map((m) => Math.min(Math.max(m.x - B / 2, 0), box.clientWidth - B));
          if (lefts) vis.forEach((m, i) => {
            const cx = lefts[i] + B / 2, cy = top + B / 2, at = { m, cx, cy };
            badgeAt.set(m.n, at);
            /* what the pointer finds: a ring a little wider than the number, drawn clear */
            const hit = new G.Circle({ z: 43, cursor: 'default', shape: { cx, cy, r: 11 }, style: { fill: 'rgba(0,0,0,0)' } });
            hit.on('mouseover', () => showEv(at)); hit.on('mouseout', hideEv); hit.on('click', () => showEv(at));
            kids.push(
              new G.Polyline({ z: 40, silent: true, shape: { points: [[cx, top + B + 1], [m.x, rect.y]] }, style: { stroke: t.mark, lineWidth: 1, fill: null } }),
              new G.Circle({ z: 41, silent: true, shape: { cx, cy, r: B / 2 - 0.5 }, style: { fill: t.surface, stroke: t.mark, lineWidth: 1 } }),
              new G.Text({ z: 42, silent: true, x: cx, y: cy, style: { text: String(m.n), fill: t.strong, font: `700 10px ${t.font}`, align: 'center', verticalAlign: 'middle' } }),
              hit);
            shown.push(m);
          });
        }
      }
      if (kids.length || evGroup) {
        const zr = ec.getZr();
        if (!evGroup) evGroup = new G.Group();
        if (!evGroup.__zr) zr.add(evGroup);
        evGroup.removeAll();
        kids.forEach((k) => evGroup.add(k));
      }
      const sig = shown.map((m) => m.n).join(',');
      if (sig !== keyed) { keyed = sig; paintKey(shown); }
    };
    /* Tokens only resolve once the host is in the page, so the legend paints again on the next frame */
    paintLegend();
    requestAnimationFrame(paintLegend);
    box.style.height = (o.height || 300) + 'px';
    /* A zoomable chart leaves a plain wheel to the page. ECharts stops every wheel event inside the plot before it asks
       whether the zoom wants it, so without Ctrl a scroll over the plot moved neither the page nor the chart. This
       listener sits on the chart's box and hears the wheel first: with no Ctrl it keeps the event from ECharts, and
       the page scrolls as it does anywhere else. */
    box.addEventListener('wheel', (e) => { if (!e.ctrlKey) e.stopPropagation(); }, { capture: true, passive: true });
    let untrack = null;
    const mount = () => {
      paintLegend();
      ec = echarts.init(box, null, { renderer: 'canvas' });
      untrack = trackTip(box, ec);
      if (o.group) { ec.group = o.group; echarts.connect(o.group); }
      ec.setOption(build());
      replan();
      ec.on('datazoom', () => { replan(); syncBars(); });
      const showNames = () => {
        ec.off('finished', showNames);
        namesOn = true; box.dataset.drawn = '1';
        if (o.endLabels && o.type !== 'bar' && o.type !== 'stack') ec.setOption({ series: o.series.map(() => ({ endLabel: { show: true } })) });
      };
      ec.on('finished', showNames);
      /* Drawn without animation (reduced motion), the chart finishes inside its first setOption, before it listens */
      if (ec.getZr().animation.isFinished()) showNames();
    };
    /* The names of the marks are placed again whenever the marks have moved: after the first draw, a zoom or a resize */
    const replan = () => {
      if (!ec || !(o.marks || []).length) { if (keyed || evGroup) { markPlan = null; paintBadges(); } return; }
      if (planMarks(o.type === 'bar' || o.type === 'stack', theme(host)).sig !== markSig) ec.setOption(build(), { replaceMerge: ['series'] });
      paintBadges();
    };
    /* shared/share.js asks for a new plan when a picture numbers marks the page would have named */
    box.lccReplan = replan;
    const cancel = whenDrawable(host, mount);
    const ro = new ResizeObserver(() => { if (ec) { ec.resize(); replan(); syncBars(); } });
    ro.observe(box);
    return {
      update(next) { o = { ...o, ...next }; paintLegend(); if (ec) { ec.setOption(build(), { replaceMerge: ['series', 'dataZoom'] }); ec.resize(); replan(); syncBars(); } },
      redraw() { paintLegend(); if (ec) { ec.setOption(build(), true); replan(); } },
      destroy() { cancel(); ro.disconnect(); if (untrack) untrack(); if (ec) ec.dispose(); host.innerHTML = ''; },
    };
  }

  /* Plain-SVG micro charts for tiles and tables */
  let uid = 0;
  function spark(host, values, { color = '--chart-1', height = 34, area = true, stroke = 1.75 } = {}) {
    const w = host.clientWidth || 120;
    const clean = values.filter((v) => v != null);
    const x = d3.scaleLinear().domain([0, clean.length - 1]).range([1, w - 6]);
    const y = d3.scaleLinear().domain(d3.extent(clean)).nice().range([height - 3, 6]);
    const c = resolve(host, color);
    const id = 'lcc-g' + uid++;
    const line = d3.line().x((_, i) => x(i)).y((v) => y(v)).curve(d3.curveMonotoneX);
    const a = d3.area().x((_, i) => x(i)).y0(height).y1((v) => y(v)).curve(d3.curveMonotoneX);
    host.innerHTML = `<svg viewBox="0 0 ${w} ${height}" width="100%" height="${height}" aria-hidden="true" style="display:block">
      <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".32"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>
      ${area ? `<path d="${a(clean)}" fill="url(#${id})"/>` : ''}
      <path d="${line(clean)}" fill="none" stroke="${c}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${x(clean.length - 1)}" cy="${y(clean[clean.length - 1])}" r="3.2" fill="${c}"/></svg>`;
  }
  function miniBars(host, values, { color = '--chart-1', height = 58, count = 28 } = {}) {
    const w = host.clientWidth || 200;
    const vals = values.filter((v) => v != null).slice(-count);
    const c = resolve(host, color);
    const id = 'lcc-g' + uid++;
    const max = d3.max(vals) || 1, step = w / vals.length, bw = Math.max(1.5, step * 0.68);
    host.innerHTML = `<svg viewBox="0 0 ${w} ${height}" width="100%" height="${height}" aria-hidden="true" style="display:block"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".35"/></linearGradient></defs>
      ${vals.map((v, i) => { const h = Math.max(1, (v / max) * (height - 4)); return `<rect x="${(i * step).toFixed(1)}" y="${(height - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(2, bw / 2)}" fill="url(#${id})" opacity="${i === vals.length - 1 ? 1 : 0.72}"/>`; }).join('')}</svg>`;
  }
  /* Progress ring for one share */
  const ring = (value, { size = 52, width = 6, color = 'var(--accent, #00ec97)', track = 'rgba(255,255,255,.14)' } = {}) => {
    const r = (size - width) / 2, c = 2 * Math.PI * r;
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true" style="display:block;transform:rotate(-90deg)"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${track}" stroke-width="${width}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-dasharray="${(Math.min(1, value) * c).toFixed(1)} ${c.toFixed(1)}"/></svg>`;
  };

  /* Ranked bars with the value at the tip */
  function hbars(host, items, { color = '--chart-1', fmtV = compact, labelWidth = 150, emphasis = null, mute = '--chart-mute' } = {}) {
    const max = d3.max(items, (d) => d.value) || 1;
    const c = resolve(host, color), m = resolve(host, mute);
    host.classList.add('lcc-rank');
    host.innerHTML = items.map((d) => {
      const on = emphasis == null || d.label === emphasis;
      return `<div class="lcc-rbar" style="grid-template-columns:minmax(0,${labelWidth}px) 1fr"><span class="lcc-rl${on && emphasis ? ' on' : ''}">${d.label}</span><span class="lcc-rt"><i style="width:${Math.max(0.8, (d.value / max) * 84)}%;background:${d.color ? `linear-gradient(90deg,${rgba(d.color, 0.55)},${d.color})` : on ? `linear-gradient(90deg,${rgba(c, 0.55)},${c})` : m}"></i><b>${fmtV(d.value)}</b></span></div>`;
    }).join('');
  }

  /* Shared lookups for the data */
  const weeklyOf = (key, from) => {
    const w = LC.weekly; const start = from ? w.d.findIndex((d) => d >= from) : 0;
    return { x: w.d.slice(start), v: w[key].slice(start) };
  };
  const priceAt = (() => { const m = new Map(LC.weekly.d.map((d, i) => [d, LC.weekly.price[i]])); return (d) => m.get(d); })();
  const issuanceValue = () => LC.weekly.d.map((d, i) => (LC.weekly.minted[i] != null && LC.weekly.price[i] != null ? LC.weekly.minted[i] * LC.weekly.price[i] : null));
  const rangeFrom = (range) => {
    const end = new Date(LC.asOf + 'T00:00:00Z');
    const back = { '30D': 30, '90D': 90, '6M': 182, '1Y': 365, '2Y': 730 }[range];
    if (!back) return null;
    return new Date(end - back * 864e5).toISOString().slice(0, 10);
  };

  /* Bar linking the prototypes for review */
  function reviewBar(current) {
    const names = { D: 'Hub', A: 'Terminal' };
    const bar = document.createElement('nav');
    bar.className = 'review-bar'; bar.setAttribute('aria-label', 'Switch prototype');
    bar.innerHTML = `<a href="index.html" class="rb-home">Proposal</a>` + Object.keys(names).map((k) => `<a href="design-${k.toLowerCase()}.html"${k === current ? ' aria-current="page"' : ''}>${names[k]}</a>`).join('');
    document.body.append(bar);
    const style = document.createElement('style');
    style.textContent = `.review-bar{position:fixed;z-index:60;right:max(14px,env(safe-area-inset-right,0px));bottom:calc(14px + env(safe-area-inset-bottom,0px));display:flex;gap:2px;padding:3px;background:rgba(20,22,22,.9);border-radius:10px;font:500 12px/1 system-ui,sans-serif;backdrop-filter:blur(8px);box-shadow:0 6px 24px rgba(0,0,0,.28)}
    .review-bar a{color:#d8dbda;text-decoration:none;padding:7px 9px;border-radius:7px}.review-bar a:hover{background:rgba(255,255,255,.12)}.review-bar a:focus-visible{outline:2px solid #00ec97;outline-offset:1px}.review-bar a[aria-current]{background:#00ec97;color:#0c1512}.review-bar .rb-home{border-right:1px solid rgba(255,255,255,.14);border-radius:7px 0 0 7px;margin-right:2px}`;
    document.head.append(style);
  }

  /* Base styles every chart host needs */
  const base = document.createElement('style');
  base.textContent = `.lcc-box,.vz-ec{position:relative;isolation:isolate}.lcc-legend{display:flex;flex-wrap:wrap;gap:4px 14px;margin:0 0 8px;font-size:13px;color:var(--chart-strong)}.lcc-key{display:inline-flex;align-items:center;gap:6px}.lcc-key i{width:10px;height:10px;border-radius:3px;display:block}.lcc-evkeys{display:flex;flex-wrap:wrap;gap:5px 16px;margin:0 0 6px;font-size:13px;line-height:1.3;color:var(--chart-strong)}.lcc-evkeys[hidden]{display:none}.lcc-ev{display:inline-flex;align-items:center;gap:6px}.lcc-evtip{position:absolute;z-index:12;pointer-events:none;padding:8px 11px;border-radius:10px;background:var(--tip-bg);color:var(--tip-ink);box-shadow:0 12px 34px rgba(0,0,0,.28);font-size:12.5px;line-height:1.3;white-space:nowrap}.lcc-evtip[hidden]{display:none}.lcc-evtip-day{font-weight:600;margin-bottom:4px}.lcc-evtip-row{display:flex;align-items:center;gap:7px;opacity:.86}.lcc-evtip-row b{display:inline-grid;place-items:center;width:16px;height:16px;border-radius:50%;box-shadow:0 0 0 1px currentColor inset;font-size:10px;font-weight:700;line-height:1;font-variant-numeric:tabular-nums}.lcc-ev b{flex:none;display:inline-grid;place-items:center;width:16px;height:16px;border-radius:50%;box-shadow:0 0 0 1px var(--chart-mark) inset;background:var(--chart-surface);font-size:10px;font-weight:700;line-height:1;font-variant-numeric:tabular-nums;color:var(--chart-strong)}
  .lcc-tip-head{opacity:.68;margin-bottom:5px;font-size:11.5px}.lcc-tip-row{display:flex;align-items:center;gap:7px;padding:1.5px 0;min-width:150px}.lcc-tip-row i{width:8px;height:8px;border-radius:50%;flex:none}.lcc-tip-row span{flex:1;min-width:0}.lcc-tip-row b{font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}.lcc-tip-total{border-top:1px solid rgba(128,128,128,.3);margin-top:4px;padding-top:5px}
  .lcc-rank{display:grid;gap:3px}.lcc-rbar{display:grid;gap:12px;align-items:center;padding:5px 0}.lcc-rl{font-size:13.5px;overflow-wrap:anywhere;line-height:1.25;color:var(--chart-strong)}.lcc-rl.on{font-weight:650}.lcc-rt{display:flex;align-items:center;gap:9px;min-width:0}.lcc-rt i{display:block;height:14px;border-radius:0 4px 4px 0}.lcc-rt b{font-weight:600;font-size:12.5px;font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--chart-strong)}`;
  document.head.append(base);

  window.LCC = { fmt, model, baseline, timeChart, spread, markRows, spark, miniBars, ring, hbars, weeklyOf, priceAt, issuanceValue, rangeFrom, reviewBar, reduce, whenVisible, whenDrawable, echartsArrived, theme, tooltipBase, trackTip, baseOption, axisText, gradient, rgba, resolve, textWidth };
})();
