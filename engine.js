/* محرك الحساب والتدريب الذكي: منقول كما هو من النسخة السابقة، بلا أي واجهة.
   كود القرن + كود السنة = Doomsday السنة، وتواريخ شهر ثابتة بدل حفظ 12 كود. */

const DAY_NAMES = ["", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const MONTH_NAMES = ["", "كانون الثاني", "شباط", "آذار", "نيسان", "أيار", "حزيران",
                      "تموز", "آب", "أيلول", "تشرين الأول", "تشرين الثاني", "كانون الأول"];

// التاريخ الثابت بكل شهر (يطابق نفس يوم الأسبوع طول السنة). قيم كانون الثاني
// وشباط هنا للسنة غير الكبيسة؛ anchorDayFor تعدلهم للسنة الكبيسة.
const ANCHOR_DAYS = [3, 28, 14, 4, 9, 6, 11, 8, 5, 10, 7, 12]; // index 0 = كانون الثاني

function isLeap(year) {
  return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
}

function daysInMonth(month, year) {
  const d = [31, isLeap(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return d[month - 1];
}

// تسلسل حسابي نظيف: تبدي بـ3 وتنزل 2 كل قرن (3، 1، -1، -3)، وتتكرر كل 400
// سنة. رقم سالب يعني بس تطرحه بدل ما تزيده لما تجمعه مع كود السنة.
function centuryCode(year) {
  const C = Math.floor(year / 100);
  const table = [3, 1, -1, -3];
  return table[((C % 4) + 4) % 4];
}

function yearCode(year) {
  const yy = ((year % 100) + 100) % 100;
  return (yy + Math.floor(yy / 4)) % 7;
}

// يوم الـ Doomsday لهاي السنة (1=أحد ... 7=سبت). جمع مباشر، بلا ثابت زائد،
// لأن الـ 3 مدموجة بكود القرن نفسه.
function doomsdayOfYear(year) {
  const yc = yearCode(year);
  const cc = centuryCode(year);
  const total = yc + cc;
  const mod = ((total % 7) + 7) % 7;
  return { result: mod === 0 ? 7 : mod, yc, cc, total, mod };
}

function anchorDayFor(month, year) {
  let a = ANCHOR_DAYS[month - 1];
  if (isLeap(year)) {
    if (month === 1) a = 4;
    if (month === 2) a = 29;
  }
  return a;
}

// يزيد/ينقص عدد أيام عن يوم أسبوع معروف (1=أحد ... 7=سبت)، بلف صحيح بأي اتجاه.
function addDaysToWeekday(weekday1to7, diffDays) {
  const base0 = weekday1to7 - 1;
  let m = (base0 + diffDays) % 7;
  if (m < 0) m += 7;
  return m + 1;
}

function computeWeekday(day, month, year) {
  const dd = doomsdayOfYear(year);
  const anchor = anchorDayFor(month, year);
  const diff = day - anchor;
  const result = addDaysToWeekday(dd.result, diff);
  return { result, yc: dd.yc, cc: dd.cc, doomsday: dd.result, anchor, diff };
}

function diffBucket(diff) {
  const a = Math.abs(diff);
  if (a <= 6) return "قصير";
  if (a <= 13) return "متوسط";
  return "طويل";
}
function diffDir(diff) { return diff >= 0 ? "لقدام" : "لخلف"; }

/* ---------------- تخزين التقدم ---------------- */

const STORAGE_KEY = "ddtrainer_progress_v4"; // v4: كود القرن صار -1/-3 بدل 6/4
const THRESHOLD = { 1: 6, 2: 8, 3: 10, 4: 8, 5: null };

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return {
    1: { streak: 0, best: 0, correct: 0, total: 0, passed: false },
    2: { streak: 0, best: 0, correct: 0, total: 0, passed: false },
    3: { streak: 0, best: 0, correct: 0, total: 0, passed: false },
    4: { streak: 0, best: 0, correct: 0, total: 0, passed: false },
    5: { streak: 0, best: 0, correct: 0, total: 0 },
  };
}

let progress = loadProgress();

function saveProgress() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch (e) {}
}

function stageUnlocked(n) {
  if (n === 1) return true;
  return !!progress[n - 1].passed;
}

let currentStage = 1;
{
  const first = loadProgress();
  for (let n = 1; n <= 5; n++) {
    const p = n === 1 ? true : first[n - 1].passed;
    if (p && !(first[n] && first[n].passed) ) { currentStage = n; break; }
    currentStage = n;
  }
}

/* ---------------- محرك التدريب الذكي (تحليل + اختيار وزين للأسئلة) ---------------- */

const INSIGHTS_KEY = "ddtrainer_insights_v2";

function loadInsights() {
  try {
    const raw = localStorage.getItem(INSIGHTS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return { tagStats: {}, stageTime: {}, history: [] };
}
let insights = loadInsights();
function saveInsights() {
  try { localStorage.setItem(INSIGHTS_KEY, JSON.stringify(insights)); } catch (e) {}
}

// وزن "ضعف" هالوسم: كلما أعلى، كلما نحتاج نكرره عليك أكثر.
// وسم ما جربته قبل ياخذ أولوية متوسطة (حتى يتوازن التعرض على كل الأنواع)،
// ووسم بأغلاط أو بطء متكرر ياخذ أولوية أعلى.
function tagWeight(tag) {
  const s = insights.tagStats[tag];
  if (!s || s.attempts === 0) return 0.55;
  const wrongRate = s.wrong / s.attempts;
  const slowRate = s.slow / s.attempts;
  let w = wrongRate * 2.3 + slowRate * 1.1;
  if (s.attempts < 3) w += 0.35;
  return w;
}

function scoreCandidate(tags) {
  return tags.reduce((sum, t) => sum + tagWeight(t), 0) + Math.random() * 0.4;
}

// يولد عدة مرشحين عشوائيين ويختار الأنسب لتدريبك (مع نسبة عشوائية بسيطة
// حتى ما يظل يكرر نفس الشي بس ويحافظ على التنوع).
function pickBestCandidate(genFn, k) {
  k = k || 5;
  const candidates = [];
  for (let i = 0; i < k; i++) candidates.push(genFn());
  if (Math.random() < 0.25) return candidates[Math.floor(Math.random() * candidates.length)];
  candidates.sort((a, b) => scoreCandidate(b.tags) - scoreCandidate(a.tags));
  return candidates[0];
}

const HISTORY_CAP = 2000;
const SESSION_ID = Date.now().toString(36); // يميز كل فتحة للصفحة بملف التصدير

// الحد الي فوقه الجواب يعتبر بطيء بهالمرحلة: أكثر من 1.6 ضعف متوسطك وفوق 4 ثواني.
// null يعني لسه ما اجتمعت بيانات كافية (أقل من 3 أجوبة).
function slowThresholdMs(stageNum) {
  const st = insights.stageTime[stageNum];
  if (!st || st.count < 3) return null;
  return Math.max(4000, st.avgMs * 1.6);
}

// يسجل نتيجة سؤال وحد: صح/غلط، وقته، ووسومه (نوع السنة/الشهر/فرق الأيام...)،
// والجواب الي اخترته والصحيح (للتصدير). يرجع true إذا الجواب كان بطيء.
function recordAttempt(stageNum, tags, correct, timeMs, label, extra) {
  const thr = slowThresholdMs(stageNum);
  const isSlow = thr !== null && timeMs > thr;
  const st = insights.stageTime[stageNum] || (insights.stageTime[stageNum] = { avgMs: timeMs, count: 0 });
  st.avgMs = st.count === 0 ? timeMs : st.avgMs * 0.85 + timeMs * 0.15;
  st.count += 1;

  tags.forEach(tag => {
    if (!insights.tagStats[tag]) insights.tagStats[tag] = { attempts: 0, wrong: 0, slow: 0 };
    const s = insights.tagStats[tag];
    s.attempts += 1;
    if (!correct) s.wrong += 1;
    if (isSlow) s.slow += 1;
  });

  const rec = { stage: stageNum, tags, correct, slow: isSlow, timeMs, label, ts: Date.now(), sid: SESSION_ID };
  if (extra) { rec.fields = extra.fields; rec.chosen = extra.chosen; rec.answer = extra.answer; }
  insights.history.unshift(rec);
  if (insights.history.length > HISTORY_CAP) insights.history.length = HISTORY_CAP;
  saveInsights();
  return isSlow;
}

function topWeakTags(limit) {
  return Object.entries(insights.tagStats)
    .map(([tag, s]) => ({
      tag, attempts: s.attempts,
      wrongRate: s.wrong / s.attempts,
      slowRate: s.slow / s.attempts,
      score: (s.wrong / s.attempts) * 2.3 + (s.slow / s.attempts) * 1.1,
    }))
    .filter(x => x.attempts >= 3 && x.score > 0.25)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit || 4);
}

function tagLabel(tag) {
  const idx = tag.indexOf(":");
  const kind = tag.slice(0, idx), val = tag.slice(idx + 1);
  if (kind === "century") return `قرن ${val}`;
  if (kind === "decade") return `عقد ${val}`;
  if (kind === "leap") return val;
  if (kind === "month") return `شهر ${val}`;
  if (kind === "diffMag") return `فرق أيام ${val}`;
  if (kind === "diffDir") return `عد ${val}`;
  return tag;
}

// وصف قصير لسبب اعتبار هالوسم نقطة ضعف: غلط، بطء، أو الاثنين.
function weakTagNote(w) {
  const wrongPct = Math.round(w.wrongRate * 100);
  const isSlow = w.slowRate > 0.34;
  if (wrongPct > 0 && isSlow) return `${wrongPct}% غلط، وبطيء`;
  if (wrongPct > 0) return `${wrongPct}% غلط`;
  if (isSlow) return "بطيء رغم إنه صح";
  return `${wrongPct}% غلط`;
}

const STAGE_TITLES = {
  1: "كودات القرن",
  2: "السنة والـ Doomsday",
  3: "تواريخ الشهر الثابتة",
  4: "العد للتاريخ المطلوب",
  5: "الاختبار الشامل",
};

function registerAnswer(stageNum, isCorrect) {
  const p = progress[stageNum];
  p.total += 1;
  if (isCorrect) {
    p.correct += 1;
    p.streak += 1;
    if (p.streak > p.best) p.best = p.streak;
  } else {
    p.streak = 0;
  }
  const threshold = THRESHOLD[stageNum];
  let justPassed = false;
  if (threshold && p.streak >= threshold && !p.passed) {
    p.passed = true;
    justPassed = true;
  }
  saveProgress();
  return justPassed;
}

/* ---------------- تصدير النتائج CSV ---------------- */

function csvCell(v) {
  if (v === undefined || v === null) return "";
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function pad2(n) { return String(n).padStart(2, "0"); }
function localStamp(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

// صف لكل جواب، مرتب من الأقدم للأحدث. BOM بالأول حتى يفتح Excel العربي صح.
function buildCsv() {
  const header = ["date_time", "session", "n_in_session", "stage", "stage_name", "question", "correct",
    "time_s", "slow", "chosen", "answer", "day_error", "year", "month", "month_name", "day", "century",
    "decade", "leap", "anchor", "diff", "diff_abs", "doomsday", "tags"];
  const rows = insights.history.slice().sort((a, b) => a.ts - b.ts);
  const perSession = {};
  const lines = [header.join(",")];
  rows.forEach(h => {
    const f = h.fields || {};
    const sid = h.sid || "";
    perSession[sid] = (perSession[sid] || 0) + 1;
    const year = f.year !== undefined ? f.year : "";
    const century = f.century !== undefined ? f.century : (year !== "" ? Math.floor(year / 100) * 100 : "");
    const ci = DAY_NAMES.indexOf(h.chosen), ai = DAY_NAMES.indexOf(h.answer);
    // فرق الأيام بين اختيارك والصحيح (من -3 إلى 3): +1 يعني اخترت اليوم الي بعده
    const dayError = ci > 0 && ai > 0 ? ((((ci - ai) + 3) % 7) + 7) % 7 - 3 : "";
    const cells = [
      localStamp(h.ts), sid, perSession[sid], h.stage, STAGE_TITLES[h.stage], h.label, h.correct ? 1 : 0,
      (h.timeMs / 1000).toFixed(2), h.slow ? 1 : 0, h.chosen, h.answer, dayError,
      year, f.month !== undefined ? f.month : "", f.month ? MONTH_NAMES[f.month] : "",
      f.day !== undefined ? f.day : "", century, year !== "" ? Math.floor(year / 10) * 10 : "",
      year !== "" ? (isLeap(year) ? 1 : 0) : "", f.anchor !== undefined ? f.anchor : "",
      f.diff !== undefined ? f.diff : "", f.diff !== undefined ? Math.abs(f.diff) : "",
      f.doomsday ? DAY_NAMES[f.doomsday] : "", (h.tags || []).join("|"),
    ];
    lines.push(cells.map(csvCell).join(","));
  });
  return "﻿" + lines.join("\r\n");
}

function exportCsv() {
  if (!insights.history.length) {
    alert("ما اكو نتائج للتصدير بعد، جاوب على كم سؤال أول.");
    return;
  }
  const blob = new Blob([buildCsv()], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const d = new Date();
  const a = document.createElement("a");
  a.href = url;
  a.download = `doomsday-results-${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------------- توليد الأسئلة ---------------- */

const CENTURIES = [1600, 1700, 1800, 1900, 2000, 2100];

function genStage1Candidate() {
  const century = CENTURIES[Math.floor(Math.random() * CENTURIES.length)];
  return { century, tags: [`century:${century}`], label: `قرن ${century}`, fields: { century } };
}

function genStage2Candidate() {
  const year = 1900 + Math.floor(Math.random() * 200);
  const century = Math.floor(year / 100) * 100;
  const decade = Math.floor(year / 10) * 10;
  return { year, tags: [`century:${century}`, `decade:${decade}s`], label: `سنة ${year}`, fields: { year } };
}

function genStage3Candidate() {
  const m = 1 + Math.floor(Math.random() * 12);
  return { month: m, tags: [`month:${MONTH_NAMES[m]}`], label: MONTH_NAMES[m], fields: { month: m, anchor: ANCHOR_DAYS[m - 1] } };
}

function genStage4Candidate() {
  // نتجنب كانون الثاني وشباط هالمرحلة (استثناء الكبيسة) ونركز بس على ميكانيكية العد.
  const month = 3 + Math.floor(Math.random() * 10);
  const anchor = ANCHOR_DAYS[month - 1];
  const doomsday = 1 + Math.floor(Math.random() * 7);
  const day = 1 + Math.floor(Math.random() * daysInMonth(month, 2023));
  const diff = day - anchor;
  return {
    month, anchor, doomsday, day, diff,
    fields: { month, day, anchor, diff, doomsday },
    tags: [`month:${MONTH_NAMES[month]}`, `diffMag:${diffBucket(diff)}`, `diffDir:${diffDir(diff)}`],
    label: `${day} ${MONTH_NAMES[month]} (Doomsday ${DAY_NAMES[doomsday]})`,
  };
}

function genStage5Candidate() {
  const year = 1950 + Math.floor(Math.random() * 150);
  const month = 1 + Math.floor(Math.random() * 12);
  const day = 1 + Math.floor(Math.random() * daysInMonth(month, year));
  const calc = computeWeekday(day, month, year);
  const century = Math.floor(year / 100) * 100;
  const decade = Math.floor(year / 10) * 10;
  return {
    day, month, year, calc,
    fields: { year, month, day, anchor: calc.anchor, diff: calc.diff, doomsday: calc.doomsday },
    tags: [
      `century:${century}`, `decade:${decade}s`, `leap:${isLeap(year) ? "كبيسة" : "عادية"}`,
      `month:${MONTH_NAMES[month]}`, `diffMag:${diffBucket(calc.diff)}`, `diffDir:${diffDir(calc.diff)}`,
    ],
    label: `${day} ${MONTH_NAMES[month]} ${year}`,
  };
}

function shuffledOptions(pool, correct, limitCount) {
  let opts;
  if (limitCount && pool.length > limitCount) {
    const others = pool.filter(v => v !== correct);
    for (let i = others.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [others[i], others[j]] = [others[j], others[i]];
    }
    opts = [correct, ...others.slice(0, limitCount - 1)];
  } else {
    opts = [...pool];
    if (!opts.includes(correct)) opts.push(correct);
  }
  for (let i = opts.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [opts[i], opts[j]] = [opts[j], opts[i]];
  }
  return opts;
}
