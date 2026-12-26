/* الآلة: قرص على هيئة أسطرلاب، يتبدل وجهه حسب المرحلة.
   كل يوم بلون قبته في «هفت پيكر» لنظامي، وعليه رمز كوكبه.
   نفس القرص هو مكان الجواب، وعضادته تعد الأيام قدامك. */

const Dial = (() => {
  const RAD = Math.PI / 180;
  const pt = (r, a) => [r * Math.sin(a * RAD), -r * Math.cos(a * RAD)];
  const f = n => n.toFixed(2);
  const P = (r, a) => pt(r, a).map(f).join(" ");

  // قطعة من حلقة، بفراغ ثابت العرض بينها وبين جارتها (سلك النحاس بين المينا).
  function seg(r0, r1, a0, a1, gap) {
    const o = gap / 2 / r1 / RAD, i = gap / 2 / r0 / RAD;
    const big = a1 - a0 > 180 ? 1 : 0;
    return `M${P(r1, a0 + o)}A${r1} ${r1} 0 ${big} 1 ${P(r1, a1 - o)}L${P(r0, a1 - i)}A${r0} ${r0} 0 ${big} 0 ${P(r0, a0 + i)}Z`;
  }

  const GLYPH = {
    1: '<circle r="5.2"/><circle r="1" class="dot"/><path d="M0-8.4V-12M0 8.4V12M8.4 0H12M-8.4 0H-12M5.9-5.9 8.5-8.5M5.9 5.9 8.5 8.5M-5.9 5.9-8.5 8.5M-5.9-5.9-8.5-8.5"/>',
    2: '<path class="solid" d="M5-11A11 11 0 1 0 5 11A14 14 0 0 1 5-11Z"/>',
    3: '<circle cx="-3" cy="3" r="7"/><path d="M2-2 10-10M4-10H10V-4"/>',
    4: '<circle cy="-1.4" r="5.2"/><path d="M0 3.8V12M-4.4 8.2H4.4M-5-12A5.2 5.2 0 0 0 5-12"/>',
    5: '<path d="M-8-7C-6-13 3-12 1-5 0 0-5 4-8 5H9M5-11V12"/>',
    6: '<circle cy="-5" r="6"/><path d="M0 1V12M-4.6 6.6H4.6"/>',
    7: '<path d="M-3-12V5M-7.5-8H2M-3-2C0-6 7-5 6 1 5 5 2 6 4 10 5 12 7 11 8 10"/>',
  };

  const STEP = 360 / 7;
  const dayAngle = d => (d - 1) * STEP;

  const DEFS = `<defs>
    <linearGradient id="brass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#e6c983"/><stop offset=".28" stop-color="#b98d3f"/>
      <stop offset=".5" stop-color="#ddbb6c"/><stop offset=".74" stop-color="#a17530"/><stop offset="1" stop-color="#d2ab58"/>
    </linearGradient>
    <linearGradient id="kursi" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e6c983"/><stop offset="1" stop-color="#b3873b"/>
    </linearGradient>
    <radialGradient id="bed"><stop offset=".2" stop-color="#0f4646"/><stop offset="1" stop-color="#072628"/></radialGradient>
  </defs>`;

  // الكرسي والحلقة: قطعة التعليق اللي تميز الأسطرلاب عن أي قرص ثاني.
  const KURSI = `<g class="kursi">
    <circle cy="-371" r="14" fill="none" stroke="url(#brass)" stroke-width="5"/>
    <path fill="url(#kursi)" d="M-104-276C-92-292-84-300-66-300-60-318-46-324-34-318-32-338-16-346 0-360 16-346 32-338 34-318 46-324 60-318 66-300 84-300 92-292 104-276Z"/>
    <path class="pierce" d="M0-342C10-332 17-326 17-315A17 17 0 0 1-17-315C-17-326-10-332 0-342Z"/>
    <circle class="pierce" cx="-46" cy="-304" r="7"/><circle class="pierce" cx="46" cy="-304" r="7"/>
  </g>`;

  function limb(studs) {
    let ticks = "";
    for (let i = 0; i < 52; i++) { const a = i * 360 / 52; ticks += `M${P(271, a)}L${P(i % 13 ? 278 : 283, a)}`; }
    let s = "";
    for (let i = 0; i < (studs || 0); i++) {
      const [x, y] = pt(287, (i + .5) * 360 / studs);
      s += `<circle class="stud" cx="${f(x)}" cy="${f(y)}" r="5.5"/>`;
    }
    return `<circle r="298" fill="url(#brass)"/><path class="tick" d="${ticks}"/><circle r="266" fill="url(#bed)" class="bed"/>${s}`;
  }

  const poly = (r, step) => {
    let d = "";
    for (let i = 0; i < 7; i++) d += `M${P(r, i * STEP)}L${P(r, (i + step) * STEP)}`;
    return d;
  };

  const text = (r, a, s, cls, dy) => {
    const [x, y] = pt(r, a);
    return `<text class="${cls}" x="${f(x)}" y="${f(y + (dy || 0))}">${s}</text>`;
  };

  const cell = (v, label, state, inner) => state === "live"
    ? `<g class="cell live" data-v="${v}" role="button" tabindex="0" aria-label="${label}">${inner}</g>`
    : `<g class="cell ${state}" data-v="${v}">${inner}</g>`;

  /* وجه الأيام السبعة. live: الأيام اللي تنضغط، والباقي مطفي. */
  function daysFace(live, all) {
    let s = "";
    for (let d = 1; d <= 7; d++) {
      const a = dayAngle(d), [x, y] = pt(207, a);
      const state = all ? "show" : live.includes(d) ? "live" : "off";
      s += cell(d, DAY_NAMES[d], state, `
        <path class="enamel" style="fill:var(--d${d})" d="${seg(150, 261, a - STEP / 2, a + STEP / 2, 5)}"/>
        <path class="inlay" d="${seg(157, 254, a - STEP / 2, a + STEP / 2, 19)}" style="stroke:var(--i${d})"/>
        <g class="glyph" style="--ink:var(--i${d})" transform="translate(${f(x)} ${f(y - 24)}) scale(1.25)">${GLYPH[d]}</g>
        <text class="day" x="${f(x)}" y="${f(y + 26)}" style="fill:var(--i${d})">${DAY_NAMES[d]}</text>`);
      s += text(138, a, d, "code", 6);
    }
    return s + `<path class="star" d="${poly(124, 2)}"/><path class="star thin" d="${poly(124, 3)}"/>
      <g class="rule" id="rule"><path d="M0-148 8-122 4-84H-4L-8-122Z"/></g>`;
  }

  /* وجه بأربع أرباع (كودات القرن). */
  function quarters(vals, live, notes) {
    return vals.map((v, i) => {
      const a = i * 90, [x, y] = pt(177, a);
      return cell(v, neg(v), live ? "live" : "show", `
        <path class="plate" d="${seg(92, 261, a - 45, a + 45, 5)}"/>
        <text class="big" x="${f(x)}" y="${f(y + (notes ? 4 : 20))}">${neg(v)}</text>
        ${notes ? `<text class="note" x="${f(x)}" y="${f(y + 38)}">${notes[i]}</text>` : ""}`);
    }).join("");
  }

  function monthRing(on, r0, r1) {
    let s = "";
    for (let m = 1; m <= 12; m++) {
      const a = (m - 1) * 30, w = MONTH_NAMES[m].split(" "), r = (r0 + r1) / 2;
      s += `<g class="month ${on === m ? "on" : ""}"><path d="${seg(r0, r1, a - 15, a + 15, 4)}"/>` +
        (w.length > 1 ? text(r, a, w[0], "mon", -4) + text(r, a, w[1], "mon", 17) : text(r, a, w[0], "mon", 7)) + "</g>";
    }
    return s;
  }

  /* وجه الشهور: الشهر المسؤول عنه مضوي، والاختيارات بالأرباع. */
  function monthsFace(month, vals) {
    return monthRing(month, 200, 261) + vals.map((v, i) => {
      const a = 45 + i * 90, [x, y] = pt(142, a);
      return cell(v, v, "live", `<path class="plate" d="${seg(88, 195, a - 45, a + 45, 5)}"/>
        <text class="big mid" x="${f(x)}" y="${f(y + 17)}">${v}</text>`);
    }).join("");
  }

  function monthsKey() {
    let s = monthRing(0, 200, 261);
    for (let m = 1; m <= 12; m++) {
      const a = (m - 1) * 30;
      s += `<g class="cell show"><path class="plate" d="${seg(132, 195, a - 15, a + 15, 4)}"/>${text(164, a, ANCHOR_DAYS[m - 1], "key", 11)}</g>`;
    }
    return s + `<path class="star" d="${poly(124, 2)}"/>`;
  }

  let root, svg, hub, onPick = null, ruleAt = 0;

  function mount(node) {
    root = node;
    root.innerHTML = `<svg viewBox="-300 -388 600 688" dir="ltr" xmlns="http://www.w3.org/2000/svg"></svg><button type="button" class="hub" id="hub"></button>`;
    svg = root.firstChild; hub = root.lastChild;
    const pick = e => {
      const c = e.target.closest && e.target.closest(".cell.live");
      if (c && onPick) { e.preventDefault(); onPick(Number(c.dataset.v)); }
    };
    svg.addEventListener("click", pick);
    svg.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") pick(e); });
  }

  function show(face, opts) {
    opts = opts || {};
    onPick = opts.onPick || null;
    ruleAt = 0;
    svg.classList.remove("done");
    svg.innerHTML = DEFS + KURSI + limb(opts.studs) + `<g class="face">${face}</g>`;
    svg.setAttribute("role", onPick ? "group" : "img");
    svg.setAttribute("aria-label", opts.label || "");
    lightStuds(opts.lit || 0);
  }

  function lightStuds(n) {
    svg.querySelectorAll(".stud").forEach((s, i) => s.classList.toggle("lit", i < n));
  }

  function setHub(html, action, cls) {
    hub.innerHTML = html;
    hub.className = "hub " + (cls || "");
    hub.disabled = !action;
    hub.onclick = action || null;
  }

  // العضادة: تظهر على يوم، وتقدر تعد منه خطوات لقدام أو لخلف حتى يوم ثاني.
  function point(day, sweep) {
    const rule = svg.querySelector("#rule");
    if (!rule) return;
    rule.classList.add("on");
    rule.style.transition = "none";
    ruleAt = dayAngle(day);
    rule.style.transform = `rotate(${ruleAt}deg)`;
    if (!sweep) return;
    const steps = sweep % 7;
    rule.getBoundingClientRect();
    rule.style.transition = "";
    rule.style.transitionDuration = `${300 + Math.abs(steps) * 130}ms`;
    ruleAt += steps * STEP;
    rule.style.transform = `rotate(${ruleAt}deg)`;
  }

  function settle(chosen, correct) {
    onPick = null;
    svg.classList.add("done");
    svg.querySelectorAll(".cell").forEach(c => {
      const v = Number(c.dataset.v);
      c.classList.toggle("right", v === correct);
      c.classList.toggle("wrong", v === chosen && v !== correct);
      c.removeAttribute("tabindex");
    });
  }

  return { mount, show, setHub, point, settle, lightStuds, daysFace, quarters, monthsFace, monthsKey, hub: () => hub };
})();
