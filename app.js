/* الواجهة: البداية، التدريب، الشرح، والأداء. الحساب كله بـ engine.js والقرص بـ dial.js. */

const $ = s => document.querySelector(s);
function neg(n) { return n < 0 ? `−${Math.abs(n)}` : String(n); }
const ltr = s => `<bdi dir="ltr">${s}</bdi>`;
const sum = (a, b) => (b >= 0 ? `${a} + ${b}` : `${a} − ${Math.abs(b)}`);
const secs = ms => (ms >= 60000 ? `${Math.floor(ms / 60000)}:${pad2(Math.floor(ms / 1000) % 60)}` : (ms / 1000).toFixed(1));
const DD = `<bdi>Doomsday</bdi>`;

/* ---------------- المؤقت: يوقف لما تنخفي التبويبة ---------------- */

const timer = { start: 0, paused: 0, hiddenAt: 0, id: null };
function elapsed() {
  const now = performance.now();
  return Math.max(0, now - timer.start - timer.paused - (timer.hiddenAt ? now - timer.hiddenAt : 0));
}
function stopTimer() { const ms = elapsed(); clearInterval(timer.id); timer.id = null; return ms; }
function startTimer() {
  clearInterval(timer.id);
  Object.assign(timer, { start: performance.now(), paused: 0, hiddenAt: document.hidden ? performance.now() : 0 });
  const thr = slowThresholdMs(currentStage);
  Dial.setHub(`<span class="time" dir="ltr">0.0</span><span class="unit">ثانية</span>`, null, "timing");
  const out = Dial.hub().firstChild;
  timer.id = setInterval(() => {
    const ms = elapsed();
    out.textContent = secs(ms);
    Dial.hub().classList.toggle("late", thr !== null && ms > thr);
  }, 100);
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { if (timer.id) timer.hiddenAt = performance.now(); }
  else if (timer.hiddenAt) { timer.paused += performance.now() - timer.hiddenAt; timer.hiddenAt = 0; }
});

/* ---------------- خطوات الحل المكتوبة ---------------- */

const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
function yearRows(year) {
  const yy = year % 100, q = Math.floor(yy / 4), d = doomsdayOfYear(year);
  return row("كود السنة", `${ltr(`${yy} + ${q} = ${yy + q}`)}، والباقي على 7 هو ${d.yc}`) +
    row("كود القرن", ltr(neg(d.cc))) +
    row(`يوم الـ ${DD}`, `${ltr(`${sum(d.yc, d.cc)} = ${neg(d.total)}`)}، يعني ${DAY_NAMES[d.result]}`);
}
function countRows(day, month, anchor, diff, result) {
  const n = Math.abs(diff), w = Math.floor(n / 7), r = n % 7;
  const how = n === 0 ? "نفس اليوم" : r === 0 ? "أسابيع كاملة، نفس اليوم"
    : `${w ? "بعد شيل الأسابيع " : ""}${r} ${diff > 0 ? "لقدام" : "لورا"}`;
  return row("التاريخ الثابت", `${anchor} ${MONTH_NAMES[month]}`) +
    row("الفرق", `${ltr(`${day} − ${anchor} = ${neg(diff)}`)}، ${how}`) +
    row("الجواب", `<strong>${DAY_NAMES[result]}</strong>`);
}
const working = rows => `<dl class="working">${rows}</dl>`;

/* ---------------- المراحل: السؤال، وجه القرص، والحل ---------------- */

const STAGES = {
  1: {
    gen: () => pickBestCandidate(genStage1Candidate, 5),
    correct: c => centuryCode(c.century),
    ask: c => [`قرن ${c.century}`, "شنو كوده؟"],
    face: () => Dial.quarters([3, 1, -1, -3], true),
    name: v => ltr(neg(v)), stored: v => v,
  },
  2: {
    gen: () => pickBestCandidate(genStage2Candidate, 5),
    correct: c => doomsdayOfYear(c.year).result,
    ask: c => [`سنة ${c.year}`, `شنو يوم الـ ${DD} بيها؟`],
    face: (c, ok) => Dial.daysFace(shuffledOptions([1, 2, 3, 4, 5, 6, 7], ok, 4)),
    name: v => DAY_NAMES[v], stored: v => DAY_NAMES[v],
    after: (c, ok, right) => { Dial.point(ok); return right ? "" : working(yearRows(c.year)); },
  },
  3: {
    gen: () => pickBestCandidate(genStage3Candidate, 5),
    correct: c => ANCHOR_DAYS[c.month - 1],
    ask: c => [MONTH_NAMES[c.month], "شنو تاريخه الثابت بالسنة العادية؟"],
    face: (c, ok) => Dial.monthsFace(c.month, shuffledOptions([...new Set(ANCHOR_DAYS)], ok, 4)),
    name: v => v, stored: v => v,
  },
  4: {
    gen: () => pickBestCandidate(genStage4Candidate, 5),
    correct: c => addDaysToWeekday(c.doomsday, c.diff),
    ask: c => [`${c.day} ${MONTH_NAMES[c.month]}`, `الـ ${DD} هو ${DAY_NAMES[c.doomsday]}، وثابت ${MONTH_NAMES[c.month]} هو ${c.anchor}. شنو اليوم؟`],
    face: (c, ok) => Dial.daysFace(shuffledOptions([1, 2, 3, 4, 5, 6, 7], ok, 4)),
    before: c => Dial.point(c.doomsday),
    name: v => DAY_NAMES[v], stored: v => DAY_NAMES[v],
    after: (c, ok, right) => { Dial.point(c.doomsday, c.diff); return right ? "" : working(countRows(c.day, c.month, c.anchor, c.diff, ok)); },
  },
  5: {
    gen: () => pickBestCandidate(genStage5Candidate, 6),
    correct: c => c.calc.result,
    ask: c => [`${c.day} ${MONTH_NAMES[c.month]} ${c.year}`, "شنو يوم الأسبوع؟"],
    face: (c, ok) => Dial.daysFace(shuffledOptions([1, 2, 3, 4, 5, 6, 7], ok, 4)),
    name: v => DAY_NAMES[v], stored: v => DAY_NAMES[v],
    after: (c, ok) => {
      Dial.point(c.calc.doomsday, c.calc.diff);
      return working((isLeap(c.year) ? row("السنة", "كبيسة") : "") + yearRows(c.year) + countRows(c.day, c.month, c.calc.anchor, c.calc.diff, ok));
    },
  },
};

/* ---------------- الشرح ---------------- */

const LESSONS = {
  1: {
    face: () => Dial.show(Dial.quarters([3, 1, -1, -3], false, ["1600 و 2000", "1700 و 2100", "1800", "1900"]), { label: "كودات القرن الأربعة" }),
    html: `<p>كل قرن إله كود ثابت. تبدي بـ 3 وتنزل 2 كل قرن، وبعد أربع قرون ترجع من الأول.</p>
      <p class="rule-line">${ltr("3 , 1 , −1 , −3")}</p>
      <p>الكود السالب تطرحه من كود السنة بدل ما تجمعه، وهواي مرات يختصر عليك آخر خطوة.</p>`,
  },
  2: {
    face: () => { Dial.show(Dial.daysFace([], true), { label: "يوم 1994 هو الاثنين" }); Dial.point(2); },
    html: `<p>كل سنة إلها يوم واحد اسمه ${DD}، تقع عليه كل التواريخ الثابتة اللي تتعلمها بالمرحلة الثالثة.</p>
      <p>خذ آخر رقمين من السنة، وضيف عليهم ربعهم بلا كسور. الباقي على 7 هو كود السنة، وتجمعه ويا كود القرن. إذا طلع صفر، فهو 7، يعني السبت.</p>
      <h3>مثال: سنة 1994</h3>${working(yearRows(1994))}`,
  },
  3: {
    face: () => Dial.show(Dial.monthsKey(), { label: "التاريخ الثابت لكل شهر" }),
    html: `<p>كل شهر بيه تاريخ واحد يقع دايماً على يوم الـ ${DD}. احفظهم مجاميع:</p>
      <dl class="working">${row("المتطابقة", ltr("4/4 , 6/6 , 8/8 , 10/10 , 12/12"))}
      ${row("المتعاكسة", ltr("9/5 , 5/9 , 11/7 , 7/11"))}
      ${row("آذار", `${ltr("14/3")}، يوم الباي`)}
      ${row("شباط", "آخر يوم بيه: 28، وبالكبيسة 29")}
      ${row("كانون الثاني", "3، وبالكبيسة 4")}</dl>
      <p>المتعاكسة تنحفظ بجملة وحدة: ${ltr("I work 9 to 5 at 7-Eleven")}.</p>`,
  },
  4: {
    face: () => { Dial.show(Dial.daysFace([], true), { label: "العد من الجمعة 13 يوم يوصل للخميس" }); Dial.point(6, 13); },
    html: `<p>اطرح التاريخ الثابت من التاريخ المطلوب، وشيل الأسابيع الكاملة. اللي يبقى تعده على القرص من يوم الـ ${DD}: لقدام إذا موجب، ولورا إذا سالب.</p>
      <h3>مثال: 18 أيلول، والـ ${DD} هو الجمعة</h3>${working(countRows(18, 9, 5, 13, 5))}`,
  },
  5: {
    face: () => Dial.show(Dial.daysFace([], true), { label: "أيام الأسبوع السبعة" }),
    html: `<p>هسه كلشي سوا، من الصفر: كود السنة ويا كود القرن يطلعون الـ ${DD}، وتاريخ الشهر الثابت يوصلك لليوم المطلوب.</p>
      <p>انتبه للسنة الكبيسة بكانون الثاني وشباط بس: الثابت يصير 4 و29. بعد كل جواب يطلعلك الحل كامل خطوة خطوة.</p>`,
  },
};

/* ---------------- الشاشات ---------------- */

const panel = $("#panel"), aside = $("#aside"), app = $("#app");
let locked = false;

function firstOpenStage() { for (let n = 1; n <= 4; n++) if (!progress[n].passed) return n; return 5; }

function renderStages() {
  $("#stages").innerHTML = [1, 2, 3, 4, 5].map(n => {
    const open = stageUnlocked(n), done = !!progress[n].passed, t = THRESHOLD[n];
    const part = done ? 1 : t ? Math.min(1, progress[n].streak / t) : 0;
    const state = done ? "خلصت" : open ? "مفتوحة" : "مقفولة";
    return `<li><button type="button" data-n="${n}" class="${open ? "" : "shut"} ${done ? "done" : ""}" ${n === currentStage ? 'aria-current="step"' : ""}
      aria-label="المرحلة ${n}: ${STAGE_TITLES[n]}، ${state}"><span class="ring" style="--part:${part}"><i>${n}</i></span><span class="nm">${STAGE_TITLES[n]}</span></button></li>`;
  }).join("");
}
$("#stages").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const n = Number(b.dataset.n);
  if (!stageUnlocked(n)) { $("#stageNote").textContent = `المرحلة ${n} تفتح لما تخلص المرحلة ${n - 1}.`; return; }
  openStage(n);
});

function tally(n) {
  const p = progress[n], t = THRESHOLD[n];
  if (t && !p.passed) return `${Math.min(p.streak, t)} من ${t} صح ورا بعض. توصل ${t} وتفتح المرحلة الجاية.`;
  return p.total ? `${p.correct} صح من ${p.total}، وأطول سلسلة ${p.best}.` : "كل جواب ينحسب بأدائك.";
}

function openStage(n) {
  currentStage = n;
  $("#stageNote").textContent = "";
  if (progress[n].total) ask(); else lesson(n);
}

function head(n, other) {
  return `<div class="stage-head"><h1>${STAGE_TITLES[n]}</h1>${other}</div>`;
}

function lesson(n) {
  stopTimer();
  app.dataset.view = "lesson";
  renderStages();
  LESSONS[n].face();
  Dial.setHub(`<span class="go">ابدأ</span>`, ask, "ready");
  panel.innerHTML = head(n, "") + `<div class="prose">${LESSONS[n].html}</div><button type="button" class="btn" id="go">ابدأ التمرين</button>`;
  aside.innerHTML = "";
  $("#go").onclick = ask;
}

function ask() {
  const n = currentStage, S = STAGES[n], c = S.gen(), ok = S.correct(c), [big, small] = S.ask(c);
  locked = false;
  app.dataset.view = "ask";
  renderStages();
  panel.innerHTML = head(n, `<button type="button" class="link" id="why">الشرح</button>`) +
    `<div class="question" aria-live="polite"><p class="q">${big}</p><p class="sub">${small}</p></div>`;
  $("#why").onclick = () => lesson(n);
  const st = insights.stageTime[n];
  aside.innerHTML = `<p class="tally">${tally(n)}${st && st.count >= 2 ? ` متوسط وقتك ${ltr(secs(st.avgMs))} ثانية.` : ""}</p>`;
  Dial.show(S.face(c, ok), {
    studs: progress[n].passed ? 0 : THRESHOLD[n], lit: progress[n].streak,
    label: `${big}. اختار الجواب من القرص`, onPick: v => answer(v, c, ok),
  });
  if (S.before) S.before(c);
  startTimer();
}

function answer(v, c, ok) {
  if (locked) return;
  locked = true;
  const n = currentStage, S = STAGES[n], right = v === ok, ms = stopTimer();
  const slow = recordAttempt(n, c.tags, right, ms, c.label, { fields: c.fields, chosen: S.stored(v), answer: S.stored(ok) });
  const passed = registerAnswer(n, right);
  Dial.settle(v, ok);
  const rows = S.after ? S.after(c, ok, right) : "";
  if (!progress[n].passed || passed) Dial.lightStuds(progress[n].streak);
  renderStages();
  const verdict = right ? (slow ? "صح، بس أبطأ من عادتك." : "صح") : `غلط. الجواب ${S.name(ok)}.`;
  aside.innerHTML = `<p class="verdict ${right ? "" : "bad"}" role="status">${verdict}</p>${rows}` +
    (passed ? `<p>خلصت المرحلة ${n}، وانفتحت «${STAGE_TITLES[n + 1]}».</p><button type="button" class="btn" id="up">روح للمرحلة ${n + 1}</button>`
      : `<p class="tally">${tally(n)}</p>`);
  if (passed) $("#up").onclick = () => openStage(n + 1);
  Dial.setHub(`<span class="go">التالي</span><span class="unit">${ltr(secs(ms))} ثانية</span>`, ask, "ready");
  Dial.hub().focus({ preventScroll: true });
}

function home() {
  stopTimer();
  app.dataset.view = "home";
  const t = new Date(), day = t.getDate(), month = t.getMonth() + 1, year = t.getFullYear();
  const c = computeWeekday(day, month, year), n = firstOpenStage(), began = insights.history.length > 0;
  Dial.show(Dial.daysFace([], true), { label: `اليوم ${DAY_NAMES[c.result]}` });
  Dial.setHub(`<span class="time">${day}</span><span class="unit">${MONTH_NAMES[month]}</span>`, null, "");
  Dial.point(c.doomsday, c.diff || 7);
  Dial.settle(c.result, c.result);
  panel.innerHTML = `<h1 class="hero">احسب يوم أي تاريخ بذهنك</h1>
    <p class="lead">طريقة كونواي بخمس مراحل قصيرة. هذا تاريخ اليوم محسوب بيها، بلا تقويم:</p>
    ${working(yearRows(year) + countRows(day, month, c.anchor, c.diff, c.result))}
    <button type="button" class="btn" id="go">${began ? `كمل المرحلة ${n}` : "ابدأ المرحلة الأولى"}</button>`;
  aside.innerHTML = `<p class="tally">كل يوم على القرص بلون قبته بقصيدة «هفت پيكر» لنظامي، وعليه رمز الكوكب اللي تسمى عليه قديماً.</p>`;
  $("#go").onclick = () => { currentStage = n; go("train"); };
}

function stats() {
  stopTimer();
  const h = insights.history, recent = h.slice(0, 100), weak = topWeakTags(6);
  const box = $("#stats");
  if (h.length < 5) {
    box.innerHTML = `<h1>أداؤك</h1><p>جاوب على خمس أسئلة وراح يطلعلك هنا وين تغلط ووين تتأخر، والتدريب يكرر عليك هاي الأنواع أكثر.</p><button type="button" class="btn" id="go">روح للتدريب</button>`;
    $("#go").onclick = () => go("train");
    return;
  }
  const pct = Math.round(100 * recent.filter(x => x.correct).length / recent.length);
  const wrong = h.filter(x => !x.correct).slice(0, 6);
  const times = [1, 2, 3, 4, 5].filter(n => insights.stageTime[n] && insights.stageTime[n].count >= 2);
  const worst = Math.max(...weak.map(w => w.score), 1);
  box.innerHTML = `<h1>أداؤك</h1>
    <p class="lead">${pct}% صح من آخر ${recent.length} سؤال.</p>
    <div class="cols">
      <section><h2>وين تحتاج تركيز</h2>${weak.length
        ? `<ul class="bars">${weak.map(w => `<li><span>${tagLabel(w.tag)}</span><span class="note">${weakTagNote(w)}</span><i style="--w:${Math.round(100 * w.score / worst)}%"></i></li>`).join("")}</ul><p class="tally">هاي الأنواع تتكرر عليك أكثر بالتدريب.</p>`
        : `<p>ماكو نقطة ضعف واضحة هسه، مستواك متوازن.</p>`}</section>
      <section><h2>متوسط وقتك</h2><dl class="working">${times.map(n => row(STAGE_TITLES[n], `${ltr(secs(insights.stageTime[n].avgMs))} ثانية`)).join("")}</dl></section>
      ${wrong.length ? `<section><h2>آخر أغلاطك</h2><dl class="working">${wrong.map(x => row(x.label, x.answer === undefined ? "" : `${typeof x.answer === "number" ? ltr(neg(x.answer)) : x.answer}`)).join("")}</dl></section>` : ""}
    </div>
    <div class="tools"><button type="button" class="btn quiet" id="csv">نزّل النتائج (CSV)</button><button type="button" class="link" id="reset">صفّر التقدم</button></div>`;
  $("#csv").onclick = exportCsv;
  $("#reset").onclick = () => {
    if (!confirm("تصفير التقدم وكل الأداء؟ ما يرجعون بعدها.")) return;
    localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(INSIGHTS_KEY);
    progress = loadProgress(); insights = loadInsights(); currentStage = 1;
    stats();
  };
}

/* ---------------- التنقل ---------------- */

function go(v) { if (location.hash === "#" + v) route(); else location.hash = v; }
function route() {
  let v = location.hash.slice(1);
  if (!["home", "train", "stats"].includes(v)) v = insights.history.length ? "train" : "home";
  document.body.dataset.page = v;
  document.querySelectorAll(".top nav a").forEach(a => a.toggleAttribute("aria-current", a.hash === "#" + v));
  if (v === "home") home(); else if (v === "stats") stats(); else openStage(currentStage);
  window.scrollTo(0, 0);
}

Dial.mount($("#dial"));
window.addEventListener("hashchange", route);
route();
