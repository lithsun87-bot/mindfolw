// หน้า Pomodoro: จับเวลา เสียงแจ้ง และธีม
const MIN = { focus: 25, short: 5, long: 15 };
const NAME = { focus: "โฟกัส", short: "พักสั้น", long: "พักยาว" };
const $ = (id) => document.getElementById(id);
const read = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {}
};

// ---------- จับเวลา (ใช้ข้อมูลชุดเดียวกับหน้าอื่น) ----------
const today = new Date().toLocaleDateString("sv");
let s = { mode: "focus", left: MIN.focus * 60, end: 0, count: 0, date: today, task: "" };
try {
  s = { ...s, ...JSON.parse(read("pomodoro-v2")) };
} catch {}
if (s.date !== today) Object.assign(s, { date: today, count: 0 });
let audio;

const save = () => write("pomodoro-v2", JSON.stringify(s));
const secondsLeft = () => (s.end ? Math.max(0, Math.round((s.end - Date.now()) / 1000)) : s.left);

function unlock() {
  try {
    audio = audio || new AudioContext();
    audio.resume();
  } catch {}
}
function beep() {
  if (read("stm-sound") === "off") return;
  unlock();
  if (!audio) return;
  [0, 0.5, 1].forEach((at) => {
    const o = audio.createOscillator();
    o.connect(audio.destination);
    o.frequency.value = 880;
    o.start(audio.currentTime + at);
    o.stop(audio.currentTime + at + 0.3);
  });
}
function draw() {
  const left = secondsLeft();
  const text = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;
  $("time").textContent = text;
  $("arc").style.strokeDashoffset = 100 - (left / (MIN[s.mode] * 60)) * 100;
  $("arc").style.opacity = left ? 1 : 0;
  $("count").textContent = s.count;
  $("mins").textContent = s.count * MIN.focus;
  $("start").textContent = s.end ? "หยุดชั่วคราว" : "เริ่ม";
  document.title = `${text} | Pomodoro`;
}
function setMode(mode, message) {
  Object.assign(s, { mode, left: MIN[mode] * 60, end: 0 });
  $("state").textContent = message || `${NAME[mode]} พร้อมเริ่ม`;
  save();
  draw();
}
function next(done) {
  if (s.mode !== "focus") return setMode("focus", done ? "หมดเวลาพัก" : "");
  if (done) s.count++;
  setMode(done && s.count % 4 === 0 ? "long" : "short", done ? "ครบรอบแล้ว ได้เวลาพัก" : "");
}

$("start").onclick = () => {
  unlock();
  if (s.end) {
    s.left = secondsLeft();
    s.end = 0;
    $("state").textContent = "หยุดอยู่";
  } else {
    s.end = Date.now() + s.left * 1000;
    $("state").textContent = `กำลัง${NAME[s.mode]}`;
  }
  save();
  draw();
};
$("reset").onclick = () => setMode(s.mode);
$("skip").onclick = () => next(false);
$("task").value = s.task;
$("task").oninput = (e) => {
  s.task = e.target.value;
  save();
};
document.addEventListener("click", unlock, { once: true });

$("state").textContent = s.end ? `กำลัง${NAME[s.mode]}` : `${NAME[s.mode]} พร้อมเริ่ม`;
setInterval(() => {
  if (s.end && Date.now() >= s.end) {
    beep();
    next(true);
  } else draw();
}, 250);
draw();

// ---------- ปุ่มเสียงและธีม ----------
const tools = document.createElement("div");
tools.className = "tools";
const soundButton = document.createElement("button");
const themeButton = document.createElement("button");
tools.append(themeButton, soundButton);
document.body.append(tools);

const showSound = () =>
  (soundButton.textContent = read("stm-sound") === "off" ? "🔕 เสียงปิด" : "🔔 เสียงเปิด");
soundButton.onclick = () => {
  write("stm-sound", read("stm-sound") === "off" ? "on" : "off");
  showSound();
};
showSound();

const THEMES = { light: "☀️ สว่าง", dark: "🌙 มืด", pink: "🌸 ชมพู", green: "🌿 เขียว" };
let theme = read("stm-theme");
const applyTheme = () => {
  if (!THEMES[theme]) theme = "light";
  document.documentElement.dataset.theme = theme;
  themeButton.textContent = THEMES[theme];
  write("stm-theme", theme);
};
themeButton.onclick = () => {
  const keys = Object.keys(THEMES);
  theme = keys[(keys.indexOf(theme) + 1) % keys.length];
  applyTheme();
};
applyTheme();