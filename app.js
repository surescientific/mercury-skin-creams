/* Mercury in Skin Creams — page logic. Data: window.ZM_DATA (data/data.js), basemap: window.ZM_LAND (data/land.js). */
(function () {
  "use strict";
  const D = window.ZM_DATA;
  const rows = (fields, arr) => arr.map(a => Object.fromEntries(fields.map((f, i) => [f, a[i]])));
  const S = rows(D.samplesFields, D.samples);
  const P = rows(D.prohibitedFields, D.prohibited);
  const tested = S.filter(d => d.status !== "na");
  const over = tested.filter(d => d.status === "over");

  const fmt = d3.format(",");
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const ppm = v => v == null ? "—" : v >= 100 ? fmt(Math.round(v)) : v >= 1 ? d3.format(",.1f")(v) : v >= 0.01 ? d3.format(".2f")(v) : "<0.01";
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = s => (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
  const short = c => ({ "United States of America": "USA", "Congo (Kinshasa)": "DR Congo", "United Arab Emirates": "UAE", "Antigua and Barbuda": "Antigua & Barbuda", "Trinidad and Tobago": "Trinidad & Tobago", "Brunei Darussalam": "Brunei" }[c] || c);
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

  /* ---------- tooltip ---------- */
  const tip = document.getElementById("tip");
  function showTip(ev, html) {
    tip.innerHTML = html; tip.style.opacity = 1;
    const r = tip.getBoundingClientRect();
    let x = ev.clientX + 14, y = ev.clientY + 14;
    if (x + r.width > innerWidth - 8) x = ev.clientX - r.width - 14;
    if (y + r.height > innerHeight - 8) y = ev.clientY - r.height - 14;
    tip.style.left = Math.max(8, x) + "px"; tip.style.top = Math.max(8, y) + "px";
  }
  const hideTip = () => { tip.style.opacity = 0; };
  const sampleTip = d => `<b>${esc(d.brand)}</b>${d.product ? " · " + esc(d.product) : ""}<br><span class="mono">${d.hg != null ? ppm(d.hg) + " ppm" : esc(d.hgRaw || "not detected")}</span><br>Found in ${esc(d.country)} · ${d.year}${d.origin ? "<br>Made in " + esc(d.origin) : ""}`;

  /* ---------- hero stats ---------- */
  const big = over.filter(d => d.hg >= 10000).length;
  const max = d3.max(over, d => d.hg);
  const countries = new Set(S.map(d => d.country)).size;
  document.getElementById("hero-stats").innerHTML = [
    [fmt(tested.length), "", "samples with a test result, 2017–2025"],
    [fmt(over.length), "red", `over the 1 ppm legal limit (${pct(over.length, tested.length)}%)`],
    [fmt(big), "red", "at 10,000 ppm or more, meaning at least 1% of the cream is mercury"],
    [fmt(Math.round(max)), "", "ppm, the highest reading (7.5% mercury)"],
    [fmt(P.length), "", "entries on government prohibited lists"],
  ].map(([n, c, t]) => `<div class="stat"><b class="${c}">${n}</b><span>${t}</span></div>`).join("");

  /* ---------- hero ruler: dot histogram on log scale ---------- */
  function drawRuler() {
    const el = document.getElementById("ruler");
    const W = Math.max(320, el.clientWidth);
    const narrow = W < 600;
    const r = narrow ? 1.8 : 2.6, step = r * 2 + 0.6;
    const pts = [], nd = [];
    tested.forEach(d => { if (d.hg != null && d.hg > 0 && d.status !== "nd") pts.push(d); else nd.push(d); });
    // the "not detected" pile is as tall as the tallest column of the main plot; its width follows
    let ndW = narrow ? 52 : 80, m, x, cols, maxStack, ndCols;
    for (let pass = 0; pass < 2; pass++) {
      m = { l: ndW + 22, r: 28, t: 34, b: 34 };
      x = d3.scaleLog().domain([0.001, 100000]).range([m.l, W - m.r]).clamp(true);
      cols = new Map();
      pts.forEach(d => { const c = Math.round(x(d.hg) / step); if (!cols.has(c)) cols.set(c, []); cols.get(c).push(d); });
      maxStack = 0;
      cols.forEach(v => { v.sort((a, b) => a.hg - b.hg); maxStack = Math.max(maxStack, v.length); });
      ndCols = Math.ceil(nd.length / maxStack);
      ndW = Math.max(narrow ? 52 : 72, ndCols * step);
    }
    const ndStack = Math.ceil(nd.length / ndCols);
    const H = m.t + Math.max(maxStack, ndStack) * step + m.b;
    const base = H - m.b;
    const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("height", H);
    // limit zone
    svg.append("rect").attr("x", x(1)).attr("y", m.t - 10).attr("width", W - m.r - x(1)).attr("height", base - m.t + 10).attr("fill", css("--over-soft")).attr("opacity", 0.55);
    // ticks
    const ticks = [0.01, 0.1, 1, 10, 100, 1000, 10000, 100000];
    const g = svg.append("g");
    ticks.forEach(t => {
      if (narrow && (t === 0.1 || t === 10 || t === 1000)) return;
      g.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", base).attr("y2", base + 5).attr("stroke", css("--muted"));
      g.append("text").attr("x", x(t)).attr("y", base + 19).attr("text-anchor", "middle").attr("font-size", 11).attr("fill", css("--muted")).text(t >= 1 ? d3.format(",")(t) : t);
    });
    g.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", base).attr("y2", base).attr("stroke", css("--line"));
    // limit line
    svg.append("line").attr("x1", x(1)).attr("x2", x(1)).attr("y1", m.t - 14).attr("y2", base).attr("stroke", css("--over")).attr("stroke-width", 2);
    svg.append("text").attr("x", x(1) + 6).attr("y", m.t - 4).attr("font-size", 12).attr("font-weight", 600).attr("fill", css("--over")).text("1 ppm legal limit");
    if (!narrow && x(10000) - x(1) > 320) {
      svg.append("line").attr("x1", x(10000)).attr("x2", x(10000)).attr("y1", m.t - 14).attr("y2", base).attr("stroke", css("--ink-2")).attr("stroke-dasharray", "3 3");
      svg.append("text").attr("x", x(10000) - 6).attr("y", m.t - 4).attr("text-anchor", "end").attr("font-size", 12).attr("fill", css("--ink-2")).text("10,000 ppm = 1% mercury");
    }
    // nd pile
    const ndG = svg.append("g");
    nd.forEach((d, i) => {
      const c = i % ndCols, row = Math.floor(i / ndCols);
      ndG.append("circle").attr("cx", 4 + r + c * step).attr("cy", base - r - row * step).attr("r", r).attr("fill", d.status === "over" ? css("--over") : css("--under"));
    });
    svg.append("text").attr("x", 4).attr("y", base + 19).attr("font-size", 11).attr("fill", css("--muted")).text(narrow ? "None found" : "None detected");
    svg.append("text").attr("x", 4).attr("y", base - ndStack * step - 6).attr("font-size", 11).attr("fill", css("--ink-2")).text(fmt(nd.length) + (narrow ? "" : " below detection"));
    // dots
    const dots = svg.append("g");
    cols.forEach((v, c) => v.forEach((d, i) => {
      dots.append("circle").datum(d).attr("cx", c * step).attr("cy", base - r - i * step).attr("r", r)
        .attr("fill", d.status === "over" ? css("--over") : css("--under"));
    }));
    // hover: nearest dot by voronoi-ish search
    const all = dots.selectAll("circle").nodes().map(n => ({ n, d: d3.select(n).datum(), x: +n.getAttribute("cx"), y: +n.getAttribute("cy") }));
    const ring = svg.append("circle").attr("r", r + 3).attr("fill", "none").attr("stroke", css("--ink")).attr("stroke-width", 1.5).attr("opacity", 0);
    svg.append("rect").attr("x", m.l - 6).attr("y", 0).attr("width", W - m.l).attr("height", base).attr("fill", "transparent")
      .on("mousemove", ev => {
        const [px, py] = d3.pointer(ev);
        let best = null, bd = 400;
        for (const p of all) { const dd = (p.x - px) ** 2 + (p.y - py) ** 2; if (dd < bd) { bd = dd; best = p; } }
        if (best) { ring.attr("cx", best.x).attr("cy", best.y).attr("opacity", 1); showTip(ev, sampleTip(best.d)); }
        else { ring.attr("opacity", 0); hideTip(); }
      })
      .on("mouseleave", () => { ring.attr("opacity", 0); hideTip(); });
    el.replaceChildren(svg.node());
  }

  /* ---------- horizontal bar helper (single value) ---------- */
  function hbar(el, data, { value, label, right, max: mx, color, tipFn, labelW }) {
    const W = Math.max(300, el.clientWidth);
    const rowH = 26, lw = labelW ?? Math.min(150, W * 0.36), rw = 64;
    const H = data.length * rowH + 6;
    const x = d3.scaleLinear().domain([0, mx ?? d3.max(data, value)]).range([0, W - lw - rw - 8]);
    const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("height", H);
    const gr = svg.selectAll("g").data(data).join("g").attr("transform", (d, i) => `translate(0,${i * rowH + 3})`);
    gr.append("text").attr("x", lw - 8).attr("y", rowH / 2).attr("dy", "0.35em").attr("text-anchor", "end").attr("font-size", 12.5).attr("fill", css("--ink")).text(label)
      .each(function () { const t = this; let s = t.textContent; while (t.getComputedTextLength() > lw - 12 && s.length > 4) { s = s.slice(0, -2); t.textContent = s + "…"; } });
    gr.append("rect").attr("x", lw).attr("y", 5).attr("height", rowH - 10).attr("width", W - lw - rw - 8).attr("fill", css("--grid")).attr("rx", 0);
    gr.append("path").attr("d", d => { const w = Math.max(1, x(value(d))), h = rowH - 10, rr = Math.min(4, w); return `M${lw},5h${w - rr}a${rr},${rr} 0 0 1 ${rr},${rr}v${h - 2 * rr}a${rr},${rr} 0 0 1 -${rr},${rr}h-${w - rr}z`; })
      .attr("fill", d => color ? color(d) : css("--over"));
    gr.append("text").attr("x", W - rw + 4).attr("y", rowH / 2).attr("dy", "0.35em").attr("font-size", 12).attr("font-family", css("--font-mono")).attr("fill", css("--ink-2")).text(right);
    gr.append("rect").attr("width", W).attr("height", rowH).attr("fill", "transparent")
      .on("mousemove", (ev, d) => showTip(ev, tipFn(d))).on("mouseleave", hideTip);
    el.replaceChildren(svg.node());
  }

  /* ---------- stacked bar (over vs not) ---------- */
  function stacked(el, data, { label, tipFn }) {
    const W = Math.max(300, el.clientWidth);
    const rowH = 26, lw = Math.min(150, W * 0.34), rw = 56;
    const H = data.length * rowH + 22;
    const x = d3.scaleLinear().domain([0, d3.max(data, d => d.n)]).nice().range([lw, W - rw]);
    const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("height", H);
    x.ticks(4).forEach(t => {
      svg.append("line").attr("x1", x(t)).attr("x2", x(t)).attr("y1", 0).attr("y2", H - 20).attr("stroke", css("--grid"));
      svg.append("text").attr("x", x(t)).attr("y", H - 6).attr("text-anchor", "middle").attr("font-size", 11).attr("fill", css("--muted")).text(t);
    });
    const gr = svg.selectAll("g.r").data(data).join("g").attr("class", "r").attr("transform", (d, i) => `translate(0,${i * rowH})`);
    gr.append("text").attr("x", lw - 8).attr("y", rowH / 2).attr("dy", "0.35em").attr("text-anchor", "end").attr("font-size", 12.5).attr("fill", css("--ink")).text(label);
    gr.append("rect").attr("x", lw).attr("y", 5).attr("height", rowH - 10).attr("width", d => Math.max(0, x(d.over) - lw - (d.n > d.over ? 1 : 0))).attr("fill", css("--over"));
    gr.append("path").attr("d", d => { if (d.n === d.over) return ""; const x0 = x(d.over) + (d.over ? 1 : 0), w = Math.max(1, x(d.n) - x0), h = rowH - 10, rr = Math.min(4, w); return `M${x0},5h${w - rr}a${rr},${rr} 0 0 1 ${rr},${rr}v${h - 2 * rr}a${rr},${rr} 0 0 1 -${rr},${rr}h-${w - rr}z`; }).attr("fill", css("--under"));
    gr.append("text").attr("x", d => x(d.n) + 6).attr("y", rowH / 2).attr("dy", "0.35em").attr("font-size", 12).attr("font-family", css("--font-mono")).attr("fill", css("--ink-2")).text(d => pct(d.over, d.n) + "%");
    gr.append("rect").attr("width", W).attr("height", rowH).attr("fill", "transparent").on("mousemove", (ev, d) => showTip(ev, tipFn(d))).on("mouseleave", hideTip);
    el.replaceChildren(svg.node());
  }

  /* ---------- finding 1: channel + platforms ---------- */
  const byCh = d3.rollup(tested, v => ({ n: v.length, over: v.filter(d => d.status === "over").length }), d => d.channel);
  const on = byCh.get("online"), sh = byCh.get("shop");
  document.getElementById("f1-text").textContent =
    `${pct(on.over, on.n)}% of the ${fmt(on.n)} samples bought online were over the limit, against ${pct(sh.over, sh.n)}% of the ${fmt(sh.n)} bought in shops and markets. Every major marketplace in the data sold high-mercury creams, including Amazon and eBay.`;
  const platName = p => ({ "ebay.com": "eBay (US)", "befr.ebay.be": "eBay (Belgium)", "amazon.com": "Amazon (US)", "amazon.in": "Amazon (India)", "shopee.ph": "Shopee (Philippines)", "shopee.co.th": "Shopee (Thailand)", "lazada.com.ph": "Lazada (Philippines)", "flipkart.com": "Flipkart (India)", "jiji.ug": "Jiji (Uganda)", "bukalapak.com": "Bukalapak (Indonesia)", "daraz.com.bd": "Daraz (Bangladesh)", "jumia.co.ke": "Jumia (Kenya)", "bidorbuy.co.za": "Bidorbuy (S. Africa)", "tokopedia.com": "Tokopedia (Indonesia)", "daraz.pk": "Daraz (Pakistan)", "lazada.co.th": "Lazada (Thailand)" }[p] || p);
  const plat = d3.rollups(tested.filter(d => d.channel === "online" && d.platform), v => ({ n: v.length, over: v.filter(d => d.status === "over").length }), d => d.platform)
    .map(([k, v]) => ({ k, name: platName(k), ...v, p: v.over / v.n })).filter(d => d.n >= 15).sort((a, b) => b.p - a.p);
  const chData = [{ name: "All online", ...on, p: on.over / on.n, head: 1 }, { name: "All shops & markets", ...sh, p: sh.over / sh.n, head: 1 }, ...plat];
  function drawChannel() {
    hbar(document.getElementById("c-channel"), chData, {
      value: d => d.p * 100, max: 100, label: d => d.name, right: d => `${Math.round(d.p * 100)}% · ${d.n}`,
      color: d => d.head ? css("--ink") : css("--over"),
      tipFn: d => `<b>${esc(d.name)}</b><br>${d.over} of ${d.n} samples over 1 ppm (${Math.round(d.p * 100)}%)`
    });
  }

  /* ---------- finding 2: origin ---------- */
  const orig = d3.rollups(tested.filter(d => d.origin), v => ({ n: v.length, over: v.filter(d => d.status === "over").length }), d => d.origin)
    .map(([k, v]) => ({ k, ...v })).sort((a, b) => b.n - a.n).slice(0, 12);
  const oP = orig.find(d => d.k === "Pakistan"), oC = orig.find(d => d.k === "China"), oT = orig.find(d => d.k === "Thailand");
  const top3 = oP.over + oC.over + oT.over;
  document.getElementById("f2-text").textContent =
    `Creams labelled as made in Pakistan, China or Thailand account for ${fmt(top3)} of the ${fmt(over.length)} samples over the limit (${pct(top3, over.length)}%). ${pct(oP.over, oP.n)}% of Pakistan-labelled samples failed. Products labelled as made in India, Côte d'Ivoire, Italy or France almost never did.`;
  function drawOrigin() {
    stacked(document.getElementById("c-origin"), orig, {
      label: d => short(d.k),
      tipFn: d => `<b>Made in ${esc(d.k)}</b><br>${d.over} of ${d.n} over 1 ppm (${pct(d.over, d.n)}%)`
    });
  }
  const flowsEl = document.getElementById("flows");
  ["Pakistan", "China", "Thailand"].forEach(o => {
    const f = d3.rollups(over.filter(d => d.origin === o), v => v.length, d => d.country).sort((a, b) => b[1] - a[1]);
    flowsEl.insertAdjacentHTML("beforeend", `<div class="flow"><h4>Over-limit creams made in ${o} were found in ${f.length} countries</h4><div class="chips">${f.slice(0, 8).map(([c, n]) => `<span class="chip">${esc(short(c))} <b>${n}</b></span>`).join("")}${f.length > 8 ? `<span class="chip">${f.length - 8} more</span>` : ""}</div></div>`);
  });

  /* ---------- finding 3: brands ---------- */
  const bkey = s => norm(s);
  const brands = d3.rollups(tested, v => ({
    name: d3.rollups(v, x => x.length, d => d.brand).sort((a, b) => b[1] - a[1])[0][0],
    n: v.length, over: v.filter(d => d.status === "over").length,
    med: d3.median(v.filter(d => d.status === "over"), d => d.hg),
    countries: new Set(v.filter(d => d.status === "over").map(d => d.country)).size,
    origin: d3.rollups(v.filter(d => d.origin), x => x.length, d => d.origin).sort((a, b) => b[1] - a[1])[0]?.[0] || "not stated"
  }), d => bkey(d.brand)).map(([k, v]) => ({ k, ...v }));
  const topBrands = brands.filter(d => d.over > 0).sort((a, b) => b.over - a.over || b.med - a.med).slice(0, 15);
  const preB = new Set(over.filter(d => d.year < 2020).map(d => bkey(d.brand)));
  const postOver = over.filter(d => d.year >= 2020);
  const postB = new Set(postOver.map(d => bkey(d.brand)));
  const both = [...preB].filter(b => postB.has(b));
  const g0 = topBrands[0];
  document.getElementById("f3-text").textContent =
    `${brands.filter(d => d.over > 0).length} brands had at least one sample over the limit, but a few recur. ${g0.name} alone failed ${g0.over} times in ${g0.countries} countries, with a median of ${fmt(Math.round(g0.med))} ppm. The top 15 brands account for ${pct(d3.sum(topBrands, d => d.over), over.length)}% of all over-limit samples.`;
  function drawBrands() {
    hbar(document.getElementById("c-brands"), topBrands, {
      value: d => d.over, label: d => d.name, right: d => `${d.over} · ${d.med >= 1000 ? d3.format(".2~s")(d.med) : Math.round(d.med)}`,
      tipFn: d => `<b>${esc(d.name)}</b><br>${d.over} of ${d.n} samples over 1 ppm<br>Median <span class="mono">${fmt(Math.round(d.med))}</span> ppm · found in ${d.countries} countries<br>Usually labelled: made in ${esc(d.origin)}`
    });
  }

  /* ---------- finding 4: years ---------- */
  const yrs = d3.range(2017, 2026).map(y => { const v = tested.filter(d => d.year === y); return { y, n: v.length, over: v.filter(d => d.status === "over").length }; });
  document.getElementById("f4-text").textContent =
    `Since the 1 ppm ban took effect in 2020, NGOs have still bought ${fmt(postOver.length)} over-limit creams from ${postB.size} brands. ${both.length} brands failed both before and after the ban, among them Goree, Faiza, Golden Pearl and Chandni. ${fmt(postOver.filter(d => d.channel === "online").length)} of the ${fmt(postOver.length)} were ordered online.`;
  function drawYears() {
    const el = document.getElementById("c-years");
    const W = Math.max(300, el.clientWidth), H = 230, m = { l: 34, r: 8, t: 26, b: 26 };
    const x = d3.scaleBand().domain(yrs.map(d => d.y)).range([m.l, W - m.r]).padding(0.28);
    const y = d3.scaleLinear().domain([0, 180]).range([H - m.b, m.t]);
    const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("height", H);
    y.ticks(4).forEach(t => {
      svg.append("line").attr("x1", m.l).attr("x2", W - m.r).attr("y1", y(t)).attr("y2", y(t)).attr("stroke", css("--grid"));
      svg.append("text").attr("x", m.l - 6).attr("y", y(t)).attr("dy", "0.35em").attr("text-anchor", "end").attr("font-size", 11).attr("fill", css("--muted")).text(t);
    });
    [[2020, "1 ppm ban"], [2025, "Full ban"]].forEach(([yr, t]) => {
      const xx = x(yr) - x.step() * x.padding() / 2 - 1;
      svg.append("line").attr("x1", xx).attr("x2", xx).attr("y1", m.t - 18).attr("y2", H - m.b).attr("stroke", css("--ink-2")).attr("stroke-dasharray", "3 3");
      svg.append("text").attr("x", xx + 4).attr("y", m.t - 8).attr("font-size", 11).attr("fill", css("--ink-2")).text(t);
    });
    yrs.forEach(d => {
      const g = svg.append("g");
      g.append("text").attr("x", x(d.y) + x.bandwidth() / 2).attr("y", H - 8).attr("text-anchor", "middle").attr("font-size", 11).attr("fill", css("--muted")).text(W < 420 ? "’" + String(d.y).slice(2) : d.y);
      if (!d.n) { g.append("text").attr("x", x(d.y) + x.bandwidth() / 2).attr("y", y(0) - 6).attr("text-anchor", "middle").attr("font-size", 10).attr("fill", css("--muted")).text("none"); return; }
      const h = y(0) - y(d.over), w = x.bandwidth(), rr = Math.min(4, h, w / 2);
      g.append("path").attr("d", `M${x(d.y)},${y(0)}v${-(h - rr)}a${rr},${rr} 0 0 1 ${rr},-${rr}h${w - 2 * rr}a${rr},${rr} 0 0 1 ${rr},${rr}v${h - rr}z`).attr("fill", css("--over"));
      g.append("text").attr("x", x(d.y) + w / 2).attr("y", y(d.over) - 5).attr("text-anchor", "middle").attr("font-size", 11).attr("font-family", css("--font-mono")).attr("fill", css("--ink-2")).text(d.over);
      g.append("rect").attr("x", x(d.y) - 2).attr("y", m.t).attr("width", w + 4).attr("height", H - m.b - m.t).attr("fill", "transparent")
        .on("mousemove", ev => showTip(ev, `<b>${d.y}</b><br>${d.over} of ${d.n} samples over 1 ppm (${pct(d.over, d.n)}%)`)).on("mouseleave", hideTip);
    });
    el.replaceChildren(svg.node());
  }

  /* ---------- map ---------- */
  const byCountry = d3.rollups(tested, v => ({ n: v.length, over: v.filter(d => d.status === "over").length, max: d3.max(v, d => d.hg) }), d => d.country)
    .map(([k, v]) => ({ k, ...v, p: v.over / v.n, c: D.coords[k] })).sort((a, b) => b.n - a.n);
  const seq = () => d3.scaleQuantize().domain([0, 1]).range(["--seq-0", "--seq-1", "--seq-2", "--seq-3", "--seq-4"].map(css));
  function drawMap() {
    const el = document.getElementById("c-map");
    const W = Math.max(320, el.clientWidth), H = Math.round(W * 0.5);
    const land = topojson.feature(window.ZM_LAND, window.ZM_LAND.objects.land);
    const proj = d3.geoEqualEarth().fitExtent([[4, 4], [W - 4, H - 4]], { type: "Sphere" });
    // crop Antarctica
    proj.fitExtent([[4, 4], [W - 4, H + H * 0.1]], { type: "Sphere" });
    const path = d3.geoPath(proj);
    const svg = d3.create("svg").attr("viewBox", `0 0 ${W} ${H}`).attr("height", H);
    svg.append("path").datum(land).attr("d", path).attr("fill", css("--under-soft")).attr("stroke", css("--line")).attr("stroke-width", 0.5);
    const rS = d3.scaleSqrt().domain([0, d3.max(byCountry, d => d.n)]).range([0, W < 600 ? 16 : 30]);
    const col = seq();
    svg.append("g").selectAll("circle").data(byCountry).join("circle")
      .attr("cx", d => proj(d.c)[0]).attr("cy", d => proj(d.c)[1]).attr("r", d => Math.max(3, rS(d.n)))
      .attr("fill", d => col(d.p)).attr("stroke", css("--surface")).attr("stroke-width", 1.5).attr("fill-opacity", 0.92)
      .on("mousemove", (ev, d) => showTip(ev, `<b>${esc(d.k)}</b><br>${d.over} of ${d.n} over 1 ppm (${Math.round(d.p * 100)}%)<br>Highest <span class="mono">${ppm(d.max)}</span> ppm`)).on("mouseleave", hideTip);
    if (W >= 600) {
      const lab = ["Philippines", "United States of America", "Kenya", "Belgium", "Nigeria", "Pakistan", "Mexico", "South Africa", "Indonesia"];
      svg.append("g").selectAll("text").data(byCountry.filter(d => lab.includes(d.k))).join("text")
        .attr("x", d => proj(d.c)[0] + (d.k === "Pakistan" ? -rS(d.n) - 4 : rS(d.n) + 4)).attr("text-anchor", d => d.k === "Pakistan" ? "end" : "start").attr("y", d => proj(d.c)[1]).attr("dy", "0.35em").attr("font-size", 11).attr("fill", css("--ink"))
        .attr("paint-order", "stroke").attr("stroke", css("--surface")).attr("stroke-width", 3)
        .text(d => (d.k === "United States of America" ? "USA" : d.k) + " " + Math.round(d.p * 100) + "%");
    }
    el.replaceChildren(svg.node());
  }
  document.querySelector("#country-table tbody").innerHTML = byCountry.map(d =>
    `<tr><td>${esc(short(d.k))}</td><td class="num">${d.n}</td><td class="num">${d.over}</td><td class="num">${Math.round(d.p * 100)}%</td><td class="num">${ppm(d.max)}</td></tr>`).join("");

  /* ---------- Thailand & ASEAN ---------- */
  const thFound = tested.filter(d => d.country === "Thailand"), thOver = thFound.filter(d => d.status === "over");
  const thMade = tested.filter(d => d.origin === "Thailand"), thMadeOver = thMade.filter(d => d.status === "over");
  const asean = ["Brunei Darussalam", "Myanmar", "Malaysia", "Singapore", "Thailand", "Philippines", "Indonesia", "Vietnam", "Cambodia", "Lao People's Democratic Republic"];
  const pmas = P.filter(d => /ASEAN/i.test(d.institution)).length;
  const aseanP = d3.rollups(P.filter(d => asean.includes(d.country)), v => v.length, d => d.country).sort((a, b) => b[1] - a[1]);
  const aseanTested = tested.filter(d => ["Philippines", "Thailand", "Indonesia"].includes(d.country));
  document.getElementById("th-stats").innerHTML = [
    [`${pct(thOver.length, thFound.length)}%`, "red", `of ${thFound.length} creams bought in Thailand were over 1 ppm`],
    [`${pct(thMadeOver.length, thMade.length)}%`, "red", `of ${thMade.length} creams labelled “made in Thailand” were over 1 ppm, wherever they were bought`],
    [ppm(d3.max(thFound, d => d.hg)), "", "ppm, the highest reading in a cream bought in Thailand"],
    [fmt(d3.sum(aseanP, d => d[1])), "", `ASEAN prohibited-list entries, ${pmas} of them via ASEAN PMAS`],
  ].map(([n, c, t]) => `<div class="stat"><b class="${c}">${n}</b><span>${t}</span></div>`).join("");
  document.querySelector("#th-top tbody").innerHTML = thFound.filter(d => d.hg != null).sort((a, b) => b.hg - a.hg).slice(0, 10).map(d =>
    `<tr><td><div class="pname">${esc(d.brand)}</div><div class="psub">${esc(d.product)}</div></td><td>${esc(d.origin || "not stated")}</td><td class="num">${ppm(d.hg)}</td><td class="num">${d.year}</td></tr>`).join("");
  const am = d3.max(aseanP, d => d[1]);
  document.getElementById("asean-bars").innerHTML = aseanP.map(([c, n]) =>
    `<div class="barrow"><span class="lbl">${esc(c === "Brunei Darussalam" ? "Brunei" : c)}</span><span class="track"><span class="fill" style="display:block;width:${n / am * 100}%"></span></span><span class="val">${n}</span></div>`).join("");
  const thB = d3.rollups(thMadeOver, v => v.length, d => d.brand).sort((a, b) => b[1] - a[1]);
  document.getElementById("th-brands").innerHTML = thB.map(([b, n]) => `<span class="chip">${esc(b)} <b>${n}</b></span>`).join("");

  /* ---------- lookup ---------- */
  const listedBrands = new Set(P.map(d => norm(d.brand)).filter(Boolean));
  const records = [
    ...S.map(d => ({ kind: "tested", ...d, key: norm(d.brand + " " + d.product + " " + d.origin) })),
    ...P.map((d, i) => ({ kind: "listed", id: "P" + i, brand: d.brand || "Brand not given", product: d.product, country: d.country, origin: d.manufacturer, institution: d.institution, year: parseInt(d.date) || null, hg: null, link: d.link, status: "listed", key: norm(d.brand + " " + d.product + " " + d.manufacturer) }))
  ];
  const cSel = document.getElementById("f-country");
  [...new Set(records.map(d => d.country))].sort().forEach(c => cSel.insertAdjacentHTML("beforeend", `<option>${esc(c)}</option>`));
  const els = { q: document.getElementById("q"), src: document.getElementById("f-src"), st: document.getElementById("f-status"), c: cSel, sort: document.getElementById("f-sort") };
  let shown = 25, current = [];
  const badge = d => d.kind === "listed" ? `<span class="badge b-list">Prohibited list</span>`
    : d.status === "over" ? `<span class="badge b-over">Over 1 ppm</span>`
    : d.status === "under" ? `<span class="badge b-under">1 ppm or less</span>`
    : d.status === "nd" ? `<span class="badge b-nd">Not detected</span>` : `<span class="badge b-na">No result</span>`;
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return "link"; } };
  function rowHTML(d) {
    const src = d.kind === "listed" ? `${esc(d.institution)}${d.link ? `<br><a href="${esc(d.link)}" target="_blank" rel="noopener">${esc(host(d.link))}</a>` : ""}`
      : `${esc(d.org)}<div class="psub">${d.method === "lab" ? "Lab test" : "XRF screening"}${d.link ? ` · <a href="${esc(d.link)}" target="_blank" rel="noopener">listing</a>` : ""}</div>`;
    return `<tr><td class="c-name"><div class="pname">${esc(d.brand)}</div><div class="psub">${esc(d.product || "")}</div></td>
      <td class="num" data-k="ppm">${d.kind === "listed" ? "—" : d.hg != null ? ppm(d.hg) : esc(d.hgRaw || "—")}</td>
      <td>${badge(d)}</td>
      <td data-k="Found in">${esc(d.country)}</td>
      <td data-k="Made in">${esc(d.origin || "not stated")}</td>
      <td class="num" data-k="Year">${d.year ?? "—"}</td>
      <td class="note" data-k="Source">${src}</td></tr>`;
  }
  function filter() {
    const q = norm(els.q.value), src = els.src.value, st = els.st.value, c = els.c.value;
    const terms = q.split(" ").filter(Boolean);
    current = records.filter(d =>
      (src === "all" || d.kind === src) &&
      (st === "all" || (st === "over" ? d.status === "over" : (d.status === "under" || d.status === "nd"))) &&
      (c === "all" || d.country === c) &&
      terms.every(t => d.key.includes(t)));
    if (st !== "all" && src === "all") current = current.filter(d => d.kind === "tested");
    const s = els.sort.value;
    current.sort(s === "hg" ? (a, b) => (b.hg ?? -1) - (a.hg ?? -1) || (b.year ?? 0) - (a.year ?? 0)
      : s === "year" ? (a, b) => (b.year ?? 0) - (a.year ?? 0) || (b.hg ?? -1) - (a.hg ?? -1)
      : (a, b) => a.brand.localeCompare(b.brand));
    shown = 25; renderTable();
  }
  function renderTable() {
    const tb = document.querySelector("#results tbody");
    const nOver = current.filter(d => d.status === "over").length, nList = current.filter(d => d.kind === "listed").length;
    const q = norm(els.q.value);
    let extra = "";
    if (q && current.length && current.every(d => d.kind === "tested") && listedBrands.has(q)) extra = " This brand also appears on government prohibited lists.";
    document.getElementById("result-count").textContent = current.length
      ? `${fmt(current.length)} records · ${fmt(nOver)} tested over 1 ppm · ${fmt(nList)} on prohibited lists.${extra}`
      : "";
    tb.innerHTML = current.length ? current.slice(0, shown).map(rowHTML).join("")
      : `<tr><td colspan="7" class="empty">No records match. Try part of the brand name, or clear the filters. A product that is not listed here has not been shown to be safe.</td></tr>`;
    const btn = document.getElementById("more");
    btn.hidden = shown >= current.length;
    btn.textContent = `Show ${Math.min(25, current.length - shown)} more of ${fmt(current.length - shown)}`;
  }
  let t;
  els.q.addEventListener("input", () => { clearTimeout(t); t = setTimeout(filter, 120); });
  [els.src, els.st, els.c, els.sort].forEach(e => e.addEventListener("change", filter));
  document.getElementById("more").addEventListener("click", () => { shown += 25; renderTable(); });
  filter();

  document.getElementById("build-note").textContent = `Data snapshot: ${D.samples.length} tested samples, ${D.prohibited.length} list entries · source page updated ${D.sourceUpdated} · analysis built ${D.built}`;

  /* ---------- render & re-render ---------- */
  function drawAll() { drawRuler(); drawChannel(); drawOrigin(); drawBrands(); drawYears(); drawMap(); }
  drawAll();
  let lastW = innerWidth, rt;
  addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (Math.abs(innerWidth - lastW) > 20) { lastW = innerWidth; drawAll(); } }, 150); });
  const mq = matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener?.("change", drawAll);
  new MutationObserver(drawAll).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
})();
