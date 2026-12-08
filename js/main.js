/* =========================================================
   LUME — interações
   Tudo gira em torno de uma ideia: a rolagem é o tempo.
   Conforme a página desce, a água do mar evapora e a
   salinidade (°Bé) sobe até o sal cristalizar.
   ========================================================= */
(() => {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NS = "http://www.w3.org/2000/svg";
  const fmt = (n, d = 1) => n.toFixed(d).replace(".", ",");

  // PRNG determinístico para que o desenho seja sempre o mesmo
  const rng = (seed => () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822507) ^ Math.imul(seed ^ (seed >>> 13), 3266489909)) >>> 0) / 4294967296)(1987);

  // interpola entre paradas [[t, valor]]
  const keyed = (stops, t) => {
    for (let i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) {
        const [t0, v0] = stops[i - 1], [t1, v1] = stops[i];
        return lerp(v0, v1, (t - t0) / (t1 - t0));
      }
    }
    return stops[stops.length - 1][1];
  };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mixColor = (stops, t) => {
    t = clamp(t);
    for (let i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) {
        const [t0, c0] = stops[i - 1], [t1, c1] = stops[i];
        const k = (t - t0) / (t1 - t0), a = hex(c0), b = hex(c1);
        return `rgb(${a.map((v, j) => Math.round(lerp(v, b[j], k))).join(",")})`;
      }
    }
    return stops[stops.length - 1][1];
  };

  // progresso de uma seção alta com filho "sticky": 0 no topo, 1 ao fim
  const stickyProgress = el => {
    const r = el.getBoundingClientRect();
    return clamp(-r.top / (r.height - innerHeight));
  };
  // progresso de uma seção comum medido pelo centro da tela
  const centerProgress = el => {
    const r = el.getBoundingClientRect();
    return clamp((innerHeight / 2 - r.top) / r.height);
  };

  document.documentElement.classList.remove("no-js");

  /* ---------------------------------------------------------
     HERO: ondas, reflexo do sol e o sol nascendo com a rolagem
  --------------------------------------------------------- */
  const hero = $(".hero");
  const sun = $(".hero-sun");
  const glow = $(".hero-glow");
  const waves = $(".hero-waves");
  const glint = $(".hero-glint");

  (function buildSea() {
    // linhas de onda: mais finas e juntas perto do horizonte (perspectiva)
    for (let i = 0; i < 16; i++) {
      const k = i / 15;
      const y = 640 + Math.pow(k, 1.8) * 360 + 6;
      const amp = 1 + k * 5;
      const len = 60 + k * 160;
      let d = "";
      let x = -rng() * 200;
      while (x < 1700) {
        const w = len * (0.5 + rng());
        d += `M${x.toFixed(0)} ${y.toFixed(1)}q${(w / 2).toFixed(0)} ${(-amp).toFixed(1)} ${w.toFixed(0)} 0`;
        x += w + 40 + rng() * 240 * (1 - k * 0.5);
      }
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", d);
      p.setAttribute("stroke-opacity", (0.08 + k * 0.2).toFixed(2));
      p.style.setProperty("--k", k);
      waves.appendChild(p);
    }
    // brilhos do sol na água
    for (let i = 0; i < 26; i++) {
      const k = i / 25;
      const y = 648 + Math.pow(k, 1.6) * 330;
      const w = 6 + k * 60 + rng() * 40;
      const cx = 1080 + (rng() - 0.5) * (40 + k * 180);
      const l = document.createElementNS(NS, "line");
      l.setAttribute("x1", (cx - w / 2).toFixed(0));
      l.setAttribute("x2", (cx + w / 2).toFixed(0));
      l.setAttribute("y1", y.toFixed(0));
      l.setAttribute("y2", y.toFixed(0));
      l.dataset.base = (0.15 + (1 - k) * 0.55).toFixed(2);
      l.dataset.ph = (rng() * 6.28).toFixed(2);
      glint.appendChild(l);
    }
  })();

  const glints = $$("line", glint);
  const wavePaths = $$("path", waves);
  let heroT = 0;
  function animateSea(t) {
    if (heroT > 1.05) return; // fora da tela
    wavePaths.forEach((p, i) => {
      const k = +p.style.getPropertyValue("--k");
      const dx = Math.sin(t / (3200 + i * 300) + i) * (8 + k * 24);
      p.setAttribute("transform", `translate(${dx.toFixed(1)} 0)`);
    });
    glints.forEach(l => {
      const o = +l.dataset.base * (0.55 + 0.45 * Math.sin(t / 700 + +l.dataset.ph));
      l.setAttribute("stroke-opacity", (o * (0.75 + heroT)).toFixed(2));
    });
  }
  function updateHero() {
    const r = hero.getBoundingClientRect();
    heroT = clamp(-r.top / r.height * 1.6);
    // o sol nasce: de meio submerso (y=640) até o alto
    const y = lerp(650, 360, reduceMotion ? 0.5 : heroT);
    sun.setAttribute("cy", y.toFixed(1));
    // em telas estreitas o recorte "slice" corta as laterais: o sol vem para o centro visível
    const cx = innerWidth / innerHeight < 0.9 ? 930 : 1080;
    if (sun.getAttribute("cx") != cx) {
      sun.setAttribute("cx", cx);
      glint.setAttribute("transform", `translate(${cx - 1080} 0)`);
    }
    glow.setAttribute("opacity", (0.6 + heroT * 0.6).toFixed(2));
  }

  /* ---------------------------------------------------------
     I · MARÉ — gráfico do mês de marés
  --------------------------------------------------------- */
  (function buildTide() {
    const svg = $(".tide-svg");
    if (!svg) return;
    const W = 1200, H = 380, top = 40, base = 300;
    const gate = 0.74;
    const h = d => {
      // semidiurna (2 marés/dia) modulada pelo ciclo sizígia–quadratura (14,77 dias)
      const spring = 0.62 + 0.38 * Math.cos((2 * Math.PI * d) / 14.77);
      return 0.5 + 0.5 * spring * Math.sin(2 * Math.PI * d * 1.932);
    };
    const yOf = v => base - v * (base - top);
    let d = "", env = "";
    for (let i = 0; i <= 1800; i++) {
      const day = (i / 1800) * 30;
      d += (i ? "L" : "M") + ((day / 30) * W).toFixed(1) + " " + yOf(h(day)).toFixed(1);
    }
    // envelope das preamares: a linha que o olho segue
    for (let i = 0; i <= 300; i++) {
      const day = (i / 300) * 30;
      const spring = 0.62 + 0.38 * Math.cos((2 * Math.PI * day) / 14.77);
      env += (i ? "L" : "M") + ((day / 30) * W).toFixed(1) + " " + yOf(0.5 + 0.5 * spring).toFixed(1);
    }
    const gy = yOf(gate);
    const days = [1, 5, 10, 15, 20, 25, 30];
    svg.innerHTML = `
      <defs><clipPath id="above"><rect x="0" y="0" width="${W}" height="${gy}"/></clipPath></defs>
      <line class="t-axis" x1="0" x2="${W}" y1="${base + 14}" y2="${base + 14}"/>
      ${days.map(x => `<text class="t-fade" x="${((x - 1) / 29) * W}" y="${base + 40}" text-anchor="${x === 1 ? "start" : x === 30 ? "end" : "middle"}">dia ${x}</text>`).join("")}
      <path class="t-line t-draw" pathLength="1" d="${d}"/>
      <path class="t-env t-draw" pathLength="1" d="${env}"/>
      <path class="t-hi t-draw" pathLength="1" clip-path="url(#above)" d="${env}"/>
      <line class="t-gate t-fade" x1="0" x2="${W}" y1="${gy}" y2="${gy}"/>
      <text class="t-fade" x="${W}" y="${gy - 10}" text-anchor="end">cota da comporta</text>
      <g class="t-fade">
        <circle class="t-moon-new" cx="14" cy="12" r="9"/><text x="32" y="17">lua nova</text>
        <circle class="t-moon-full" cx="${(14.77 / 30) * W}" cy="12" r="9"/><text x="${(14.77 / 30) * W + 18}" y="17">lua cheia</text>
        <circle class="t-moon-new" cx="${(29.5 / 30) * W - 10}" cy="12" r="9"/>
      </g>`;
  })();

  /* ---------------------------------------------------------
     II · EVAPORAÇÃO — mapa aéreo dos tanques
  --------------------------------------------------------- */
  const PAN_COLORS = [
    [0, "#2F6E86"], [0.22, "#4C8E95"], [0.42, "#8DA77B"],
    [0.6, "#C9A27E"], [0.74, "#E09A96"], [0.9, "#EDBDB6"], [1, "#FBF8F2"]
  ];
  const evap = $(".evap");
  const pansSvg = $(".pans");
  const pans = [];
  let flowPath, flowLen = 1;

  (function buildPans() {
    if (!pansSvg) return;
    const S = 1000, M = 40, gap = 14;
    // linhas com alturas e números de tanques variados — como uma salina vista do alto
    // reservatórios largos no começo, cristalizadores pequenos e numerosos no fim
    const rows = [[0.22, 2], [0.15, 3], [0.13, 4], [0.12, 4], [0.11, 5], [0.09, 7], [0.09, 9]];
    const total = rows.reduce((a, r) => a + r[0], 0);
    let y = M;
    const avail = S - 2 * M - gap * (rows.length - 1);
    const centers = [];
    rows.forEach(([hFrac, n], ri) => {
      const h = (hFrac / total) * avail;
      // larguras irregulares
      const ws = Array.from({ length: n }, () => 0.45 + rng() * 1.3);
      const sum = ws.reduce((a, b) => a + b, 0);
      const wAvail = S - 2 * M - gap * (n - 1);
      let x = M;
      const rowPans = ws.map(w => {
        const pw = (w / sum) * wAvail;
        const j = () => (rng() - 0.5) * 12; // vértices tortos, como diques de terra batida
        const pts = [[x + j(), y + j()], [x + pw + j(), y + j()], [x + pw + j(), y + h + j()], [x + j(), y + h + j()]];
        const cx = x + pw / 2, cy = y + h / 2;
        x += pw + gap;
        return { pts, cx, cy, w: pw, h };
      });
      // caminho em serpentina: a água vai e volta, linha a linha
      if (ri % 2) rowPans.reverse();
      rowPans.forEach(p => { pans.push(p); centers.push([p.cx, p.cy]); });
      y += h + gap;
    });

    const N = pans.length;
    let html = `<defs>
      <pattern id="dry" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="9" height="9" fill="#DFD7C8"/><line x1="0" y1="0" x2="0" y2="9" stroke="#D3C8B5" stroke-width="1.2"/>
      </pattern>
      <filter id="rough"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter>
      <mask id="flowMask"><path class="flow-mask" d=""/></mask>
    </defs>
    <rect x="${M - 22}" y="${M - 22}" width="${S - 2 * M + 44}" height="${S - 2 * M + 44}" fill="none" stroke="#0B1E27" stroke-opacity=".25" stroke-dasharray="2 6"/>
    <g filter="url(#rough)">`;
    pans.forEach((p, i) => {
      p.t = i / (N - 1);
      html += `<polygon class="pan" data-i="${i}" points="${p.pts.map(q => q.map(v => v.toFixed(1)).join(",")).join(" ")}" fill="url(#dry)"/>`;
    });
    html += `</g>`;
    // canal de fluxo ligando os centros
    const d = centers.map((c, i) => (i ? "L" : "M") + c[0].toFixed(0) + " " + c[1].toFixed(0)).join("");
    html += `<path class="flow" d="${d}" mask="url(#flowMask)"/>`;
    // rótulos de °Bé em alguns tanques
    const labels = [0, Math.round(N * 0.3), Math.round(N * 0.5), Math.round(N * 0.75), N - 1];
    labels.forEach(i => {
      const p = pans[i];
      const be = keyed([[0, 3.5], [0.25, 8], [0.5, 16], [0.75, 22], [1, 25.7]], p.t);
      html += `<text class="pan-label" data-i="${i}" x="${(p.cx).toFixed(0)}" y="${(p.cy + 5).toFixed(0)}" text-anchor="middle">${fmt(be)}°</text>`;
    });
    // comporta e entrada do mar
    html += `<g fill="none" stroke="#0B1E27" stroke-width="1.4"><path d="M${M - 22} ${pans[0].cy - 18}h-14M${M - 22} ${pans[0].cy + 18}h-14"/></g>
      <text x="${M - 30}" y="${M - 32}" font-family="JetBrains Mono, monospace" font-size="13" fill="#0B1E27" opacity=".7" letter-spacing="1">↘ ENTRADA DO MAR</text>
      <text x="${S - M + 30}" y="${S - M + 46}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="13" fill="#0B1E27" opacity=".7" letter-spacing="1">CRISTALIZADORES ↗</text>`;
    pansSvg.innerHTML = html;
    pans.forEach((p, i) => (p.el = pansSvg.querySelector(`.pan[data-i="${i}"]`)));
    pans.labels = $$(".pan-label", pansSvg);
    flowPath = pansSvg.querySelector(".flow-mask");
    flowPath.setAttribute("d", d);
    flowLen = flowPath.getTotalLength();
    flowPath.style.strokeDasharray = flowLen;
    flowPath.style.strokeDashoffset = flowLen;
  })();

  const evapSteps = $$(".evap-step");
  const evapDots = $$(".evap-dots li");
  const dayOut = $("[data-day-out]");
  let lastStep = -1;
  function updateEvap() {
    if (!evap) return;
    const p = stickyProgress(evap);
    const filled = p * 1.06;
    pans.forEach(pan => {
      const on = filled >= pan.t - 0.001 && p > 0.003;
      const want = on ? mixColor(PAN_COLORS, pan.t) : "url(#dry)";
      if (pan.cur !== want) { pan.el.setAttribute("fill", want); pan.cur = want; }
    });
    pans.labels.forEach(l => {
      const pan = pans[+l.dataset.i];
      l.classList.toggle("is-on", filled >= pan.t && p > 0.003);
    });
    if (flowPath) flowPath.style.strokeDashoffset = flowLen * (1 - clamp(filled));
    dayOut.textContent = String(Math.max(1, Math.round(p * 60))).padStart(2, "0");
    const step = Math.min(evapSteps.length - 1, Math.floor(p * evapSteps.length));
    if (step !== lastStep) {
      evapSteps.forEach((s, i) => { s.classList.toggle("is-on", i === step); s.classList.toggle("is-past", i < step); });
      evapDots.forEach((d, i) => d.classList.toggle("is-on", i === step));
      lastStep = step;
    }
  }

  /* ---------------------------------------------------------
     DENSÍMETRO — salinidade em função da rolagem
  --------------------------------------------------------- */
  const beOut = $$("[data-be-out]");
  const stageOut = $("[data-stage-out]");
  const beSections = $$("[data-be-from]");
  let lastBe = -1;
  function currentBe() {
    let v = 3.5;
    for (const el of beSections) {
      const from = +el.dataset.beFrom, to = +el.dataset.beTo;
      const sticky = el.dataset.beMode === "sticky";
      const r = el.getBoundingClientRect();
      if (r.top > innerHeight / 2) break;
      const p = sticky ? stickyProgress(el) : centerProgress(el);
      v = sticky ? keyed([[0, from], [0.25, 8], [0.5, 16], [0.75, 22], [1, to]], p) : lerp(from, to, p);
    }
    return v;
  }
  function stageName(v) {
    if (v < 4.5) return "água do mar";
    if (v < 13) return "salmoura";
    if (v < 21) return "gesso deposita";
    if (v < 25.6) return "salmoura saturando";
    if (v < 27.5) return "cloreto de sódio cristaliza";
    return "flor de sal";
  }
  function updateGauge() {
    const v = currentBe();
    if (Math.abs(v - lastBe) < 0.01) return;
    lastBe = v;
    const t = fmt(v);
    beOut.forEach(o => (o.textContent = t));
    stageOut.textContent = stageName(v);
    const root = document.documentElement.style;
    root.setProperty("--be", v.toFixed(2));
    // o número "cristaliza": a fonte engorda à medida que a salmoura fica densa
    root.setProperty("--be-w", Math.round(lerp(250, 760, clamp((v - 3.5) / 24.5))));
  }

  /* ---------------------------------------------------------
     TOM DO CABEÇALHO e do densímetro conforme o fundo
  --------------------------------------------------------- */
  const toned = $$("[data-tone]");
  const navLinks = $$(".nav a");
  const top = $(".top");
  const florSec = $("#flor");
  let lastY = scrollY;
  function toneAt(y) {
    for (const el of toned) {
      const r = el.getBoundingClientRect();
      if (r.top <= y && r.bottom > y) return el;
    }
    return null;
  }
  function updateTones() {
    const h = toneAt(30), g = toneAt(innerHeight / 2);
    if (h) document.body.dataset.hdr = h.dataset.tone;
    if (g) document.body.dataset.gauge = g.dataset.tone;
    top.classList.toggle("on-flat", !!h && (h.classList.contains("evap")));
    document.body.classList.toggle("at-top", scrollY < innerHeight * 0.5);
    // depois da cristalização a história da salinidade terminou: o densímetro sai de cena
    document.body.classList.toggle("gauge-done", florSec.getBoundingClientRect().bottom < innerHeight * 0.45);
    // capítulo atual na navegação
    const id = g && g.id;
    navLinks.forEach(a => a.classList.toggle("is-current", a.getAttribute("href") === "#" + id));
    // esconde o cabeçalho ao descer, mostra ao subir (exceto nas seções fixas, onde ele não atrapalha)
    const y = scrollY;
    if (Math.abs(y - lastY) > 6) {
      top.classList.toggle("is-hidden", y > lastY && y > innerHeight && !(g && g.classList.contains("evap")));
      lastY = y;
    }
  }

  /* ---------------------------------------------------------
     IV · COLHEITA — trilha horizontal e o céu amanhecendo
  --------------------------------------------------------- */
  const harvest = $(".harvest");
  const track = $(".harvest-track");
  const hvs = $$(".hv");
  const clock = $("[data-clock]");
  const wide = matchMedia("(min-width: 900px)");
  let horizontal = false;
  const SKY = [[0, "#141B33"], [0.25, "#4B3B5E"], [0.45, "#C88A8C"], [0.65, "#F0C590"], [0.85, "#F6E9D2"], [1, "#F8F5EF"]];
  const SKY2 = [[0, "#2E3352"], [0.25, "#9A6A78"], [0.45, "#EBB49A"], [0.65, "#F7DDB5"], [1, "#FBF8F2"]];
  const minutes = [280, 315, 390, 480, 570]; // 04:40 … 09:30

  function layoutHarvest() {
    horizontal = wide.matches && !reduceMotion;
    harvest.classList.toggle("is-horizontal", horizontal);
    if (horizontal) {
      const dist = track.scrollWidth - innerWidth;
      harvest.style.height = `${innerHeight + dist}px`;
    } else {
      harvest.style.height = "";
      track.style.transform = "";
    }
  }
  function updateHarvest() {
    let p;
    if (horizontal) {
      p = stickyProgress(harvest);
      const dist = track.scrollWidth - innerWidth;
      track.style.transform = `translate3d(${(-p * dist).toFixed(1)}px,0,0)`;
      const idx = Math.min(hvs.length - 1, Math.round(p * (hvs.length - 1)));
      hvs.forEach((h, i) => h.classList.toggle("is-on", i === idx));
    } else {
      const r = harvest.getBoundingClientRect();
      p = clamp((innerHeight * 0.6 - r.top) / r.height);
    }
    const s = harvest.style;
    s.setProperty("--h-sky", mixColor(SKY, p));
    s.setProperty("--h-sky2", mixColor(SKY2, p));
    s.setProperty("--h-ink", p > 0.42 ? "#0B1E27" : "#F3EFE6");
    // o sol sobe até o meio do céu e "estoura" em brilho conforme a manhã esquenta
    s.setProperty("--h-sun-y", lerp(horizontal ? 50 : 95, horizontal ? 30 : 20, clamp((p - 0.15) / 0.85)).toFixed(1));
    s.setProperty("--h-sun-o", (clamp((p - 0.12) * 3) * (1 - 0.55 * clamp((p - 0.7) * 3))).toFixed(2));
    harvest.dataset.tone = p > 0.42 ? "light" : "dark";
    if (clock) {
      const m = keyed(minutes.map((v, i) => [i / (minutes.length - 1), v]), p);
      clock.textContent = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(Math.round(m % 60) - (Math.round(m % 60) % 5)).padStart(2, "0")}`;
    }
  }

  /* ---------------------------------------------------------
     V · SAIS — ilustrações de cristais e réguas
  --------------------------------------------------------- */
  const crystalArt = {
    // cristal "tremonha": pirâmide invertida e oca, vista de cima em perspectiva
    flor() {
      let s = "";
      const cx = 120, cy = 112;
      for (let k = 0; k < 6; k++) {
        const r = 98 * (1 - k * 0.16), dy = k * 7;
        const pts = [[cx, cy - r * 0.58 + dy], [cx + r, cy + dy], [cx, cy + r * 0.58 + dy], [cx - r, cy + dy]];
        s += `<polygon class="${k % 2 ? "c-shade" : "c-face"}" points="${pts.map(p => p.join(",")).join(" ")}"/>`;
      }
      const r = 98, r2 = 98 * (1 - 5 * 0.16), dy = 35;
      s += `<path class="c-line" d="M${cx} ${cy - r * 0.58}L${cx} ${cy - r2 * 0.58 + dy}M${cx + r} ${cy}L${cx + r2} ${cy + dy}M${cx} ${cy + r * 0.58}L${cx} ${cy + r2 * 0.58 + dy}M${cx - r} ${cy}L${cx - r2} ${cy + dy}"/>`;
      s += `<ellipse class="c-pink" cx="${cx}" cy="${cy + 82}" rx="88" ry="10"/>`;
      return s;
    },
    // lascas: lâminas finas sobrepostas com estrias
    lasca() {
      const flakes = [
        [[40, 150], [120, 70], [200, 96], [150, 170]],
        [[70, 120], [150, 40], [208, 70], [130, 150]],
        [[30, 180], [90, 130], [170, 150], [110, 205]]
      ];
      let s = `<ellipse class="c-pink" cx="120" cy="214" rx="90" ry="9"/>`;
      flakes.forEach((f, i) => {
        s += `<polygon class="${i === 1 ? "c-face" : "c-shade"}" points="${f.map(p => p.join(",")).join(" ")}"/>`;
        for (let k = 1; k < 5; k++) {
          const t = k / 5;
          const a = [lerp(f[0][0], f[1][0], t), lerp(f[0][1], f[1][1], t)];
          const b = [lerp(f[3][0], f[2][0], t), lerp(f[3][1], f[2][1], t)];
          s += `<path class="c-line" stroke-opacity=".4" d="M${a.join(" ")}L${b.join(" ")}"/>`;
        }
      });
      return s;
    },
    // grão: cubos isométricos
    grao() {
      const cube = (cx, cy, z) => {
        const a = z * 0.866, b = z / 2;
        return `<polygon class="c-face" points="${cx},${cy - z} ${cx + a},${cy - b} ${cx},${cy} ${cx - a},${cy - b}"/>
          <polygon class="c-shade" points="${cx - a},${cy - b} ${cx},${cy} ${cx},${cy + z} ${cx - a},${cy + b}"/>
          <polygon class="c-dark" points="${cx},${cy} ${cx + a},${cy - b} ${cx + a},${cy + b} ${cx},${cy + z}"/>`;
      };
      return `<ellipse class="c-pink" cx="120" cy="206" rx="92" ry="10"/>` +
        cube(86, 120, 46) + cube(160, 104, 38) + cube(124, 162, 40) + cube(188, 166, 26) + cube(54, 182, 22);
    }
  };
  $$(".sp-art").forEach(el => {
    el.innerHTML = `<svg viewBox="0 0 240 240" aria-hidden="true">${crystalArt[el.dataset.crystal]()}</svg>`;
  });

  $$(".sp").forEach(sp => {
    const min = +sp.dataset.min, max = +sp.dataset.max;
    const ruler = $(".sp-ruler", sp);
    const x0 = 10, x1 = 290, u = (x1 - x0) / 10;
    let s = `<svg viewBox="0 0 300 74" aria-hidden="true">`;
    // grãos de exemplo: do menor ao maior, apoiados sobre a faixa
    const kind = sp.querySelector(".sp-art").dataset.crystal;
    for (let i = 0; i < 6; i++) {
      const mm = lerp(min, max, i / 5);
      const z = 2.5 + mm * 1.6;
      const cx = x0 + mm * u;
      const w = kind === "lasca" ? z * 1.4 : z, hh = kind === "lasca" ? z * 0.35 : z;
      s += `<rect class="r-grain" x="${(cx - w / 2).toFixed(1)}" y="${(28 - hh).toFixed(1)}" width="${w.toFixed(1)}" height="${hh.toFixed(1)}" transform="rotate(${((i % 2 ? 1 : -1) * (kind === "flor" ? 0 : 6))} ${cx} ${28 - hh / 2})"/>`;
    }
    s += `<rect class="r-range" x="${x0 + min * u}" y="34" width="${(max - min) * u}" height="6" opacity=".7"/>`;
    s += `<line class="r-base" x1="${x0}" x2="${x1}" y1="40" y2="40"/>`;
    for (let i = 0; i <= 20; i++) {
      const x = x0 + (i / 2) * u, big = i % 2 === 0;
      s += `<line class="r-tick" x1="${x}" x2="${x}" y1="40" y2="${big ? 49 : 45}"/>`;
      if (big && i % 4 === 0) s += `<text x="${x}" y="62" text-anchor="middle">${i / 2}</text>`;
    }
    s += `<text class="r-cap" x="${x0}" y="10">GRÃO ${min}–${max} MM</text>`;
    s += `</svg>`;
    ruler.innerHTML = s;
  });

  /* ---------------------------------------------------------
     VI · Safra (barras por mês) e formulário
  --------------------------------------------------------- */
  (function buildSeason() {
    const el = $(".season-bars");
    if (!el) return;
    const months = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
    const h = [70, 22, 8, 6, 8, 14, 34, 78, 96, 100, 92, 84];
    el.innerHTML = months.map((m, i) => {
      const on = i >= 7 || i === 0;
      return `<div class="m ${on ? "on" : ""}"><i style="--h:${h[i]};transition-delay:${i * 50}ms"></i><span>${m}</span></div>`;
    }).join("");
  })();

  const form = $(".form");
  form.addEventListener("submit", e => {
    e.preventDefault();
    const note = $(".form-note", form);
    const nome = form.nome.value.trim();
    const email = form.email.value.trim();
    let ok = true;
    [["nome", !!nome], ["email", /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)]].forEach(([n, valid]) => {
      form[n].closest(".field").classList.toggle("is-bad", !valid);
      if (!valid && ok) { form[n].focus(); ok = false; }
    });
    if (!ok) { note.textContent = "Faltou o nome ou um e-mail válido."; return; }
    const kind = form.kind.value;
    const what = {
      encomenda: "sua encomenda não foi enviada",
      visita: "seu pedido de visita não foi enviado",
      restaurante: "seu contato não foi enviado"
    }[kind];
    note.textContent = `Obrigado, ${nome.split(" ")[0]}. A Lume é uma salina fictícia: ${what} a lugar nenhum, mas o formulário funcionaria assim.`;
    form.reset();
  });

  /* ---------------------------------------------------------
     III · FLOR — superfície interativa de cristalização
  --------------------------------------------------------- */
  (function flor() {
    const cv = $(".flor-canvas");
    if (!cv) return;
    const ctx = cv.getContext("2d");
    const windOut = $("[data-wind]"), countOut = $("[data-count]"), stateOut = $("[data-state]");
    let W = 0, H = 0, dpr = 1, maxC = 60;
    let crystals = [], ripples = [];
    let wind = 0, windDir = 1, lastPt = null, visible = false, raf = 0, prev = 0, hudT = 0;
    const rand = Math.random;

    function resize() {
      const r = cv.getBoundingClientRect();
      dpr = Math.min(2, devicePixelRatio || 1);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      maxC = Math.round(clamp((W * H) / 7000, 30, 110));
    }
    function spawn(grown) {
      const base = clamp(W / 30, 17, 36);
      const max = base * (0.5 + rand() * 1.1);
      crystals.push({
        x: 20 + rand() * (W - 40), y: 20 + rand() * (H - 90),
        s: grown ? max * (0.3 + rand() * 0.6) : 0.5, max,
        rot: (rand() - 0.5) * 0.5, a: 0, sink: 0, g: 0.6 + rand() * 0.8
      });
    }
    function poke(x, y, dt) {
      if (lastPt) {
        const dx = x - lastPt.x, dy = y - lastPt.y;
        const v = Math.hypot(dx, dy) / Math.max(dt, 8);
        wind = Math.min(1, wind + v * 0.12);
        if (Math.abs(dx) > 0.5) windDir = Math.sign(dx);
        if (v > 0.15 && rand() < 0.6) ripples.push({ x, y, r: 2, a: 0.5 });
      }
      lastPt = { x, y };
    }
    let lastT = 0;
    cv.addEventListener("pointermove", e => {
      const r = cv.getBoundingClientRect();
      const now = performance.now();
      poke(e.clientX - r.left, e.clientY - r.top, now - lastT);
      lastT = now;
    });
    cv.addEventListener("pointerleave", () => (lastPt = null));
    cv.addEventListener("pointercancel", () => (lastPt = null));
    $(".flor-gust").addEventListener("click", () => {
      wind = 1; windDir = rand() < 0.5 ? -1 : 1;
      for (let i = 0; i < 10; i++) ripples.push({ x: rand() * W, y: rand() * H, r: 2, a: 0.45 });
    });

    function hopper(c) {
      const alpha = c.a * (1 - c.sink);
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.translate(c.x, c.y + c.sink * 18);
      ctx.rotate(c.rot);
      const s = c.s;
      ctx.globalAlpha = alpha;
      // sombra suave na água
      ctx.fillStyle = "rgba(160, 70, 75, .18)";
      ctx.fillRect(-s / 2 + 2, -s / 2 + 3, s, s);
      // degraus concêntricos da pirâmide oca
      for (let k = 0; k < 4; k++) {
        const q = s * (1 - k * 0.24);
        ctx.fillStyle = k % 2 ? "rgba(236, 226, 220, .95)" : "rgba(253, 251, 247, .97)";
        ctx.fillRect(-q / 2, -q / 2, q, q);
        ctx.strokeStyle = "rgba(120, 70, 70, .35)";
        ctx.lineWidth = 0.7;
        ctx.strokeRect(-q / 2, -q / 2, q, q);
      }
      // arestas até o fundo
      const q = s * 0.28;
      ctx.beginPath();
      ctx.moveTo(-s / 2, -s / 2); ctx.lineTo(-q / 2, -q / 2);
      ctx.moveTo(s / 2, -s / 2); ctx.lineTo(q / 2, -q / 2);
      ctx.moveTo(s / 2, s / 2); ctx.lineTo(q / 2, q / 2);
      ctx.moveTo(-s / 2, s / 2); ctx.lineTo(-q / 2, q / 2);
      ctx.stroke();
      ctx.restore();
    }

    function frame(now) {
      raf = 0;
      if (!visible) return;
      const dt = Math.min(64, now - (prev || now)) / 1000;
      prev = now;
      wind *= Math.pow(0.28, dt);
      if (wind < 0.002) wind = 0;
      const calm = 1 - wind;

      // nascimento: só com calmaria
      if (calm > 0.75 && crystals.length < maxC && rand() < dt * 7 * calm) spawn(false);

      crystals.forEach(c => {
        if (wind > 0.3) {
          c.sink = Math.min(1, c.sink + dt * wind * 1.4);
          c.x += windDir * wind * dt * 60;
        } else {
          c.a = Math.min(1, c.a + dt * 1.5);
          if (calm > 0.7) c.s = Math.min(c.max, c.s + dt * c.g * (c.max / 7));
          c.sink = Math.max(0, c.sink - dt * 0.05);
        }
      });
      crystals = crystals.filter(c => c.sink < 0.99);
      ripples.forEach(r => { r.r += dt * 120; r.a -= dt * 0.5; });
      ripples = ripples.filter(r => r.a > 0);

      // superfície da salmoura
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, "#F0D2CB");
      g.addColorStop(1, "#E3ADA6");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // linhas de luz na água — se agitam com o vento
      ctx.strokeStyle = "rgba(255, 250, 245, .45)";
      ctx.lineWidth = 1;
      const t = now / 1000;
      for (let i = 0; i < 14; i++) {
        const y0 = (i + 0.5) * (H / 14);
        const amp = 1.5 + wind * 14;
        ctx.globalAlpha = 0.25 + wind * 0.5;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 16) {
          const y = y0 + Math.sin(x / (60 + i * 5) + t * (0.6 + wind * 4) + i) * amp;
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      ripples.forEach(r => {
        ctx.strokeStyle = `rgba(255, 252, 248, ${r.a})`;
        ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
      });
      crystals.forEach(hopper);

      if (now - hudT > 140) {
        hudT = now;
        windOut.textContent = fmt(wind * 9);
        countOut.textContent = crystals.filter(c => c.s > 4 && c.sink < 0.5).length;
        stateOut.textContent = wind > 0.55 ? "ventania" : wind > 0.2 ? "brisa" : crystals.length > maxC * 0.6 ? "flor formada" : "calmaria";
      }
      raf = requestAnimationFrame(frame);
    }

    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) { prev = 0; raf = requestAnimationFrame(frame); }
    }, { threshold: 0.05 }).observe(cv);

    addEventListener("resize", () => { resize(); });
    resize();
    for (let i = 0; i < Math.round(maxC * 0.35); i++) spawn(true);
  })();

  /* ---------------------------------------------------------
     Revelação ao entrar na tela
  --------------------------------------------------------- */
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } });
  }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
  $$(".reveal, .tide, .season").forEach(el => io.observe(el));

  /* ---------------------------------------------------------
     Laço principal
  --------------------------------------------------------- */
  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      updateHero(); updateEvap(); updateGauge(); updateHarvest(); updateTones();
    });
  }
  function seaLoop(t) {
    animateSea(t);
    requestAnimationFrame(seaLoop);
  }

  layoutHarvest();
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => { layoutHarvest(); onScroll(); });
  wide.addEventListener?.("change", () => { layoutHarvest(); onScroll(); });
  onScroll();
  if (!reduceMotion) requestAnimationFrame(seaLoop); else animateSea(0);

  // entrada do título depois das fontes
  const ready = () => document.body.classList.add("is-loaded");
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(ready));
  setTimeout(ready, 1500);
})();
