const http = require("http");
const fs = require("fs");
const path = require("path");
const { callApi } = require("./uhapi");
const slots = require("./slots");
const order = require("./order");
const proxy = require("./proxy");
const waitlist = require("./waitlist");
const auth = require("./auth");
let env = require("./env");
const PORT = Number(process.env.PORT) || 13138;
// 管理页暂不对外开放；改 true 可恢复 /admin 与相关接口
const ADMIN_PUBLIC = false;
const PUBLIC_DIR = path.join(__dirname, "public");
const LOG_DIR = path.join(__dirname, "logs");
const ORDER_LOG_DIR = path.join(__dirname, "order-logs");
const ERROR_LOG_DIR = path.join(__dirname, "error-logs");
const DATA_DIR = path.join(__dirname, "data");
const CHANNEL_FILE = path.join(DATA_DIR, "channels.json");
const FAVORITES_FILE = path.join(DATA_DIR, "favorite-doctors.json");

function favDoctorKey(doctor) {
  if (!doctor || typeof doctor !== "object") return "";
  return String(doctor.unique_code || doctor.id || "");
}

function loadFavorites() {
  try {
    if (!fs.existsSync(FAVORITES_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(FAVORITES_FILE, "utf8"));
    return Array.isArray(parsed) ? parsed : (Array.isArray(parsed && parsed.items) ? parsed.items : []);
  } catch (error) {
    return [];
  }
}

function saveFavorites(items) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(FAVORITES_FILE, JSON.stringify({ items: items || [] }, null, 2), "utf8");
}

function toggleFavoriteDoctor(doctor) {
  const key = favDoctorKey(doctor);
  if (!key) throw new Error("医生信息不完整");
  const list = loadFavorites();
  const idx = list.findIndex(function (item) {
    return favDoctorKey(item) === key;
  });
  let favorited = false;
  if (idx >= 0) {
    list.splice(idx, 1);
    favorited = false;
  } else {
    const clean = {
      id: doctor.id || "",
      unique_code: doctor.unique_code || "",
      doctorname: doctor.doctorname || "",
      doctorrank: doctor.doctorrank || "",
      hospitalname: doctor.hospitalname || "",
      hospitaluid: doctor.hospitaluid || "",
      deptname: doctor.deptname || "",
      deptuid: doctor.deptuid || "",
      pictureurl: doctor.pictureurl || "",
      skill: doctor.skill || "",
      places: Array.isArray(doctor.places) ? doctor.places.slice() : [],
      favoritedAt: new Date().toISOString()
    };
    list.unshift(clean);
    favorited = true;
  }
  saveFavorites(list);
  return { favorited: favorited, items: list };
}

const state = {
  pushToken: "",
  channels: new Map(),
  channelSeq: 0,
  hits: [],
  monitorPaused: false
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

(function stampConsole() {
  ["log", "info", "warn", "error"].forEach(function (method) {
    const original = console[method].bind(console);
    console[method] = function () {
      const args = Array.prototype.slice.call(arguments);
      if (!args.length) {
        original(nowText() + "-");
        return;
      }
      if (typeof args[0] === "string") args[0] = nowText() + "-" + args[0];
      else args.unshift(nowText() + "-");
      original.apply(console, args);
    };
  });
})();

order.configure(function () {
  return env;
}, {
  writeOrderLog: function (lines) {
    writeOrderLog(lines);
  }
});
waitlist.bind(order, {
  writeOrderLog: function (lines) {
    writeOrderLog(lines);
  }
});
auth.configure(function () {
  return env;
});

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

function writeOrderLog(lines) {
  fs.mkdirSync(ORDER_LOG_DIR, { recursive: true });
  fs.appendFile(path.join(ORDER_LOG_DIR, nowText().slice(0, 10) + ".log"), lines.join("\n") + "\n", function () {});
}

function slotLogLine(doctorName, ok, opened) {
  const matched = ok && opened && opened.length
    ? "匹配到指定号源：" + opened.map(slotLine).join("、")
    : "无匹配到指定号源";
  return nowText() + "-获取医生【" + (doctorName || "未知") + "】号源信息：" + (ok ? "成功" : "失败") + "；" + matched;
}

function writeSlotLog(doctorName, ok, opened, polls, errorMessage) {
  const routine = ok && (!opened || !opened.length);
  if (routine && (!polls || polls % 100 !== 0)) return;
  const time = nowText();
  const line = routine
    ? time + "-医生【" + (doctorName || "未知") + "】已监控" + polls + "次"
    : ok
      ? slotLogLine(doctorName, ok, opened)
      : time + "-获取医生【" + (doctorName || "未知") + "】号源信息：失败；" + (errorMessage || "请求失败");
  writeLog(time.slice(0, 10) + ".log", [line, ""]);
}

function logJson(value) {
  if (value == null) return "";
  let text = "";
  try {
    text = typeof value === "string" ? value : JSON.stringify(value);
  } catch (error) {
    text = String(value);
  }
  if (text.length > 4000) return text.slice(0, 4000) + "…";
  return text;
}

const NETWORK_ERROR_WINDOW_MS = 10000;
const NETWORK_ERROR_LIMIT = 6;
const networkErrorAt = [];
let fusePausing = false;

function isNetworkSideError(message) {
  return /502|503|504|Bad Gateway|Gateway Time|Service Unavailable|请求超时|Timeout|ETIMEDOUT|ECONNRESET|ECONNREFUSED|ENOTFOUND|fetch failed|网络异常|网络错误|IP.?限制|访问受限|访问频繁|请求过于频繁|Too Many Requests|\b429\b|连接被重置|连接超时|网关|Cloudflare/i.test(String(message || ""));
}

async function pushFuseAlert(lines) {
  const tokens = configuredTokens();
  if (!tokens.length) throw new Error("未配置推送 token");
  const content = lines.map(escapeHtml).join("<br>");
  const results = await Promise.all(tokens.map(function (token) {
    return sendPush(token, "监控异常熔断暂停", content).then(function () {
      return "";
    }).catch(function (error) {
      return error.message;
    });
  }));
  const failed = results.filter(Boolean);
  if (failed.length) throw new Error("推送失败 " + failed.length + "/" + tokens.length + "：" + failed[0]);
}

async function fusePauseForNetworkErrors(lastMessage) {
  if (fusePausing || state.monitorPaused) return;
  fusePausing = true;
  const count = networkErrorAt.length;
  const tip = nowText() + "-异常熔断：10秒内网络错误 " + count + " 次（最近：" + (lastMessage || "未知") + "），已暂停监控（页面仍可访问）";
  console.error(tip);
  try {
    fs.mkdirSync(ERROR_LOG_DIR, { recursive: true });
    fs.appendFileSync(path.join(ERROR_LOG_DIR, nowText().slice(0, 10) + ".log"), tip + "\n\n");
  } catch (error) {}

  let keptNames = [];
  try {
    pauseAllMonitors();
    state.channels.forEach(function (channel) {
      if (channel.status !== "paused") return;
      channel.lastError = "异常熔断暂停，可手动开启监控";
      keptNames.push((channel.doctor && channel.doctor.doctorname) || channel.id);
    });
    persistChannelsNow();
    broadcastChannels();
    console.error(nowText() + "-异常熔断：已暂停监控 " + keptNames.length + " 个任务，服务继续运行");
  } catch (error) {
    console.error(nowText() + "-异常熔断：暂停监控失败：" + ((error && error.message) || "未知错误"));
  }

  networkErrorAt.length = 0;
  const pushLines = [
    "触发异常熔断，监控已暂停",
    "窗口：10秒内网络错误 " + count + " 次",
    "最近错误：" + (lastMessage || "未知"),
    "页面仍可访问，恢复后请点击「开启监控」",
    keptNames.length ? ("已暂停任务：" + keptNames.join("、")) : "当前无运行中的监控任务"
  ];
  try {
    await pushFuseAlert(pushLines);
    console.error(nowText() + "-异常熔断：推送已完成");
  } catch (error) {
    console.error(nowText() + "-异常熔断：推送失败：" + ((error && error.message) || "未知错误"));
  } finally {
    fusePausing = false;
  }
}

function trackNetworkErrorLog(message) {
  if (fusePausing || state.monitorPaused || !isNetworkSideError(message)) return;
  const now = Date.now();
  networkErrorAt.push(now);
  while (networkErrorAt.length && now - networkErrorAt[0] > NETWORK_ERROR_WINDOW_MS) {
    networkErrorAt.shift();
  }
  if (networkErrorAt.length < NETWORK_ERROR_LIMIT) return;
  fusePauseForNetworkErrors(message).catch(function (error) {
    console.error(nowText() + "-异常熔断处理失败：" + ((error && error.message) || "未知错误"));
    fusePausing = false;
  });
}

function writeApiError(meta, service, apiPath, data, error) {
  if (!error || error.name === "AbortError") return;
  const record = error.record || {};
  const time = nowText();
  const doctorName = (meta && (meta.doctorName || meta.title)) || "未知";
  const message = error.message || "请求失败";
  fs.mkdirSync(ERROR_LOG_DIR, { recursive: true });
  fs.appendFile(path.join(ERROR_LOG_DIR, time.slice(0, 10) + ".log"), [
    time + "-医生【" + doctorName + "】" + message,
    "接口：" + service + "/" + apiPath,
    "入参：" + logJson(record.request != null ? record.request : data),
    "出参：" + logJson(record.response),
    ""
  ].join("\n") + "\n", function () {});
  trackNetworkErrorLog(message);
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
    hit: channel.hit,
    orders: (channel.orders || []).map(order.publicOrder),
    firstRelease: Boolean(channel.firstRelease),
    autoWaitlist: Boolean(channel.autoWaitlist)
  };
}

function channelRecord(channel) {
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
    hit: channel.hit,
    orders: channel.orders || [],
    firstRelease: Boolean(channel.firstRelease),
    autoWaitlist: Boolean(channel.autoWaitlist)
  };
}

function persistChannelsNow() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const body = JSON.stringify({
      channelSeq: state.channelSeq,
      monitorPaused: Boolean(state.monitorPaused),
      channels: Array.from(state.channels.values()).map(channelRecord)
    });
    const temp = CHANNEL_FILE + ".tmp";
    fs.writeFileSync(temp, body);
    fs.renameSync(temp, CHANNEL_FILE);
  } catch (error) {
    console.log("保存监控缓存失败：" + error.message);
  }
}

let persistTimer = null;
function schedulePersist() {
  clearTimeout(persistTimer);
  persistTimer = setTimeout(persistChannelsNow, 300);
}

function broadcastChannels() {
  broadcast("channels", {
    channels: Array.from(state.channels.values()).map(publicChannel),
    hits: state.hits,
    lockRecords: order.listSuccessLocks(),
    monitorPaused: Boolean(state.monitorPaused)
  });
  schedulePersist();
}

function parkChannel(channel) {
  if (!channel || channel.status === "hit") return;
  channel.status = "paused";
  channel.running = false;
  channel.busy = false;
  if (channel.abort) {
    channel.abort.abort();
    channel.abort = null;
  }
  if (channel.timer) {
    clearInterval(channel.timer);
    channel.timer = null;
  }
}

function pauseAllMonitors() {
  state.monitorPaused = true;
  state.channels.forEach(function (channel) {
    if (channel.status === "hit") return;
    if (channel.running || channel.status === "running") parkChannel(channel);
  });
  persistChannelsNow();
  broadcastChannels();
  console.log("监控已全局暂停");
  return { monitorPaused: true };
}

function resumeAllMonitors() {
  state.monitorPaused = false;
  let count = 0;
  state.channels.forEach(function (channel) {
    if (channel.status !== "paused") return;
    resumeChannel(channel);
    count += 1;
  });
  persistChannelsNow();
  broadcastChannels();
  console.log("监控已全局开启，恢复 " + count + " 个通道");
  return { monitorPaused: false, resumed: count };
}

async function loggedCall(meta, service, apiPath, data, signal) {
  try {
    const record = await callApi(service, apiPath, data, signal);
    return record.response;
  } catch (error) {
    writeApiError(meta, service, apiPath, data, error);
    throw error;
  }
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
  persistChannelsNow();
}

function logPollMilestone(channel) {
  if (!channel.polls || channel.polls % 100 !== 0) return;
  console.log("医生【" + (channel.doctor.doctorname || "未知") + "】已监控" + channel.polls + "次");
}

function todayKey() {
  const date = new Date();
  const pad = function (value) {
    return String(value).padStart(2, "0");
  };
  return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
}

function dueDate(value) {
  const text = slots.normDate(value);
  return Boolean(text) && text <= todayKey();
}

function dropDueSlots(channel) {
  const removed = [];
  const before = (channel.slots || []).length;
  channel.slots = (channel.slots || []).filter(function (slot) {
    return !dueDate(slot.workdate);
  });
  let changed = channel.slots.length !== before;
  channel.orders = (channel.orders || []).filter(function (order) {
    if (order.locked) return true;
    const points = order.points || [];
    const kept = points.filter(function (point) {
      return !dueDate(point.workdate);
    });
    if (kept.length !== points.length) {
      changed = true;
      points.filter(function (point) {
        return dueDate(point.workdate);
      }).forEach(function (point) {
        removed.push([order.patientName, point.workdate, point.periodname].filter(Boolean).join(" "));
      });
      order.points = kept;
    }
    return order.points.length > 0;
  });
  if (!changed) return false;
  if (removed.length) {
    const time = nowText();
    writeLog(time.slice(0, 10) + ".log", [
      time + "-医生【" + (channel.doctor.doctorname || "") + "】当天号源无法预约，已停止监控：" + removed.join("、"),
      ""
    ]);
  }
  const waiting = (channel.orders || []).some(function (item) {
    return !item.blocked && (item.points || []).length;
  });
  if (!channel.slots.length || !waiting) {
    stopChannel(channel, "stopped");
  }
  persistChannelsNow();
  broadcastChannels();
  return true;
}

async function pollChannel(channel) {
  if (fusePausing || state.monitorPaused || !channel.running) return;
  if (dropDueSlots(channel) && !channel.running) return;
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
    let slotFieldsChanged = false;
    channel.watch = channel.slots.map(function (slot) {
      const found = works.find(function (work) {
        return slots.sameSlot(work, slot);
      });
      if (found && fillSlotWorkFields(slot, found)) slotFieldsChanged = true;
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
    const matched = actionableSlots(channel, opened);
    writeSlotLog(channel.doctor.doctorname, true, matched, channel.polls);
    logPollMilestone(channel);
    if (!channel.running) return;
    if (slotFieldsChanged) persistChannelsNow();
    if (!matched.length) channel.orderAnnounced = "";
    pruneSlotPushGuard(channel);
    if (matched.length && channel.orders && channel.orders.length) {
      const detectedAt = channel.lastAt;
      try {
        const outcome = await order.lockOpened(channel, matched, {
          detectedAt: detectedAt
        });
        try {
          await waitlist.afterOrders(channel, outcome);
        } catch (error) {
          writeOrderLog([
            nowText() + "-自动候补异常：" + ((error && error.message) || "未知错误"),
            ""
          ]);
        }
        if (outcome.rescan) {
          channel.lastError = "登录已过期，请使用手机号密码重新登录";
          broadcast("accounts", order.listAccounts());
        }
        // 同步剩余待监控就诊人与时段：锁单成功的时段已从对应就诊人移除，无剩余时段的就诊人直接移出监控列表；若本医生所有时段均已锁完则删除该监控通道
        if (channel.orders && channel.orders.length) {
          const activeOrders = channel.orders.filter(function (item) {
            return item && !item.locked && Array.isArray(item.points) && item.points.length > 0;
          });
          channel.orders = activeOrders;
          const remainingSlots = slotsFromOrders(activeOrders);
          channel.slots = remainingSlots;
        }
        if (outcome.stop && outcome.blocked) {
          stopForBlock(channel);
        } else if ((outcome.stop && outcome.allLocked) || !(channel.orders && channel.orders.length)) {
          finishHit(channel, matched);
        }
        persistChannelsNow();
        broadcastChannels();
        const hasSuccess = (outcome.results || []).some(function (item) {
          return item.success;
        });
        const openKey = outcome.openKey || "";
        let allowPush = false;
        if (hasSuccess) {
          // 锁单成功推送；同时打开冷却窗，供后续「仍有号源」单独推送一次
          allowPush = true;
          if (openKey) armCooldownStockPush(channel, openKey);
        } else if (outcome.cooldownOnly && openKey) {
          // 冷却期内继续有号：不重复下单，有号推送一次（与成功推送分开）
          allowPush = takeCooldownStockPush(channel, openKey);
        } else if (openKey && openKey !== channel.orderAnnounced) {
          allowPush = !hasSlotPushGuard(channel, openKey);
          if (allowPush) markSlotPushGuard(channel, openKey, false);
        }
        if (allowPush) {
          if (openKey) channel.orderAnnounced = openKey;
          try {
            await pushMonitorOutcome(channel.doctor, matched, detectedAt, outcome);
          } catch (error) {
            channel.lastError = "推送失败：" + error.message;
          }
        }
      } catch (error) {
        if (!channel.running || error.name === "AbortError") return;
        channel.lastError = error.message || "锁号失败";
        writeOrderLog([
          "==============",
          nowText() + "-下单流程异常：医生【" + (channel.doctor.doctorname || "") + "】" + (error.message || "锁号失败"),
          "==============",
          ""
        ]);
        if (error.scanExpired) broadcast("accounts", order.listAccounts());
      }
    } else if (matched.length) {
      // 仅监控（无下单目标）时也不自动停止，有号只推送一次
      const openKey = matched.map(function (work) {
        return slots.normDate(work.workdate) + "|" + String(work.periodname || "");
      }).sort().join(",");
      persistChannelsNow();
      if (openKey && openKey !== channel.orderAnnounced) {
        channel.orderAnnounced = openKey;
        try {
          await pushSlot(channel.doctor, matched, channel.lastAt);
        } catch (error) {
          channel.lastError = "推送失败：" + error.message;
        }
      }
    }
  } catch (error) {
    if (!channel.running || error.name === "AbortError") return;
    channel.polls += 1;
    channel.lastAt = nowText();
    channel.lastError = error.message;
    writeSlotLog(channel.doctor.doctorname, false, [], channel.polls, error.message);
    logPollMilestone(channel);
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

function stopForBlock(channel) {
  const reasons = (channel.orders || []).filter(function (item) {
    return item.blocked && item.blockReason;
  }).map(function (item) {
    return [item.patientName, item.blockReason].filter(Boolean).join(" ");
  });
  const line = nowText() + "-医生【" + (channel.doctor.doctorname || "") + "】非库存原因下单失败，已停止监控" + (reasons.length ? "：" + reasons.join("；") : "");
  writeOrderLog([line, ""]);
  stopChannel(channel, "stopped");
}

function finishHit(channel, opened) {
  channel.status = "hit";
  channel.running = false;
  clearInterval(channel.timer);
  channel.timer = null;
  if (channel.abort) channel.abort.abort();
  channel.hit = opened.map(function (slot) {
    return {
      hospitalname: slot.hospitalname,
      deptname: slot.deptname,
      workdate: slot.workdate,
      weekinfo: slot.weekinfo,
      periodname: slot.periodname,
      availablecount: slot.availablecount,
      endtreat: slot.endtreat,
      present: true
    };
  });
  try {
    order.backfillDoctorPicture(
      channel.doctor && channel.doctor.doctorname,
      channel.doctor && channel.doctor.pictureurl
    );
  } catch (error) {}
  state.channels.delete(channel.id);
}

function setChannelInterval(channel, intervalMs) {
  channel.intervalMs = intervalMs;
  if (channel.running) {
    if (channel.timer) clearInterval(channel.timer);
    channel.timer = setInterval(function () {
      pollChannel(channel);
    }, channel.intervalMs);
  }
  persistChannelsNow();
  broadcastChannels();
}

function resumeChannel(channel) {
  if (!channel || channel.running) return channel;
  if (state.monitorPaused) {
    parkChannel(channel);
    persistChannelsNow();
    broadcastChannels();
    return channel;
  }
  channel.status = "running";
  channel.running = true;
  channel.lastError = "";
  channel.hit = null;
  channel.watch = [];
  channel.busy = false;
  (channel.orders || []).forEach(function (item) {
    if (!item.locked) {
      item.blocked = false;
      item.blockReason = "";
    }
  });
  channel.orderAnnounced = "";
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

function slotsFromOrders(orders) {
  const seen = new Set();
  const list = [];
  (orders || []).forEach(function (item) {
    if (item.blocked || item.locked) return;
    (item.points || []).forEach(function (point) {
      const key = slots.slotKey(point);
      if (seen.has(key)) return;
      seen.add(key);
      list.push(point);
    });
  });
  return list;
}

function hasSlotFilter(slot) {
  if (!slot || typeof slot !== "object") return false;
  return Boolean(
    slot.workdate ||
    slot.periodname ||
    slot.periodcode != null && slot.periodcode !== "" ||
    slot.hospitaluid ||
    slot.deptuid ||
    slot.hospitalname ||
    slot.deptname
  );
}

function pointMatchesFilter(point, slot) {
  if (!hasSlotFilter(slot)) return true;
  if (slot.hospitaluid || slot.deptuid || (slot.periodcode != null && slot.periodcode !== "")) {
    return slots.sameSlot(point, slot);
  }
  if (String(point.workdate || "") !== String(slot.workdate || "")) return false;
  if (String(point.periodname || "") !== String(slot.periodname || "")) return false;
  if (slot.hospitalname && point.hospitalname && String(point.hospitalname) !== String(slot.hospitalname)) return false;
  if (slot.deptname && point.deptname && String(point.deptname) !== String(slot.deptname)) return false;
  return true;
}

function removePatientOrder(channel, accountId, patientId, slot) {
  const before = channel.orders || [];
  let touched = false;
  const next = [];
  before.forEach(function (item) {
    if (!(String(item.accountId) === String(accountId) && String(item.patientId) === String(patientId))) {
      next.push(item);
      return;
    }
    touched = true;
    if (!hasSlotFilter(slot) || item.locked) return;
    const keptPoints = (item.points || []).filter(function (point) {
      return !pointMatchesFilter(point, slot);
    });
    if (!keptPoints.length) return;
    item.points = keptPoints;
    next.push(item);
  });
  if (!touched) return { missing: true };
  channel.orders = next;
  if (!next.length) {
    removeChannel(channel);
    return { deleted: true };
  }
  const kept = slotsFromOrders(next);
  if (kept.length) channel.slots = kept;
  else if (!next.some(function (item) { return !item.locked; })) {
    // 仅剩已锁号记录时保留原 slots，不影响成功展示
  } else {
    channel.slots = kept;
  }
  const active = next.some(function (item) {
    return !item.locked && !item.blocked;
  });
  const pending = next.some(function (item) {
    return !item.locked;
  });
  if (active) {
    persistChannelsNow();
    broadcastChannels();
    return { channel: publicChannel(channel) };
  }
  // 仅剩已锁号记录时仍保持监控，等用户手动停止/删除
  if (!pending) {
    persistChannelsNow();
    broadcastChannels();
    return { channel: publicChannel(channel) };
  }
  stopChannel(channel, "stopped");
  broadcastChannels();
  return { channel: publicChannel(channel) };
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
  // 删除监控前把医生头像回填到成功记录，避免「已成功」丢头像
  try {
    order.backfillDoctorPicture(
      channel.doctor && channel.doctor.doctorname,
      channel.doctor && channel.doctor.pictureurl
    );
  } catch (error) {}
  state.channels.delete(channel.id);
  persistChannelsNow();
  broadcastChannels();
}

function doctorKey(channel) {
  const doctor = (channel && channel.doctor) || {};
  if (doctor.unique_code) return "code:" + String(doctor.unique_code);
  if (doctor.id != null && String(doctor.id) !== "") return "id:" + String(doctor.id);
  return "name:" + String(doctor.doctorname || (channel && channel.id) || "");
}

function mergeSlotLists(lists) {
  const seen = new Set();
  const merged = [];
  lists.forEach(function (list) {
    (list || []).forEach(function (slot) {
      const key = slots.slotKey(slot);
      if (seen.has(key)) {
        const existed = merged.find(function (item) {
          return slots.slotKey(item) === key;
        });
        if (existed) fillSlotWorkFields(existed, slot);
        return;
      }
      seen.add(key);
      merged.push(slot);
    });
  });
  return merged;
}

function disposeChannel(channel) {
  if (!channel) return;
  channel.running = false;
  if (channel.abort) {
    channel.abort.abort();
    channel.abort = null;
  }
  if (channel.timer) {
    clearInterval(channel.timer);
    channel.timer = null;
  }
  state.channels.delete(channel.id);
}

function consolidateChannels() {
  const groups = new Map();
  state.channels.forEach(function (channel) {
    // 已成功(hit)的通道单独成组，不与活动通道合并，保留独立成功记录
    const key = doctorKey(channel) + (channel.status === "hit" ? "\u0001hit" : "\u0001active");
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(channel);
  });
  groups.forEach(function (group) {
    if (group.length < 2) return;
    const keeper = group.find(function (item) {
      return item.status === "running";
    }) || group.slice().sort(function (a, b) {
      return String(b.startedAt || "").localeCompare(String(a.startedAt || ""));
    })[0];
    keeper.slots = mergeSlotLists(group.map(function (item) {
      return item.slots;
    }));
    keeper.orders = order.mergeTargets(group.map(function (item) {
      return item.orders;
    }));
    const anyRunning = group.some(function (item) {
      return item.status === "running";
    });
    const anyPending = group.some(function (item) {
      return item.status !== "hit";
    });
    if (anyRunning) keeper.status = "running";
    else if (anyPending && keeper.status === "hit") keeper.status = "stopped";
    group.forEach(function (item) {
      if (item !== keeper) disposeChannel(item);
    });
  });
}

function fillSlotWorkFields(slot, work) {
  if (!slot || !work) return false;
  const workUid = work.workUid || work.workuid || work.workId || work.id || "";
  const scheduleWorkId = work.scheduleWorkId || work.workid || "";
  let changed = false;
  if (workUid && !slot.workUid && !slot.workuid) {
    slot.workUid = workUid;
    slot.workuid = workUid;
    changed = true;
  } else if (workUid && !slot.workUid) {
    slot.workUid = workUid;
    changed = true;
  }
  if (scheduleWorkId && !slot.scheduleWorkId) {
    slot.scheduleWorkId = scheduleWorkId;
    changed = true;
  }
  if (work.orderprice != null && work.orderprice !== "" && (slot.orderprice == null || slot.orderprice === "")) {
    slot.orderprice = work.orderprice;
    changed = true;
  }
  if (work.noplace && !slot.noplace) {
    slot.noplace = work.noplace;
    changed = true;
  }
  if (work.doctoruid && !slot.doctoruid) {
    slot.doctoruid = work.doctoruid;
    changed = true;
  }
  return changed;
}

function startChannel(doctor, selected, intervalMs, targets, firstRelease, autoWaitlist) {
  const key = doctorKey({ doctor: doctor });
  // 已成功（hit）的通道不参与复用，避免新预约被并入旧成功通道导致监控列表不可见
  const same = Array.from(state.channels.values()).filter(function (item) {
    return doctorKey(item) === key && item.status !== "hit";
  });
  const merged = mergeSlotLists(same.map(function (item) {
    return item.slots;
  }).concat([selected]));
  let channel = same.find(function (item) {
    return item.running;
  }) || same[0];
  same.forEach(function (item) {
    if (item !== channel) disposeChannel(item);
  });
  if (!channel) {
    channel = {
      id: "c" + ++state.channelSeq,
      doctor: doctor,
      slots: merged,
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
      orders: targets || [],
      firstRelease: Boolean(firstRelease),
      autoWaitlist: Boolean(autoWaitlist),
      orderAnnounced: "",
      timer: null,
      abort: null
    };
    state.channels.set(channel.id, channel);
    if (state.monitorPaused) {
      parkChannel(channel);
    } else {
      channel.timer = setInterval(function () {
        pollChannel(channel);
      }, intervalMs);
      pollChannel(channel);
    }
  } else {
    channel.doctor = doctor;
    channel.slots = merged;
    channel.intervalMs = intervalMs;
    channel.firstRelease = Boolean(firstRelease);
    channel.autoWaitlist = Boolean(autoWaitlist);
    if (targets && targets.length) channel.orders = order.mergeTargets([channel.orders, targets]);
    const pendingOrder = (channel.orders || []).some(function (item) {
      return !item.locked;
    });
    if (channel.running && !state.monitorPaused) {
      if (channel.timer) clearInterval(channel.timer);
      channel.timer = setInterval(function () {
        pollChannel(channel);
      }, intervalMs);
    } else if (channel.status === "hit" && channel.orders && channel.orders.length && !pendingOrder) {
      // 历史已成功通道且本次没有新待锁目标时，保持原状态
      channel.running = false;
    } else {
      resumeChannel(channel);
    }
  }
  persistChannelsNow();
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

function actionableSlots(channel, opened) {
  const orders = channel.orders || [];
  if (!orders.length) return opened;
  // 仅匹配尚未锁定、未阻断且仍有剩余监控时段的就诊人
  const waiting = orders.filter(function (item) {
    return !item.blocked && !item.locked && (item.points || []).length > 0;
  });
  return opened.filter(function (work) {
    return waiting.some(function (item) {
      return (item.points || []).some(function (point) {
        return slots.sameSlot(work, point);
      });
    });
  });
}

function pushGuardMs() {
  return order.getLockCooldownMs();
}

function pruneSlotPushGuard(channel) {
  if (!channel || !channel.slotPushGuard) return;
  const now = Date.now();
  Object.keys(channel.slotPushGuard).forEach(function (key) {
    const item = channel.slotPushGuard[key];
    if (!item || !item.until || item.until <= now) delete channel.slotPushGuard[key];
  });
}

function pruneCooldownStockPush(channel) {
  if (!channel || !channel.cooldownStockPush) return;
  const now = Date.now();
  Object.keys(channel.cooldownStockPush).forEach(function (key) {
    const item = channel.cooldownStockPush[key];
    if (!item || !item.until || item.until <= now) delete channel.cooldownStockPush[key];
  });
}

function hasSlotPushGuard(channel, openKey) {
  if (!channel || !openKey) return false;
  pruneSlotPushGuard(channel);
  const item = channel.slotPushGuard && channel.slotPushGuard[openKey];
  return Boolean(item && item.pushed && item.until > Date.now());
}

function markSlotPushGuard(channel, openKey, pushed) {
  if (!channel || !openKey) return;
  if (!channel.slotPushGuard) channel.slotPushGuard = {};
  const prev = channel.slotPushGuard[openKey] || {};
  channel.slotPushGuard[openKey] = {
    until: Date.now() + pushGuardMs(),
    pushed: Boolean(pushed || prev.pushed)
  };
}

function armCooldownStockPush(channel, openKey) {
  if (!channel || !openKey) return;
  if (!channel.cooldownStockPush) channel.cooldownStockPush = {};
  channel.cooldownStockPush[openKey] = {
    until: Date.now() + pushGuardMs(),
    pushed: false
  };
}

function takeCooldownStockPush(channel, openKey) {
  if (!channel || !openKey) return false;
  pruneCooldownStockPush(channel);
  const item = channel.cooldownStockPush && channel.cooldownStockPush[openKey];
  if (!item || item.until <= Date.now()) return false;
  if (item.pushed) return false;
  item.pushed = true;
  return true;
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
    headers: { "content-type": "application/json; charset=utf-8" },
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

async function pushAll(title, lines, doctor) {
  const tokens = configuredTokens();
  if (!tokens.length) throw new Error("未配置推送 token");
  const jump = await doctorJump(doctor);
  const content = lines.map(escapeHtml).join("<br>") + "<br><a href=\"" + escapeHtml(jump) + "\">打开" + escapeHtml(doctor.doctorname || "医生") + "主页</a>";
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

async function pushSlot(doctor, opened, detectedAt) {
  await pushMonitorOutcome(doctor, opened, detectedAt, null);
}

async function pushMonitorOutcome(doctor, opened, detectedAt, outcome) {
  const lines = [
    [doctor.doctorname, doctor.doctorrank].filter(Boolean).join(" "),
    "检测到库存：" + (detectedAt || "")
  ].concat((opened || []).map(slotLine));
  if (outcome && outcome.orderAt) lines.push("触发下单：" + outcome.orderAt);
  const records = (outcome && outcome.results) || [];
  if (records.length) {
    lines.push("下单结果");
    records.forEach(function (item) {
      lines.push([item.patientName, item.workdate, item.periodname, item.starttime].filter(Boolean).join(" "));
      const attemptProxy = ((item.attempts || []).find(function (attempt) {
        return attempt && attempt.proxyIp;
      }) || {}).proxyIp || item.proxyIp || "";
      lines.push("请求方式：" + (attemptProxy ? ("代理 " + attemptProxy) : "直连"));
      const captchaCodes = [];
      (item.attempts || []).forEach(function (attempt, index) {
        const captchaCode = attempt && attempt.captchaCode ? String(attempt.captchaCode) : "";
        if (captchaCode) captchaCodes.push(captchaCode);
        const message = String((attempt && attempt.message) || "");
        const captchaText = captchaCode && message.indexOf("图形码=") < 0 ? (" 图形码=" + captchaCode) : "";
        lines.push("第" + (index + 1) + "次：" + (attempt.ok ? "成功" : "失败") + " " + message + captchaText);
      });
      if (captchaCodes.length) {
        lines.push("识别图形码：" + captchaCodes.join(" / "));
      }
    });
    writeOrderLog([nowText() + "-医生【" + (doctor.doctorname || "") + "】" + lines.slice(2).join("；"), ""]);
  } else if (outcome && outcome.cooldownOnly) {
    lines.push("冷却期内跳过下单（有号提醒）");
    writeOrderLog([nowText() + "-医生【" + (doctor.doctorname || "") + "】冷却期内有号推送；" + lines.slice(1).join("；"), ""]);
  } else if (outcome) {
    lines.push(outcome.orderAt ? "下单结果：没有返回" : "未发出下单请求");
  }
  await pushAll(
    (doctor.doctorname || "医生") + (records.length ? " 监控下单" : (outcome && outcome.cooldownOnly ? " 冷却有号" : " 有号")),
    lines,
    doctor
  );
}

function monitorProxyDemand() {
  let count = 0;
  state.channels.forEach(function (channel) {
    if (!(channel && (channel.running || channel.status === "running"))) return;
    (channel.orders || []).forEach(function (person) {
      if (!person || person.blocked) return;
      count += 1;
    });
  });
  return count;
}

function snapshot() {
  return {
    pushTokenSet: configuredTokens().length > 0,
    channels: Array.from(state.channels.values()).map(publicChannel),
    hits: state.hits,
    lockRecords: order.listSuccessLocks(),
    monitorPaused: Boolean(state.monitorPaused),
    proxy: proxy.publicConfig()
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
    if (req.method === "POST" && url.pathname === "/api/auth/login") {
      const body = await readBody(req);
      const token = auth.login(body.password);
      res.setHeader("Set-Cookie", auth.cookieHeader(token));
      return sendJson(res, 200, { ok: true, token: token });
    }

    if (req.method === "GET" && url.pathname === "/api/auth/verify") {
      const token = auth.tokenFromRequest(req, url);
      if (!auth.isValidToken(token)) return sendJson(res, 401, { ok: false, message: "未授权或授权已失效，请重新输入口令" });
      res.setHeader("Set-Cookie", auth.cookieHeader(token));
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === "POST" && url.pathname === "/api/auth/logout") {
      const token = auth.tokenFromRequest(req, url);
      if (token) auth.revokeToken(token);
      res.setHeader("Set-Cookie", auth.clearCookieHeader());
      return sendJson(res, 200, { ok: true });
    }

    // 管理端独立鉴权；监控 SSE 与后台轮询/下单链路不走首页授权，避免拖慢监控
    if (auth.needsAccess(url.pathname)) auth.requireAccess(req, url);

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
      const raw = listFromSearch(decoded);
      const doctors = raw.map(normalizeDoctor).filter(function (item) {
        return item.id;
      });
      return sendJson(res, 200, { doctors: doctors, page: page, hasMore: raw.length >= 20 });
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
      return sendJson(res, 200, { doctor: doctor, boards: slots.buildBoards(workRaw, doctor) });
    }

    if (req.method === "GET" && url.pathname === "/api/favorites") {
      return sendJson(res, 200, { items: loadFavorites() });
    }

    if (req.method === "POST" && url.pathname === "/api/favorites/toggle") {
      const body = await readBody(req);
      const result = toggleFavoriteDoctor(body && body.doctor ? body.doctor : body);
      return sendJson(res, 200, result);
    }

    if (req.method === "POST" && url.pathname === "/api/monitors/pause") {
      return sendJson(res, 200, pauseAllMonitors());
    }

    if (req.method === "POST" && url.pathname === "/api/monitors/resume") {
      if (!configuredTokens().length) return sendJson(res, 400, { message: "请先在 env.js 中填写推送 token" });
      return sendJson(res, 200, resumeAllMonitors());
    }

    if (req.method === "GET" && url.pathname === "/api/proxy/config") {
      const info = proxy.publicConfig();
      let balance = null;
      let balanceError = "";
      if (info.ready) {
        try {
          const bal = await proxy.fetchBalance();
          balance = bal.balance;
        } catch (error) {
          balanceError = (error && error.message) || "余额查询失败";
        }
      }
      return sendJson(res, 200, Object.assign({}, info, {
        balance: balance,
        balanceError: balanceError
      }));
    }

    if (req.method === "GET" && url.pathname === "/api/proxy/balance") {
      try {
        const bal = await proxy.fetchBalance();
        return sendJson(res, 200, bal);
      } catch (error) {
        const status = error && error.status ? error.status : 400;
        return sendJson(res, status, { message: (error && error.message) || "余额查询失败" });
      }
    }

    if (req.method === "POST" && url.pathname === "/api/proxy/config") {
      const body = await readBody(req);
      const patch = {
        tradeNo: body && (body.tradeNo || body.trade_no),
        apiKey: body && (body.apiKey || body.api_key || body.key)
      };
      if (body && Object.prototype.hasOwnProperty.call(body, "enabled")) {
        patch.enabled = Boolean(body.enabled);
      }
      proxy.saveConfig(patch);
      proxy.syncBoostFromConfig();
      const info = proxy.publicConfig();
      let balance = null;
      let balanceError = "";
      if (info.ready) {
        try {
          const bal = await proxy.fetchBalance();
          balance = bal.balance;
        } catch (error) {
          balanceError = (error && error.message) || "余额查询失败";
        }
      }
      let testResult = null;
      if (info.configured) {
        testResult = await proxy.testProxyConnection();
      }
      const latestInfo = proxy.publicConfig();
      return sendJson(res, 200, Object.assign({ ok: true }, latestInfo, {
        balance: balance,
        balanceError: balanceError,
        testResult: testResult
      }));
    }

    if (req.method === "POST" && url.pathname === "/api/proxy/test") {
      const testResult = await proxy.testProxyConnection();
      const latestInfo = proxy.publicConfig();
      return sendJson(res, 200, Object.assign({ ok: Boolean(testResult && testResult.ok) }, latestInfo, {
        testResult: testResult
      }));
    }

    if (req.method === "GET" && url.pathname === "/api/proxy/boost") {
      return sendJson(res, 200, proxy.publicConfig());
    }

    if (req.method === "POST" && url.pathname === "/api/proxy/boost") {
      const body = await readBody(req);
      try {
        const info = proxy.setBoostEnabled(Boolean(body && body.enabled));
        return sendJson(res, 200, Object.assign({ ok: true }, info));
      } catch (error) {
        const status = error && error.status ? error.status : 400;
        return sendJson(res, status, { message: (error && error.message) || "放号加速切换失败" });
      }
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
      const targets = body.orders ? order.normalizeTargets(body.orders) : [];
      const autoWaitlist = Boolean(body.autoWaitlist);
      if (autoWaitlist) {
        await waitlist.previewSubmit({
          autoWaitlist: true,
          firstRelease: Boolean(body.firstRelease),
          patients: body.orders && Array.isArray(body.orders.patients) ? body.orders.patients : []
        });
      }
      const channel = startChannel(doctor, selected, intervalMs, targets, Boolean(body.firstRelease), autoWaitlist);
      selected.forEach(function (slot) {
        const current = (channel.slots || []).find(function (item) {
          return slots.slotKey(item) === slots.slotKey(slot);
        });
        if (current) fillSlotWorkFields(current, slot);
      });
      persistChannelsNow();
      return sendJson(res, 200, {
        channel: publicChannel(channel),
        monitorPaused: Boolean(state.monitorPaused)
      });
    }

    const monitorMatch = url.pathname.match(/^\/api\/monitors\/([^/]+)\/(stop|start|delete|interval|patient)$/);
    if (req.method === "POST" && monitorMatch) {
      const channel = state.channels.get(decodeURIComponent(monitorMatch[1]));
      if (!channel) return sendJson(res, 404, { message: "通道不存在" });
      const action = monitorMatch[2];
      if (action === "interval") {
        const body = await readBody(req);
        const seconds = Number(body && body.intervalSeconds);
        if (!Number.isFinite(seconds) || seconds < 1) return sendJson(res, 400, { message: "间隔至少 1 秒" });
        setChannelInterval(channel, Math.round(seconds) * 1000);
        return sendJson(res, 200, { channel: publicChannel(channel) });
      }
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
      if (action === "patient") {
        const body = await readBody(req);
        const accountId = body && body.accountId;
        const patientId = body && body.patientId;
        if (accountId == null || accountId === "" || patientId == null || patientId === "") {
          return sendJson(res, 400, { message: "请选择就诊人" });
        }
        const slot = body && body.slot ? body.slot : {
          workdate: body && body.workdate,
          weekinfo: body && body.weekinfo,
          periodcode: body && body.periodcode,
          periodname: body && body.periodname,
          hospitaluid: body && body.hospitaluid,
          hospitalname: body && body.hospitalname,
          deptuid: body && body.deptuid,
          deptname: body && body.deptname
        };
        const outcome = removePatientOrder(channel, accountId, patientId, slot);
        if (outcome.missing) return sendJson(res, 404, { message: "这位就诊人不在监控中" });
        return sendJson(res, 200, outcome.channel ? { channel: outcome.channel } : { deleted: true });
      }
      removeChannel(channel);
      return sendJson(res, 200, { deleted: true });
    }

    if (req.method === "GET" && url.pathname === "/admin") {
      if (!ADMIN_PUBLIC) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      return sendFile(res, path.join(PUBLIC_DIR, "admin.html"));
    }

    const avatarMatch = url.pathname.match(/^\/api\/accounts\/([^/]+)\/avatar$/);
  if (req.method === "GET" && avatarMatch) {
    const image = await order.fetchAvatar(decodeURIComponent(avatarMatch[1]));
    res.writeHead(200, {
      "Content-Type": image.type,
      "Cache-Control": "private, max-age=300"
    });
    res.end(image.body);
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/accounts") {
      return sendJson(res, 200, order.listAccounts());
    }

    if (req.method === "POST" && url.pathname === "/api/accounts/login") {
      const body = await readBody(req);
      const account = await order.loginWithPassword(body.phone || body.userName || body.username, body.password);
      broadcast("accounts", order.listAccounts());
      return sendJson(res, 200, Object.assign({ account: account }, order.listAccounts()));
    }

    if ((req.method === "POST" || req.method === "GET") && (url.pathname === "/api/accounts/unpaid-orders" || url.pathname === "/api/accounts/all-orders")) {
      const body = req.method === "POST" ? await readBody(req) : {};
      const tab = (body && body.tab) || url.searchParams.get("tab") || "upcoming";
      const data = await order.listAllUnpaidOrders({ tab: tab });
      broadcast("accounts", order.listAccounts());
      return sendJson(res, 200, data);
    }

    if (req.method === "POST" && url.pathname === "/api/accounts/orders") {
      const body = await readBody(req);
      try {
        const data = await order.listAccountOrders(body.id || body.accountId, {
          tab: body.tab,
          currentPageNo: body.currentPageNo,
          pageSize: body.pageSize,
          hospitaluid: body.hospitaluid
        });
        return sendJson(res, 200, data);
      } catch (error) {
        if (error && error.scanExpired) broadcast("accounts", order.listAccounts());
        throw error;
      }
    }

    if (req.method === "POST" && url.pathname === "/api/accounts/orders/cancel") {
      const body = await readBody(req);
      try {
        const result = await order.cancelOrder(body.id || body.accountId, {
          orderid: body.orderid,
          cancelreason: body.cancelreason
        });
        return sendJson(res, 200, result);
      } catch (error) {
        if (error && error.scanExpired) broadcast("accounts", order.listAccounts());
        throw error;
      }
    }

    if (req.method === "POST" && url.pathname === "/api/accounts/orders/delete") {
      const body = await readBody(req);
      try {
        const result = await order.deleteOrder(body.id || body.accountId, {
          orderid: body.orderid
        });
        return sendJson(res, 200, result);
      } catch (error) {
        if (error && error.scanExpired) broadcast("accounts", order.listAccounts());
        throw error;
      }
    }

    if (req.method === "POST" && url.pathname === "/api/lock-records/delete") {
      const body = await readBody(req);
      const result = order.removeSuccessLock({
        id: body.id || body.recordId,
        orderNo: body.orderNo || body.orderno
      });
      broadcastChannels();
      return sendJson(res, 200, result);
    }

    if (req.method === "GET" && url.pathname === "/api/accounts/cancel-reasons") {
      return sendJson(res, 200, { reasons: order.cancelReasons() });
    }

    if (
      (req.method === "POST" || req.method === "GET") &&
      url.pathname === "/api/accounts/areas"
    ) {
      const body = req.method === "POST" ? await readBody(req) : {};
      const accountId = (body && (body.id || body.accountId)) || url.searchParams.get("id") || "";
      const parentId =
        (body && (body.parentId || body.parentid)) ||
        url.searchParams.get("parentId") ||
        url.searchParams.get("parentid") ||
        "";
      try {
        const data = await order.queryAreas(accountId, parentId);
        return sendJson(res, 200, data);
      } catch (error) {
        if (error && error.scanExpired) broadcast("accounts", order.listAccounts());
        throw error;
      }
    }

    if (req.method === "GET" && url.pathname === "/api/waitlist/config") {
      return sendJson(res, 200, await waitlist.publicConfig());
    }

    if (req.method === "POST" && url.pathname === "/api/waitlist/lookup") {
      const body = await readBody(req);
      return sendJson(res, 200, await waitlist.lookupPhone(body.phone));
    }

    if (req.method === "POST" && url.pathname === "/api/waitlist/config") {
      const body = await readBody(req);
      return sendJson(res, 200, await waitlist.saveAndLookup(body));
    }

    if (req.method === "POST" && url.pathname === "/api/waitlist/preview") {
      const body = await readBody(req);
      return sendJson(res, 200, await waitlist.previewSubmit(body));
    }

    if (req.method === "POST" && url.pathname === "/api/accounts/patients/profile") {
      const body = await readBody(req);
      try {
        const account = order.fillPatientProfile(
          body.id || body.accountId,
          body.userid || body.patientId || body.patientUserId,
          body
        );
        broadcast("accounts", order.listAccounts());
        return sendJson(res, 200, Object.assign({ account: account }, order.listAccounts()));
      } catch (error) {
        throw error;
      }
    }

    if (req.method === "POST" && url.pathname === "/api/accounts/patients/tag") {
      const body = await readBody(req);
      try {
        const account = order.setPatientMine(
          body.id || body.accountId,
          body.userid || body.patientId || body.patientUserId,
          body.mine
        );
        broadcast("accounts", order.listAccounts());
        return sendJson(res, 200, Object.assign({ account: account }, order.listAccounts()));
      } catch (error) {
        throw error;
      }
    }

    if (req.method === "POST" && url.pathname === "/api/accounts/patients/add") {
      const body = await readBody(req);
      try {
        const result = await order.addPatient(body.id || body.accountId, body);
        broadcast("accounts", order.listAccounts());
        return sendJson(res, 200, Object.assign(result, order.listAccounts()));
      } catch (error) {
        if (error && error.scanExpired) broadcast("accounts", order.listAccounts());
        throw error;
      }
    }

    if (req.method === "POST" && url.pathname === "/api/accounts/patients/remove") {
      const body = await readBody(req);
      try {
        const result = await order.removePatient(
          body.id || body.accountId,
          body.userid || body.patientId || body.patientUserId,
          { deleteCard: body.deleteCard === true }
        );
        broadcast("accounts", order.listAccounts());
        return sendJson(res, 200, Object.assign(result, order.listAccounts()));
      } catch (error) {
        if (error && error.scanExpired) broadcast("accounts", order.listAccounts());
        throw error;
      }
    }

    if (req.method === "POST" && url.pathname === "/api/accounts/patients/remove-card") {
      const body = await readBody(req);
      try {
        const result = await order.removePatientCard(
          body.id || body.accountId,
          body.userid || body.patientId || body.patientUserId
        );
        return sendJson(res, 200, result);
      } catch (error) {
        if (error && error.scanExpired) broadcast("accounts", order.listAccounts());
        throw error;
      }
    }

    if (req.method === "POST" && url.pathname === "/api/accounts/online") {
      const result = await order.checkAllOnline();
      if ((result.results || []).some(function (item) { return item.state === "expired"; })) {
        broadcast("accounts", order.listAccounts());
      }
      return sendJson(res, 200, result);
    }

    if (req.method === "POST" && url.pathname === "/api/accounts/patients") {
      const body = await readBody(req);
      try {
        const account = await order.refreshPatients(body.id);
        return sendJson(res, 200, Object.assign({ account: account }, order.listAccounts()));
      } catch (error) {
        if (error && error.scanExpired) broadcast("accounts", order.listAccounts());
        throw error;
      }
    }

    if (req.method === "POST" && url.pathname === "/api/accounts/active") {
      const body = await readBody(req);
      const account = order.setActive(body.id);
      return sendJson(res, 200, Object.assign({ account: account }, order.listAccounts()));
    }

    if (req.method === "POST" && url.pathname === "/api/accounts/remove") {
      const body = await readBody(req);
      const accountId = String(body.id || "");
      Array.from(state.channels.values()).forEach(function (channel) {
        const orders = channel.orders || [];
        if (!orders.some(function (item) { return String(item.accountId) === accountId; })) return;
        channel.orders = orders.filter(function (item) { return String(item.accountId) !== accountId; });
        if (!channel.orders.length) removeChannel(channel);
      });
      persistChannelsNow();
      broadcastChannels();
      return sendJson(res, 200, order.removeAccount(accountId));
    }

    if (req.method === "POST" && url.pathname === "/api/resources") {
      const body = await readBody(req);
      return sendJson(res, 200, await order.loadResources(body.accountId, body.works));
    }

    if (req.method === "POST" && url.pathname === "/api/admin/login") {
      if (!ADMIN_PUBLIC) return sendJson(res, 404, { message: "Not found" });
      const body = await readBody(req);
      const token = order.loginAdmin(body.password);
      res.setHeader("Set-Cookie", "admin_session=" + token + "; HttpOnly; Path=/; SameSite=Lax");
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === "POST" && url.pathname === "/api/admin/logout") {
      if (!ADMIN_PUBLIC) return sendJson(res, 404, { message: "Not found" });
      order.logoutAdmin(req);
      res.setHeader("Set-Cookie", "admin_session=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax");
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === "GET" && url.pathname === "/api/admin/records") {
      if (!ADMIN_PUBLIC) return sendJson(res, 404, { message: "Not found" });
      if (!order.adminCookie(req)) return sendJson(res, 401, { message: "请先登录" });
      return sendJson(res, 200, { records: order.listRecords() });
    }

    if (req.method === "GET") {
      const rel = decodeURIComponent(url.pathname === "/" ? "index.html" : url.pathname).replace(/^[/\\]+/, "");
      // 关闭管理页时，禁止通过静态路径直接打开 admin.html
      if (!ADMIN_PUBLIC && /(^|[/\\])admin\.html$/i.test(rel)) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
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
    const status = error.status || (error.auth ? 401 : 500);
    sendJson(res, status, { message: error.message || "服务异常" });
  }
});

function restoreChannels() {
  let raw = "";
  try {
    raw = fs.readFileSync(CHANNEL_FILE, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") console.log("读取监控缓存失败：" + error.message);
    return;
  }
  let data = null;
  try {
    data = JSON.parse(raw);
  } catch (error) {
    console.log("监控缓存无法解析，已忽略");
    return;
  }
  const list = Array.isArray(data.channels) ? data.channels : [];
  let maxSeq = Number(data.channelSeq) || 0;
  state.monitorPaused = Boolean(data.monitorPaused);
  list.forEach(function (item) {
    if (!item || !item.id || !item.doctor) return;
    const seq = Number(String(item.id).replace(/\D/g, "")) || 0;
    if (seq > maxSeq) maxSeq = seq;
    state.channels.set(item.id, {
      id: item.id,
      doctor: item.doctor,
      slots: Array.isArray(item.slots) ? item.slots : [],
      intervalMs: Math.max(1000, Number(item.intervalMs) || 1000),
      status: item.status === "hit" ? "hit" : (item.status || "stopped"),
      running: false,
      busy: false,
      startedAt: item.startedAt || "",
      lastAt: item.lastAt || "",
      lastError: item.lastError || "",
      polls: Number(item.polls) || 0,
      skipped: Number(item.skipped) || 0,
      watch: Array.isArray(item.watch) ? item.watch : [],
      hit: item.hit || null,
      orders: Array.isArray(item.orders) ? item.orders : [],
      firstRelease: Boolean(item.firstRelease),
      autoWaitlist: Boolean(item.autoWaitlist),
      orderAnnounced: "",
      timer: null,
      abort: null
    });
  });
  state.channelSeq = maxSeq;
  consolidateChannels();
  state.channels.forEach(function (channel) {
    try {
      order.backfillDoctorPicture(
        channel.doctor && channel.doctor.doctorname,
        channel.doctor && channel.doctor.pictureurl
      );
    } catch (error) {}
  });
  const newest = new Map();
  state.channels.forEach(function (channel) {
    if (channel.status === "hit") return;
    const doctorId = doctorKey(channel);
    const prev = newest.get(doctorId);
    if (!prev || String(channel.startedAt || "") >= String(prev.startedAt || "")) newest.set(doctorId, channel);
  });
  let resumed = 0;
  let paused = 0;
  let kept = 0;
  let held = 0;
  state.channels.forEach(function (channel) {
    dropDueSlots(channel);
    // 历史 hit 通道仍不自动拉起；新逻辑下“全部锁号”不再自动改成 hit
    if (channel.status === "hit") {
      kept += 1;
      return;
    }
    if (channel.orders.length && channel.orders.some(function (item) { return item.blocked; }) && channel.orders.every(function (item) { return item.locked || item.blocked; })) {
      channel.status = "stopped";
      held += 1;
      return;
    }
    const doctorId = doctorKey(channel);
    if (!channel.doctor.unique_code || !channel.slots.length || newest.get(doctorId) !== channel) {
      channel.status = "stopped";
      return;
    }
    if (state.monitorPaused || channel.status === "paused") {
      parkChannel(channel);
      paused += 1;
      return;
    }
    resumeChannel(channel);
    resumed += 1;
  });
  if (resumed || paused || kept || held) {
    console.log(
      "已恢复监控缓存：继续监控 " + resumed + " 个" +
      (state.monitorPaused || paused ? "，全局暂停保留 " + paused + " 个" : "") +
      "，已成功不再启动 " + kept + " 个，非库存失败不再启动 " + held + " 个" +
      (state.monitorPaused ? "（当前全局暂停）" : "")
    );
  }
}

restoreChannels();
proxy.setDemandFn(monitorProxyDemand);
proxy.syncBoostFromConfig();

server.listen(PORT, "0.0.0.0", function () {
  console.log("号源监控已启动 http://0.0.0.0:" + PORT);
  if (proxy.publicConfig().configured) {
    proxy.ensureWhitelisted().then(function (wl) {
      console.log("[代理白名单] 公网IP " + (wl.ip || "-") + "：" + (wl.statusText || "正常"));
    }).catch(function (error) {
      console.warn("[代理白名单] 自动校验失败：" + ((error && error.message) || "未知错误"));
    });
  }
});
