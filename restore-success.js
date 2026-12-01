const fs = require("fs");
const path = require("path");
const DATA = path.join(__dirname, "data");
const CHANNEL_FILE = path.join(DATA, "channels.json");

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (e) {
    return fallback;
  }
}

const channelData = readJson(CHANNEL_FILE, { channelSeq: 0, channels: [] });
const recordData = readJson(path.join(DATA, "order-records.json"), { records: [] });
const accountData = readJson(path.join(DATA, "order-accounts.json"), { accounts: [] });

channelData.channels = channelData.channels || [];
recordData.records = recordData.records || [];
accountData.accounts = accountData.accounts || [];

function doctorKey(doctor) {
  doctor = doctor || {};
  if (doctor.unique_code) return "code:" + String(doctor.unique_code);
  if (doctor.id != null && String(doctor.id) !== "") return "id:" + String(doctor.id);
  return "name:" + String(doctor.doctorname || "");
}

function lockKey(doctorName, patientName, accountName) {
  return [doctorName || "", patientName || "", accountName || ""].join("\u0001");
}

// 当前面板已存在的已锁单
const liveSet = new Set();
channelData.channels.forEach(function (ch) {
  (ch.orders || []).forEach(function (o) {
    if (o.locked) liveSet.add(lockKey(ch.doctor && ch.doctor.doctorname, o.patientName, o.accountName));
  });
});

// 收集可恢复：成功记录里 医生+就诊人+账号 唯一、且面板中不存在，按时间倒序
const byKey = new Map();
recordData.records.forEach(function (r) {
  if (!r || !r.success) return;
  const k = lockKey(r.doctorName, r.patientName, r.accountName);
  if (liveSet.has(k)) return;
  const prev = byKey.get(k);
  if (!prev || String(r.at) > String(prev.at)) byKey.set(k, r);
});
const candidates = Array.from(byKey.values()).sort(function (a, b) {
  return String(b.at).localeCompare(String(a.at));
});

function lockNoOf(r) {
  const ok = (r.attempts || []).find(function (a) {
    return a.ok;
  });
  const msg = (ok && ok.message) || "";
  const m = msg.match(/([A-Z0-9]{20,})\s*$/);
  return (m && m[1]) || "";
}

function isoAt(r) {
  const ok = (r.attempts || []).find(function (a) {
    return a.ok && a.at;
  });
  return (ok && ok.at) || r.at || "";
}

function buildOrder(r) {
  const account = accountData.accounts.find(function (a) {
    return a.nickname === r.accountName;
  });
  const patient = account && (account.patients || []).find(function (p) {
    return p.username === r.patientName;
  });
  return {
    accountId: account ? String(account.id) : "",
    accountName: r.accountName || (account && account.nickname) || "",
    patientId: patient ? patient.userid : "",
    patientName: r.patientName || "",
    userelation: (patient && patient.userelation) || "",
    points: [],
    locked: true,
    orderNo: lockNoOf(r),
    lockedAt: isoAt(r),
    lockedSlot: {
      hospitalname: r.hospitalname || "",
      deptname: r.deptname || "",
      workdate: r.workdate || "",
      periodname: r.periodname || "",
      starttime: r.starttime || ""
    },
    blocked: false,
    blockReason: "",
    hold: false,
    attempts: (r.attempts || []).map(function (a) {
      return { ok: Boolean(a.ok), message: a.message || "", at: a.at || "", requestedAt: a.requestedAt || "" };
    })
  };
}

function channelForDoctor(doctorName) {
  // 优先并入该医生现有的任意通道（running/hit/stopped），确保重启后不会被合并逻辑丢弃
  const found = channelData.channels.find(function (ch) {
    return ch.doctor && ch.doctor.doctorname === doctorName;
  });
  if (found) return found;
  const ch = {
    id: "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    doctor: { doctorname: doctorName || "", pictureurl: "" },
    slots: [],
    intervalMs: 1000,
    status: "hit",
    running: false,
    busy: false,
    startedAt: "",
    lastAt: "",
    lastError: "",
    polls: 0,
    skipped: 0,
    watch: [],
    hit: [],
    orders: [],
    orderAnnounced: "",
    timer: null,
    abort: null
  };
  channelData.channels.push(ch);
  return ch;
}

const mode = process.argv[2] || "list";
const picks = process.argv.slice(3);

if (mode === "list") {
  console.log("可恢复的成功记录（面板中缺失）共 " + candidates.length + " 条，按时间倒序：");
  candidates.forEach(function (r, i) {
    console.log("  [" + (i + 1) + "] " + r.doctorName + " / 微信:" + r.accountName + " / 就诊人:" + r.patientName + " / " + r.workdate + " " + r.periodname + " " + r.starttime + " / 记录:" + r.at);
  });
  console.log("\n恢复命令示例：node restore-success.js apply 1 2 3   （或 apply all）");
  process.exit(0);
}

if (mode === "apply") {
  let chosen;
  if (picks[0] === "all") chosen = candidates;
  else chosen = picks.map(function (n) { return candidates[Number(n) - 1]; }).filter(Boolean);
  if (!chosen.length) {
    console.log("没有匹配的记录编号");
    process.exit(1);
  }
  // 备份
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backup = path.join(DATA, "channels.restore-backup-" + stamp + ".json");
  fs.writeFileSync(backup, JSON.stringify(channelData, null, 0));
  console.log("已备份原 channels.json -> " + path.basename(backup));

  let added = 0;
  chosen.forEach(function (r) {
    const ch = channelForDoctor(r.doctorName);
    ch.orders = ch.orders || [];
    const order = buildOrder(r);
    const dup = ch.orders.some(function (o) {
      return String(o.accountId) === String(order.accountId) && String(o.patientId) === String(order.patientId);
    });
    if (dup) return;
    ch.orders.push(order);
    ch.status = "hit";
    added += 1;
    console.log("  + 恢复: " + r.doctorName + " / " + r.patientName + " / " + r.workdate + " " + r.periodname + " " + r.starttime);
  });
  fs.writeFileSync(CHANNEL_FILE, JSON.stringify(channelData));
  console.log("\n完成，共恢复 " + added + " 条，已写回 channels.json。请重启监控服务以加载。");
}
