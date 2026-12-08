/**
 * 按就诊人姓名，从本地 order-records / order-logs 恢复「已成功」展示。
 * 不访问外网，只改当前目录 data/channels.json。
 *
 * 用法（在 server 目录执行）：
 *   node restore-patient-success.js 白玉商
 *   node restore-patient-success.js 白玉商 --dry
 *   node restore-patient-success.js 白玉商 --force
 *
 * --dry   只预览，不写文件
 * --force 即使已是 locked 也用最新成功记录覆盖
 *
 * 说明：请在【线上 server 目录】执行；或先把线上
 * data/channels.json、data/order-records.json、order-logs/ 拷到本机后再跑。
 */
const fs = require("fs");
const path = require("path");

const DATA = path.join(__dirname, "data");
const CHANNEL_FILE = path.join(DATA, "channels.json");
const RECORD_FILE = path.join(DATA, "order-records.json");
const ACCOUNT_FILE = path.join(DATA, "order-accounts.json");
const ORDER_LOG_DIR = path.join(__dirname, "order-logs");

const patientName = String(process.argv[2] || "").trim();
const dry = process.argv.includes("--dry");
const force = process.argv.includes("--force");

if (!patientName) {
  console.log("请传入就诊人姓名，例如：node restore-patient-success.js 白玉商");
  process.exit(1);
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    return fallback;
  }
}

function writeJson(file, data) {
  const temp = file + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(data));
  fs.renameSync(temp, file);
}

function pickOrderNo(text) {
  const m = String(text || "").match(/锁号成功\s+([A-Z0-9]{18,})/);
  if (m) return m[1];
  const m2 = String(text || "").match(/([A-Z]\d{2,}[A-Z0-9]{10,})\s*$/);
  return (m2 && m2[1]) || "";
}

function fromRecord(r) {
  const ok = (r.attempts || []).find(function (a) {
    return a.ok;
  });
  const msg = (ok && ok.message) || "";
  return {
    source: "order-records",
    at: (ok && ok.at) || r.at || "",
    doctorName: r.doctorName || "",
    accountName: r.accountName || "",
    patientName: r.patientName || patientName,
    hospitalname: r.hospitalname || "",
    deptname: r.deptname || "",
    workdate: r.workdate || "",
    periodname: r.periodname || "",
    starttime: r.starttime || "",
    orderNo: pickOrderNo(msg) || "",
    attempts: r.attempts || []
  };
}

function loadRecordHits() {
  const data = readJson(RECORD_FILE, { records: [] });
  return (data.records || []).filter(function (r) {
    return r && r.success && String(r.patientName || "") === patientName;
  }).map(fromRecord);
}

function loadLogHits() {
  const hits = [];
  if (!fs.existsSync(ORDER_LOG_DIR)) return hits;
  fs.readdirSync(ORDER_LOG_DIR).filter(function (name) {
    return /\.log$/i.test(name);
  }).sort().forEach(function (name) {
    const text = fs.readFileSync(path.join(ORDER_LOG_DIR, name), "utf8");
    text.split(/={10,}/).forEach(function (block) {
      if (!block.includes(patientName)) return;
      if (!/下单结果：成功|锁号成功/.test(block)) return;
      const doctor = (block.match(/医生【([^】]+)】/) || [])[1] || "";
      const account = (block.match(new RegExp(patientName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\(([^)]+)\\)")) || [])[1] || "";
      const successLine = (block.match(/[^\n]*下单结果：成功[^\n]*/) || block.match(/[^\n]*锁号成功[^\n]*/) || [""])[0];
      const orderNo = pickOrderNo(successLine);
      const slotLine = block.match(/本轮下单[^\n]*?(\d{4}-\d{2}-\d{2})\s+(\S+)\s+(\d{1,2}:\d{2})/);
      const stamp = (block.match(/(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}\.\d+)/) || [])[1] || "";
      hits.push({
        source: "order-logs/" + name,
        at: stamp,
        doctorName: doctor,
        accountName: account,
        patientName: patientName,
        hospitalname: "",
        deptname: "",
        workdate: slotLine ? slotLine[1] : "",
        periodname: slotLine ? slotLine[2] : "",
        starttime: slotLine ? slotLine[3] : "",
        orderNo: orderNo,
        attempts: [{ ok: true, message: successLine || ("锁号成功 " + orderNo), at: stamp }]
      });
    });
  });
  return hits;
}

function findAccountPatient(accountName) {
  const data = readJson(ACCOUNT_FILE, { accounts: [] });
  let account = (data.accounts || []).find(function (item) {
    return String(item.nickname || "") === String(accountName || "");
  });
  if (!account) {
    account = (data.accounts || []).find(function (item) {
      return (item.patients || []).some(function (p) {
        return String(p.username || "") === patientName;
      });
    }) || null;
  }
  const patient = account
    ? ((account.patients || []).find(function (p) {
      return String(p.username || "") === patientName;
    }) || null)
    : null;
  return { account: account, patient: patient };
}

function listChannelOrders(channelData) {
  const found = [];
  (channelData.channels || []).forEach(function (ch) {
    (ch.orders || []).forEach(function (order) {
      if (String(order.patientName || "") === patientName) found.push({ channel: ch, order: order });
    });
  });
  return found;
}

function applyHit(target, hit) {
  const pack = findAccountPatient(hit.accountName || target.order.accountName);
  const point = (target.order.points || [])[0] || {};
  const oldSlot = target.order.lockedSlot || {};
  target.order.locked = true;
  target.order.blocked = false;
  target.order.blockReason = "";
  target.order.orderNo = hit.orderNo || target.order.orderNo || "";
  target.order.lockedAt = hit.at || target.order.lockedAt || new Date().toISOString();
  target.order.lockedSlot = {
    hospitalname: hit.hospitalname || point.hospitalname || oldSlot.hospitalname || "",
    deptname: hit.deptname || point.deptname || oldSlot.deptname || "",
    workdate: hit.workdate || point.workdate || oldSlot.workdate || "",
    periodname: hit.periodname || point.periodname || oldSlot.periodname || "",
    starttime: hit.starttime || oldSlot.starttime || ""
  };
  if (pack.account) {
    if (!target.order.accountId) target.order.accountId = String(pack.account.id);
    if (!target.order.accountName) target.order.accountName = pack.account.nickname || "";
  }
  if (pack.patient) {
    if (!target.order.patientId) target.order.patientId = pack.patient.userid;
    if (!target.order.userelation) target.order.userelation = pack.patient.userelation || "";
  }
  if ((!target.order.points || !target.order.points.length) && target.order.lockedSlot.workdate) {
    target.order.points = [{
      starttime: "随机号点",
      workdate: target.order.lockedSlot.workdate,
      periodname: target.order.lockedSlot.periodname,
      hospitalname: target.order.lockedSlot.hospitalname,
      deptname: target.order.lockedSlot.deptname
    }];
  }
  target.order.attempts = (hit.attempts || []).map(function (a) {
    return {
      ok: Boolean(a.ok),
      message: a.message || "",
      at: a.at || "",
      requestedAt: a.requestedAt || ""
    };
  });
  if (!target.order.attempts.length && target.order.orderNo) {
    target.order.attempts = [{
      ok: true,
      message: [target.order.lockedSlot.workdate, target.order.lockedSlot.periodname, target.order.lockedSlot.starttime, "锁号成功", target.order.orderNo].filter(Boolean).join(" "),
      at: target.order.lockedAt
    }];
  }
}

const hits = loadRecordHits().concat(loadLogHits()).sort(function (a, b) {
  return String(b.at).localeCompare(String(a.at));
});

console.log("就诊人：" + patientName);
console.log("成功线索：" + hits.length + " 条");
if (!hits.length) {
  console.log("本地没有找到该就诊人的成功锁号记录。");
  console.log("请到线上 server 目录执行本脚本，或先拷贝线上 data/order-records.json、order-logs、channels.json。");
  process.exit(2);
}
hits.forEach(function (hit, i) {
  console.log(
    "  [" + (i + 1) + "] " + hit.source +
    " / 医生:" + (hit.doctorName || "?") +
    " / 微信:" + (hit.accountName || "?") +
    " / " + [hit.workdate, hit.periodname, hit.starttime].filter(Boolean).join(" ") +
    " / 单号:" + (hit.orderNo || "?") +
    " / " + (hit.at || "?")
  );
});

const channelData = readJson(CHANNEL_FILE, { channelSeq: 0, channels: [] });
const live = listChannelOrders(channelData);
console.log("channels 同名条目：" + live.length);
live.forEach(function (item, i) {
  console.log(
    "  (" + (i + 1) + ") " + item.channel.id +
    " / " + ((item.channel.doctor && item.channel.doctor.doctorname) || "?") +
    " / locked=" + Boolean(item.order.locked) +
    " / 单号:" + (item.order.orderNo || "-")
  );
});

const best = hits[0];
let targets = live.filter(function (item) {
  return force || !item.order.locked || !item.order.orderNo;
});

if (!targets.length && live.length) {
  console.log("该就诊人在 channels 里已是成功状态，无需恢复。覆盖请加 --force");
  process.exit(0);
}

if (!targets.length) {
  let channel = (channelData.channels || []).find(function (ch) {
    return ch.doctor && String(ch.doctor.doctorname || "") === String(best.doctorName || "");
  });
  if (!channel) {
    channel = {
      id: "r" + Date.now().toString(36),
      doctor: { doctorname: best.doctorName || "", pictureurl: "" },
      slots: [],
      intervalMs: 1000,
      status: "running",
      startedAt: best.at || "",
      lastAt: "",
      lastError: "",
      polls: 0,
      skipped: 0,
      watch: [],
      hit: null,
      orders: []
    };
    channelData.channels.push(channel);
    console.log("未找到原通道，已新建 " + channel.id);
  }
  const pack = findAccountPatient(best.accountName);
  const order = {
    accountId: pack.account ? String(pack.account.id) : "",
    accountName: best.accountName || (pack.account && pack.account.nickname) || "",
    patientId: pack.patient ? pack.patient.userid : "",
    patientName: patientName,
    userelation: (pack.patient && pack.patient.userelation) || "",
    points: [],
    locked: false,
    orderNo: "",
    lockedAt: "",
    lockedSlot: null,
    blocked: false,
    blockReason: "",
    hold: false,
    attempts: []
  };
  channel.orders = channel.orders || [];
  channel.orders.push(order);
  targets = [{ channel: channel, order: order }];
}

targets.forEach(function (target) {
  applyHit(target, best);
  console.log(
    "恢复目标 -> " + target.channel.id +
    " / " + ((target.channel.doctor && target.channel.doctor.doctorname) || best.doctorName) +
    " / " + patientName +
    " / " + [target.order.lockedSlot.workdate, target.order.lockedSlot.periodname, target.order.lockedSlot.starttime].filter(Boolean).join(" ") +
    " / " + target.order.orderNo
  );
});

if (dry) {
  console.log("dry-run 完成，未写入。");
  process.exit(0);
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const backup = path.join(DATA, "channels.restore-patient-" + stamp + ".json");
fs.writeFileSync(backup, fs.readFileSync(CHANNEL_FILE));
writeJson(CHANNEL_FILE, channelData);
console.log("已备份：" + path.basename(backup));
console.log("已写回 channels.json。请重启 Node 服务后查看「已成功」。");
