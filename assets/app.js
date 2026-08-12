/* 홍해진 포트폴리오 — 차트·테마·모션
   외부 라이브러리 없음. 차트는 인라인 SVG로 생성.
   색은 CSS 변수에서 읽는다(모드별 검증 통과값이 서로 다름). */
(() => {
  "use strict";

  const D = JSON.parse(document.getElementById("chartdata").textContent);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NS = "http://www.w3.org/2000/svg";
  const fmt = (n) => n.toLocaleString("ko-KR");

  const el = (name, attrs = {}, text) => {
    const n = document.createElementNS(NS, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  };
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

  /* ── 테마 ───────────────────────────────────────────── */
  const root = document.documentElement;
  const btn = document.getElementById("themebtn");
  const icon = btn.querySelector("use");

  const isDark = () =>
    root.dataset.theme === "dark" ||
    (!root.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);

  function paintToggle() {
    const dark = isDark();
    icon.setAttribute("href", dark ? "#i-sun" : "#i-moon");
    btn.setAttribute("aria-label", dark ? "밝은 화면으로 전환" : "어두운 화면으로 전환");
    // 수동 토글 시에도 브라우저 UI 색이 배경과 어긋나지 않게 맞춘다
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
    const m = document.createElement("meta");
    m.name = "theme-color";
    m.content = dark ? "#1a1a19" : "#fcfcfb";
    document.head.appendChild(m);
  }

  const saved = localStorage.getItem("hhj.theme");
  if (saved === "dark" || saved === "light") root.dataset.theme = saved;
  paintToggle();

  btn.addEventListener("click", () => {
    const next = isDark() ? "light" : "dark";
    root.dataset.theme = next;
    localStorage.setItem("hhj.theme", next);
    paintToggle();
    drawAll();
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (!root.dataset.theme) { paintToggle(); drawAll(); }
  });

  /* ── 툴팁 ───────────────────────────────────────────── */
  const tip = document.createElement("div");
  tip.setAttribute("aria-hidden", "true"); // SVG의 aria-label이 이미 같은 내용을 전달
  Object.assign(tip.style, {
    position: "fixed", zIndex: "60", pointerEvents: "none", opacity: "0",
    background: "var(--ink)", color: "var(--bg)", font: "500 12px/1.5 inherit",
    padding: "6px 9px", borderRadius: "8px", whiteSpace: "nowrap",
    transition: "opacity .12s cubic-bezier(.22,.61,.36,1)", boxShadow: "var(--sh-2)",
  });
  document.body.appendChild(tip);
  const showTip = (e, t) => {
    tip.textContent = t; tip.style.opacity = "1";
    tip.style.left = Math.min(e.clientX + 12, innerWidth - tip.offsetWidth - 8) + "px";
    tip.style.top = Math.max(e.clientY - 34, 8) + "px";
  };
  const hideTip = () => { tip.style.opacity = "0"; };
  function hoverable(node, label) {
    node.addEventListener("pointermove", (e) => showTip(e, label));
    node.addEventListener("pointerleave", hideTip);
  }

  /* ── 차트 1: 연도별 스택 컬럼 ───────────────────────── */
  function drawYears(host) {
    const W = 720, H = 300, L = 38, R = 12, T = 26, B = 34;
    const cD = css("--s-d102"), cI = css("--s-ilb"), surf = css("--surface");
    const rows = D.byYear;
    const peak = Math.max(...rows.map((r) => r.ilb + r.d102));
    // 눈금은 읽기 좋은 값으로 올림 (984 -> 1,000)
    const mag = Math.pow(10, Math.floor(Math.log10(peak)));
    const max = Math.ceil(peak / (mag / 4)) * (mag / 4);
    const step = (W - L - R) / rows.length;
    const bw = Math.min(38, step * 0.62);
    const y = (v) => T + (H - T - B) * (1 - v / max);

    const svg = el("svg", {
      viewBox: `0 0 ${W} ${H}`, role: "img", style: "min-width:520px",
      "aria-label": `연도별 업무 문서 수. 2016년 216건에서 2017년 856건으로 늘고, 2018년 984건으로 정점. 2018년에 아이러브비키니에서 D102로 이직. 이후 D102에서 연 200~500건 유지. 2026년은 8월까지 68건.`,
    });

    [0, 0.25, 0.5, 0.75, 1].forEach((f) => {
      const v = max * f;
      svg.appendChild(el("line", { class: "grid", x1: L, x2: W - R, y1: y(v), y2: y(v) }));
      svg.appendChild(el("text", { class: "ax", x: L - 7, y: y(v) + 4, "text-anchor": "end" }, fmt(Math.round(v))));
    });

    rows.forEach((r, i) => {
      const cx = L + step * i + step / 2;
      const total = r.ilb + r.d102;
      const x = cx - bw / 2;
      let cursor = H - B;

      // 아래=아이러브비키니, 위=D102. 세그먼트 사이 2px 서피스 간격.
      [["ilb", r.ilb, cI, "아이러브비키니"], ["d102", r.d102, cD, "D102"]].forEach(([, v, color, name], idx) => {
        if (!v) return;
        const h = (H - T - B) * (v / max);
        const top = cursor - h;
        const isTop = idx === 1 || r.d102 === 0;
        // 세그먼트 사이 2px 서피스 간격. 단 아주 작은 조각은 헤어라인이 되어
        // 렌더링 오류처럼 보이므로 간격을 빼지 않고 최소 3px 를 보장한다.
        const gap = idx === 0 && r.d102 && h > 8 ? 2 : 0;
        const rect = el("rect", {
          class: "bar", x, y: top, width: bw, height: Math.max(h - gap, 3),
          fill: color, rx: isTop ? 4 : 2,
        });
        hoverable(rect, `${r.year}년 · ${name} ${fmt(v)}건`);
        svg.appendChild(rect);
        cursor = top;
      });

      svg.appendChild(el("text", { class: "val", x: cx, y: y(total) - 7, "text-anchor": "middle" }, fmt(total)));
      svg.appendChild(el("text", { class: "ax", x: cx, y: H - B + 17, "text-anchor": "middle" },
        String(r.year).slice(2) + (r.year === D.partialYear ? "*" : "")));
    });

    host.replaceChildren(svg);
    void surf;
  }

  /* ── 차트 2: 카테고리 가로 바 ───────────────────────── */
  function drawCats(host) {
    const rows = D.categories;
    const LW = 132, RW = 52, PAD = 12, BH = 22, GAP = 10;
    const W = 720, H = PAD * 2 + rows.length * (BH + GAP) - GAP;
    const max = rows[0].count;
    const c = css("--s-d102");

    const svg = el("svg", {
      viewBox: `0 0 ${W} ${H}`, role: "img", style: "min-width:520px",
      "aria-label": `업무 카테고리별 문서 수. ${rows.map((r) => `${r.name} ${r.count}건`).join(", ")}.`,
    });

    rows.forEach((r, i) => {
      const y = PAD + i * (BH + GAP);
      const w = Math.max((W - LW - RW) * (r.count / max), 2);
      svg.appendChild(el("text", { class: "lbl", x: LW - 10, y: y + BH / 2 + 4, "text-anchor": "end" }, r.name));
      const rect = el("rect", { class: "bar", x: LW, y, width: w, height: BH, rx: 4, fill: c });
      hoverable(rect, `${r.name} ${fmt(r.count)}건 · 전체의 ${((r.count / D.totalDocs) * 100).toFixed(1)}%`);
      svg.appendChild(rect);
      svg.appendChild(el("text", { class: "val", x: LW + w + 8, y: y + BH / 2 + 4 }, fmt(r.count)));
    });

    host.replaceChildren(svg);
  }

  /* ── 차트 3: 두 회사 구성 비교 (small multiples) ────── */
  function drawCompare(host) {
    const A = D.companies.ILB, B = D.companies.D102;
    const LW = 132, RW = 56, BH = 20, GAP = 9, HEAD = 30, BLOCK = 18;
    const W = 720;
    const rowsH = (g) => g.top.length * (BH + GAP) - GAP;
    const H = 12 + HEAD + rowsH(A) + BLOCK + HEAD + rowsH(B) + 12;
    const max = Math.max(...A.top.concat(B.top).map((t) => t.pct));

    const svg = el("svg", {
      viewBox: `0 0 ${W} ${H}`, role: "img", style: "min-width:520px",
      "aria-label":
        `두 회사의 업무 구성 비교. ${A.label}: ${A.top.map((t) => `${t.name} ${t.pct}%`).join(", ")}. ` +
        `${B.label}: ${B.top.map((t) => `${t.name} ${t.pct}%`).join(", ")}.`,
    });

    let y = 12;
    [[A, css("--s-ilb")], [B, css("--s-d102")]].forEach(([g, color], gi) => {
      svg.appendChild(el("text", { class: "subhead", x: 0, y: y + 14 },
        `${g.label} — 총 ${fmt(g.total)}건`));
      y += HEAD;
      g.top.forEach((t) => {
        const w = Math.max((W - LW - RW) * (t.pct / max), 2);
        svg.appendChild(el("text", { class: "lbl", x: LW - 10, y: y + BH / 2 + 4, "text-anchor": "end" }, t.name));
        const rect = el("rect", { class: "bar", x: LW, y, width: w, height: BH, rx: 4, fill: color });
        hoverable(rect, `${t.name} ${t.pct}% (${fmt(t.count)}건)`);
        svg.appendChild(rect);
        svg.appendChild(el("text", { class: "val", x: LW + w + 8, y: y + BH / 2 + 4 }, t.pct + "%"));
        y += BH + GAP;
      });
      y += gi === 0 ? BLOCK - GAP : 0;
    });

    host.replaceChildren(svg);
  }

  /* ── 표 보기 (라이트 모드 대비 경고에 대한 필수 대체 수단) ── */
  function drawTable(host) {
    if (host.dataset.done) return;
    const t = document.createElement("table");
    t.innerHTML =
      "<caption>연도별 업무 문서 수 (2026년은 8월까지)</caption>" +
      "<thead><tr><th scope='col'>연도</th><th scope='col'>아이러브비키니</th><th scope='col'>D102</th><th scope='col'>합계</th></tr></thead><tbody>" +
      D.byYear.map((r) =>
        `<tr><th scope='row'>${r.year}</th><td>${fmt(r.ilb)}</td><td>${fmt(r.d102)}</td><td>${fmt(r.ilb + r.d102)}</td></tr>`
      ).join("") +
      `<tr><th scope='row'>합계</th><td>${fmt(D.byYear.reduce((s, r) => s + r.ilb, 0))}</td>` +
      `<td>${fmt(D.byYear.reduce((s, r) => s + r.d102, 0))}</td><td>${fmt(D.totalDocs)}</td></tr>` +
      "</tbody>";

    const t2 = document.createElement("table");
    t2.style.marginTop = "1.25rem";
    t2.innerHTML =
      "<caption>업무 카테고리별 문서 수</caption>" +
      "<thead><tr><th scope='col'>카테고리</th><th scope='col'>건수</th><th scope='col'>비중</th></tr></thead><tbody>" +
      D.categories.map((c) =>
        `<tr><th scope='row'>${c.name}</th><td>${fmt(c.count)}</td><td>${((c.count / D.totalDocs) * 100).toFixed(1)}%</td></tr>`
      ).join("") + "</tbody>";

    host.replaceChildren(t, t2);
    host.dataset.done = "1";
  }

  /* ── 그리기 ─────────────────────────────────────────── */
  function drawAll() {
    drawYears(document.getElementById("c-years"));
    drawCats(document.getElementById("c-cats"));
    drawCompare(document.getElementById("c-compare"));
  }
  drawAll();
  addEventListener("resize", hideTip, { passive: true });
  document.querySelector(".tablewrap").addEventListener("toggle", (e) => {
    if (e.target.open) drawTable(document.getElementById("c-table"));
  });

  /* ── 히어로 단어 리빌 (1회만) ───────────────────────── */
  const h = document.querySelector("[data-reveal]");
  if (h) {
    const words = h.textContent.split(" ");
    h.textContent = "";
    words.forEach((w, i) => {
      const s = document.createElement("span");
      s.className = "w";
      s.textContent = w;
      s.style.animationDelay = i * 38 + "ms";
      h.appendChild(s);
      if (i < words.length - 1) h.appendChild(document.createTextNode(" "));
    });
    requestAnimationFrame(() => h.classList.add("on"));
  }

  /* ── 지표 카운트업 ──────────────────────────────────── */
  const nums = [...document.querySelectorAll(".num[data-count]")];
  if (reduce) {
    nums.forEach((n) => (n.textContent = n.dataset.count));
  } else {
    const run = (n) => {
      const to = +n.dataset.count, dur = 900, t0 = performance.now();
      const tick = (t) => {
        const p = Math.min((t - t0) / dur, 1);
        n.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => { if (e.isIntersecting) { run(e.target); io.unobserve(e.target); } });
    }, { threshold: 0.6 });
    nums.forEach((n) => io.observe(n));
  }
})();
