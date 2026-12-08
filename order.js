const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { callApi } = require("./uhapi");

const DATA_DIR = path.join(__dirname, "data");
const ACCOUNT_FILE = path.join(DATA_DIR, "order-accounts.json");
const RECORD_FILE = path.join(DATA_DIR, "order-records.json");
const APP_ID = "wx2184acfbec0b5f08";

let getEnv = function () {
  return require("./env");
};

let writeOrderLog = function () {};

function configure(reader, options) {
  getEnv = reader;
  if (options && typeof options.writeOrderLog === "function") writeOrderLog = options.writeOrderLog;
}

function orderFlowLine(text) {
  return stampNow() + "-" + text;
}

function writeOrderFlow(lines) {
  const list = Array.isArray(lines) ? lines.filter(function (item) {
    return item != null && item !== "";
  }) : [];
  if (!list.length) return;
  writeOrderLog(["=============="].concat(list).concat(["==============", ""]));
}

function slotBrief(work) {
  return [
    work.hospitalname,
    work.deptname,
    dayText(work.workdate),
    work.weekinfo,
    work.periodname,
    work.availablecount != null ? "余号 " + work.availablecount : ""
  ].filter(Boolean).join(" ");
}

function resourceBrief(item) {
  return [
    item.starttime || "无时间",
    item.seqcode ? "#" + item.seqcode : "",
    "state=" + (item.state != null ? item.state : "?"),
    item.id != null ? "id=" + item.id : ""
  ].filter(Boolean).join(" ");
}

function yybBase() {
  return String((getEnv().yybBaseUrl || "http://8.148.75.17:12312")).replace(/\/+$/, "");
}

function appId() {
  return String(getEnv().miniAppId || APP_ID);
}

const scans = new Map();
const refreshing = new Map();
let treatTypeCache = "";

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    return fallback;
  }
}

function writeJson(file, data) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const temp = file + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(data));
  fs.renameSync(temp, file);
}

function accountStore() {
  const data = readJson(ACCOUNT_FILE, { activeId: "", accounts: [] });
  if (!Array.isArray(data.accounts)) data.accounts = [];
  return data;
}

function saveAccounts(data) {
  writeJson(ACCOUNT_FILE, data);
}

function publicAccount(account) {
  if (!account) return null;
  return {
    id: String(account.id),
    nickname: account.nickname || "微信用户",
    openid: maskOpenid(account.openid),
    scanExpired: Boolean(account.scanExpired),
    scanMessage: account.scanExpired ? (account.scanMessage || "微信登录已过期，请重新扫码") : "",
    patients: (account.patients || []).map(publicPatient)
  };
}

function maskOpenid(value) {
  const text = String(value || "");
  if (text.length <= 6) return text ? "****" : "";
  return text.slice(0, 3) + "****" + text.slice(-3);
}

function publicPatient(person) {
  return {
    userid: person.userid,
    username: person.username || "",
    userelation: person.userelation || ""
  };
}

function listAccounts() {
  const data = accountStore();
  return {
    activeId: data.activeId || "",
    accounts: data.accounts.map(publicAccount)
  };
}

function findAccount(id) {
  const data = accountStore();
  return data.accounts.find(function (item) {
    return String(item.id) === String(id);
  }) || null;
}

function setActive(id) {
  const data = accountStore();
  const account = data.accounts.find(function (item) {
    return String(item.id) === String(id);
  });
  if (!account) {
    const error = new Error("下单账号不存在");
    error.status = 404;
    throw error;
  }
  data.activeId = String(account.id);
  saveAccounts(data);
  return publicAccount(account);
}

function removeAccount(id) {
  const data = accountStore();
  data.accounts = data.accounts.filter(function (item) {
    return String(item.id) !== String(id);
  });
  if (data.activeId === String(id)) data.activeId = data.accounts.length ? String(data.accounts[0].id) : "";
  saveAccounts(data);
  return listAccounts();
}

function httpAvatar(value) {
  const text = String(value || "");
  return /^https?:\/\//i.test(text) ? text : "";
}

function rememberAvatar(id, url) {
  if (!httpAvatar(url)) return;
  const data = accountStore();
  const found = data.accounts.find(function (item) {
    return String(item.id) === String(id);
  });
  if (!found || found.avatar === url) return;
  found.avatar = url;
  saveAccounts(data);
}

async function avatarUrl(account) {
  const saved = httpAvatar(account.avatar);
  if (saved) return saved;
  const record = await yybRequest("GET", "/wx/getuserinfo?ref=" + encodeURIComponent(String(account.id)), null, 15000);
  const info = record && (record.user_info || record);
  const url = httpAvatar(info && (info.head_img_url || info.head_url || info.headimgurl || info.avatar));
  rememberAvatar(account.id, url);
  return url;
}

async function fetchAvatar(id) {
  const account = findAccount(id);
  if (!account) {
    const error = new Error("下单账号不存在");
    error.status = 404;
    throw error;
  }
  const url = await avatarUrl(account);
  if (!url) {
    const error = new Error("没有头像");
    error.status = 404;
    throw error;
  }
  let response;
  try {
    response = await fetch(url, {
      redirect: "follow",
      signal: AbortSignal.timeout(15000)
    });
  } catch (error) {
    const wrapped = new Error("头像暂时无法加载");
    wrapped.status = 502;
    throw wrapped;
  }
  const type = response.headers.get("content-type") || "";
  if (!response.ok || (type && type.indexOf("image/") !== 0)) {
    const error = new Error("没有头像");
    error.status = 404;
    throw error;
  }
  return {
    type: type.split(";")[0] || "image/jpeg",
    body: Buffer.from(await response.arrayBuffer())
  };
}

function upsertAccount(account) {
  const data = accountStore();
  const id = String(account.id);
  const index = data.accounts.findIndex(function (item) {
    return String(item.id) === id;
  });
  if (index >= 0) data.accounts[index] = Object.assign({}, data.accounts[index], account, { id: id });
  else data.accounts.unshift(Object.assign({ id: id }, account));
  data.activeId = id;
  saveAccounts(data);
  return findAccount(id);
}

async function yybRequest(method, apiPath, body, timeoutMs) {
  const headers = { Accept: "application/json" };
  const token = String(getEnv().yybProtocolToken || "").trim();
  if (token) headers.Authorization = "Bearer " + token;
  if (body != null) headers["Content-Type"] = "application/json";
  let response;
  try {
    response = await fetch(yybBase() + apiPath, {
      method: method,
      headers: headers,
      body: body != null ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs || 20000)
    });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") throw new Error("扫码服务响应超时");
    throw new Error("扫码服务暂时不可用");
  }
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch (error) {
    json = null;
  }
  if (!response.ok) {
    const message = (json && (json.msg || json.message)) || "";
    const data = json && json.data;
    const scanExpired = Boolean(data && data.rescan_required) || /re-scan required|rescan_required|login_buffer expired|credentials expired|account expired/i.test(message);
    const error = new Error(scanExpired ? "微信登录已过期，请重新扫码" : (message || "扫码服务请求失败"));
    error.scanExpired = scanExpired;
    throw error;
  }
  if (json && Object.prototype.hasOwnProperty.call(json, "data")) return json.data;
  return json;
}

function startScan() {
  return yybRequest("POST", "/wx/qrcodeauth?as_base64=true", { product: "appstore" }, 20000).then(function (qr) {
    if (!qr || !qr.session_id) throw new Error("二维码生成失败");
    const id = crypto.randomBytes(12).toString("hex");
    scans.set(id, {
      id: id,
      yybSessionId: qr.session_id,
      status: "pending",
      message: "请使用微信扫一扫",
      qrImage: qr.image_base64 || "",
      account: null,
      advancing: false,
      expiresAt: Date.now() + 3 * 60 * 1000
    });
    return publicScan(scans.get(id));
  });
}

function publicScan(session) {
  return {
    id: session.id,
    status: session.status,
    message: session.message,
    qrImage: session.qrImage || "",
    account: session.account ? publicAccount(session.account) : null
  };
}

async function pollScan(id) {
  const session = scans.get(id);
  if (!session || session.expiresAt < Date.now()) {
    scans.delete(id);
    const error = new Error("二维码已过期，请刷新");
    error.status = 404;
    throw error;
  }
  if (session.status === "done" || session.status === "error") return publicScan(session);
  if (session.advancing) return publicScan(session);
  const poll = await yybRequest("GET", "/wx/qrcodeauth/" + encodeURIComponent(session.yybSessionId) + "/poll", null, 50000);
  const status = (poll && poll.status) || "unknown";
  if (status === "pending") {
    session.status = "pending";
    session.message = "请使用微信扫一扫";
    return publicScan(session);
  }
  if (status === "scanned") {
    session.status = "scanned";
    session.message = "扫码成功，请在手机上确认";
    return publicScan(session);
  }
  if (status === "authorized" || status === "confirmed") {
    session.advancing = true;
    session.status = "confirming";
    session.message = "正在登录小程序…";
    try {
      const saved = await yybRequest("POST", "/wx/qrcodeauth/" + encodeURIComponent(session.yybSessionId) + "/confirm", {}, 30000);
      const account = await exchangeTicket(saved);
      session.account = account;
      session.status = "done";
      session.message = "登录成功";
      return publicScan(session);
    } catch (error) {
      if (/buffer not ready|not ready/i.test(error.message || "")) {
        session.status = "confirming";
        session.message = "正在完成授权…";
        return publicScan(session);
      }
      session.status = "error";
      session.message = error.message || "登录失败";
      return publicScan(session);
    } finally {
      session.advancing = false;
    }
  }
  session.status = "error";
  session.message = status === "expired" ? "二维码已过期，请刷新" : status === "cancelled" ? "已取消，请重新扫码" : "扫码未完成，请刷新后重试";
  return publicScan(session);
}

function pickWxCode(data) {
  const result = data && data.result != null ? data.result : data;
  if (typeof result === "string" && result) return result;
  if (result && typeof result.code === "string" && result.code) return result.code;
  if (result && result.js_code) return result.js_code;
  throw new Error("没有拿到小程序登录码");
}

function payloadOf(record) {
  const value = record && record.response;
  if (value && value.data && typeof value.data === "object") return value.data;
  return value;
}

function pickField(record, names) {
  const value = payloadOf(record);
  const list = Array.isArray(names) ? names : [names];
  for (let i = 0; i < list.length; i++) {
    if (value && value[list[i]] != null && value[list[i]] !== "") return value[list[i]];
  }
  return "";
}

function asPeople(record) {
  const value = payloadOf(record);
  const list = Array.isArray(value) ? value : (value && (value.list || value.result || value.rows)) || [];
  return list.map(function (person) {
    return {
      userid: person.userid || person.id || "",
      username: person.username || person.name || "",
      userelation: person.userelation || ""
    };
  }).filter(function (person) {
    return person.userid;
  }).sort(function (a, b) {
    return (b.userelation === "本人") - (a.userelation === "本人");
  });
}

async function exchangeTicket(saved) {
  const ref = saved && (saved.id != null ? saved.id : saved.openid);
  if (ref == null || ref === "") throw new Error("扫码账号没有保存成功");
  const codePack = await yybRequest("POST", "/wxapp/getCode", { ref: String(ref), app_id: appId() }, 30000);
  const code = pickWxCode(codePack);
  const openRecord = await callApi("api", "v1/applets/wx/get/openid", { code: code });
  const openId = pickField(openRecord, ["openid", "openId"]);
  if (!openId) throw new Error("没有换到小程序 openid");
  const loginRecord = await callApi("user", "api/v1/user/openid/login", { openId: openId });
  const ticket = pickField(loginRecord, ["ticket"]);
  if (!ticket) throw new Error("没有换到小程序登录票据");
  const infoRecord = await callApi("user", "api/v1/user/getUserInfo", {}, null, { ticket: ticket });
  const info = payloadOf(infoRecord) || {};
  const peopleRecord = await callApi("patient", "app/commonpeople/getCommonpeoplesByharsuserId", {}, null, { ticket: ticket });
  return upsertAccount({
    id: String(ref),
    openid: (saved && saved.openid) || openId,
    nickname: (saved && (saved.nickname || saved.alias || saved.remark)) || info.username || "微信用户",
    avatar: httpAvatar(saved && saved.avatar) || httpAvatar(findAccount(String(ref)) && findAccount(String(ref)).avatar),
    scanExpired: false,
    scanMessage: "",
    ticket: ticket,
    userid: info.userid || info.userId || "",
    patients: asPeople(peopleRecord),
    updatedAt: new Date().toISOString()
  });
}

function writeLoginLog(text) {
  const now = new Date();
  const pad = function (value, size) {
    return String(value).padStart(size || 2, "0");
  };
  const stamp = now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate()) + " " + pad(now.getHours()) + ":" + pad(now.getMinutes()) + ":" + pad(now.getSeconds()) + "." + pad(now.getMilliseconds(), 3);
  const dir = path.join(__dirname, "logs");
  fs.mkdirSync(dir, { recursive: true });
  fs.appendFile(path.join(dir, stamp.slice(0, 10) + ".log"), stamp + "-" + text + "\n\n", function () {});
}

function accountName(id) {
  const account = findAccount(id);
  return (account && account.nickname) || "微信用户";
}

function markScanExpired(id) {
  const data = accountStore();
  const found = data.accounts.find(function (item) {
    return String(item.id) === String(id);
  });
  if (!found || found.scanExpired) return;
  found.scanExpired = true;
  found.scanMessage = "微信登录已过期，请重新扫码";
  saveAccounts(data);
}

async function refreshAccount(id) {
  const key = String(id);
  if (refreshing.has(key)) return refreshing.get(key);
  const saved = findAccount(key) || {};
  const job = exchangeTicket({ id: key, openid: saved.openid, nickname: saved.nickname })
    .then(function (account) {
      writeLoginLog("微信账号【" + (account.nickname || accountName(key)) + "】小程序登录已过期，已通过扫码账号重新获取登录信息");
      return account;
    })
    .catch(function (error) {
      if (error && error.scanExpired) {
        markScanExpired(key);
        writeLoginLog("微信账号【" + accountName(key) + "】扫码登录已过期，需要重新扫码");
      } else {
        writeLoginLog("微信账号【" + accountName(key) + "】重新获取小程序登录失败：" + ((error && error.message) || "未知错误"));
      }
      throw error;
    })
    .finally(function () {
      refreshing.delete(key);
    });
  refreshing.set(key, job);
  return job;
}

async function accountTicket(id) {
  let account = findAccount(id);
  if (!account) throw new Error("请先登录下单账号");
  if (account.scanExpired) {
    const error = new Error(account.scanMessage || "微信登录已过期，请重新扫码");
    error.scanExpired = true;
    throw error;
  }
  if (!account.ticket) account = await refreshAccount(account.id);
  return account;
}

async function withTicket(id, run) {
  let account = await accountTicket(id);
  try {
    return await run(account);
  } catch (error) {
    if (!(error && error.auth)) throw error;
    account = await refreshAccount(account.id);
    return run(account);
  }
}

async function loadPeople(account) {
  const record = await callApi("patient", "app/commonpeople/getCommonpeoplesByharsuserId", {}, null, { ticket: account.ticket });
  return asPeople(record);
}

function storePeople(id, people) {
  const data = accountStore();
  const found = data.accounts.find(function (item) {
    return String(item.id) === String(id);
  });
  if (!found) {
    const error = new Error("下单账号不存在");
    error.status = 404;
    throw error;
  }
  found.patients = people;
  found.scanExpired = false;
  found.scanMessage = "";
  found.updatedAt = new Date().toISOString();
  saveAccounts(data);
  return publicAccount(found);
}

async function checkAllOnline() {
  const ids = accountStore().accounts.map(function (item) {
    return String(item.id);
  });
  const results = [];
  for (let i = 0; i < ids.length; i++) {
    const before = findAccount(ids[i]);
    if (!before) continue;
    try {
      const result = await checkOnline(ids[i]);
      results.push({
        id: ids[i],
        nickname: (result.account && result.account.nickname) || before.nickname || "微信用户",
        state: result.state,
        message: result.state === "reacquired" ? "掉线已重新获取" : "在线"
      });
    } catch (error) {
      results.push({
        id: ids[i],
        nickname: before.nickname || "微信用户",
        state: error && error.scanExpired ? "expired" : "failed",
        message: (error && error.message) || "验证失败"
      });
    }
  }
  return Object.assign({ results: results }, listAccounts());
}

async function checkOnline(id) {
  const account = findAccount(id);
  if (!account) {
    const error = new Error("请先登录下单账号");
    error.status = 400;
    throw error;
  }
  if (account.ticket) {
    try {
      const people = await loadPeople(account);
      return { state: "online", account: storePeople(account.id, people) };
    } catch (error) {
      if (!(error && error.auth)) throw error;
    }
  }
  const refreshed = await refreshAccount(account.id);
  const people = await loadPeople(refreshed);
  return { state: "reacquired", account: storePeople(refreshed.id, people) };
}

async function refreshPatients(id) {
  const people = await withTicket(id, async function (account) {
    return loadPeople(account);
  });
  const data = accountStore();
  const found = data.accounts.find(function (item) {
    return String(item.id) === String(id);
  });
  if (!found) {
    const error = new Error("下单账号不存在");
    error.status = 404;
    throw error;
  }
  found.patients = people;
  found.updatedAt = new Date().toISOString();
  saveAccounts(data);
  return publicAccount(found);
}

function asResources(record) {
  const value = payloadOf(record);
  if (Array.isArray(value)) return value;
  if (value && Array.isArray(value.list)) return value.list;
  if (value && Array.isArray(value.result)) return value.result;
  return [];
}

async function loadResources(accountId, works) {
  const list = Array.isArray(works) ? works : [];
  return withTicket(accountId, async function (account) {
    const groups = [];
    for (let i = 0; i < list.length; i++) {
      const work = list[i] || {};
      const shell = {
        workdate: work.workdate || "",
        weekinfo: work.weekinfo || "",
        periodcode: work.periodcode,
        periodname: work.periodname || "",
        hospitaluid: work.hospitaluid || "",
        hospitalname: work.hospitalname || "",
        deptuid: work.deptuid || "",
        deptname: work.deptname || "",
        workuid: work.workuid || "",
        accesstype: work.accesstype,
        orderparam: work.orderparam || ""
      };
      if (!work.workuid) {
        groups.push(Object.assign({}, shell, { points: [] }));
        continue;
      }
      const record = await callApi("patient", "app/doctorwork/queryResourceList", { workuid: work.workuid }, null, { ticket: account.ticket });
      const points = asResources(record).map(function (item) {
        return {
          id: item.id,
          starttime: item.starttime || "",
          seqcode: item.seqcode || "",
          state: Number(item.state),
          bookable: Number(item.state) === 0,
          workuid: item.workuid || work.workuid,
          workid: item.workuid || item.workid || work.workuid,
          workdate: work.workdate || "",
          weekinfo: work.weekinfo || "",
          periodcode: work.periodcode,
          periodname: work.periodname || "",
          hospitaluid: work.hospitaluid || "",
          hospitalname: work.hospitalname || "",
          deptuid: work.deptuid || "",
          deptname: work.deptname || "",
          accesstype: item.accesstype != null ? item.accesstype : work.accesstype,
          orderparam: item.orderparam || work.orderparam || ""
        };
      }).filter(function (item) {
        return item.id != null && item.id !== "" && item.starttime;
      });
      groups.push({
        workdate: work.workdate || "",
        weekinfo: work.weekinfo || "",
        periodcode: work.periodcode,
        periodname: work.periodname || "",
        hospitaluid: work.hospitaluid || "",
        hospitalname: work.hospitalname || "",
        deptuid: work.deptuid || "",
        deptname: work.deptname || "",
        workuid: work.workuid || "",
        accesstype: work.accesstype,
        orderparam: work.orderparam || "",
        points: points
      });
    }
    return { patients: (account.patients || []).map(publicPatient), groups: groups };
  });
}

function clockText(value) {
  const matched = String(value || "").trim().match(/(\d{1,2})\s*[:：]\s*(\d{2})/);
  if (!matched) return "";
  return matched[1].padStart(2, "0") + ":" + matched[2];
}

function cleanPoint(point) {
  if (!point || !point.workdate) return null;
  const any = Boolean(point.any);
  const starttime = clockText(point.starttime);
  if (!any && !starttime) return null;
  return {
    id: point.id || "",
    any: any,
    starttime: any ? "" : starttime,
    seqcode: point.seqcode || "",
    workuid: point.workuid || point.workid || "",
    workid: point.workid || point.workuid || "",
    workdate: point.workdate || "",
    weekinfo: point.weekinfo || "",
    periodcode: point.periodcode,
    periodname: point.periodname || "",
    hospitaluid: point.hospitaluid || "",
    hospitalname: point.hospitalname || "",
    deptuid: point.deptuid || "",
    deptname: point.deptname || "",
    accesstype: point.accesstype,
    orderparam: point.orderparam || ""
  };
}

function normalizeTargets(input) {
  if (!input) return [];
  const account = findAccount(input.accountId);
  if (!account) throw new Error("请先登录下单账号");
  const patients = (Array.isArray(input.patients) ? input.patients : []).map(function (person) {
    const known = (account.patients || []).find(function (item) {
      return String(item.userid) === String(person.userid);
    });
    if (!known) return null;
    return { userid: known.userid, username: known.username, userelation: known.userelation || "" };
  }).filter(Boolean);
  const points = [];
  const seen = new Set();
  (Array.isArray(input.points) ? input.points : []).forEach(function (point) {
    const clean = cleanPoint(point);
    if (!clean) return;
    const key = String(clean.workdate) + "|" + String(clean.periodname) + "|" + (clean.any ? "*" : clean.starttime) + "|" + String(clean.id);
    if (seen.has(key)) return;
    seen.add(key);
    points.push(clean);
  });
  if (!patients.length) throw new Error("请选择就诊人");
  if (!points.length) throw new Error("请选择具体号点");
  return patients.map(function (person) {
    return {
      accountId: String(account.id),
      accountName: account.nickname || "微信用户",
      patientId: person.userid,
      patientName: person.username,
      userelation: person.userelation,
      points: points,
      locked: false,
      orderNo: "",
      blocked: false,
      blockReason: "",
      hold: false,
      attempts: []
    };
  });
}

function pointKey(point) {
  return [point.workdate || "", point.periodcode != null ? point.periodcode : "", point.periodname || "", point.starttime || "", point.id || ""].join("|");
}

function mergeTargets(lists) {
  const merged = [];
  lists.forEach(function (list) {
    (list || []).forEach(function (order) {
      const found = merged.find(function (item) {
        return String(item.accountId) === String(order.accountId) && String(item.patientId) === String(order.patientId);
      });
      if (!found) {
        merged.push(Object.assign({}, order, { points: (order.points || []).slice() }));
        return;
      }
      // 已锁单成功的订单不再合并新请求，避免同一就诊人重复预约该医生时被误判为已完成
      if (found.locked) {
        merged.push(Object.assign({}, order, { points: (order.points || []).slice() }));
        return;
      }
      found.blocked = false;
      found.blockReason = "";
      const seen = new Set(found.points.map(pointKey));
      (order.points || []).forEach(function (point) {
        if (seen.has(pointKey(point))) return;
        seen.add(pointKey(point));
        found.points.push(point);
      });
    });
  });
  return merged;
}

function dayText(value) {
  const text = String(value || "").trim();
  const matched = text.match(/(\d{4})[-/年](\d{1,2})[-/月](\d{1,2})/);
  if (!matched) return text;
  return matched[1] + "-" + matched[2].padStart(2, "0") + "-" + matched[3].padStart(2, "0");
}

function samePeriod(point, work) {
  if (dayText(point.workdate) !== dayText(work.workdate)) return false;
  if (point.hospitaluid && work.hospitaluid && String(point.hospitaluid) !== String(work.hospitaluid)) return false;
  if (point.deptuid && work.deptuid && String(point.deptuid) !== String(work.deptuid)) return false;
  if (point.periodcode != null && point.periodcode !== "" && work.periodcode != null && work.periodcode !== "") {
    return String(point.periodcode) === String(work.periodcode);
  }
  return String(point.periodname || "") === String(work.periodname || "");
}

function shuffle(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const swap = copy[i];
    copy[i] = copy[j];
    copy[j] = swap;
  }
  return copy;
}

function workKey(work) {
  return [
    dayText(work.workdate),
    work.periodcode != null ? work.periodcode : "",
    work.periodname || "",
    work.hospitaluid || "",
    work.deptuid || ""
  ].join("|");
}

async function treatType(ticket) {
  if (treatTypeCache) return treatTypeCache;
  try {
    const record = await callApi("patient", "hospitalinfo/treattype", {}, null, { ticket: ticket });
    const list = asResources(record);
    const first = list[0] || {};
    treatTypeCache = String(first.treattype || first.id || "1");
  } catch (error) {
    treatTypeCache = "1";
  }
  return treatTypeCache;
}

function readRecords() {
  const data = readJson(RECORD_FILE, { records: [] });
  if (!Array.isArray(data.records)) data.records = [];
  return data.records;
}

function appendRecord(record) {
  const records = readRecords();
  records.unshift(record);
  writeJson(RECORD_FILE, { records: records.slice(0, 300) });
}

function isStockError(message) {
  return /约满|挂满|已满|无号|没号|没有号|没有可挂号号源|已没有可挂|号源不足|库存|已被预约|已被抢|被抢|已被锁定|已被他人|号已被|该号已|请重新选择号|号源已失效|号源不存在|余号不足|已挂出|已占用|资源不足|号位|手慢|已无号|没有余号|号已约|锁定失败|当前号源不可|号源无效/.test(String(message || ""));
}

function isDuplicateOrderError(message) {
  return /已有.*订单|存在.*订单|未支付|待支付|重复.*预约|重复.*挂号|请勿重复|已经预约|已预约该|已挂过|同一.*医生|已有号/.test(String(message || ""));
}

function rememberLockSuccess(person) {
  return Boolean(person && (person.orderNo || person.lockedAt || person.lockedSlot));
}

function isCaptchaSignal(message, data) {
  const payload = data && !Array.isArray(data) ? data : null;
  const nested = payload && payload.result && !Array.isArray(payload.result) ? payload.result : null;
  if (payload && (payload.imgCode === true || payload.imgCode === 1 || String(payload.imgCode) === "true")) return true;
  if (nested && (nested.imgCode === true || nested.imgCode === 1 || String(nested.imgCode) === "true")) return true;
  return /验证码|图形码|imgcode/i.test(String(message || ""));
}

function lockStop(orders) {
  const list = orders || [];
  if (!list.length) return { stop: false, blocked: false };
  // 已锁号仍继续监控下单（订单可能过期未支付）；仅全部非库存阻断时才停止
  const pending = list.some(function (item) {
    return !item.blocked;
  });
  if (pending) return { stop: false, blocked: false };
  return {
    stop: true,
    blocked: list.some(function (item) {
      return item.blocked;
    })
  };
}

function attemptText(attempt, index) {
  return "第" + (index + 1) + "次：" + (attempt.ok ? "成功" : "失败") + " " + (attempt.message || "");
}

async function ensureOnce(account, person, point, signal, flow) {
  const type = await treatType(account.ticket);
  const body = {
    hospitaluid: point.hospitaluid,
    accesstype: point.accesstype,
    resid: point.periodOnly ? 0 : point.id,
    commonpeopleid: person.patientId,
    workid: point.workid || point.workuid,
    treattype: type,
    mtype: "3",
    illnessdesc: "无",
    userid: account.userid,
    commonpeoplename: person.patientName
  };
  if (String(point.accesstype) === "2" && point.orderparam) body.orderparam = point.orderparam;
  delete body.code;
  const target = [person.patientName, point.workdate, point.periodname, point.starttime].filter(Boolean).join(" ");
  const reqBrief = "resid=" + body.resid + " workid=" + body.workid + " treattype=" + body.treattype + (point.periodOnly ? " 按时段" : "");
  if (flow) flow.push(orderFlowLine("调用下单接口：" + target + "；" + reqBrief));
  try {
    const record = await callApi("patient", "order/ensure", body, signal, { ticket: account.ticket });
    const data = payloadOf(record) || {};
    const info = data.orderinfo || data;
    if (info && (info.orderid || info.orderno || data.orderinfo)) {
      const orderNo = (data.orderinfo && (data.orderinfo.orderno || data.orderinfo.orderid)) || info.orderno || info.orderid || "已锁号";
      if (flow) flow.push(orderFlowLine("下单结果：成功 " + orderNo));
      return orderNo;
    }
    const error = new Error((data && data.msg) || "锁号没有返回订单");
    error.captcha = isCaptchaSignal(error.message, data);
    error.payload = data;
    throw error;
  } catch (error) {
    if (flow && !(error && error.name === "AbortError")) {
      flow.push(orderFlowLine("下单结果：失败 " + ((error && error.message) || "未知错误")));
    }
    throw error;
  }
}

function personQueued(channel, person) {
  return (channel.orders || []).some(function (item) {
    return String(item.accountId) === String(person.accountId) && String(item.patientId) === String(person.patientId);
  });
}

function stampNow() {
  const date = new Date();
  const pad = function (value, size) {
    return String(value).padStart(size || 2, "0");
  };
  return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) + " " + pad(date.getHours()) + ":" + pad(date.getMinutes()) + ":" + pad(date.getSeconds()) + "." + pad(date.getMilliseconds(), 3);
}

async function lockPerson(channel, person, point, signal, flow) {
  const attempts = [];
  let account = await accountTicket(person.accountId);
  let refreshed = false;
  for (let i = 0; i < 2; i++) {
    if (!personQueued(channel, person) || !channel.running) {
      if (flow) flow.push(orderFlowLine("跳过下单：" + (person.patientName || "") + " 已不在队列或监控已停止"));
      return attempts;
    }
    let requestedAt = "";
    try {
      requestedAt = stampNow();
      const orderNo = await ensureOnce(account, person, point, signal, flow);
      if (!personQueued(channel, person)) {
        if (!channel.orders) channel.orders = [];
        channel.orders.push(person);
      }
      attempts.push({ ok: true, message: "锁号成功 " + orderNo, at: new Date().toISOString(), requestedAt: requestedAt });
      person.locked = true;
      person.orderNo = String(orderNo);
      person.lockedAt = new Date().toISOString();
      person.lockedSlot = {
        hospitalname: point.hospitalname || "",
        deptname: point.deptname || "",
        workdate: point.workdate || "",
        periodname: point.periodname || "",
        starttime: point.starttime || ""
      };
      person.hold = false;
      return attempts;
    } catch (error) {
      if (error && error.name === "AbortError") throw error;
      if (error && error.auth && !refreshed) {
        refreshed = true;
        if (flow) flow.push(orderFlowLine("登录票据失效，尝试重新换票：" + (person.accountName || accountName(person.accountId))));
        try {
          account = await refreshAccount(person.accountId);
          if (flow) flow.push(orderFlowLine("重新换票成功，准备重试下单"));
        } catch (refreshError) {
          if (refreshError && refreshError.name === "AbortError") throw refreshError;
          if (refreshError && refreshError.scanExpired) {
            if (flow) flow.push(orderFlowLine("重新换票失败：微信登录已过期，请重新扫码"));
            attempts.push({ ok: false, message: refreshError.message || "微信登录已过期，请重新扫码", at: new Date().toISOString() });
            return attempts;
          }
          throw refreshError;
        }
        i -= 1;
        continue;
      }
      if (error && error.scanExpired) {
        if (flow) flow.push(orderFlowLine("下单中断：微信登录已过期，请重新扫码"));
        attempts.push({ ok: false, message: error.message || "微信登录已过期，请重新扫码", at: new Date().toISOString() });
        return attempts;
      }
      const message = error.message || "锁号失败";
      const captcha = Boolean(error.captcha) || isCaptchaSignal(message, error.payload || payloadOf(error.record));
      attempts.push({
        ok: false,
        message: captcha ? "出现验证码，继续不传验证码下单 " + message : message,
        at: new Date().toISOString(),
        requestedAt: requestedAt
      });
      if (captcha && flow) flow.push(orderFlowLine("检测到验证码信号，按策略继续重试（不传验证码）"));
      if (!captcha && isDuplicateOrderError(message)) {
        // 已有未支付/重复预约：视为仍持有成功单，保留已成功展示并继续监控
        person.locked = true;
        person.blocked = false;
        person.blockReason = "";
        if (!person.lockedAt) person.lockedAt = new Date().toISOString();
        if (flow) flow.push(orderFlowLine("检测到已有订单/未支付，保留锁号成功状态并继续监控：" + message));
        return attempts;
      }
      if (!captcha && !isStockError(message)) {
        // 真正的非库存失败才阻断；已成功过的记录仍保留给「已成功」展示
        if (!rememberLockSuccess(person)) person.locked = false;
        else person.locked = true;
        person.blocked = true;
        person.blockReason = message;
        if (flow) flow.push(orderFlowLine("非库存失败，标记阻断：" + message));
        return attempts;
      }
    }
  }
  // 库存类失败：保留此前锁号展示，下一轮有号继续抢
  if (rememberLockSuccess(person)) person.locked = true;
  person.blocked = false;
  person.blockReason = "";
  return attempts;
}

async function lockOpened(channel, opened, helpers) {
  const orders = channel.orders || [];
  if (!orders.length) return { handled: false, stop: false, blocked: false };
  const settled = lockStop(orders);
  if (settled.stop) return { handled: true, stop: true, blocked: settled.blocked };
  const doctorName = (channel.doctor && channel.doctor.doctorname) || "";
  const flow = [];
  const patients = orders.map(function (person) {
    return (person.patientName || "") + (person.accountName ? "(" + person.accountName + ")" : "");
  }).filter(Boolean).join("、");
  flow.push(orderFlowLine(
    "开启下单流程：医生【" + doctorName + "】" +
    (opened || []).map(slotBrief).join("；") +
    (patients ? "；就诊人：" + patients : "")
  ));
  const signal = channel.abort && channel.abort.signal;
  let available = [];
  let rescan = orders.some(function (person) {
    const account = findAccount(person.accountId);
    return Boolean(account && account.scanExpired);
  });
  const ticketPerson = orders.find(function (person) {
    if (person.blocked) return false;
    const account = findAccount(person.accountId);
    return account && !account.scanExpired;
  }) || orders[0];
  try {
    available = await withTicket(ticketPerson.accountId, async function (account) {
      const found = [];
      for (let i = 0; i < opened.length; i++) {
        const work = opened[i];
        if (!work.workId) {
          flow.push(orderFlowLine("拉取号位列表：" + slotBrief(work) + "；跳过（缺少 workId）"));
          continue;
        }
        try {
          const record = await callApi("patient", "app/doctorwork/queryResourceList", { workuid: work.workId }, signal, { ticket: account.ticket });
          const list = asResources(record);
          list.forEach(function (item) {
            found.push({ work: work, item: item });
          });
          const freeCount = list.filter(function (item) {
            return Number(item.state) === 0 && item.starttime;
          }).length;
          const detail = list.slice(0, 20).map(resourceBrief).join("、");
          flow.push(orderFlowLine(
            "拉取号位列表 workuid=" + work.workId + "：" +
            "成功；共 " + list.length + " 个，可约 " + freeCount + " 个" +
            (detail ? "；明细：" + detail + (list.length > 20 ? "…" : "") : "")
          ));
        } catch (error) {
          if (error && error.name === "AbortError") throw error;
          flow.push(orderFlowLine(
            "拉取号位列表 workuid=" + work.workId + "：失败 " + ((error && error.message) || "未知错误")
          ));
          throw error;
        }
      }
      return found;
    });
  } catch (error) {
    if (!(error && error.scanExpired)) {
      flow.push(orderFlowLine("结束下单流程：拉取号位异常 " + ((error && error.message) || "未知错误")));
      writeOrderFlow(flow);
      throw error;
    }
    rescan = true;
    available = [];
    flow.push(orderFlowLine("拉取号位列表：失败 微信登录已过期，请重新扫码"));
  }
  const bookable = available.filter(function (entry) {
    return Number(entry.item.state) === 0 && entry.item.starttime;
  });
  function wantsPeriod(person, work) {
    return (person.points || []).some(function (point) {
      return samePeriod(point, work);
    });
  }
  function seatCount(work) {
    const key = workKey(work);
    const free = bookable.filter(function (entry) {
      return workKey(entry.work) === key;
    });
    const listed = available.some(function (entry) {
      return workKey(entry.work) === key;
    });
    const count = Number(work.availablecount);
    const stock = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
    if (listed) return Math.min(stock || free.length, free.length);
    return stock;
  }
  function pointFor(person, work, resource) {
    const selected = (person.points || []).find(function (point) {
      return samePeriod(point, work);
    }) || {};
    const base = {
      hospitaluid: work.hospitaluid || selected.hospitaluid,
      hospitalname: selected.hospitalname || work.hospitalname || "",
      deptname: selected.deptname || work.deptname || "",
      workdate: work.workdate || selected.workdate || "",
      periodname: work.periodname || selected.periodname || "",
      weekinfo: work.weekinfo || selected.weekinfo || "",
      accesstype: work.accesstype != null ? work.accesstype : selected.accesstype,
      orderparam: work.orderparam || selected.orderparam || "",
      patientId: person.patientId
    };
    if (!resource) {
      return Object.assign({}, selected, base, {
        id: 0,
        periodOnly: true,
        starttime: "该时段",
        workuid: work.workId,
        workid: work.workId
      });
    }
    const item = resource.item;
    return Object.assign({}, selected, base, {
      id: item.id,
      any: false,
      periodOnly: false,
      starttime: item.starttime,
      seqcode: item.seqcode || "",
      workuid: item.workuid || work.workId,
      workid: item.workuid || item.workid || work.workId,
      accesstype: item.accesstype != null ? item.accesstype : base.accesstype,
      orderparam: item.orderparam || base.orderparam
    });
  }
  let orderAt = "";
  const racers = [];
  const skipNotes = [];
  orders.forEach(function (person) {
    if (person.blocked) {
      skipNotes.push((person.patientName || "") + "已阻断");
      return;
    }
    const account = findAccount(person.accountId);
    if (account && account.scanExpired) {
      rescan = true;
      skipNotes.push((person.patientName || "") + "账号过期");
      return;
    }
    const periods = opened.filter(function (work) {
      return wantsPeriod(person, work);
    }).slice().sort(function (a, b) {
      const diff = Number(b.availablecount || 0) - Number(a.availablecount || 0);
      if (diff) return diff;
      return workKey(a).localeCompare(workKey(b));
    });
    if (!periods.length) {
      skipNotes.push((person.patientName || "") + "无匹配时段");
      return;
    }
    // secured 仅表示本轮已抢到，已锁号就诊人仍会进入候选继续抢
    racers.push({
      person: person,
      periods: periods,
      cursor: 0,
      attempts: [],
      lastPoint: null,
      secured: false,
      relock: Boolean(person.locked)
    });
  });
  if (skipNotes.length) flow.push(orderFlowLine("就诊人筛选：" + skipNotes.join("；")));
  flow.push(orderFlowLine(
    "下单候选：" + (racers.length
      ? racers.map(function (racer) {
        return (racer.person.patientName || "") + "→" + racer.periods.map(function (work) {
          return dayText(work.workdate) + work.periodname + "(余号" + (work.availablecount || 0) + ")";
        }).join("/");
      }).join("；")
      : "无可用就诊人")
  ));
  const openKey = opened.map(function (work) {
    return dayText(work.workdate) + "|" + String(work.periodname || "");
  }).sort().join(",");
  let active = racers.slice();
  let guard = racers.reduce(function (sum, racer) {
    return sum + racer.periods.length;
  }, 0) + 1;
  let skipEmptyBatch = false;
  while (active.length && channel.running && guard > 0) {
    active = active.filter(function (racer) {
      return personQueued(channel, racer.person);
    });
    if (!active.length) break;
    guard -= 1;
    const groups = new Map();
    active.forEach(function (racer) {
      if (racer.cursor >= racer.periods.length || racer.secured || racer.person.blocked) return;
      const work = racer.periods[racer.cursor];
      const key = workKey(work);
      if (!groups.has(key)) groups.set(key, { work: work, racers: [] });
      groups.get(key).racers.push(racer);
    });
    if (!groups.size) break;
    const batch = [];
    const decideNotes = [];
    groups.forEach(function (group) {
      const seats = seatCount(group.work);
      const chosen = shuffle(group.racers).slice(0, Math.max(0, seats));
      const chosenSet = new Set(chosen);
      const key = workKey(group.work);
      const free = shuffle(bookable.filter(function (entry) {
        return workKey(entry.work) === key;
      }));
      const listed = available.some(function (entry) {
        return workKey(entry.work) === key;
      });
      decideNotes.push(
        slotBrief(group.work) +
        " listed=" + (listed ? "是" : "否") +
        " 可约号位=" + free.length +
        " 分配名额=" + seats +
        " 候选人数=" + group.racers.length
      );
      chosen.forEach(function (racer, index) {
        const resource = free[index] || null;
        if (listed && !resource) return;
        batch.push({ racer: racer, point: pointFor(racer.person, group.work, listed ? resource : null) });
      });
      group.racers.forEach(function (racer) {
        if (!chosenSet.has(racer)) racer.cursor += 1;
      });
    });
    if (decideNotes.length) flow.push(orderFlowLine("号位分配：" + decideNotes.join("；")));
    if (!batch.length) {
      if (!skipEmptyBatch) {
        skipEmptyBatch = true;
        const reason = available.length
          ? (bookable.length ? "有可约号位但本轮未分配到批次" : "资源列表有返回但无可约号位(state=0且有starttime)")
          : "未拉到号位列表，且未能形成按时段下单批次";
        flow.push(orderFlowLine("未发出下单请求：" + reason));
      }
      active = active.filter(function (racer) {
        return !racer.secured && !racer.person.blocked && racer.cursor < racer.periods.length;
      });
      continue;
    }
    if (!orderAt) orderAt = stampNow();
    flow.push(orderFlowLine(
      "本轮下单 " + batch.length + " 笔：" + batch.map(function (job) {
        return (job.racer.person.patientName || "") +
          (job.racer.relock ? "(续抢)" : "") + " " +
          [job.point.workdate, job.point.periodname, job.point.starttime].filter(Boolean).join(" ") +
          (job.point.periodOnly ? "(按时段)" : "(resid=" + job.point.id + ")");
      }).join("；")
    ));
    await Promise.all(batch.map(function (job) {
      return lockPerson(channel, job.racer.person, job.point, signal, flow).then(function (attempts) {
        const label = [job.point.workdate, job.point.periodname, job.point.starttime].filter(Boolean).join(" ");
        attempts.forEach(function (item) {
          item.message = label + " " + (item.message || "");
        });
        job.racer.attempts = job.racer.attempts.concat(attempts);
        job.racer.person.attempts = job.racer.attempts;
        job.racer.lastPoint = job.point;
        if (attempts.some(function (item) { return item.ok; })) job.racer.secured = true;
        else if (!job.racer.person.blocked) job.racer.cursor += 1;
      });
    }));
    active = racers.filter(function (racer) {
      return !racer.secured && !racer.person.blocked && racer.cursor < racer.periods.length;
    });
  }
  if (!racers.length && !skipEmptyBatch) {
    flow.push(orderFlowLine("未发出下单请求：没有可参与下单的就诊人"));
  }
  const results = racers.filter(function (racer) {
    return racer.attempts.length;
  }).map(function (racer) {
    const point = racer.lastPoint || {};
    const record = {
      id: crypto.randomBytes(8).toString("hex"),
      at: helpers.detectedAt,
      accountName: racer.person.accountName,
      patientName: racer.person.patientName,
      doctorName: doctorName,
      hospitalname: point.hospitalname || "",
      deptname: point.deptname || "",
      workdate: point.workdate || "",
      periodname: point.periodname || "",
      starttime: point.starttime || "",
      attempts: racer.attempts,
      success: racer.attempts.some(function (item) { return item.ok; })
    };
    appendRecord(record);
    return record;
  });
  const done = lockStop(orders);
  const successCount = results.filter(function (item) {
    return item.success;
  }).length;
  flow.push(orderFlowLine(
    "结束下单流程：" +
    (orderAt ? "已触发下单" : "未发出下单请求") +
    "；结果 " + results.length + " 笔(成功 " + successCount + ")" +
    (done.stop ? (done.blocked ? "；因非库存失败停止监控" : "；监控目标已结束") : "；继续监控（含已锁号续抢）")
  ));
  writeOrderFlow(flow);
  return {
    handled: true,
    stop: done.stop,
    blocked: done.blocked,
    openKey: openKey,
    orderAt: orderAt,
    rescan: rescan || orders.some(function (person) {
      const account = findAccount(person.accountId);
      return Boolean(account && account.scanExpired);
    }),
    results: results
  };
}

function lockedMoment(order) {
  if (order.lockedAt) return order.lockedAt;
  const hit = (order.attempts || []).find(function (item) {
    return item.ok && item.at;
  });
  return (hit && hit.at) || "";
}

function publicOrder(order) {
  const account = findAccount(order.accountId);
  const slot = order.lockedSlot || {};
  const locked = Boolean(order.locked || order.orderNo || order.lockedAt || order.lockedSlot);
  return {
    accountId: order.accountId || "",
    accountName: (account && account.nickname) || order.accountName || "",
    patientId: order.patientId || "",
    patientName: order.patientName || "",
    userelation: order.userelation || "",
    locked: locked,
    lockedAt: lockedMoment(order),
    lockedSlot: (locked || order.lockedSlot) ? {
      hospitalname: slot.hospitalname || "",
      deptname: slot.deptname || "",
      workdate: slot.workdate || "",
      periodname: slot.periodname || "",
      starttime: slot.starttime || ""
    } : null,
    blocked: Boolean(order.blocked),
    blockReason: order.blockReason || "",
    orderNo: order.orderNo || "",
    points: (order.points || []).map(function (point) {
      return {
        starttime: point.any && !point.starttime ? "随机号点" : point.starttime,
        workdate: point.workdate,
        weekinfo: point.weekinfo || "",
        periodcode: point.periodcode,
        periodname: point.periodname,
        hospitaluid: point.hospitaluid || "",
        hospitalname: point.hospitalname,
        deptuid: point.deptuid || "",
        deptname: point.deptname
      };
    }),
    attempts: (order.attempts || []).map(function (item, index) {
      return { ok: Boolean(item.ok), text: attemptText(item, index) };
    })
  };
}

const adminSessions = new Set();

function adminPassword() {
  return String(getEnv().adminPassword || "");
}

function loginAdmin(password) {
  const expected = adminPassword();
  if (!expected) throw new Error("请先在 env.js 填写 adminPassword");
  if (String(password || "") !== expected) {
    const error = new Error("口令不正确");
    error.status = 401;
    throw error;
  }
  const token = crypto.randomBytes(18).toString("hex");
  adminSessions.add(token);
  return token;
}

function adminCookie(req) {
  const cookie = String((req.headers && req.headers.cookie) || "");
  const matched = cookie.match(/(?:^|;\s*)admin_session=([a-f0-9]+)/);
  return Boolean(matched && adminSessions.has(matched[1]));
}

function logoutAdmin(req) {
  const cookie = String((req.headers && req.headers.cookie) || "");
  const matched = cookie.match(/(?:^|;\s*)admin_session=([a-f0-9]+)/);
  if (matched) adminSessions.delete(matched[1]);
}

function listRecords() {
  return readRecords().map(function (item) {
    return {
      at: item.at,
      accountName: item.accountName,
      patientName: item.patientName,
      doctorName: item.doctorName,
      hospitalname: item.hospitalname,
      deptname: item.deptname,
      workdate: item.workdate,
      periodname: item.periodname,
      starttime: item.starttime,
      success: Boolean(item.success),
      attempts: (item.attempts || []).map(function (attempt, index) {
        return attemptText(attempt, index);
      })
    };
  });
}

module.exports = {
  configure: configure,
  listAccounts: listAccounts,
  setActive: setActive,
  removeAccount: removeAccount,
  refreshPatients: refreshPatients,
  checkOnline: checkOnline,
  checkAllOnline: checkAllOnline,
  fetchAvatar: fetchAvatar,
  startScan: startScan,
  pollScan: pollScan,
  loadResources: loadResources,
  normalizeTargets: normalizeTargets,
  mergeTargets: mergeTargets,
  lockOpened: lockOpened,
  publicOrder: publicOrder,
  loginAdmin: loginAdmin,
  adminCookie: adminCookie,
  logoutAdmin: logoutAdmin,
  listRecords: listRecords
};
