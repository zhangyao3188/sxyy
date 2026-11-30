const http = require("http");
const fs = require("fs");
const path = require("path");
const { callApi } = require("./uhapi");
const slots = require("./slots");
let env = require("./env");

const PORT = Number(process.env.PORT) || 3780;
const PUBLIC_DIR = path.join(__dirname, "public");
const LOG_DIR = path.join(__dirname, "logs");

const state = {
  pushToken: "",
  channels: new Map(),
  channelSeq: 0,
  hits: []
};

const sseClients = new Set();

function configuredTokens() {
  const list = Array.isArray(env.pushTokens) ? env.pushTokens : [env.pushTokens];
  return list.map(function (item) {
    return String(item || "").trim();
  }).filter(Boolean);
}

function reloadEnv() {
  try {
    delete require.cache[require.resolve("./env")];
    env = require("./env");
    console.log("推送 token 已更新，当前 " + configuredTokens().length + " 个");
  } catch (error) {
    console.log("推送 token 更新失败，仍使用上一次配置：" + error.message);
  }
}

let envReloadTimer = null;
fs.watch(__dirname, function (eventType, filename) {
  if (filename !== "env.js") return;
  clearTimeout(envReloadTimer);
  envReloadTimer = setTimeout(reloadEnv, 300);
});

function nowText() {
  const date = new Date();
  const pad = function (value, size) {
    return String(value).padStart(size || 2, "0");
  };
  return (
    date.getFullYear() +
    "-" +
    pad(date.getMonth() + 1) +
    "-" +
    pad(date.getDate()) +
    " " +
    pad(date.getHours()) +
    ":" +
    pad(date.getMinutes()) +
    ":" +
    pad(date.getSeconds()) +
    "." +
    pad(date.getMilliseconds(), 3)
  );
}

function broadcast(event, data) {
  const payload = "event: " + event + "\ndata: " + JSON.stringify(data) + "\n\n";
  sseClients.forEach(function (res) {
    res.write(payload);
  });
}

function writeLog(fileName, lines) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
  fs.appendFile(path.join(LOG_DIR, fileName), lines.join("\n") + "\n", function () {});
}

function slotLogLine(doctorName, ok, opened) {
  const matched = ok && opened && opened.length
    ? "匹配到指定号源：" + opened.map(slotLine).join("、")
    : "无匹配到指定号源";
  return nowText() + "-获取医生【" + (doctorName || "未知") + "】号源信息：" + (ok ? "成功" : "失败") + "；" + matched;
}

function writeSlotLog(doctorName, ok, opened) {
  const line = slotLogLine(doctorName, ok, opened);
  const day = line.slice(0, 10);
  writeLog(day + ".log", [line, ""]);
  if (!ok) writeLog("error-log-" + day + ".log", [line, ""]);
}

function publicChannel(channel) {
  return {
    id: channel.id,
    doctor: channel.doctor,
    slots: channel.slots,
    intervalMs: channel.intervalMs,
    status: channel.status,
    startedAt: channel.startedAt,
    lastAt: channel.lastAt,
    lastError: channel.lastError,
    polls: channel.polls,
    skipped: channel.skipped,
    watch: channel.watch,
    hit: channel.hit
  };
}

function broadcastChannels() {
  broadcast("channels", {
    channels: Array.from(state.channels.values()).map(publicChannel),
    hits: state.hits
  });
}

async function loggedCall(meta, service, apiPath, data, signal) {
  const record = await callApi(service, apiPath, data, signal);
  return record.response;
}

function doctorProfile(raw, fallback) {
  const info = (raw && (raw.doctorinfo || (raw.result && raw.result.doctorinfo))) || raw || {};
  const base = fallback || {};
  return {
    id: info.id || base.id || "",
    doctorname: info.doctorname || base.doctorname || "",
    doctorrank: info.doctorrank || base.doctorrank || "",
    hospitalname: info.hospitalname || base.hospitalname || "",
    hospitaluid: info.hospitaluid || base.hospitaluid || "",
    deptname: info.deptname || base.deptname || "",
    deptuid: info.deptuid || base.deptuid || "",
    pictureurl: info.pictureurl || base.pictureurl || "",
    unique_code: info.unique_code || base.unique_code || "",
    skill: info.skill || base.skill || ""
  };
}

function listFromSearch(decoded) {
  if (Array.isArray(decoded)) return decoded;
  if (!decoded) return [];
  if (Array.isArray(decoded.result)) return decoded.result;
  if (decoded.result && Array.isArray(decoded.result.list)) return decoded.result.list;
  return [];
}

function normalizeDoctor(item) {
  return {
    id: item.id || item.doctorid || "",
    doctorname: item.doctorname || item.name || "",
    doctorrank: item.doctorrank || "",
    hospitalname: item.hospitalname || "",
    hospitaluid: item.hospitaluid || "",
    deptname: item.deptname || "",
    deptuid: item.deptuid || "",
    pictureurl: item.pictureurl || "",
    unique_code: item.unique_code || "",
    skill: item.skill || ""
  };
}

function stopChannel(channel, status) {
  if (!channel || channel.status === "hit") return;
  channel.status = status || "stopped";
  channel.running = false;
  if (channel.abort) {
    channel.abort.abort();
    channel.abort = null;
  }
  if (channel.timer) {
    clearInterval(channel.timer);
    channel.timer = null;
  }
}

async function pollChannel(channel) {
  if (!channel.running) return;
  if (channel.busy) {
    channel.skipped += 1;
    return;
  }
  channel.busy = true;
  const abort = new AbortController();
  channel.abort = abort;
  try {
    const decoded = await loggedCall(
      {
        title: "轮询号源",
        doctorName: channel.doctor.doctorname,
        channelId: channel.id
      },
      "patient",
      "app/doctorwork/queryDoctorWork",
      {
        unique_code: channel.doctor.unique_code,
        hosponline: 0
      },
      abort.signal
    );
    if (!channel.running) return;
    const works = slots.flattenWorks(decoded);
    const opened = [];
    channel.watch = channel.slots.map(function (slot) {
      const found = works.find(function (work) {
        return slots.sameSlot(work, slot);
      });
      if (found && slots.isOpen(found)) opened.push(found);
      return {
        key: slots.slotKey(slot),
        workdate: slot.workdate,
        periodname: slot.periodname,
        hospitalname: slot.hospitalname,
        deptname: slot.deptname,
        availablecount: found ? found.availablecount : null,
        endtreat: found ? found.endtreat : null,
        present: Boolean(found)
      };
    });
    channel.polls += 1;
    channel.lastAt = nowText();
    channel.lastError = "";
    writeSlotLog(channel.doctor.doctorname, true, opened);
    console.log("【" + channel.doctor.doctorname + "】-" + channel.polls);
    if (!channel.running) return;
    if (opened.length) {
      channel.status = "hit";
      channel.running = false;
      clearInterval(channel.timer);
      channel.timer = null;
      channel.watch = [];
      try {
        await pushSlot(channel.doctor, opened, channel.lastAt.slice(0, 19));
      } catch (error) {
        channel.lastError = "推送失败：" + error.message;
      }
    }
  } catch (error) {
    if (!channel.running || error.name === "AbortError") return;
    channel.polls += 1;
    channel.lastAt = nowText();
    channel.lastError = error.message;
    writeSlotLog(channel.doctor.doctorname, false, []);
    console.log("【" + channel.doctor.doctorname + "】-" + channel.polls);
    if (error.auth) {
      stopChannel(channel, "error");
      state.channels.forEach(function (item) {
        if (item.running) stopChannel(item, "error");
        if (!item.lastError) item.lastError = error.message;
      });
    }
  } finally {
    channel.busy = false;
    broadcastChannels();
  }
}

function resumeChannel(channel) {
  if (!channel || channel.running) return channel;
  channel.status = "running";
  channel.running = true;
  channel.lastError = "";
  channel.hit = null;
  channel.watch = [];
  channel.busy = false;
  if (channel.timer) {
    clearInterval(channel.timer);
    channel.timer = null;
  }
  channel.timer = setInterval(function () {
    pollChannel(channel);
  }, channel.intervalMs);
  pollChannel(channel);
  broadcastChannels();
  return channel;
}

function removeChannel(channel) {
  if (!channel) return;
  if (channel.running || channel.status !== "hit") stopChannel(channel, "stopped");
  if (channel.abort) {
    channel.abort.abort();
    channel.abort = null;
  }
  if (channel.timer) {
    clearInterval(channel.timer);
    channel.timer = null;
  }
  state.channels.delete(channel.id);
  broadcastChannels();
}

function startChannel(doctor, selected, intervalMs) {
  const existing = Array.from(state.channels.values()).find(function (item) {
    return String(item.doctor.id) === String(doctor.id) && item.running;
  });
  if (existing) stopChannel(existing, "stopped");

  const channel = {
    id: "c" + ++state.channelSeq,
    doctor: doctor,
    slots: selected,
    intervalMs: intervalMs,
    status: "running",
    running: true,
    busy: false,
    startedAt: nowText(),
    lastAt: "",
    lastError: "",
    polls: 0,
    skipped: 0,
    watch: [],
    hit: null,
    timer: null
  };
  state.channels.set(channel.id, channel);
  channel.timer = setInterval(function () {
    pollChannel(channel);
  }, intervalMs);
  pollChannel(channel);
  broadcastChannels();
  return channel;
}

function readBody(req) {
  return new Promise(function (resolve, reject) {
    const chunks = [];
    req.on("data", function (chunk) {
      chunks.push(chunk);
    });
    req.on("end", function () {
      const text = Buffer.concat(chunks).toString("utf8");
      if (!text) return resolve({});
      try {
        resolve(JSON.parse(text));
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body)
  });
  res.end(body);
}

function slotLine(slot) {
  return [
    [slot.hospitalname, slot.deptname].filter(Boolean).join(" "),
    [slot.workdate, slot.weekinfo, slot.periodname].filter(Boolean).join(" "),
    slot.availablecount == null ? "" : "余号 " + slot.availablecount
  ].filter(Boolean).join(" ");
}

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const schemeCache = new Map();

async function doctorJump(doctor) {
  const id = doctor && doctor.id != null ? String(doctor.id) : "";
  const cached = schemeCache.get(id);
  if (cached && cached.until > Date.now()) return cached.url;
  const response = await fetch("https://uhapi.sxyygh.com/native/smart/api/v1/special/wx/scheme", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      path: "pages/views/home-page/home-page-doctor/home-page-doctor",
      query: "id=" + id,
      appid: "wx2184acfbec0b5f08"
    }),
    signal: AbortSignal.timeout(15000)
  });
  const body = await response.json().catch(function () {
    return null;
  });
  const url = body && body.openlink;
  if (!url) throw new Error((body && (body.errmsg || body.msg)) || "没有拿到小程序链接");
  schemeCache.set(id, { url: url, until: Date.now() + 30 * 60 * 1000 });
  return url;
}

async function sendPush(token, title, content) {
  const response = await fetch("https://www.pushplus.plus/send", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      token: token,
      title: title,
      content: content,
      template: "html"
    }),
    signal: AbortSignal.timeout(15000)
  });
  const raw = await response.text();
  let body = null;
  try {
    body = raw ? JSON.parse(raw) : null;
  } catch (error) {
    throw new Error("推送响应不是 JSON");
  }
  if (!body || body.code != 200) throw new Error((body && body.msg) || "推送失败");
}

async function pushSlot(doctor, opened, detectedAt) {
  const tokens = configuredTokens();
  if (!tokens.length) throw new Error("未配置推送 token");
  const jump = await doctorJump(doctor);
  const lines = [
    [doctor.doctorname, doctor.doctorrank].filter(Boolean).join(" "),
    "检测到有号：" + detectedAt
  ].concat(opened.map(slotLine));
  const content = lines.map(escapeHtml).join("<br>") + "<br><a href=\"" + escapeHtml(jump) + "\">打开" + escapeHtml(doctor.doctorname || "医生") + "主页</a>";
  const title = (doctor.doctorname || "医生") + " 有号";
  const results = await Promise.all(tokens.map(function (token) {
    return sendPush(token, title, content).then(function () {
      return "";
    }).catch(function (error) {
      return error.message;
    });
  }));
  const failed = results.filter(Boolean);
  if (failed.length) throw new Error("推送失败 " + failed.length + "/" + tokens.length + "：" + failed[0]);
}

function snapshot() {
  return {
    pushTokenSet: configuredTokens().length > 0,
    channels: Array.from(state.channels.values()).map(publicChannel),
    hits: state.hits
  };
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml"
};

function sendFile(res, filePath) {
  fs.readFile(filePath, function (error, buf) {
    if (error) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
    res.end(buf);
  });
}

const server = http.createServer(async function (req, res) {
  const url = new URL(req.url, "http://127.0.0.1");
  try {
    if (req.method === "GET" && url.pathname === "/api/events") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache",
        Connection: "keep-alive"
      });
      res.write("event: ready\ndata: {}\n\n");
      sseClients.add(res);
      req.on("close", function () {
        sseClients.delete(res);
      });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/state") {
      return sendJson(res, 200, snapshot());
    }

    if (req.method === "POST" && url.pathname === "/api/push-token") {
      const body = await readBody(req);
      state.pushToken = String(body.token || "").trim();
      return sendJson(res, 200, { pushTokenSet: Boolean(state.pushToken) });
    }

    if (req.method === "POST" && url.pathname === "/api/doctors/search") {
      const body = await readBody(req);
      const keyword = String(body.keyword || "").trim();
      const page = Math.max(1, Number(body.page) || 1);
      if (!keyword) return sendJson(res, 400, { message: "请输入医生姓名" });
      const decoded = await loggedCall(
        { title: "搜索医生" },
        "native",
        "smart/api/v1/ai/engine/search",
        {
          TYPE: "doctor",
          selectname: keyword,
          pageSize: 20,
          currentPageNo: page
        }
      );
      const doctors = listFromSearch(decoded).map(normalizeDoctor).filter(function (item) {
        return item.id;
      });
      return sendJson(res, 200, { doctors: doctors, page: page });
    }

    if (req.method === "POST" && url.pathname === "/api/doctors/schedule") {
      const body = await readBody(req);
      const seed = body.doctor || {};
      if (!seed.id) return sendJson(res, 400, { message: "缺少医生" });
      const infoRaw = await loggedCall(
        { title: "医生主页", doctorName: seed.doctorname || "" },
        "patient",
        "app/doctorwork/doctorindexinfo_437",
        { id: /^\d+$/.test(String(seed.id)) ? Number(seed.id) : seed.id }
      );
      const doctor = doctorProfile(infoRaw, seed);
      if (!doctor.unique_code) {
        return sendJson(res, 400, { message: "这个医生没有 unique_code，无法查询排班", doctor: doctor });
      }
      const workRaw = await loggedCall(
        { title: "查询排班", doctorName: doctor.doctorname },
        "patient",
        "app/doctorwork/queryDoctorWork",
        { unique_code: doctor.unique_code, hosponline: 0 }
      );
      return sendJson(res, 200, { doctor: doctor, boards: slots.buildBoards(workRaw) });
    }

    if (req.method === "POST" && url.pathname === "/api/monitors") {
      const body = await readBody(req);
      const doctor = body.doctor || {};
      const selected = [];
      const seenSlots = new Set();
      (Array.isArray(body.slots) ? body.slots : []).forEach(function (slot) {
        const key = slots.slotKey(slot);
        if (seenSlots.has(key)) return;
        seenSlots.add(key);
        selected.push(slot);
      });
      const seconds = Number(body.intervalSeconds);
      const intervalMs = Math.max(1000, (Number.isFinite(seconds) ? seconds : 1) * 1000);
      if (!configuredTokens().length) return sendJson(res, 400, { message: "请先在 env.js 中填写推送 token" });
      if (!doctor.unique_code) return sendJson(res, 400, { message: "医生资料不完整" });
      if (!selected.length) return sendJson(res, 400, { message: "请选择日期时段" });
      const channel = startChannel(doctor, selected, intervalMs);
      return sendJson(res, 200, { channel: publicChannel(channel) });
    }

    const monitorMatch = url.pathname.match(/^\/api\/monitors\/([^/]+)\/(stop|start|delete)$/);
    if (req.method === "POST" && monitorMatch) {
      const channel = state.channels.get(decodeURIComponent(monitorMatch[1]));
      if (!channel) return sendJson(res, 404, { message: "通道不存在" });
      const action = monitorMatch[2];
      if (action === "stop") {
        stopChannel(channel, "stopped");
        broadcastChannels();
        return sendJson(res, 200, { channel: publicChannel(channel) });
      }
      if (action === "start") {
        if (!configuredTokens().length) return sendJson(res, 400, { message: "请先在 env.js 中填写推送 token" });
        resumeChannel(channel);
        return sendJson(res, 200, { channel: publicChannel(channel) });
      }
      removeChannel(channel);
      return sendJson(res, 200, { deleted: true });
    }

    if (req.method === "GET") {
      const rel = decodeURIComponent(url.pathname === "/" ? "index.html" : url.pathname).replace(/^[/\\]+/, "");
      const filePath = path.resolve(PUBLIC_DIR, rel);
      const relative = path.relative(PUBLIC_DIR, filePath);
      if (relative.startsWith("..") || path.isAbsolute(relative)) {
        res.writeHead(403);
        res.end();
        return;
      }
      return sendFile(res, filePath);
    }

    sendJson(res, 404, { message: "Not found" });
  } catch (error) {
    const status = error.auth ? 401 : 500;
    sendJson(res, status, { message: error.message || "服务异常" });
  }
});

server.listen(PORT, "0.0.0.0", function () {
  console.log("号源监控已启动 http://0.0.0.0:" + PORT);
});
