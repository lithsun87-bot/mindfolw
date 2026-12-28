// ล้างข้อมูลชุดเก่า (รวมข้อมูลจำลอง) อัตโนมัติ
try {
  ["stm-demo", "stm-data"].forEach((k) => localStorage.removeItem(k));
} catch {}
function resetData() {
  ask("ล้างข้อมูล? งานและไฟล์จะถูกลบทั้งหมดและกู้คืนไม่ได้", () => {
    try {
      localStorage.removeItem(KEY);
    } catch {}
    location.reload();
  });
}
const FILES = {
  dash: "dashboard.html",
  tasks: "tasks.html",
  cal: "calendar.html",
  stats: "summary.html",
  docs: "documents.html",
};
const $ = (s) => document.querySelector(s),
  esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const L = {
  importance: { high: "สูง", medium: "ปานกลาง", low: "ต่ำ" },
  difficulty: { easy: "ง่าย", medium: "ปานกลาง", hard: "ยาก" },
  status: { todo: "รอดำเนินการ", doing: "กำลังดำเนินการ", done: "เสร็จสิ้น" },
};
const Q = [
  "",
  "สำคัญและเร่งด่วน: ทำก่อน",
  "สำคัญ ไม่เร่งด่วน: วางแผน",
  "ไม่สำคัญ แต่เร่งด่วน: จัดการตามเหมาะสม",
  "ไม่สำคัญ ไม่เร่งด่วน: ทำภายหลัง",
];
const PAGES = {
    dash: "หน้าหลัก",
    tasks: "งานของฉัน",
    cal: "ปฏิทิน",
    stats: "สรุปผล",
    docs: "Pomodoro",
  },
  MORE = {};
const IC = {
  dash: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  tasks: "M9 12l2 2 4-5M5 3h14v18H5z",
  matrix: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  cal: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
  stats: "M5 20v-8M12 20V4M19 20v-11",
  docs: "M12 21a8 8 0 100-16 8 8 0 000 16zM12 9v4l3 2M9 2h6",
  profile: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c1-8 15-8 16 0",
  out: "M10 4H4v16h6M9 12h11M16 8l4 4-4 4",
};
const ico = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
let token = "demo",
  D,
  charts = [],
  q = "",
  fs = sessionStorage.fs || "",
  month = new Date();
function toast(m, bad) {
  const t = $("#toast");
  t.textContent = m;
  t.style.background = bad ? "#c02645" : "#177a52";
  t.hidePopover();
  t.showPopover();
  clearTimeout(t.h);
  t.h = setTimeout(() => t.hidePopover(), 3500);
}
const KEY = "stm-data-v2";
const local = (h) => {
  const d = new Date(Date.now() + h * 36e5);
  return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
};
function seed() {
  return { me: { name: "งานของฉัน", school: "" }, next: 1, files: [], tasks: [] };
}
let DB;
try {
  DB = JSON.parse(localStorage.getItem(KEY));
} catch {}
DB = DB || seed();
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(DB));
  } catch {
    toast("พื้นที่เบราว์เซอร์เต็ม ข้อมูลจะหายเมื่อปิดหน้า", 1);
  }
}
function analyze(t) {
  const hours = (new Date(t.due) - Date.now()) / 36e5,
    open = t.status != "done",
    limit = t.difficulty == "hard" ? 120 : 72,
    important = t.importance == "high" || (t.importance == "medium" && t.difficulty == "hard"),
    urgent = open && hours <= limit;
  const score =
    { high: 30, medium: 20, low: 10 }[t.importance] +
    (hours < 0 ? 50 : hours <= 24 ? 40 : hours <= 72 ? 30 : hours <= 168 ? 15 : 0) +
    { hard: 15, medium: 10, easy: 5 }[t.difficulty] +
    (t.status == "todo" ? 5 : 0);
  return {
    ...t,
    hours,
    urgent,
    quadrant: !open ? 0 : important ? (urgent ? 1 : 2) : urgent ? 3 : 4,
    score: open ? score : 0,
    reason: open
      ? `${t.importance == "high" ? "ความสำคัญสูง" : important ? "ความสำคัญปานกลางแต่ยาก" : "ไม่เข้าเกณฑ์สำคัญ"}; ${hours < 0 ? "เลยกำหนด " + Math.round(-hours) : "เหลือ " + Math.round(hours)} ชม. (เกณฑ์เร่งด่วน ≤ ${limit} ชม.)`
      : "เสร็จสิ้นแล้ว",
  };
}
async function api(url, method = "GET", body) {
  const [path, query] = url.split("?"),
    [kind, num] = path.split("/"),
    id = +num,
    form = body instanceof FormData;
  if (url == "enter") return { token: "demo" };
  if (url == "logout") return {};
  if (url == "data") return { me: DB.me, tasks: DB.tasks.map(analyze), files: DB.files };
  if (url == "me") {
    if (!body.name.trim()) throw Error("กรุณากรอกชื่อ");
    Object.assign(DB.me, body);
  } else if (kind == "tasks") {
    if (method == "DELETE") {
      DB.tasks = DB.tasks.filter((t) => t.id != id);
      DB.files.forEach((f) => {
        if (f.task_id == id) f.task_id = null;
      });
    } else {
      const { title, detail, course, teacher, assigned, due, importance, difficulty, status } =
        body;
      if (!title.trim() || !course.trim()) throw Error("กรุณากรอกชื่องานและรายวิชา");
      if (!assigned || !due || due.slice(0, 10) < assigned)
        throw Error("กำหนดส่งต้องไม่ก่อนวันที่ได้รับมอบหมาย");
      const row = {
        id: id || DB.next++,
        title,
        detail,
        course,
        teacher,
        assigned,
        due,
        importance,
        difficulty,
        status,
      };
      id ? (DB.tasks[DB.tasks.findIndex((t) => t.id == id)] = row) : DB.tasks.push(row);
      save();
      return { id: row.id };
    }
  } else if (form) {
    const f = body.get("file");
    if (!f.size || f.size > 1e6) throw Error("เวอร์ชันสาธิตรับไฟล์ไม่เกิน 1 MB");
    const data = await new Promise((ok, no) => {
      const r = new FileReader();
      r.onload = () => ok(r.result);
      r.onerror = no;
      r.readAsDataURL(f);
    });
    DB.files.push({
      id: DB.next++,
      task_id: +body.get("task_id") || null,
      name: f.name,
      type: f.type || "ไม่ทราบประเภท",
      data,
    });
  } else if (method == "PUT")
    DB.files.find((f) => f.id == id).task_id = +new URLSearchParams(query).get("task_id") || null;
  else DB.files = DB.files.filter((f) => f.id != id);
  save();
  return {};
}
function ask(message, yes) {
  const d = $("#dlg");
  d.innerHTML = `<p>${message}</p><button id="yes">ยืนยัน</button><button class="s" id="no">ยกเลิก</button>`;
  d.open || d.showModal();
  $("#yes").onclick = () => {
    d.close();
    yes();
  };
  $("#no").onclick = () => d.close();
}
const guard =
  (fn) =>
  async (...a) => {
    try {
      await fn(...a);
    } catch (e) {
      toast(e.message, 1);
    }
  };
const load = guard(async () => {
  if (token) D = await api("data");
  render();
});
const act = guard(async (url, method, body, msg) => {
  await api(url, method, body);
  toast(msg);
  await load();
});

const sorted = () => [...D.tasks].sort((a, b) => b.score - a.score || a.due.localeCompare(b.due));
const near = () =>
  D.tasks
    .filter((t) => t.status != "done" && t.hours >= 0 && t.hours <= 168)
    .sort((a, b) => a.hours - b.hours);
const when = (t) =>
  `<span class="${t.hours < 0 && t.status != "done" ? "late" : ""}">${t.due.replace("T", " ")}</span>`;
const sel = (k, v, extra = "") =>
  `<select name="${k}" ${extra}>${Object.entries(L[k])
    .map(([a, b]) => `<option value="${a}" ${a == v ? "selected" : ""}>${b}</option>`)
    .join("")}</select>`;
const table = (list) =>
  list.length
    ? `<table>${list.map((t) => `<tr><td><button class="s" onclick="detail(${t.id})">${esc(t.title)}</button><br><small>${esc(t.course)}</small><td>${when(t)}<td>${sel("status", t.status, `onchange="setStatus(${t.id},this.value)"`)}`).join("")}</table>`
    : "<p>ไม่มีงาน</p>";
const box = (title, body) => `<div class="card"><h3>${title}</h3>${body}</div>`;
const find = (id) => D.tasks.find((t) => t.id == id);
function setStatus(id, status) {
  if (status == "done") party();
  act("tasks/" + id, "PUT", { ...find(id), status }, status === "done" ? praise() : "เปลี่ยนสถานะแล้ว");
}
function remove(id) {
  ask("ลบงานนี้? เอกสารแนบจะยังอยู่ในคลังเอกสาร", () =>
    act("tasks/" + id, "DELETE", null, "ลบงานแล้ว"),
  );
}
const docs = (list) =>
  list.length
    ? `<table>${list.map((f) => `<tr><td>${esc(f.name)}<br><small>${esc(f.type)}</small><td><select onchange="act('files/${f.id}'+(this.value?'?task_id='+this.value:''),'PUT',null,'เชื่อมโยงแล้ว')"><option value="">ไม่เชื่อมโยง</option>${D.tasks.map((t) => `<option value="${t.id}" ${t.id == f.task_id ? "selected" : ""}>${esc(t.title)}</option>`).join("")}</select><td><button class="s" onclick="download(${f.id})">ดาวน์โหลด</button><button class="s" onclick="delFile(${f.id})">ลบ</button>`).join("")}</table>`
    : "<p>ยังไม่มีเอกสาร</p>";
const download = guard(async (id) => {
  const f = D.files.find((f) => f.id == id),
    a = document.createElement("a");
  a.href = f.data;
  a.download = f.name;
  a.click();
});
function delFile(id) {
  ask("ลบเอกสารนี้?", () => act("files/" + id, "DELETE", null, "ลบเอกสารแล้ว"));
}
function detail(id) {
  const t = find(id);
  $("#dlg").innerHTML =
    `<h3>${esc(t.title)}</h3><p>${esc(t.detail)}</p><p>วิชา: ${esc(t.course)}<br>อาจารย์: ${esc(t.teacher)}<br>มอบหมาย: ${t.assigned}<br>กำหนดส่ง: ${when(t)}<br>สถานะ: ${L.status[t.status]}<br>${Q[t.quadrant]}<br>เหตุผล: ${t.reason}</p>${D.files
      .filter((f) => f.task_id == id)
      .map((f) => `<button class="s" onclick="download(${f.id})">${esc(f.name)}</button>`)
      .join(
        "",
      )}<hr><button onclick="edit(${id})">แก้ไข</button><button class="s" onclick="remove(${id})">ลบ</button><button class="s" onclick="dlg.close()">ปิด</button>`;
  $("#dlg").open || $("#dlg").showModal();
}
function show(status) {
  fs = status;
  q = "";
  sessionStorage.fs = status;
  location.href = "tasks.html";
}
function chips(k, title, v) {
  return `<b>${title}</b><div class="chips">${Object.entries(L[k])
    .map(
      ([a, b]) =>
        `<label><input type="radio" name="${k}" value="${a}" ${a == v ? "checked" : ""}><span>${b}</span></label>`,
    )
    .join("")}</div>`;
}
function due() {
  const d = $("#dd").value,
    v = d && $("#dt").value ? d + "T" + $("#dt").value : "";
  $("#dlg [name=due]").value = v;
  $("#th").textContent = v
    ? "ส่ง" +
      new Date(v).toLocaleDateString("th-TH", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }) +
      " เวลา " +
      v.slice(11) +
      " น."
    : "";
}
function quick(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  $("#dd").value = d.toLocaleDateString("sv");
  due();
}
function edit(id, day) {
  const now = new Date().toLocaleDateString("sv"),
    t = find(id) || {
      due: day ? day + "T23:59" : "",
      assigned: day && day < now ? day : now,
      importance: "medium",
      difficulty: "medium",
      status: "todo",
    };
  const inp = (n, l, type = "text", x = "") =>
    `<label>${l}<input name="${n}" type="${type}" value="${esc(t[n])}" ${x}></label>`;
  $("#dlg").innerHTML =
    `<form><h3>${id ? "แก้ไขงาน" : "เพิ่มงานใหม่"}</h3>${inp("title", "1. งานอะไร", "text", 'required maxlength="150" placeholder="เช่น รายงานบทที่ 1"')}${inp("course", "2. วิชาอะไร", "text", 'required list="courses" placeholder="พิมพ์หรือเลือกวิชา"')}<datalist id="courses">${[...new Set(D.tasks.map((x) => x.course))].map((c) => `<option value="${esc(c)}">`).join("")}</datalist>
 <b>3. ส่งเมื่อไร</b><div>${[
   ["วันนี้", 0],
   ["พรุ่งนี้", 1],
   ["อีก 3 วัน", 3],
   ["อีก 1 สัปดาห์", 7],
 ]
   .map(([l, n]) => `<button type="button" class="s" onclick="quick(${n})">${l}</button>`)
   .join(
     "",
   )}</div><div style="display:flex;gap:8px"><label style="flex:2">วันที่<input type="date" id="dd" required value="${(t.due || "").slice(0, 10)}" onchange="due()"></label><label style="flex:1">เวลา<input type="time" id="dt" required value="${(t.due || "").slice(11, 16) || "23:59"}" onchange="due()"></label></div><input type="hidden" name="due" value="${t.due || ""}"><p id="th" style="margin:0 0 12px;color:var(--b)"></p>
 ${chips("importance", "4. สำคัญแค่ไหน", t.importance)}${chips("difficulty", "5. ยากแค่ไหน", t.difficulty)}
 <details><summary>รายละเอียดเพิ่มเติม (ไม่บังคับ)</summary><label>รายละเอียด<textarea name="detail">${esc(t.detail)}</textarea></label>${inp("teacher", "อาจารย์ผู้สอน")}${inp("assigned", "วันที่ได้รับมอบหมาย", "date", "required")}<label>สถานะ${sel("status", t.status)}</label><label>แนบไฟล์ (ไม่เกิน 1 MB)<input type="file" name="file"></label></details>
 <div style="position:sticky;bottom:-24px;background:#fff;padding:12px 0;display:flex;gap:8px"><button style="flex:2">บันทึกงาน</button><button type="button" class="s" style="flex:1" onclick="dlg.close()">ยกเลิก</button></div></form>`;
  due();
  $("#dlg").open || $("#dlg").showModal();
  $("#dlg form").onsubmit = guard(async (e) => {
    e.preventDefault();
    const btn = e.submitter;
    btn.disabled = true;
    try {
      const f = new FormData(e.target),
        file = f.get("file");
      f.delete("file");
      const saved = await api(
        id ? "tasks/" + id : "tasks",
        id ? "PUT" : "POST",
        Object.fromEntries(f),
      );
      id = saved.id;
      $("#dlg").close();
      let warn;
      if (file.size) {
        const u = new FormData();
        u.append("file", file);
        u.append("task_id", id);
        await api("files", "POST", u).catch((x) => (warn = x));
      }
      await load();
      toast(warn ? "บันทึกงานแล้ว แต่แนบไฟล์ไม่สำเร็จ: " + warn.message : "บันทึกงานสำเร็จ", warn);
    } finally {
      btn.disabled = false;
    }
  });
}
function filtered() {
  return sorted().filter(
    (t) =>
      (!fs || t.status == fs) &&
      [t.title, t.detail, t.course, t.teacher].join(" ").toLowerCase().includes(q.toLowerCase()),
  );
}
function chart(id, type, labels, data) {
  charts.push(
    new Chart($("#" + id), {
      type,
      data: {
        labels,
        datasets: [
          {
            label: "จำนวนงาน",
            data,
            backgroundColor: [
              "#2547d0",
              "#7446c9",
              "#a9b4f2",
              "#c4a7ee",
              "#4f6ee0",
              "#9a78d8",
              "#32418f",
            ],
          },
        ],
      },
      options: {
        scales: type == "bar" ? { y: { beginAtZero: true, ticks: { precision: 0 } } } : {},
      },
    }),
  );
}
const count = (k, v) => D.tasks.filter((t) => t[k] == v).length;
const canvas = (id, title) => box(title, `<canvas id="${id}"></canvas>`);

function rules() {
  const c = (bg, t, d) =>
    `<div style="background:${bg};border-radius:14px;padding:12px;color:#1d1d24"><b>${t}</b><br><small>${d}</small></div>`;
  const row = (t, d) =>
    `<tr><th style="display:table-cell">${t}</th><td style="display:table-cell">${d}</td></tr>`;
  $("#dlg").innerHTML =
    `<h3>ระบบจัดกลุ่มงานอย่างไร</h3><p>ถามแค่ 2 ข้อ</p><p>⭐ <b>สำคัญไหม</b><br>ความสำคัญสูง หรือปานกลางแต่ยาก</p><p>⏰ <b>ด่วนไหม</b><br>เหลือไม่เกิน 3 วัน (งานยาก 5 วัน) หรือเลยกำหนด</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${c("#ffe3e3", "ทำก่อน", "สำคัญ + ด่วน")}${c("#e3e9ff", "วางแผน", "สำคัญ + ไม่ด่วน")}${c("#fff1cc", "จัดการตามเหมาะสม", "ไม่สำคัญ + ด่วน")}${c("#ececf0", "ทำทีหลังได้", "ไม่สำคัญ + ไม่ด่วน")}</div><details><summary>ดูวิธีคิดคะแนน (ยิ่งมาก ยิ่งทำก่อน)</summary><table><tbody>${row("ความสำคัญ", "สูง 30<br>ปานกลาง 20<br>ต่ำ 10")}${row("เวลาที่เหลือ", "เลยกำหนด 50<br>ไม่เกิน 1 วัน 40<br>ไม่เกิน 3 วัน 30<br>ไม่เกิน 7 วัน 15<br>มากกว่านั้น 0")}${row("ความยาก", "ยาก 15<br>ปานกลาง 10<br>ง่าย 5")}${row("ยังไม่เริ่มทำ", "+5")}</tbody></table></details><p><b>ตัวอย่าง:</b> สำคัญสูง เหลือ 2 วัน ยากปานกลาง ยังไม่เริ่ม<br>30 + 30 + 10 + 5 = <b>75 คะแนน</b> อยู่กลุ่ม “ทำก่อน”</p><p><small>งานที่เสร็จแล้วไม่ถูกจัดกลุ่ม</small></p><button onclick="dlg.close()">เข้าใจแล้ว</button>`;
  $("#dlg").showModal();
}
const col = (id) =>
  ["#3656e8", "#7a4be0", "#0f7a5f", "#c2410c", "#be185d", "#0e7490", "#8a5a00", "#475569"][id % 8];
const legend = (y, m) => {
  const k = `${y}-${String(m + 1).padStart(2, "0")}`;
  return box(
    "งานเดือนนี้",
    D.tasks
      .filter((t) => t.due.startsWith(k))
      .sort((a, b) => a.due.localeCompare(b.due))
      .map(
        (t) =>
          `<p style="margin:6px 0;cursor:pointer" onclick="detail(${t.id})"><span style="display:inline-block;width:14px;height:14px;border-radius:4px;margin-right:8px;background:${col(t.id)}"></span><b>วันที่ ${+t.due.slice(8, 10)}</b> เวลา ${t.due.slice(11)} น. ${esc(t.title)}${t.status == "done" ? " (เสร็จแล้ว)" : ""}</p>`,
      )
      .join("") || "<p>ไม่มีงานในเดือนนี้</p>",
  );
};
function focusCard() {
  const t = sorted().find((x) => x.status != "done"),
    today = new Date().toLocaleDateString("th-TH", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
  return `<p style="margin-top:-14px;color:var(--mute)">${today}</p><div ${t ? "" : "hidden"} class="card" style="background:linear-gradient(135deg,var(--b),var(--p));color:#fff">${t ? `<small>งานที่ควรทำตอนนี้</small><h2 style="margin:4px 0">${esc(t.title)}</h2><p style="margin:0 0 12px">${esc(t.course)} | ${t.hours < 0 ? "เลยกำหนดแล้ว" : t.hours < 24 ? "เหลือ " + Math.ceil(t.hours) + " ชั่วโมง" : "เหลือ " + Math.ceil(t.hours / 24) + " วัน"}</p><button class="s" onclick="detail(${t.id})">ดูงาน</button><button class="s" onclick="setStatus(${t.id},'done')">ทำเสร็จแล้ว</button>` : ""}</div>`;
}
function progress() {
  const all = D.tasks.length,
    done = count("status", "done"),
    pc = all ? Math.round((done * 100) / all) : 0;
  return `<div class="card"><div style="display:flex;justify-content:space-between"><b>ความคืบหน้า</b><b style="color:var(--b)">${pc}%</b></div><div role="progressbar" aria-valuenow="${pc}" aria-valuemin="0" aria-valuemax="100" style="height:12px;border-radius:9px;background:#ececf0;overflow:hidden;margin:10px 0 6px"><div class="fill" style="height:100%;width:${pc}%;background:linear-gradient(90deg,var(--b),var(--p))"></div></div><small>เสร็จแล้ว ${done} จาก ${all} งาน</small></div>`;
}
// ===== Pomodoro =====
const MODES = { work: ["โฟกัส", 25], short: ["พักสั้น", 5], long: ["พักยาว", 15] };
let pomo = { mode: "work", left: 1500, end: null, rounds: 0, task: "", msg: "" };
try {
  pomo = JSON.parse(localStorage.getItem("pomodoro")) || pomo;
} catch {}
function pomoSave() {
  try { localStorage.setItem("pomodoro", JSON.stringify(pomo)); } catch {}
}
const pomoLeft = () =>
  pomo.end ? Math.max(0, Math.ceil((pomo.end - Date.now()) / 1000)) : pomo.left;
function pomoMode(mode, msg = "") {
  Object.assign(pomo, { mode, left: MODES[mode][1] * 60, end: null, msg });
  pomoSave();
  pomoDraw();
}
function pomoToggle() {
  if (pomo.end) {
    pomo.left = pomoLeft();
    pomo.end = null;
  } else {
    pomo.end = Date.now() + pomo.left * 1000;
    pomo.msg = "";
  }
  pomoSave();
  pomoDraw();
}
function pomoDraw() {
  // ครบเวลาแล้วสลับโหมดให้ ครบ 4 รอบได้พักยาว
  if (pomo.end && !pomoLeft()) {
    if (pomo.mode == "work") {
      pomo.rounds++;
      return pomoMode(pomo.rounds % 4 ? "short" : "long", "ครบเวลาโฟกัสแล้ว พักได้เลย");
    }
    return pomoMode("work", "หมดเวลาพัก เริ่มรอบใหม่ได้");
  }
  const el = $("#time");
  if (!el) return;
  const r = pomoLeft();
  el.textContent = String(Math.floor(r / 60)).padStart(2, "0") + ":" + String(r % 60).padStart(2, "0");
  $("#start").textContent = pomo.end ? "หยุดชั่วคราว" : "เริ่มจับเวลา";
  $("#msg").textContent = pomo.msg;
  $("#rounds").textContent = `โฟกัสครบแล้ว ${pomo.rounds} รอบ`;
  Object.keys(MODES).forEach((k) => ($("#m-" + k).className = k == pomo.mode ? "" : "s"));
}
function pomoView() {
  setTimeout(pomoDraw);
  return `<div class="card" style="max-width:600px;text-align:center">
    <div>${Object.entries(MODES)
      .map(([k, [name, min]]) => `<button id="m-${k}" onclick="pomoMode('${k}')">${name} ${min} นาที</button>`)
      .join("")}</div>
    <div id="time" style="font-size:clamp(64px,12vw,96px);font-weight:700;font-variant-numeric:tabular-nums"></div>
    <select onchange="pomo.task=this.value;pomoSave()"><option value="">เลือกงานที่จะทำ (ไม่บังคับ)</option>${D.tasks
      .filter((t) => t.status != "done")
      .map((t) => `<option value="${t.id}" ${t.id == pomo.task ? "selected" : ""}>${esc(t.title)}</option>`)
      .join("")}</select>
    <p><button id="start" onclick="pomoToggle()"></button><button class="s" onclick="pomoMode(pomo.mode)">เริ่มใหม่</button></p>
    <p id="msg" role="status"></p><small id="rounds"></small>
  </div>`;
}
setInterval(pomoDraw, 500);

const views = {
  dash() {
    const card = (l, n, go) =>
      `<div class="card" role="button" tabindex="0" style="cursor:pointer" onclick="${go}" onkeydown="if(event.key=='Enter')this.click()">${l}<div class="num">${n}</div></div>`;
    return `${focusCard()}<div class="grid">${card("งานทั้งหมด", D.tasks.length, "show('')")}${Object.entries(
      L.status,
    )
      .map(([k, v]) => card(v, count("status", k), `show('${k}')`))
      .join("")}${card("ใกล้กำหนด", near().length, "location.href='calendar.html'")}</div>${progress()}`;
  },
  tasks: () =>
    `<button onclick="edit()">เพิ่มงาน</button> <input placeholder="ค้นหางาน วิชา อาจารย์" value="${esc(q)}" oninput="q=this.value;list.innerHTML=table(filtered())"> <select onchange="fs=this.value;render()"><option value="">ทุกสถานะ</option>${Object.entries(
      L.status,
    )
      .map(([k, v]) => `<option value="${k}" ${k == fs ? "selected" : ""}>${v}</option>`)
      .join("")}</select><div class="card" id="list">${table(filtered())}</div>`,
  matrix: () =>
    `<div class="grid mx" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">${[4]
      .map((n) =>
        box(
          Q[n],
          sorted()
            .filter((t) => t.quadrant == n)
            .map(
              (t) =>
                `<p><button class="s" onclick="detail(${t.id})">${esc(t.title)}</button> ${t.score} คะแนน<br><small>${t.reason}</small></p>`,
            )
            .join("") || "<p>ไม่มีงาน</p>",
        ),
      )
      .join("")}</div><p><button class="s" onclick="rules()">ⓘ ระบบจัดกลุ่มงานอย่างไร</button></p>`,
  cal() {
    const y = month.getFullYear(),
      m = month.getMonth(),
      p = (n) => String(n).padStart(2, "0");
    let cells =
      ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"].map((d) => `<b>${d}</b>`).join("") +
      "<i></i>".repeat(new Date(y, m, 1).getDay());
    for (let d = 1; d <= new Date(y, m + 1, 0).getDate(); d++) {
      const k = `${y}-${p(m + 1)}-${p(d)}`;
      cells += `<div class="day"><button class="s" title="เพิ่มงานวันนี้" onclick="edit(0,'${k}')">${d}</button>${D.tasks
        .filter((t) => t.due.startsWith(k))
        .map(
          (t) =>
            `<button class="ev" style="background:${col(t.id)};${t.status == "done" ? "opacity:.5;text-decoration:line-through" : ""}" onclick="detail(${t.id})">${esc(t.title)}</button>`,
        )
        .join("")}</div>`;
    }
    const nav = (n) => `month=new Date(${y},${m + n},1);render()`;
    return `<button class="s" onclick="${nav(-1)}">ก่อนหน้า</button> <b>${month.toLocaleDateString("th-TH", { month: "long", year: "numeric" })}</b> <button class="s" onclick="${nav(1)}">ถัดไป</button><div class="cal">${cells}</div>${legend(y, m)}${box("ใกล้ถึงกำหนดส่ง", table(near()))}`;
  },
  stats: () =>
    views.matrix() +
    `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(280px,1fr))">${canvas("c1", "ตามสถานะ")}${canvas("c2", "ตามความสำคัญ")}${canvas("c3", "ตามความยาก")}${canvas("c4", "งานค้างตามช่วงกำหนดส่ง")}</div>${box("ควรเร่งดำเนินการ (เร่งด่วน)", table(sorted().filter((t) => t.urgent)))}`,
  docs: () => pomoView(),
};
function send(e, url, msg) {
  e.preventDefault();
  act(url, "PUT", Object.fromEntries(new FormData(e.target)), msg);
}
const out = () => {
  token = "";
  delete sessionStorage.token;
  D = null;
  location.hash = "";
  render();
};
const logout = guard(async () => {
  await api("logout", "POST");
  out();
});
function party() {
  if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  for (let i = 0; i < 80; i++) {
    const c = document.createElement("i");
    c.className = "conf";
    c.style.cssText = `left:${Math.random() * 100}vw;background:hsl(${210 + Math.random() * 130},80%,62%);animation-delay:${Math.random() * 0.4}s`;
    document.body.append(c);
    setTimeout(() => c.remove(), 2400);
  }
}
function welcome() {
  location.href = "index.html";
}
function render() {
  charts.forEach((c) => c.destroy());
  charts = [];
  if (!token) return welcome();
  if (!D)
    return ($("#app").innerHTML =
      '<p>กำลังโหลด หรือเชื่อมต่อไม่ได้ <button onclick="load()">ลองใหม่</button></p>');
  const page = document.body.dataset.page;
  $("#app").innerHTML = `<nav><b>${esc(D.me.name)}</b>${Object.entries(PAGES)
    .map(
      ([k, v]) => `<a href="${FILES[k]}" class="${k == page ? "on" : ""}">${ico(k)}<span>${v}</span></a>`,
    )
    .join(
      "",
    )}</nav><main><h2>${PAGES[page] || MORE[page]}</h2>${views[page]()}<p style="text-align:right"><button class="s" onclick="resetData()">ล้างข้อมูลทั้งหมด</button></p></main>`;
  if (!window.Chart) return;
  const s = () =>
    chart(
      "c1",
      "doughnut",
      Object.values(L.status),
      Object.keys(L.status).map((k) => count("status", k)),
    );
  if (page == "dash") s();
  if (page == "stats") {
    s();
    ["importance", "difficulty"].forEach((k, i) =>
      chart(
        "c" + (i + 2),
        "bar",
        Object.values(L[k]),
        Object.keys(L[k]).map((v) => count(k, v)),
      ),
    );
    const r = [
      [-1e9, 0],
      [0, 72],
      [72, 168],
      [168, 336],
      [336, 1e9],
    ];
    chart(
      "c4",
      "bar",
      ["เลยกำหนด", "0–3 วัน", "3–7 วัน", "7–14 วัน", "เกิน 14 วัน"],
      r.map(
        ([a, b]) => D.tasks.filter((t) => t.status != "done" && t.hours >= a && t.hours < b).length,
      ),
    );
  }
}
onhashchange = () => {
  $("#dlg").close();
  load();
};
setInterval(() => {
  if (token && !$("#dlg").open && ["dash", "stats"].includes(document.body.dataset.page))
    load();
}, 60000);
sessionStorage.removeItem("fs");
save();
load();

// ลูกเล่น: ข้อความชม และตัวเลขวิ่งตอนเปิดหน้า
function praise() {
  const words = ["เยี่ยมมาก! เสร็จไปอีกงาน 🎉", "เก่งมาก! ไปต่อเลย 🚀", "สุดยอด! งานลดลงแล้ว ✨"];
  return words[Math.floor(Math.random() * words.length)];
}
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  document.body.classList.add("intro");
  setTimeout(() => document.body.classList.remove("intro"), 1500);
  document.querySelectorAll(".num").forEach((el) => {
    const end = Number(el.textContent);
    let step = 0;
    const timer = setInterval(() => {
      el.textContent = Math.round((end * ++step) / 20);
      if (step === 20) clearInterval(timer);
    }, 35);
  });
}