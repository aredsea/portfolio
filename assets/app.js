/* 홍해진 포트폴리오 — 차트·테마·모션
   외부 라이브러리 없음. 차트는 인라인 SVG.
   색은 CSS 변수에서 읽는다(라이트/다크가 서로 다른 검증 통과값). */
(() => {
  "use strict";

  const D = JSON.parse(document.getElementById("chartdata").textContent);
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NS = "http://www.w3.org/2000/svg";
  const fmt = (n) => n.toLocaleString("ko-KR");
  const eok = (n) => (n / 1e8).toFixed(n >= 1e9 ? 1 : 2); // 억 단위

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
    root.dataset.theme = isDark() ? "light" : "dark";
    localStorage.setItem("hhj.theme", root.dataset.theme);
    paintToggle();
    drawAll();
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (!root.dataset.theme) { paintToggle(); drawAll(); }
  });

  /* ── 툴팁 ───────────────────────────────────────────── */
  const tip = document.createElement("div");
  tip.setAttribute("aria-hidden", "true"); // 차트 aria-label 이 같은 내용을 이미 전달
  Object.assign(tip.style, {
    position: "fixed", zIndex: "60", pointerEvents: "none", opacity: "0",
    background: "var(--ink)", color: "var(--bg)", font: "500 12px/1.5 inherit",
    padding: "6px 9px", borderRadius: "8px", whiteSpace: "nowrap",
    transition: "opacity .12s cubic-bezier(.22,.61,.36,1)", boxShadow: "var(--sh-2)",
  });
  document.body.appendChild(tip);
  const hideTip = () => { tip.style.opacity = "0"; };
  function hoverable(node, label) {
    node.addEventListener("pointermove", (e) => {
      tip.textContent = label;
      tip.style.opacity = "1";
      tip.style.left = Math.min(e.clientX + 12, innerWidth - tip.offsetWidth - 8) + "px";
      tip.style.top = Math.max(e.clientY - 34, 8) + "px";
    });
    node.addEventListener("pointerleave", hideTip);
  }

  /* ── 차트 1: 연도별 결제합계 ────────────────────────── */
  function drawRev(host) {
    const W = 720, H = 300, L = 40, R = 14, T = 34, B = 40;
    const c = css("--s-d102"), cPeak = css("--s-ilb");
    const rows = D.rev;
    const peak = Math.max(...rows.map((r) => r.v));
    const mag = Math.pow(10, Math.floor(Math.log10(peak)));
    const max = Math.ceil(peak / (mag / 2)) * (mag / 2);
    const step = (W - L - R) / rows.length;
    const bw = Math.min(46, step * 0.6);
    const y = (v) => T + (H - T - B) * (1 - v / max);

    const svg = el("svg", {
      viewBox: `0 0 ${W} ${H}`, role: "img", style: "min-width:520px",
      "aria-label": "연도별 결제합계(정산 기준). " +
        rows.map((r) => `${r.y}년 ${eok(r.v)}억${r.p ? "(부분)" : ""}`).join(", ") +
        `. 2021년이 정점으로 17.1억.`,
    });

    for (let i = 0; i <= 4; i++) {
      const v = (max / 4) * i;
      svg.appendChild(el("line", { class: "grid", x1: L, x2: W - R, y1: y(v), y2: y(v) }));
      svg.appendChild(el("text", { class: "ax", x: L - 7, y: y(v) + 4, "text-anchor": "end" },
        (v / 1e8).toFixed(0)));
    }
    svg.appendChild(el("text", { class: "ax", x: L - 7, y: T - 14, "text-anchor": "end" }, "억원"));

    rows.forEach((r, i) => {
      const cx = L + step * i + step / 2;
      const h = (H - T - B) * (r.v / max);
      const isPeak = r.v === peak;
      const rect = el("rect", {
        class: "bar", x: cx - bw / 2, y: y(r.v), width: bw, height: Math.max(h, 3),
        rx: 4, fill: isPeak ? cPeak : c,
      });
      hoverable(rect, `${r.y}년 · ${fmt(r.v)}원${r.o ? ` · 주문 ${fmt(r.o)}건` : ""}${r.p ? " (7월까지)" : ""}`);
      svg.appendChild(rect);
      svg.appendChild(el("text", { class: "val", x: cx, y: y(r.v) - 8, "text-anchor": "middle" },
        eok(r.v) + (r.p ? "*" : "")));
      svg.appendChild(el("text", { class: "ax", x: cx, y: H - B + 18, "text-anchor": "middle" },
        String(r.y).slice(2) + "년"));
    });
    host.replaceChildren(svg);
  }

  /* ── 차트 2: 채널 확장 (스몰 멀티플 — 이중축 금지) ──── */
  function drawChan(host) {
    const rows = D.ch;
    const W = 720, L = 40, R = 14, PANEL = 118, GAPY = 46, TOP = 26;
    const H = TOP + PANEL + GAPY + PANEL + 34;
    const cN = css("--s-d102"), cG = css("--s-ilb");
    const step = (W - L - R) / rows.length;
    const bw = Math.min(44, step * 0.58);

    const svg = el("svg", {
      viewBox: `0 0 ${W} ${H}`, role: "img", style: "min-width:520px",
      "aria-label": "판매 채널 확장. 운영 채널 수는 " +
        rows.map((r) => `${r.y}년 ${r.n}개`).join(", ") +
        ". GS샵 매출 비중은 " + rows.map((r) => `${r.y}년 ${r.gs}%`).join(", ") + ".",
    });

    function panel(top, key, max, color, title, unit) {
      svg.appendChild(el("text", { class: "subhead", x: 0, y: top - 8 }, title));
      svg.appendChild(el("line", { class: "grid", x1: L, x2: W - R, y1: top + PANEL, y2: top + PANEL }));
      rows.forEach((r, i) => {
        const v = r[key];
        const cx = L + step * i + step / 2;
        const h = PANEL * (v / max);
        if (v > 0) {
          const rect = el("rect", {
            class: "bar", x: cx - bw / 2, y: top + PANEL - h, width: bw,
            height: Math.max(h, 3), rx: 4, fill: color,
          });
          hoverable(rect, `${r.y}년 · ${title} ${v}${unit}`);
          svg.appendChild(rect);
        }
        svg.appendChild(el("text", {
          class: "val", x: cx, y: top + PANEL - h - 7, "text-anchor": "middle",
        }, v > 0 ? v + unit : "—"));
      });
    }

    panel(TOP, "n", Math.max(...rows.map((r) => r.n)), cN, "운영 채널 수", "개");
    panel(TOP + PANEL + GAPY, "gs", 100, cG, "GS샵 매출 비중", "%");

    rows.forEach((r, i) => {
      const cx = L + step * i + step / 2;
      svg.appendChild(el("text", { class: "ax", x: cx, y: H - 8, "text-anchor": "middle" },
        String(r.y).slice(2) + "년"));
    });
    host.replaceChildren(svg);
  }

  /* ── 표 보기 (라이트 모드 대비 경고에 대한 필수 대체 수단) ── */
  function drawTable(host) {
    if (host.dataset.done) return;
    const t = document.createElement("table");
    t.innerHTML =
      "<caption>연도별 결제합계 — 수수료 반영(정산) 기준. 2026년은 7월까지.</caption>" +
      "<thead><tr><th scope='col'>연도</th><th scope='col'>결제합계</th><th scope='col'>주문</th>" +
      "<th scope='col'>채널 수</th><th scope='col'>GS샵 비중</th></tr></thead><tbody>" +
      D.rev.map((r) => {
        const c = D.ch.find((x) => x.y === r.y);
        return `<tr><th scope='row'>${r.y}${r.p ? "*" : ""}</th><td>${fmt(r.v)}원</td>` +
          `<td>${r.o ? fmt(r.o) + "건" : "—"}</td><td>${c ? c.n + "개" : "—"}</td>` +
          `<td>${c ? (c.gs ? c.gs + "%" : "—") : "—"}</td></tr>`;
      }).join("") + "</tbody>";
    host.replaceChildren(t);
    host.dataset.done = "1";
  }

  /* ── 그리기 ─────────────────────────────────────────── */
  function drawAll() {
    drawRev(document.getElementById("c-rev"));
    drawChan(document.getElementById("c-chan"));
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
