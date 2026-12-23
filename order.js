const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { callApi } = require("./uhapi");
const proxy = require("./proxy");
const { recognizeCaptcha, normalizeImageBase64 } = require("./captcha");
const patientProfile = require("./patient-profile");

const DATA_DIR = path.join(__dirname, "data");
const ACCOUNT_FILE = path.join(DATA_DIR, "order-accounts.json");
const RECORD_FILE = path.join(DATA_DIR, "order-records.json");
const CAPTCHA_DIR = path.join(__dirname, "order-logs", "captcha");
let getEnv = function () {
  return require("./env");
};

let writeOrderLog = function () {};

function captchaFlow(flow, text) {
  if (flow) flow.push(orderFlowLine("【图形码】" + text));
}

function saveCaptchaImage(imageRaw, meta) {
  try {
    const b64 = normalizeImageBase64(imageRaw);
    if (!b64) return "";
    fs.mkdirSync(CAPTCHA_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const round = (meta && meta.round) || "na";
    const code = String((meta && meta.code) || "pending").replace(/[^\w.-]/g, "_").slice(0, 32);
    const file = path.join(CAPTCHA_DIR, stamp + "_" + round + "_" + code + ".png");
    // 异步落盘，不挡下单热路径
    fs.writeFile(file, Buffer.from(b64, "base64"), function () {});
    return file;
  } catch (error) {
    return "";
  }
}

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

const refreshing = new Map();
const accountOrderLocks = new Map();
const imgCodeCache = new Map();
const imgCodeInflight = new Map();
let treatTypeCache = "";

const AUTH_EXPIRED_MESSAGE = "登录已过期，请使用手机号密码重新登录";

async function withAccountOrderLock(accountId, task) {
  const key = String(accountId || "");
  if (!key) return task();
  const previous = accountOrderLocks.get(key) || Promise.resolve();
  let release;
  const gate = new Promise(function (resolve) {
    release = resolve;
  });
  const chained = previous.then(function () {
    return gate;
  }, function () {
    return gate;
  });
  accountOrderLocks.set(key, chained);
  try {
    await previous.catch(function () {});
    return await task();
  } finally {
    release();
    if (accountOrderLocks.get(key) === chained) accountOrderLocks.delete(key);
  }
}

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

function hasStoredPassword(account) {
  return Boolean(account && String(account.password || "").trim());
}

function needsPasswordRelogin(account) {
  return Boolean(account) && !hasStoredPassword(account);
}

function accountPhone(account) {
  const phone = normalizePhone(account && (account.phone || account.id));
  return /^1\d{10}$/.test(phone) ? phone : "";
}

function publicAccount(account) {
  if (!account) return null;
  const phone = accountPhone(account);
  const missingPassword = needsPasswordRelogin(account);
  // 已记住密码的掉线账号不在前端标成永久失效，后端会自动重登
  const expired = missingPassword || (Boolean(account.scanExpired) && !hasStoredPassword(account));
  return {
    id: String(account.id),
    nickname: account.nickname || phone || "账号",
    phone: phone,
    phoneMasked: maskPhone(phone),
    hasPassword: hasStoredPassword(account),
    scanExpired: expired,
    scanMessage: expired
      ? (account.scanMessage || (missingPassword ? "请使用手机号密码重新登录" : AUTH_EXPIRED_MESSAGE))
      : "",
    patients: (account.patients || []).map(function (person) {
      return publicPatient(person, account.id);
    })
  };
}

function patientMineMap(people) {
  const map = {};
  (people || []).forEach(function (person) {
    if (!person || person.userid == null || person.userid === "") return;
    map[String(person.userid)] = Boolean(person.mine);
  });
  return map;
}

function applyPatientMine(people, previous) {
  const mineMap = patientMineMap(previous);
  return (people || []).map(function (person) {
    return Object.assign({}, person, {
      mine: Boolean(mineMap[String(person.userid)])
    });
  });
}

function maskPhone(value) {
  const text = String(value || "").replace(/\D/g, "");
  if (text.length < 7) return text ? "****" : "";
  return text.slice(0, 3) + "****" + text.slice(-4);
}

function normalizePhone(value) {
  return String(value || "").trim().replace(/\s+/g, "");
}

function maskIdCard(value) {
  const text = String(value || "").trim().toUpperCase();
  if (text.length < 8) return text ? "********" : "";
  return text.slice(0, 4) + "**********" + text.slice(-4);
}

function publicPatient(person, accountId) {
  const idcard = String(person.idcard || "").trim();
  const phone = normalizePhone(person.phone);
  const status = patientProfile.profileStatus(accountId, person);
  return {
    userid: person.userid,
    username: person.username || "",
    userelation: person.userelation || "",
    idcard: idcard,
    idcardMasked: maskIdCard(idcard),
    phone: phone,
    phoneMasked: maskPhone(phone),
    usersexname: person.usersexname || "",
    birthdate: person.birthdate || "",
    address: person.address || "",
    hasRelation: Boolean(person.hasRelation),
    canDeleteCount: person.canDeleteCount != null ? Number(person.canDeleteCount) : null,
    mine: Boolean(person.mine),
    profileComplete: status.complete,
    missingProfile: status.missing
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

function pickAvatar(info) {
  if (!info || typeof info !== "object") return "";
  return httpAvatar(
    info.headimg ||
    info.headimgurl ||
    info.head_img_url ||
    info.head_url ||
    info.pictureurl ||
    info.avatar ||
    info.photo
  );
}

async function fetchAvatar(id) {
  const account = findAccount(id);
  if (!account) {
    const error = new Error("下单账号不存在");
    error.status = 404;
    throw error;
  }
  const url = httpAvatar(account.avatar);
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
    const idcard = String(
      person.idcard || person.idno || person.cardno || person.identitycard || person.certno || ""
    ).trim().toUpperCase();
    const phone = normalizePhone(
      person.phone || person.mobile || person.tel || person.userphone || person.linkphone || ""
    );
    const sexName = String(
      person.usersexname || person.sexname || person.sex || ""
    ).trim();
    const birthdate = String(
      person.birthdate || person.birthday || person.userbirthday || ""
    ).trim();
    const address = String(
      person.address || person.admitaddress || person.liveaddress || person.detailaddress || ""
    ).trim();
    return {
      userid: person.userid || person.id || "",
      username: person.username || person.name || "",
      userelation: person.userelation || person.relation || "",
      idcard: idcard,
      phone: phone,
      usersexname: sexName === "1" ? "男" : (sexName === "2" ? "女" : sexName),
      birthdate: birthdate,
    address: address,
    addrprovince: String(person.addrprovince || "").trim(),
    addrcity: String(person.addrcity || "").trim(),
    addrcountry: String(person.addrcountry || "").trim(),
    addrtown: String(person.addrtown || "").trim(),
    addrvillage: String(person.addrvillage || "").trim(),
    provinceid: person.provinceid != null ? String(person.provinceid) : "",
    cityid: person.cityid != null ? String(person.cityid) : "",
    countryid: person.countryid != null ? String(person.countryid) : "",
    townid: person.townid != null ? String(person.townid) : "",
    canDeleteCount: person.canDeleteCount != null ? Number(person.canDeleteCount) : null,
    hasRelation: Boolean(person.hasRelation)
  };
  }).filter(function (person) {
    return person.userid;
  }).sort(function (a, b) {
    return (b.userelation === "本人") - (a.userelation === "本人");
  });
}

function remainingDeleteCount(people) {
  const list = Array.isArray(people) ? people : [];
  const self = list.find(function (person) {
    return person.userelation === "本人";
  });
  if (self && self.canDeleteCount != null && !Number.isNaN(Number(self.canDeleteCount))) {
    return Math.max(0, Number(self.canDeleteCount));
  }
  const withCount = list.find(function (person) {
    return person.canDeleteCount != null && !Number.isNaN(Number(person.canDeleteCount));
  });
  if (withCount) return Math.max(0, Number(withCount.canDeleteCount));
  return null;
}

function asOrderList(record) {
  const response = record && record.response;
  // 小程序取 response.result；部分接口同时带 data 数组，优先 result
  if (response && Array.isArray(response.result)) return response.result;
  if (response && Array.isArray(response.data)) return response.data;
  if (response && response.data && Array.isArray(response.data.result)) return response.data.result;
  if (response && response.data && Array.isArray(response.data.list)) return response.data.list;
  const value = payloadOf(record);
  if (Array.isArray(value)) return value;
  if (value && Array.isArray(value.result)) return value.result;
  if (value && Array.isArray(value.list)) return value.list;
  if (value && Array.isArray(value.rows)) return value.rows;
  return [];
}

function orderPagerMeta(record) {
  const response = (record && record.response) || {};
  const nested = response.data && typeof response.data === "object" && !Array.isArray(response.data) ? response.data : {};
  return {
    totalCount: Number(response.totalCount != null ? response.totalCount : nested.totalCount) || 0,
    totalPageCount: Number(response.totalPageCount != null ? response.totalPageCount : nested.totalPageCount) || 0,
    currentPageNo: Number(response.currentPageNo != null ? response.currentPageNo : nested.currentPageNo) || 0,
    pageSize: Number(response.pageSize != null ? response.pageSize : nested.pageSize) || 0
  };
}

const ORDER_STATE_TEXT = {
  "0": "待就诊",
  "1": "已取号",
  "2": "爽约",
  "3": "已取消",
  "9": "无效",
  "10": "待支付"
};

const PAY_STATE_TEXT = {
  "1": "待支付",
  "3": "已支付",
  "4": "支付失败",
  "5": "退费中",
  "6": "退款中",
  "7": "退费中",
  "8": "退款中",
  "9": "退款中",
  "10": "退款中",
  "11": "已退款",
  "12": "退款中",
  "98": "单据状态异常",
  "99": "支付关闭",
  "-3": "他人支付"
};

const DEFAULT_DOCTOR_AVATAR = "https://weixin.sxyygh.com/images/doctor_logo.png";

function doctorAvatarUrl(item) {
  const raw = item && (item.pictureurl || item.pictureUrl || item.docpictureurl || item.doctorpictureurl || item.headimg || item.avatar);
  const text = String(raw || "").replace(/r-/g, "");
  return /^https?:\/\//i.test(text) ? text : DEFAULT_DOCTOR_AVATAR;
}

function isUnpaidOrder(item, state, stateText, paystatus, paystate) {
  if (String(item && item.endtreat) === "1") return false;
  if (Number(item && item.isused) === 1) return false;
  if (paystate === "1") return true;
  if (paystatus === "0") return true;
  if (state === "10") return true;
  if (/待支付/.test(String(stateText || ""))) return true;
  return false;
}

function visitStatusText(item, state) {
  const endtreat = item && item.endtreat != null ? String(item.endtreat) : "";
  const isused = Number(item && item.isused) === 1;
  const surplus = item && item.surplusdate != null && item.surplusdate !== "" ? Number(item.surplusdate) : null;
  if (endtreat === "1") return "停诊";
  if (state === "3") return "已取消";
  if (state === "2") return "爽约";
  if (state === "9") return "无效";
  if (state === "10") return "待支付";
  if (state === "1" || isused) return "已就诊";
  if (surplus != null && !Number.isNaN(surplus) && surplus < 0) return "已过期";
  if (item && (item.statename || item.stateText || item.orderstatename)) {
    return item.statename || item.stateText || item.orderstatename;
  }
  return ORDER_STATE_TEXT[state] || "";
}

function publicOrderItem(item) {
  if (!item || typeof item !== "object") return null;
  const state = item.state != null ? String(item.state) : (item.orderstate != null ? String(item.orderstate) : "");
  const stateText = visitStatusText(item, state);
  const paystatus = item.paystatus != null ? String(item.paystatus) : "";
  const paystate = item.paystate != null ? String(item.paystate) : "";
  const payStateText = PAY_STATE_TEXT[paystate] || "";
  const fee = item.orderprice != null && item.orderprice !== ""
    ? item.orderprice
    : (item.price != null ? (Number(item.price) / 100).toFixed(2) : (item.totalfee != null ? item.totalfee : ""));
  const surplusdate = item.surplusdate != null && item.surplusdate !== "" ? Number(item.surplusdate) : null;
  return {
    orderno: item.orderno || item.orderNo || "",
    orderid: item.orderid != null ? String(item.orderid) : (item.orderId != null ? String(item.orderId) : ""),
    doctorname: item.doctorname || item.doctorName || "",
    workrank: item.workrank && String(item.workrank) !== "null" ? String(item.workrank) : "",
    pictureurl: doctorAvatarUrl(item),
    hospitalname: item.hospitalname || item.hospitalName || "",
    hospitaluid: item.hospitaluid != null ? String(item.hospitaluid) : "",
    deptname: item.deptname || item.deptName || "",
    visitdate: item.visitdate || item.workdate || item.regdate || "",
    weekinfo: item.weekinfo || "",
    periodname: item.periodname || item.ampm || "",
    starttime: item.starttime || item.regtime || "",
    regid: item.regid != null && item.regid !== "" ? String(item.regid) : "",
    admitaddress: item.admitaddress || item.noplace || "",
    patientName: item.username || item.commonpeoplename || item.patientname || item.name || "",
    patientId: item.commonid != null && item.commonid !== ""
      ? String(item.commonid)
      : (item.commonpeopleid != null && item.commonpeopleid !== "" ? String(item.commonpeopleid) : ""),
    paystatus: paystatus,
    paystate: paystate,
    payStateText: payStateText,
    state: state,
    stateText: stateText,
    isused: Number(item.isused) === 1,
    surplusdate: surplusdate != null && !Number.isNaN(surplusdate) ? surplusdate : null,
    canCancel: isUnpaidOrder(item, state, stateText, paystatus, paystate),
    canDelete: state === "3" || stateText === "已取消",
    fee: fee != null ? String(fee) : ""
  };
}

function orderIdentity(item) {
  return String((item && (item.orderid || item.orderno || item.id)) || "");
}

function orderPatientMine(account, item) {
  const people = (account && account.patients) || [];
  const patientId = String((item && item.patientId) || "").trim();
  if (patientId) {
    const found = people.find(function (person) {
      return String(person.userid) === patientId;
    });
    if (found) return Boolean(found.mine);
  }
  const name = String((item && item.patientName) || "").trim();
  if (!name) return false;
  const named = people.filter(function (person) {
    return String(person.username || "").trim() === name;
  });
  return named.length === 1 && Boolean(named[0].mine);
}

function markAccountOrders(account, items) {
  return (items || []).map(function (item) {
    return Object.assign({}, item, {
      mine: orderPatientMine(account, item)
    });
  });
}

function sortMineOrders(items) {
  return (items || []).slice().sort(function (a, b) {
    return Number(Boolean(b && b.mine)) - Number(Boolean(a && a.mine));
  });
}

function isHistoryOrderItem(item) {
  if (!item) return false;
  if (Number(item.isused) === 1) return true;
  const state = item.state != null ? String(item.state) : "";
  if (state && state !== "0" && state !== "10") return true;
  if (item.surplusdate != null && item.surplusdate !== "" && Number(item.surplusdate) < 0) return true;
  return false;
}

async function loginWithPassword(userName, password) {
  const phone = normalizePhone(userName);
  const pwd = String(password || "");
  if (!/^1\d{10}$/.test(phone)) {
    const error = new Error("请输入正确的手机号");
    error.status = 400;
    throw error;
  }
  if (!pwd) {
    const error = new Error("请输入密码");
    error.status = 400;
    throw error;
  }
  const loginRecord = await callApi("user", "api/v1/user/password/login", {
    userName: phone,
    password: pwd
  });
  const ticket = pickField(loginRecord, ["ticket"]);
  if (!ticket) {
    const message = (loginRecord && (loginRecord.msg || loginRecord.message)) || "登录失败";
    throw new Error(message);
  }
  const infoRecord = await callApi("user", "api/v1/user/getUserInfo", {}, null, { ticket: ticket });
  const info = payloadOf(infoRecord) || {};
  const peopleRecord = await callApi("patient", "app/commonpeople/getCommonpeoplesByharsuserId", {}, null, { ticket: ticket });
  const existing = findAccount(phone);
  const avatar = pickAvatar(info) || httpAvatar(existing && existing.avatar);
  const nickname = info.username || info.nickname || phone;
  const account = upsertAccount({
    id: phone,
    phone: phone,
    password: pwd,
    nickname: nickname,
    avatar: avatar,
    scanExpired: false,
    scanMessage: "",
    ticket: ticket,
    userid: info.userid || info.userId || pickField(loginRecord, ["userid", "userId"]) || "",
    openid: info.openid || info.openId || (existing && existing.openid) || "",
    patients: asPeople(peopleRecord),
    updatedAt: new Date().toISOString()
  });
  writeLoginLog("账号【" + (account.nickname || phone) + "】手机号密码登录成功");
  return publicAccount(account);
}

async function listAllUnpaidOrders(options) {
  const opts = options || {};
  const tab = String(opts.tab || "upcoming") === "history" ? "history" : "upcoming";
  const accounts = (accountStore().accounts || []).slice();
  const items = [];
  const errors = [];
  await Promise.all(accounts.map(async function (account) {
    const phone = account.phone || account.nickname || String(account.id);
    try {
      const data = await listAccountOrders(account.id, {
        tab: tab,
        currentPageNo: 1,
        pageSize: 50
      });
      (data.items || []).forEach(function (item) {
        if (!item) return;
        items.push(Object.assign({}, item, {
          accountId: String(account.id),
          accountPhone: phone,
          accountName: account.nickname || phone
        }));
      });
    } catch (error) {
      errors.push({
        accountId: String(account.id),
        accountPhone: phone,
        message: (error && error.message) || "查询失败"
      });
    }
  }));
  items.sort(function (a, b) {
    const mineCmp = Number(Boolean(b && b.mine)) - Number(Boolean(a && a.mine));
    if (mineCmp !== 0) return mineCmp;
    const dateCmp = String(b.visitdate || "").localeCompare(String(a.visitdate || ""));
    if (dateCmp !== 0) return dateCmp;
    return String(b.orderno || b.orderid || "").localeCompare(String(a.orderno || a.orderid || ""));
  });
  return {
    tab: tab,
    totalAccounts: accounts.length,
    checkedCount: accounts.length - errors.length,
    items: items,
    errors: errors
  };
}

async function listAccountOrders(accountId, options) {
  const opts = options || {};
  const pageNo = Math.max(1, Number(opts.currentPageNo) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(opts.pageSize) || 20));
  const tab = String(opts.tab || "history") === "upcoming" ? "upcoming" : "history";
  const hospitaluid = opts.hospitaluid != null ? String(opts.hospitaluid) : "";
  return withTicket(accountId, async function (account) {
    if (tab === "upcoming") {
      const record = await callApi("patient", "app/harsUserinfo/queryAppointmentRec", {
        hospitaluid: hospitaluid,
        currentPageNo: pageNo,
        pageSize: pageSize,
        hosponline: 0,
        state: 0
      }, null, { ticket: account.ticket });
      const items = sortMineOrders(markAccountOrders(account, asOrderList(record).map(publicOrderItem).filter(Boolean)));
      const pager = orderPagerMeta(record);
      const hasMore = pager.totalPageCount > 0
        ? pageNo < pager.totalPageCount
        : (pager.totalCount > 0 ? pageNo * pageSize < pager.totalCount : items.length >= pageSize);
      return {
        tab: tab,
        currentPageNo: pageNo,
        pageSize: pageSize,
        totalCount: pager.totalCount || items.length,
        totalPageCount: pager.totalPageCount,
        accountId: String(account.id),
        accountName: account.nickname || account.phone || "账号",
        items: items,
        hasMore: hasMore
      };
    }

    // 历史：对齐小程序 orderHistory，并合并预约列表中的过期/已用号记录，避免漏掉已就诊
    const historyBody = {
      hosponline: 0,
      hospitaluid: hospitaluid,
      currentPageNo: pageNo,
      pageSize: pageSize,
      mainid: account.userid || ""
    };
    const historyRecord = await callApi(
      "patient",
      "app/harsUserinfo/orderHistory",
      historyBody,
      null,
      { ticket: account.ticket }
    );
    const merged = new Map();
    asOrderList(historyRecord).forEach(function (item) {
      const key = orderIdentity(item);
      if (key) merged.set(key, item);
    });

    if (pageNo === 1) {
      try {
        const recRecord = await callApi("patient", "app/harsUserinfo/queryAppointmentRec", {
          hospitaluid: hospitaluid,
          currentPageNo: 1,
          pageSize: Math.max(pageSize, 50),
          hosponline: 0
        }, null, { ticket: account.ticket });
        asOrderList(recRecord).filter(isHistoryOrderItem).forEach(function (item) {
          const key = orderIdentity(item);
          if (!key) return;
          if (!merged.has(key)) merged.set(key, item);
          else {
            const prev = merged.get(key) || {};
            merged.set(key, Object.assign({}, prev, item, {
              isused: prev.isused != null ? prev.isused : item.isused,
              surplusdate: prev.surplusdate != null ? prev.surplusdate : item.surplusdate
            }));
          }
        });
      } catch (error) {
        // 补充源失败时仍返回 orderHistory
      }
    }

    const rawItems = Array.from(merged.values()).sort(function (a, b) {
      return String(b.visitdate || "").localeCompare(String(a.visitdate || ""));
    });
    const items = sortMineOrders(markAccountOrders(account, rawItems.map(publicOrderItem).filter(Boolean)));
    const pager = orderPagerMeta(historyRecord);
    const hasMore = pager.totalPageCount > 0
      ? pageNo < pager.totalPageCount
      : (pager.totalCount > items.length ? pageNo * pageSize < pager.totalCount : false);
    return {
      tab: tab,
      currentPageNo: pageNo,
      pageSize: pageSize,
      totalCount: Math.max(pager.totalCount || 0, items.length),
      totalPageCount: pager.totalPageCount,
      accountId: String(account.id),
      accountName: account.nickname || account.phone || "账号",
      items: items,
      hasMore: hasMore
    };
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
  return (account && (account.nickname || account.phone)) || "账号";
}

function markScanExpired(id, message) {
  const data = accountStore();
  const found = data.accounts.find(function (item) {
    return String(item.id) === String(id);
  });
  if (!found) return;
  found.scanExpired = true;
  found.scanMessage = message || AUTH_EXPIRED_MESSAGE;
  found.ticket = "";
  saveAccounts(data);
}

async function refreshAccount(id) {
  const key = String(id);
  if (refreshing.has(key)) return refreshing.get(key);
  const saved = findAccount(key) || {};
  const phone = normalizePhone(saved.phone || saved.id);
  const password = String(saved.password || "");
  const job = (async function () {
    if (!phone || !password) {
      const error = new Error(AUTH_EXPIRED_MESSAGE);
      error.scanExpired = true;
      throw error;
    }
    await loginWithPassword(phone, password);
    const account = findAccount(phone);
    if (!account || !account.ticket) throw new Error("重新登录失败");
    writeLoginLog("账号【" + (account.nickname || accountName(key)) + "】登录票据已过期，已通过手机号密码重新登录");
    return account;
  })()
    .catch(function (error) {
      if (error && error.scanExpired) {
        markScanExpired(key);
        writeLoginLog("账号【" + accountName(key) + "】登录已过期，需要重新登录");
      } else {
        const badPassword = /密码错误|账号不存在|用户不存在|登录失败|参数验证失败/i.test((error && error.message) || "");
        if (badPassword) {
          markScanExpired(key, "账号密码无效，请重新登录");
          error.scanExpired = true;
          writeLoginLog("账号【" + accountName(key) + "】重新登录失败：" + ((error && error.message) || "未知错误"));
        } else {
          writeLoginLog("账号【" + accountName(key) + "】重新登录失败：" + ((error && error.message) || "未知错误"));
        }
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
  // 掉线/无票时，优先用已记住的手机号密码自动重登
  if ((account.scanExpired || !account.ticket) && hasStoredPassword(account)) {
    account = await refreshAccount(account.id);
    return account;
  }
  if (account.scanExpired || needsPasswordRelogin(account)) {
    const error = new Error(
      account.scanMessage ||
      (needsPasswordRelogin(account) ? "请使用手机号密码重新登录" : AUTH_EXPIRED_MESSAGE)
    );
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
    if (!hasStoredPassword(account)) throw error;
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
  found.patients = applyPatientMine(people, found.patients);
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
        nickname: (result.account && result.account.nickname) || before.nickname || before.phone || "账号",
        state: result.state,
        message: result.state === "reacquired" ? "掉线已重新获取" : "在线"
      });
    } catch (error) {
      results.push({
        id: ids[i],
        nickname: before.nickname || before.phone || "账号",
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
  if (account.ticket && !account.scanExpired) {
    try {
      const people = await loadPeople(account);
      return { state: "online", account: storePeople(account.id, people) };
    } catch (error) {
      if (!(error && error.auth)) throw error;
    }
  }
  if (!hasStoredPassword(account)) {
    const error = new Error(account.scanMessage || AUTH_EXPIRED_MESSAGE);
    error.scanExpired = true;
    throw error;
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
  found.patients = applyPatientMine(people, found.patients);
  found.updatedAt = new Date().toISOString();
  saveAccounts(data);
  return publicAccount(found);
}

function setPatientMine(accountId, patientUserId, mine) {
  const userid = String(patientUserId || "").trim();
  if (!userid) {
    const error = new Error("缺少就诊人");
    error.status = 400;
    throw error;
  }
  const data = accountStore();
  const found = data.accounts.find(function (item) {
    return String(item.id) === String(accountId);
  });
  if (!found) {
    const error = new Error("下单账号不存在");
    error.status = 404;
    throw error;
  }
  const person = (found.patients || []).find(function (item) {
    return String(item.userid) === userid;
  });
  if (!person) {
    const error = new Error("就诊人不存在或已删除");
    error.status = 404;
    throw error;
  }
  person.mine = Boolean(mine);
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
    return { patients: (account.patients || []).map(function (person) {
      return publicPatient(person, account.id);
    }), groups: groups };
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
    orderparam: point.orderparam || "",
    supplemented: Boolean(point.supplemented),
    workUid: point.workUid || point.workuid || "",
    scheduleWorkId: point.scheduleWorkId || "",
    orderprice: point.orderprice,
    noplace: point.noplace || "",
    doctoruid: point.doctoruid || ""
  };
}

function normalizeTargets(input) {
  if (!input) return [];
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
  if (!points.length) throw new Error("请选择具体号点");

  const rawPatients = Array.isArray(input.patients) ? input.patients : [];
  const multi = rawPatients.some(function (person) {
    return person && person.accountId;
  });
  let patients = [];
  if (multi) {
    patients = rawPatients.map(function (person) {
      const account = findAccount(person.accountId);
      if (!account) return null;
      const known = (account.patients || []).find(function (item) {
        return String(item.userid) === String(person.userid || person.patientId);
      });
      if (!known) return null;
      return {
        account: account,
        userid: known.userid,
        username: known.username,
        userelation: known.userelation || ""
      };
    }).filter(Boolean);
  } else {
    const account = findAccount(input.accountId);
    if (!account) throw new Error("请先登录下单账号");
    patients = rawPatients.map(function (person) {
      const known = (account.patients || []).find(function (item) {
        return String(item.userid) === String(person.userid || person.patientId);
      });
      if (!known) return null;
      return {
        account: account,
        userid: known.userid,
        username: known.username,
        userelation: known.userelation || ""
      };
    }).filter(Boolean);
  }
  if (!patients.length) throw new Error("请选择就诊人");
  return patients.map(function (person) {
    const account = person.account;
    return {
      accountId: String(account.id),
      accountName: accountPhone(account) || account.phone || account.nickname || "账号",
      patientId: person.userid,
      patientName: person.username,
      userelation: person.userelation,
      points: points,
      locked: false,
      orderNo: "",
      blocked: false,
      blockReason: "",
      hold: false,
      attempts: [],
      proxyIp: ""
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
      if (order.locked) {
        merged.push(Object.assign({}, order, { points: (order.points || []).slice() }));
        return;
      }
      const found = merged.find(function (item) {
        return !item.locked &&
          String(item.accountId) === String(order.accountId) &&
          String(item.patientId) === String(order.patientId);
      });
      if (!found) {
        const fresh = Object.assign({}, order, { points: (order.points || []).slice() });
        // 手动重新添加时段时清除对应冷却，允许立即参与监控
        if (fresh.lockCooldown && typeof fresh.lockCooldown === "object") {
          (fresh.points || []).forEach(function (point) {
            delete fresh.lockCooldown[slotCooldownKey(point)];
          });
        }
        merged.push(fresh);
        return;
      }
      found.blocked = false;
      found.blockReason = "";
      const seen = new Set(found.points.map(pointKey));
      (order.points || []).forEach(function (point) {
        if (found.lockCooldown && typeof found.lockCooldown === "object") {
          delete found.lockCooldown[slotCooldownKey(point)];
        }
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
  if (!point.supplemented && !work.supplemented) {
    if (point.hospitaluid && work.hospitaluid && String(point.hospitaluid) !== String(work.hospitaluid)) return false;
    if (point.deptuid && work.deptuid && String(point.deptuid) !== String(work.deptuid)) return false;
  }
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
  return /约满|挂满|已满|无号|没号|没有号|没有可挂号号源|已没有可挂|号源不足|库存|已被预约|已被抢|被抢|已被锁定|已被他人|号已被|该号已|请重新选择号|号源已失效|号源不存在|余号不足|已挂出|已占用|资源不足|号位|手慢|已无号|没有余号|号已约|锁定失败|当前号源不可|号源无效|操作太频繁|请稍后再|稍后再试|稍后重试|请求过多|访问频繁|too many|try again/i.test(String(message || ""));
}

function isTreatIdError(message) {
  return /获取诊疗ID失败|2DP_4214/.test(String(message || ""));
}

// 明确无号/已被抢：不必再拉码重试，避免白白多等一轮识别
function isHardNoStockError(message) {
  return /当天已没有可挂号号源|已没有可挂号号源|该号源正在被其他人预约|正在被其他人预约|该医生预约号已经挂满|号源已失效|号源不存在/.test(String(message || ""));
}

function isDuplicateOrderError(message) {
  return /已有.*订单|存在.*订单|未支付|待支付|重复.*预约|重复.*挂号|请勿重复|已经预约|已预约该|已挂过|同一.*医生|已有号/.test(String(message || ""));
}

function isDeptQuotaError(message) {
  return /一天内.*本科室一次|只可以预约本科室一次|一日内.*本科室|本科室一次/.test(String(message || ""));
}

const LOCK_COOLDOWN_MS = 0;

function getLockCooldownMs() {
  return 0;
}

function lockCooldownRemaining() {
  return 0;
}

function inLockCooldown() {
  return false;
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

function captchaImageFromPayload(value) {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (!value || typeof value !== "object") return "";
  if (typeof value.result === "string" && value.result.trim()) return value.result.trim();
  if (typeof value.img === "string" && value.img.trim()) return value.img.trim();
  if (typeof value.image === "string" && value.image.trim()) return value.image.trim();
  if (typeof value.codeImage === "string" && value.codeImage.trim()) return value.codeImage.trim();
  if (value.data != null) return captchaImageFromPayload(value.data);
  return "";
}

async function fetchCaptchaImage(account, signal, options) {
  options = options || {};
  let proxyUrl = options.proxyUrl || "";
  let dispatcher = options.dispatcher || null;
  const record = await callApi("patient", "sysimg/code", {}, signal, {
    ticket: account.ticket,
    proxyUrl: proxyUrl,
    dispatcher: dispatcher,
    proxyFallback: true,
    onProxyFallback: function (error) {
      proxyUrl = "";
      dispatcher = null;
      if (typeof options.onProxyFallback === "function") options.onProxyFallback(error);
    }
  });
  const raw = captchaImageFromPayload(payloadOf(record)) || captchaImageFromPayload(record && record.response);
  if (!raw || !normalizeImageBase64(raw)) {
    const error = new Error("未获取到图形码图片");
    error.captchaRecognize = true;
    error.record = record;
    throw error;
  }
  return {
    raw: raw,
    proxyUrl: proxyUrl,
    dispatcher: dispatcher
  };
}

function truthyFlag(value) {
  return value === true || value === 1 || String(value).toLowerCase() === "true";
}

function imgCodeCacheKey(body) {
  return [body.hospitaluid || "", body.deptuid || "", body.doctoruid || ""].join("|");
}

function readImgCodeCache(key) {
  if (!key || key === "||") return null;
  const hit = imgCodeCache.get(key);
  if (!hit) return null;
  if (hit.until <= Date.now()) {
    imgCodeCache.delete(key);
    return null;
  }
  return hit.need;
}

function writeImgCodeCache(key, need) {
  if (!key || key === "||") return;
  const env = getEnv() || {};
  const sec = Number(env.captchaRulesCacheSec);
  const ttlMs = (Number.isFinite(sec) && sec > 0 ? sec : 1800) * 1000;
  imgCodeCache.set(key, { need: Boolean(need), until: Date.now() + ttlMs });
}

async function queryNeedCaptcha(account, person, point, signal, flow, options) {
  options = options || {};
  if (options.forceCaptcha) {
    captchaFlow(flow, "策略=强制拉码（上次验证码未通过/显式要求）");
    return true;
  }
  const body = {
    hospitaluid: point.hospitaluid || options.hospitaluid || "",
    deptuid: point.deptuid || options.deptuid || "",
    doctoruid: options.doctoruid || point.doctoruid || "",
    commonid: person.patientId || "",
    mainid: account.userid || "",
    resultProcess: false
  };
  const cacheKey = imgCodeCacheKey(body);
  const cached = readImgCodeCache(cacheKey);
  if (cached != null) {
    captchaFlow(flow,
      "validationRules 缓存命中 doctoruid=" + (body.doctoruid || "") +
      " => " + (cached ? "需要图形码" : "不需要图形码") + "（跳过查询）"
    );
    return cached;
  }
  // 并发争抢时多人同医生：合并成一次 HTTP，其余等待结果
  if (imgCodeInflight.has(cacheKey)) {
    captchaFlow(flow, "validationRules 合并等待并发查询 doctoruid=" + (body.doctoruid || ""));
    return imgCodeInflight.get(cacheKey);
  }
  const pending = (async function () {
    try {
      captchaFlow(flow,
        "查询 validationRules" +
        (body.doctoruid ? " doctoruid=" + body.doctoruid : "") +
        (body.deptuid ? " deptuid=" + body.deptuid : "") +
        (body.commonid ? " patient=" + body.commonid : "")
      );
      const record = await callApi("patient", "app/query/validationRules", body, signal, {
        ticket: account.ticket,
        proxyUrl: options.proxyUrl || "",
        dispatcher: options.dispatcher || null,
        proxyFallback: true,
        onProxyFallback: function (error) {
          captchaFlow(flow, "validationRules 代理失败回退直连 err=" + ((error && error.message) || "未知错误"));
        }
      });
      const data = payloadOf(record) || {};
      const nested = data.result && !Array.isArray(data.result) ? data.result : null;
      const need = truthyFlag(data.imgCode) || truthyFlag(nested && nested.imgCode);
      writeImgCodeCache(cacheKey, need);
      captchaFlow(flow,
        "validationRules 结果 imgCode=" + String(data.imgCode) +
        " => " + (need ? "需要图形码" : "不需要图形码") + "（已缓存）"
      );
      return need;
    } catch (error) {
      if (error && error.name === "AbortError") throw error;
      // 规则查询失败时不盲目拉码；若实际需要，下单返回验证码信号后再强制识别重试
      captchaFlow(flow, "validationRules 查询失败，暂不拉码 err=" + ((error && error.message) || "未知错误"));
      return false;
    } finally {
      imgCodeInflight.delete(cacheKey);
    }
  })();
  imgCodeInflight.set(cacheKey, pending);
  return pending;
}

async function prepareCaptchaCode(account, person, point, signal, flow, options) {
  options = options || {};
  const patient = person && (person.patientName || person.patientId) || "";
  const accountLabel = (account && (account.phone || account.id)) || "";
  const need = await queryNeedCaptcha(account, person, point, signal, flow, options);
  if (!need) {
    captchaFlow(flow, "跳过拉码 account=" + accountLabel + " patient=" + patient + "（validationRules.imgCode 未要求）");
    return {
      code: "",
      sticky: false,
      proxyUrl: options.proxyUrl || "",
      dispatcher: options.dispatcher || null
    };
  }

  const env = getEnv() || {};
  const token = String(env.captchaToken || "").trim();
  const type = String(env.captchaType || "10110").trim() || "10110";
  const holdCfg = Number(
    options.captchaMinHoldMs != null ? options.captchaMinHoldMs : env.captchaMinHoldMs
  );
  const minHoldMs = Number.isFinite(holdCfg) && holdCfg > 0 ? Math.floor(holdCfg) : 0;
  if (!token) {
    const error = new Error("未配置 captchaToken（env.js），无法识别图形码");
    error.captchaRecognize = true;
    throw error;
  }
  // 严格串行：先拿到本轮图片字节，再识别这同一份图片，禁止中途再次刷新 sysimg/code。
  // 同账号并发下单的互斥由 withAccountOrderLock 保证，避免 A 拉码后被 B 刷新导致服务端答案错位。
  const captchaRound = crypto.randomBytes(4).toString("hex");
  const startedAt = Date.now();
  captchaFlow(flow,
    "开始 round=" + captchaRound +
    " account=" + accountLabel +
    " patient=" + patient +
    " type=" + type +
    " force=" + (options.forceCaptcha ? "是" : "否") +
    (minHoldMs ? " minHold=" + minHoldMs + "ms" : "")
  );
  captchaFlow(flow, "请求 sysimg/code round=" + captchaRound);
  const fetchStarted = Date.now();
  const fetched = await fetchCaptchaImage(account, signal, {
    proxyUrl: options.proxyUrl || "",
    dispatcher: options.dispatcher || null,
    onProxyFallback: function (error) {
      captchaFlow(flow,
        "sysimg/code 代理失败回退直连 round=" + captchaRound +
        " err=" + ((error && error.message) || "未知错误")
      );
    }
  });
  // 以「拉到图」为计时起点：过快提交可能被医院判机器填写
  const imageReadyAt = Date.now();
  const imageRaw = fetched.raw;
  const imageB64 = normalizeImageBase64(imageRaw);
  const imageFingerprint = imageB64.slice(0, 24);
  const fetchMs = imageReadyAt - fetchStarted;
  captchaFlow(flow,
    "拉码成功 round=" + captchaRound +
    " 耗时=" + fetchMs + "ms" +
    " 通道=" + (fetched.proxyUrl ? "代理" : "直连") +
    " bytes=" + imageB64.length +
    " img=" + imageFingerprint
  );
  captchaFlow(flow, "送云码识别 round=" + captchaRound + " type=" + type + "（识别API直连）");
  const ocrStarted = Date.now();
  const recognized = await recognizeCaptcha(imageRaw, {
    token: token,
    type: type,
    signal: signal
  });
  const ocrMs = Date.now() - ocrStarted;
  const rawCode = String((recognized && recognized.code) || "").trim();
  // 医院侧大小写敏感时，统一小写更稳；成功样本也多为小写
  const code = rawCode.toLowerCase();
  if (!code) {
    const saved = saveCaptchaImage(imageRaw, { round: captchaRound, code: "empty" });
    captchaFlow(flow, "识别结果为空 round=" + captchaRound + (saved ? " 图=" + saved : ""));
    const error = new Error("图形码识别结果为空");
    error.captchaRecognize = true;
    throw error;
  }
  const saved = saveCaptchaImage(imageRaw, { round: captchaRound, code: code });
  captchaFlow(flow,
    "识别完成 round=" + captchaRound +
    " raw=" + rawCode +
    " submit=" + code +
    (rawCode !== code ? "（已转小写）" : "") +
    " 耗时=" + ocrMs + "ms" +
    " 总耗时=" + (Date.now() - startedAt) + "ms" +
    " img=" + imageFingerprint +
    (saved ? " 存图=" + path.basename(saved) : "")
  );
  if (minHoldMs > 0) {
    const elapsed = Date.now() - imageReadyAt;
    const waitMs = minHoldMs - elapsed;
    if (waitMs > 0) {
      captchaFlow(flow,
        "防过快提交等待 " + waitMs + "ms round=" + captchaRound +
        "（自拉码起已过 " + elapsed + "ms，目标≥" + minHoldMs + "ms）"
      );
      await new Promise(function (resolve, reject) {
        const timer = setTimeout(resolve, waitMs);
        if (!signal) return;
        if (signal.aborted) {
          clearTimeout(timer);
          const err = new Error("Aborted");
          err.name = "AbortError";
          reject(err);
          return;
        }
        const onAbort = function () {
          clearTimeout(timer);
          const err = new Error("Aborted");
          err.name = "AbortError";
          reject(err);
        };
        signal.addEventListener("abort", onAbort, { once: true });
      });
    } else {
      captchaFlow(flow,
        "防过快提交已满足 round=" + captchaRound +
        " 自拉码起=" + elapsed + "ms ≥ " + minHoldMs + "ms"
      );
    }
  }
  return {
    code: code,
    sticky: true,
    proxyUrl: fetched.proxyUrl || "",
    dispatcher: fetched.dispatcher || null,
    round: captchaRound,
    imageFingerprint: imageFingerprint,
    savedImage: saved
  };
}

function lockStop(orders) {
  const list = orders || [];
  if (!list.length) return { stop: false, blocked: false, allLocked: false };
  const active = list.filter(function (item) {
    return !item.locked && (item.points || []).length > 0;
  });
  if (!active.length) {
    return { stop: true, blocked: false, allLocked: true };
  }
  const pending = active.some(function (item) {
    return !item.blocked;
  });
  if (pending) return { stop: false, blocked: false, allLocked: false };
  return {
    stop: true,
    blocked: active.some(function (item) {
      return item.blocked;
    }),
    allLocked: false
  };
}

function attemptText(attempt, index) {
  return "第" + (index + 1) + "次：" + (attempt.ok ? "成功" : "失败") + " " + (attempt.message || "");
}

async function ensureOnce(account, person, point, signal, flow, options) {
  options = options || {};
  // 同账号串行：拉码/识别/下单整段互斥，避免并发刷新 sysimg/code 导致服务端答案与本地识别错位
  return withAccountOrderLock(account && account.id, async function () {
    let proxyUrl = options.proxyUrl || "";
    let proxyIp = options.proxyIp || "";
    let dispatcher = options.dispatcher || null;
    let captchaCode = "";
    let captchaSticky = false;
    let type = treatTypeCache || "1";
    let prepared = null;
    try {
      // 禁止与拉码并行打同账号接口：未缓存时 treatType 与 sysimg 并发会干扰图形码会话
      type = await treatType(account.ticket);
      prepared = await prepareCaptchaCode(account, person, point, signal, flow, {
        proxyUrl: proxyUrl,
        dispatcher: dispatcher,
        doctoruid: options.doctoruid || "",
        hospitaluid: options.hospitaluid || "",
        deptuid: options.deptuid || "",
        forceCaptcha: Boolean(options.forceCaptcha),
        captchaMinHoldMs: options.captchaMinHoldMs
      });
    } catch (error) {
      if (error && error.name === "AbortError") throw error;
      captchaFlow(flow, "准备失败 err=" + ((error && error.message) || "未知错误"));
      error.captchaCode = captchaCode || "";
      throw error;
    }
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
    captchaCode = (prepared && prepared.code) || "";
    captchaSticky = Boolean(prepared && prepared.sticky && captchaCode);
    if (captchaCode) body.code = captchaCode;
    // 有图形码时：下单必须与拉码走同一通道，禁止中途代理失败再回退直连（否则服务端校验易失败）
    if (captchaSticky) {
      proxyUrl = (prepared && prepared.proxyUrl) || "";
      dispatcher = (prepared && prepared.dispatcher) || null;
      if (!proxyUrl) proxyIp = "";
      captchaFlow(flow,
        "通道对齐 round=" + ((prepared && prepared.round) || "") +
        " ensure=" + (proxyUrl ? ("代理 " + (proxyIp || proxyUrl)) : "直连") +
        " 禁止回退改路 code=" + captchaCode +
        (prepared && prepared.imageFingerprint ? " img=" + prepared.imageFingerprint : "")
      );
    }
    if (flow) {
      flow.push(orderFlowLine(
        "调用下单接口：" + target + "；" + reqBrief +
        (captchaCode ? "；图形码=" + captchaCode : "；无图形码") +
        (proxyIp ? "；代理 " + proxyIp : "；直连")
      ));
      if (captchaCode) {
        captchaFlow(flow, "提交 order/ensure 携带 code=" + captchaCode + " sticky=" + (captchaSticky ? "是" : "否"));
      }
    }
    try {
      const record = await callApi("patient", "order/ensure", body, signal, {
        ticket: account.ticket,
        proxyUrl: proxyUrl,
        dispatcher: dispatcher,
        proxyFallback: captchaSticky ? false : true,
        onProxyFallback: captchaSticky ? null : function (error) {
          if (flow) {
            flow.push(orderFlowLine(
              "下单代理失败，回退直连：" + ((error && error.message) || "未知错误")
            ));
          }
        }
      });
      const data = payloadOf(record) || {};
      const info = data.orderinfo || data;
      if (info && (info.orderid || info.orderno || data.orderinfo)) {
        const orderNo = (data.orderinfo && (data.orderinfo.orderno || data.orderinfo.orderid)) || info.orderno || info.orderid || "已锁号";
        const usedProxyIp = record.proxy ? proxyIp : "";
        if (flow) {
          flow.push(orderFlowLine(
            "下单结果：成功 " + orderNo +
            (captchaCode ? "；图形码=" + captchaCode : "；无图形码") +
            (usedProxyIp ? "；代理 " + usedProxyIp : (proxyIp ? "；已回退直连" : "；直连"))
          ));
        }
        return { orderNo: orderNo, proxyIp: usedProxyIp, captchaCode: captchaCode };
      }
      const error = new Error((data && data.msg) || "锁号没有返回订单");
      error.captcha = isCaptchaSignal(error.message, data);
      error.payload = data;
      error.captchaCode = captchaCode;
      error.proxyIp = record.proxy ? proxyIp : "";
      throw error;
    } catch (error) {
      if (error && !error.captchaCode) error.captchaCode = captchaCode;
      if (error && error.proxyIp == null) error.proxyIp = captchaSticky ? proxyIp : "";
      if (flow && !(error && error.name === "AbortError")) {
        flow.push(orderFlowLine(
          "下单结果：失败 " + ((error && error.message) || "未知错误") +
          (captchaCode ? "；图形码=" + captchaCode : "") +
          (proxyIp ? "；代理 " + proxyIp : "；直连")
        ));
        if (captchaCode || (error && error.captcha)) {
          captchaFlow(flow,
            "ensure 失败 code=" + (captchaCode || "-") +
            " msg=" + ((error && error.message) || "未知错误") +
            " captchaSignal=" + (error && error.captcha ? "是" : "否")
          );
        }
      }
      throw error;
    }
  });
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

async function lockPerson(channel, person, point, signal, flow, options) {
  options = options || {};
  const attempts = [];
  let account = await accountTicket(person.accountId);
  let refreshed = false;
  let forceCaptcha = Boolean(options.forceCaptcha);
  const doctor = (channel && channel.doctor) || {};
  const ensureOptionsBase = {
    proxyUrl: options.proxyUrl || "",
    proxyIp: options.proxyIp || "",
    dispatcher: options.dispatcher || null,
    doctoruid: options.doctoruid || doctor.id || doctor.doctoruid || doctor.doctorId || "",
    hospitaluid: options.hospitaluid || point.hospitaluid || doctor.hospitaluid || "",
    deptuid: options.deptuid || point.deptuid || doctor.deptuid || "",
    captchaMinHoldMs: options.captchaMinHoldMs
  };
  for (let i = 0; i < 2; i++) {
    if (!personQueued(channel, person) || !channel.running) {
      if (flow) flow.push(orderFlowLine("跳过下单：" + (person.patientName || "") + " 已不在队列或监控已停止"));
      return attempts;
    }
    let requestedAt = "";
    try {
      requestedAt = stampNow();
      const result = await ensureOnce(account, person, point, signal, flow, Object.assign({}, ensureOptionsBase, {
        forceCaptcha: forceCaptcha
      }));
      const orderNo = result && result.orderNo != null ? result.orderNo : result;
      const usedProxyIp = (result && result.proxyIp) || "";
      const captchaCode = (result && result.captchaCode) || "";
      if (!personQueued(channel, person)) {
        if (!channel.orders) channel.orders = [];
        channel.orders.push(person);
      }
      attempts.push({
        ok: true,
        message: "锁号成功 " + orderNo +
          (captchaCode ? " 图形码=" + captchaCode : "") +
          " " + (usedProxyIp ? "代理 " + usedProxyIp : "直连"),
        at: new Date().toISOString(),
        requestedAt: requestedAt,
        proxyIp: usedProxyIp,
        captchaCode: captchaCode
      });
      // 锁单成功后，移除该就诊人本次锁单对应的时段；若仍有其他时段则继续监控，全部锁完才标记 locked=true
      const remainingPoints = (person.points || []).filter(function (p) {
        return !samePeriod(p, point);
      });
      person.points = remainingPoints;
      person.locked = remainingPoints.length === 0;
      person.orderNo = String(orderNo);
      person.lockedAt = new Date().toISOString();
      person.proxyIp = usedProxyIp;
      person.captchaCode = captchaCode;
      person.requestMode = usedProxyIp ? ("代理 " + usedProxyIp) : "直连";
      person.lockedSlot = {
        hospitalname: point.hospitalname || "",
        deptname: point.deptname || "",
        workdate: point.workdate || "",
        periodname: point.periodname || "",
        starttime: point.starttime || ""
      };
      person.hold = false;
      if (flow) {
        flow.push(orderFlowLine(
          "已从当次监控移除已锁时段：" + (person.patientName || "") + " " +
          [point.workdate, point.periodname].filter(Boolean).join(" ") +
          (remainingPoints.length ? "（剩余 " + remainingPoints.length + " 个时段继续监控）" : "（该就诊人本医生时段已全部锁完）")
        ));
      }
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
            if (flow) flow.push(orderFlowLine("重新登录失败：" + AUTH_EXPIRED_MESSAGE));
            attempts.push({ ok: false, message: refreshError.message || AUTH_EXPIRED_MESSAGE, at: new Date().toISOString() });
            return attempts;
          }
          throw refreshError;
        }
        i -= 1;
        continue;
      }
      if (error && error.scanExpired) {
        if (flow) flow.push(orderFlowLine("下单中断：" + AUTH_EXPIRED_MESSAGE));
        attempts.push({ ok: false, message: error.message || AUTH_EXPIRED_MESSAGE, at: new Date().toISOString() });
        return attempts;
      }
      const message = error.message || "锁号失败";
      const captchaCode = error.captchaCode || "";
      const usedProxyIp = error.proxyIp || ensureOptionsBase.proxyIp || "";
      const captcha = Boolean(error.captcha) || isCaptchaSignal(message, error.payload || payloadOf(error.record));
      const captchaPrepareFailed = Boolean(error.captchaRecognize);
      const captchaNote = captchaCode ? " 图形码=" + captchaCode : "";
      attempts.push({
        ok: false,
        message: (captcha
          ? "验证码未通过，刷新图形码后重试 "
          : (captchaPrepareFailed ? "图形码识别失败，准备重试 " : "")) + message + captchaNote +
          (usedProxyIp ? " 代理 " + usedProxyIp : ""),
        at: new Date().toISOString(),
        requestedAt: requestedAt,
        captchaCode: captchaCode,
        proxyIp: usedProxyIp
      });
      if (captcha || captchaPrepareFailed) forceCaptcha = true;
      if (captcha && flow) flow.push(orderFlowLine("验证码校验失败，下次强制拉图形码重试：" + message + captchaNote));
      if (captchaPrepareFailed && flow) flow.push(orderFlowLine("图形码准备失败，按策略重试：" + message));
      if (!captcha && !captchaPrepareFailed && isHardNoStockError(message)) {
        // 明确无号/已被抢：结束本轮，避免再识别一次图形码白白耗时
        person.locked = false;
        person.blocked = false;
        person.blockReason = "";
        if (flow) flow.push(orderFlowLine("号源已确定不可约，跳过二次提交：" + message));
        return attempts;
      }
      if (!captcha && isTreatIdError(message) && flow) flow.push(orderFlowLine("获取诊疗ID失败，按策略立即再提交一次：" + message));
      if (!captcha && !captchaPrepareFailed && isDeptQuotaError(message)) {
        // 一天内本科室限约：可能是未支付占用名额，不阻断、不停监控，继续轮询
        person.blocked = false;
        person.blockReason = "";
        if (!(person.points && person.points.length)) person.locked = true;
        if (flow) flow.push(orderFlowLine("检测到本科室当日限约，继续监控轮询（可能未支付占用）：" + message));
        return attempts;
      }
      if (!captcha && !captchaPrepareFailed && isDuplicateOrderError(message)) {
        // 已有未支付/重复预约：移除当前冲突时段，剩余时段继续监控
        const leftPoints = (person.points || []).filter(function (p) {
          return !samePeriod(p, point);
        });
        person.points = leftPoints;
        person.locked = leftPoints.length === 0;
        person.blocked = false;
        person.blockReason = "";
        if (!person.lockedAt) person.lockedAt = new Date().toISOString();
        if (flow) flow.push(orderFlowLine("检测到已有订单/未支付，移除该时段" + (leftPoints.length ? "，剩余时段继续监控" : "，该就诊人本医生时段已完成") + "：" + message));
        return attempts;
      }
      if (!captcha && !captchaPrepareFailed && !isStockError(message) && !isTreatIdError(message)) {
        if (rememberLockSuccess(person) && !(person.points && person.points.length)) {
          person.locked = true;
          person.blocked = false;
          person.blockReason = "";
          if (flow) flow.push(orderFlowLine("已锁号成功且无剩余时段：" + message));
          return attempts;
        }
        person.locked = false;
        person.blocked = false;
        person.blockReason = message;
        if (flow) flow.push(orderFlowLine("下单失败，继续监控：" + message));
        return attempts;
      }
    }
  }
  // 库存类失败：下一轮有号继续抢
  if (!(person.points && person.points.length)) person.locked = true;
  person.blocked = false;
  person.blockReason = "";
  return attempts;
}

async function lockOpened(channel, opened, helpers) {
  const orders = channel.orders || [];
  if (!orders.length) return { handled: false, stop: false, blocked: false };
  const settled = lockStop(orders);
  if (settled.stop) return { handled: true, stop: true, blocked: settled.blocked, allLocked: Boolean(settled.allLocked) };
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
  // 拉号位固定直连（省时）；下单代理从预热池/现场提取
  if (proxy.publicConfig().configured) {
    const boost = proxy.publicBoost();
    flow.push(orderFlowLine(
      "拉取号位：直连" +
      (boost && boost.enabled
        ? "；放号加速池 ready=" + boost.ready + "/" + boost.target + " warmed=" + boost.warmed
        : "")
    ));
  }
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
          const record = await callApi("patient", "app/doctorwork/queryResourceList", { workuid: work.workId }, signal, {
            ticket: account.ticket
          });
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
            "成功；共 " + list.length + " 个，可约 " + freeCount + " 个；直连" +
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
    flow.push(orderFlowLine("拉取号位列表：失败 " + AUTH_EXPIRED_MESSAGE));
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
  let cooldownOnly = false;
  orders.forEach(function (person) {
    if (person.locked || !(person.points && person.points.length)) {
      skipNotes.push((person.patientName || "") + "已锁单完成");
      return;
    }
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
    const matchedPeriods = opened.filter(function (work) {
      return wantsPeriod(person, work);
    }).slice().sort(function (a, b) {
      const diff = Number(b.availablecount || 0) - Number(a.availablecount || 0);
      if (diff) return diff;
      return workKey(a).localeCompare(workKey(b));
    });
    if (!matchedPeriods.length) {
      skipNotes.push((person.patientName || "") + "无匹配时段");
      return;
    }
    const coolPeriods = [];
    const periods = matchedPeriods.filter(function (work) {
      if (!inLockCooldown(person, work)) return true;
      coolPeriods.push(work);
      return false;
    });
    if (!periods.length) {
      cooldownOnly = true;
      const secs = Math.ceil(lockCooldownRemaining(person, coolPeriods[0]) / 1000);
      skipNotes.push((person.patientName || "") + "锁单成功冷却中(" + secs + "s)跳过下单");
      return;
    }
    if (coolPeriods.length) {
      skipNotes.push((person.patientName || "") + "部分时段冷却中跳过：" + coolPeriods.map(function (work) {
        return dayText(work.workdate) + (work.periodname || "");
      }).join("/"));
    }
    // secured 仅表示本轮已抢到，已锁号就诊人仍会进入候选继续抢
    racers.push({
      person: person,
      periods: periods,
      cursor: 0,
      attempts: [],
      lastPoint: null,
      secured: false,
      relock: Boolean(person.locked),
      proxy: null
    });
  });
  let orderAllocRelease = null;
  if (racers.length) {
    // 代理分配与 validationRules 预热并行，把规则查询叠进代理等待里
    const doctorMeta = (channel && channel.doctor) || {};
    const warmRacer = racers[0];
    const warmAccount = warmRacer ? findAccount(warmRacer.person.accountId) : null;
    const warmPoint = warmRacer && warmRacer.periods && warmRacer.periods[0]
      ? pointFor(warmRacer.person, warmRacer.periods[0], null)
      : null;
    const warmRules = (warmAccount && warmAccount.ticket && warmPoint)
      ? queryNeedCaptcha(warmAccount, warmRacer.person, warmPoint, signal, flow, {
        doctoruid: doctorMeta.id || doctorMeta.doctoruid || doctorMeta.doctorId || "",
        hospitaluid: warmPoint.hospitaluid || doctorMeta.hospitaluid || "",
        deptuid: warmPoint.deptuid || doctorMeta.deptuid || ""
      }).catch(function () { return null; })
      : Promise.resolve(null);
    const orderAlloc = await proxy.allocate(racers.length);
    await warmRules;
    const orderProxies = orderAlloc.proxies || [];
    orderAllocRelease = typeof orderAlloc.release === "function" ? orderAlloc.release : null;
    if (proxy.publicConfig().configured) {
      const got = orderProxies.filter(Boolean).length;
      flow.push(orderFlowLine(
        (orderAlloc.fromPool ? "预热池取下单代理" : "批量提取下单代理") +
        "：需要 " + racers.length + " 个，成功 " + got + " 个" +
        (got
          ? "：" + orderProxies.filter(Boolean).map(function (item) {
            return item.display + (item.warmed ? "(已预热)" : "");
          }).join("、")
          : ("（将直连或回退直连）" + (orderAlloc.error ? "；原因：" + orderAlloc.error : "")))
      ));
    }
    racers.forEach(function (racer, index) {
      racer.proxy = orderProxies[index] || null;
    });
  }
  if (skipNotes.length) flow.push(orderFlowLine("就诊人筛选：" + skipNotes.join("；")));
  flow.push(orderFlowLine(
    "下单候选：" + (racers.length
      ? racers.map(function (racer) {
        return (racer.person.patientName || "") + "→" + racer.periods.map(function (work) {
          return dayText(work.workdate) + work.periodname + "(余号" + (work.availablecount || 0) + ")";
        }).join("/");
      }).join("；")
      : (cooldownOnly ? "冷却期内跳过下单" : "无可用就诊人"))
  ));
  const openKey = opened.map(function (work) {
    return dayText(work.workdate) + "|" + String(work.periodname || "");
  }).sort().join(",");
  if (!racers.length && cooldownOnly) {
    flow.push(orderFlowLine("结束下单流程：锁单成功 3 分钟内同医生同就诊人同时段不重复下单，仅保留有号推送"));
    writeOrderFlow(flow);
    return {
      handled: true,
      stop: false,
      blocked: false,
      openKey: openKey,
      orderAt: "",
      cooldownOnly: true,
      rescan: rescan,
      results: []
    };
  }
  let active = racers.slice();
  let guard = racers.reduce(function (sum, racer) {
    return sum + racer.periods.length;
  }, 0) + 1;
  let skipEmptyBatch = false;
  try {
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
      // 号源足够：按名额分配；号源不足：全部候选并发争抢，谁成功算谁的
      const scarce = seats > 0 && group.racers.length > seats;
      const chosen = scarce
        ? group.racers.slice()
        : shuffle(group.racers).slice(0, Math.max(0, seats));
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
        " 候选人数=" + group.racers.length +
        " 模式=" + (scarce ? "号源不足并发争抢" : "足额分配")
      );
      chosen.forEach(function (racer, index) {
        let resource = null;
        if (listed) {
          if (scarce) {
            // 不足时允许多人打同一/少量号位；无明细号位则退回按时段争抢
            resource = free.length ? free[index % free.length] : null;
          } else {
            resource = free[index] || null;
            if (!resource) return;
          }
        }
        batch.push({
          racer: racer,
          point: pointFor(racer.person, group.work, resource)
        });
      });
      if (!scarce) {
        group.racers.forEach(function (racer) {
          if (!chosenSet.has(racer)) racer.cursor += 1;
        });
      }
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
      const proxyOpt = job.racer.proxy || null;
      return lockPerson(channel, job.racer.person, job.point, signal, flow, {
        proxyUrl: proxyOpt ? proxyOpt.url : "",
        proxyIp: proxyOpt ? proxyOpt.display : "",
        dispatcher: proxyOpt && proxyOpt.agent ? proxyOpt.agent : null,
        captchaMinHoldMs: helpers && helpers.captchaMinHoldMs
      }).then(function (attempts) {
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
      const usedProxy = (racer.person.proxyIp || "") || ((racer.attempts || []).find(function (item) {
        return item && item.ok && item.proxyIp;
      }) || {}).proxyIp || "";
      const record = {
        id: crypto.randomBytes(8).toString("hex"),
        at: helpers.detectedAt,
        accountId: racer.person.accountId,
        patientId: racer.person.patientId,
        accountName: racer.person.accountName,
        patientName: racer.person.patientName,
        doctorName: doctorName,
        pictureurl: (channel.doctor && channel.doctor.pictureurl) || "",
        hospitalname: point.hospitalname || "",
        deptname: point.deptname || "",
        workdate: point.workdate || "",
        periodname: point.periodname || "",
        starttime: point.starttime || "",
        proxyIp: usedProxy,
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
      (done.stop ? (done.blocked ? "；因非库存失败停止监控" : "；本医生监控目标已全部锁单完成") : "；剩余就诊人/时段继续监控")
    ));
    writeOrderFlow(flow);
    return {
      handled: true,
      stop: done.stop,
      blocked: done.blocked,
      allLocked: Boolean(done.allLocked),
      openKey: openKey,
      orderAt: orderAt,
      cooldownOnly: false,
      rescan: rescan || orders.some(function (person) {
        const account = findAccount(person.accountId);
        return Boolean(account && account.scanExpired);
      }),
      results: results
    };
  } finally {
    if (typeof orderAllocRelease === "function") {
      try { orderAllocRelease(); } catch (error) {}
    }
  }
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
  const locked = Boolean(order.locked);
  const lockedAt = lockedMoment(order);
  const cooldownLeftMs = locked
    ? lockCooldownRemaining(Object.assign({}, order, { lockedAt: lockedAt || order.lockedAt }), null)
    : 0;
  const phone = accountPhone(account) || accountPhone({ phone: order.accountId, id: order.accountId }) || "";
  const person = account && (account.patients || []).find(function (item) {
    return String(item.userid) === String(order.patientId || "");
  });
  const profile = patientProfile.profileStatus(order.accountId, person || { userid: order.patientId });
  return {
    accountId: order.accountId || "",
    accountName: phone || order.accountName || "",
    accountPhone: phone,
    patientId: order.patientId || "",
    patientName: order.patientName || "",
    profileComplete: Boolean(profile.complete),
    missingProfile: profile.missing || [],
    userelation: order.userelation || "",
    proxyIp: order.proxyIp || "",
    requestMode: order.proxyIp ? ("代理 " + order.proxyIp) : "直连",
    locked: locked,
    lockedAt: lockedAt,
    cooldownLeftMs: cooldownLeftMs,
    cooldownUntil: cooldownLeftMs > 0 && lockedAt
      ? new Date(Date.parse(lockedAt) + LOCK_COOLDOWN_MS).toISOString()
      : "",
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

function extractOrderNo(attempts) {
  const hit = (attempts || []).find(function (item) {
    return item && item.ok;
  });
  if (!hit) return "";
  const text = String(hit.message || "");
  const matched = text.match(/\b([A-Z]?\d{10,})\b/) || text.match(/锁号成功\s+(\S+)/);
  return matched ? matched[1] : "";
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

function listSuccessLocks() {
  return readRecords().filter(function (item) {
    return Boolean(item && item.success);
  }).map(function (item) {
    return {
      id: item.id || "",
      lockedAt: item.at || "",
      accountName: item.accountName || "",
      patientName: item.patientName || "",
      doctorName: item.doctorName || "",
      pictureurl: item.pictureurl || "",
      proxyIp: item.proxyIp || "",
      requestMode: item.proxyIp ? ("代理 " + item.proxyIp) : "直连",
      orderNo: extractOrderNo(item.attempts),
      lockedSlot: {
        hospitalname: item.hospitalname || "",
        deptname: item.deptname || "",
        workdate: item.workdate || "",
        periodname: item.periodname || "",
        starttime: item.starttime || ""
      }
    };
  });
}

function backfillDoctorPicture(doctorName, pictureurl) {
  const name = String(doctorName || "").trim();
  const url = String(pictureurl || "").trim();
  if (!name || !url) return 0;
  const records = readRecords();
  let changed = 0;
  records.forEach(function (item) {
    if (!item || !item.success) return;
    if (String(item.doctorName || "").trim() !== name) return;
    if (item.pictureurl) return;
    item.pictureurl = url;
    changed += 1;
  });
  if (changed) writeJson(RECORD_FILE, { records: records });
  return changed;
}

function removeSuccessLock(options) {
  const opts = options || {};
  const id = String(opts.id || "").trim();
  const orderNo = String(opts.orderNo || "").trim();
  if (!id && !orderNo) {
    const error = new Error("缺少成功记录");
    error.status = 400;
    throw error;
  }
  const records = readRecords();
  const next = records.filter(function (item) {
    if (!item || !item.success) return true;
    if (id && String(item.id || "") === id) return false;
    if (orderNo && extractOrderNo(item.attempts) === orderNo) return false;
    return true;
  });
  if (next.length === records.length) {
    const error = new Error("成功记录不存在或已删除");
    error.status = 404;
    throw error;
  }
  writeJson(RECORD_FILE, { records: next });
  return { ok: true, records: listSuccessLocks() };
}

const CANCEL_REASONS = [
  "已寻求其他就医方式",
  "预约错了时间",
  "有事没时间去就诊",
  "其他"
];

function cancelReasons() {
  return CANCEL_REASONS.slice();
}

function asAreaList(record) {
  const value = payloadOf(record);
  if (Array.isArray(value)) return value;
  if (value && Array.isArray(value.list)) return value.list;
  if (value && Array.isArray(value.result)) return value.result;
  return [];
}

async function queryAreas(accountId, parentId) {
  // 地区字典接口不依赖 ticket；有账号时仍带上 ticket，兼容服务端校验
  let ticket = "";
  try {
    const account = accountId ? findAccount(accountId) : null;
    if (account && account.ticket && !account.scanExpired) ticket = account.ticket;
  } catch (error) {}
  const body = {};
  if (parentId != null && String(parentId) !== "") body.parentid = parentId;
  const record = await callApi(
    "patient",
    "harscommarea/queryareaallinfo",
    body,
    null,
    ticket ? { ticket: ticket } : {}
  );
  return {
    parentId: parentId == null ? "" : String(parentId),
    areas: asAreaList(record).map(function (item) {
      return {
        areaid: item.areaid != null ? String(item.areaid) : "",
        areaname: item.areaname || item.name || ""
      };
    }).filter(function (item) {
      return item.areaid && item.areaname;
    })
  };
}

function validateIdCard18(value) {
  const id = String(value || "").trim().toUpperCase();
  if (!/^\d{17}[\dX]$/.test(id)) return false;
  const weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
  const codes = ["1", "0", "X", "9", "8", "7", "6", "5", "4", "3", "2"];
  let sum = 0;
  for (let i = 0; i < 17; i++) sum += Number(id.charAt(i)) * weights[i];
  return codes[sum % 11] === id.charAt(17);
}

function sexFromIdCard(idcard) {
  const id = String(idcard || "");
  if (id.length < 17) return { usersex: "", usersexname: "" };
  const female = Number(id.charAt(16)) % 2 === 0;
  return {
    usersex: female ? "2" : "1",
    usersexname: female ? "女" : "男"
  };
}

function birthFromIdCard(idcard) {
  const id = String(idcard || "");
  if (id.length < 14) return "";
  return id.slice(6, 10) + "-" + id.slice(10, 12) + "-" + id.slice(12, 14);
}

function ageFromBirthdate(birthdate) {
  const match = String(birthdate || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return 0;
  const birth = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const beforeBirthday =
    now.getMonth() < birth.getMonth() ||
    (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate());
  if (beforeBirthday) age -= 1;
  return Math.max(age, 1);
}

async function cancelOrder(accountId, options) {
  const opts = options || {};
  const orderid = String(opts.orderid || "").trim();
  const cancelreason = String(opts.cancelreason || "").trim() || CANCEL_REASONS[0];
  if (!orderid) {
    const error = new Error("缺少订单号");
    error.status = 400;
    throw error;
  }
  return withTicket(accountId, async function (account) {
    const userid = account.userid || "";
    if (!userid) throw new Error("账号缺少用户ID，请重新登录");
    const record = await callApi("patient", "order/cancel", {
      cancelreason: cancelreason,
      orderid: orderid,
      userid: userid
    }, null, { ticket: account.ticket });
    const payload = payloadOf(record) || record.response || {};
    const code = payload.code != null ? Number(payload.code) : (record.response && record.response.code);
    const message = payload.msg || payload.message || (record.response && record.response.msg) || "";
    if (code != null && code !== 1 && code !== 200) {
      throw new Error(message || "取消失败");
    }
    return {
      ok: true,
      message: message || "取消成功",
      orderid: orderid
    };
  });
}

async function deleteOrder(accountId, options) {
  const opts = options || {};
  const orderid = String(opts.orderid || "").trim();
  if (!orderid) {
    const error = new Error("缺少订单号");
    error.status = 400;
    throw error;
  }
  return withTicket(accountId, async function (account) {
    const userid = account.userid || "";
    if (!userid) throw new Error("账号缺少用户ID，请重新登录");
    const record = await callApi("patient", "app/appointmentrecord/del", {
      orderid: orderid,
      userid: userid
    }, null, { ticket: account.ticket });
    const payload = payloadOf(record) || record.response || {};
    const code = payload.code != null ? Number(payload.code) : (record.response && record.response.code);
    const message = payload.msg || payload.message || (record.response && record.response.msg) || "";
    if (code != null && code !== 1 && code !== 200) {
      throw new Error(message || "删除失败");
    }
    return {
      ok: true,
      message: message || "删除成功",
      orderid: orderid
    };
  });
}

async function addPatient(accountId, input) {
  const raw = input || {};
  const username = String(raw.username || "").trim();
  const idcard = String(raw.idcard || "").trim().toUpperCase();
  const phone = normalizePhone(raw.phone);
  const userelation = String(raw.userelation || "其他").trim() || "其他";
  const address = String(raw.address || "").replace(/\s+/g, "");
  const addrprovince = String(raw.addrprovince || "").trim();
  const addrcity = String(raw.addrcity || "").trim();
  const addrcountry = String(raw.addrcountry || "").trim();
  const addrtown = String(raw.addrtown || "").trim();
  const provinceid = String(raw.provinceid || "").trim();
  const cityid = String(raw.cityid || "").trim();
  const countryid = String(raw.countryid || "").trim();
  const townid = String(raw.townid || "").trim();

  if (!username) {
    const error = new Error("请输入姓名");
    error.status = 400;
    throw error;
  }
  if (!validateIdCard18(idcard)) {
    const error = new Error("请输入正确的身份证号");
    error.status = 400;
    throw error;
  }
  if (!/^1\d{10}$/.test(phone)) {
    const error = new Error("请输入正确的手机号");
    error.status = 400;
    throw error;
  }
  if (!addrprovince || !addrcity || !addrcountry || !addrtown) {
    const error = new Error("请选择现居地址");
    error.status = 400;
    throw error;
  }
  if (!address) {
    const error = new Error("请输入详细地址");
    error.status = 400;
    throw error;
  }
  if (!/^[0-9a-zA-Z\u4e00-\u9fa5]+$/.test(address)) {
    const error = new Error("详细地址只允许输入中文、字母和数字");
    error.status = 400;
    throw error;
  }

  const sex = sexFromIdCard(idcard);
  const birthdate = birthFromIdCard(idcard);
  const age = ageFromBirthdate(birthdate);
  if (age < 16) {
    const error = new Error("请输入正确的成人信息(>16岁)");
    error.status = 400;
    throw error;
  }

  const body = {
    username: username,
    userelation: userelation,
    idtype: 1,
    idtypeText: "身份证",
    idcard: idcard,
    phone: phone,
    address: address,
    addrprovince: addrprovince,
    addrcity: addrcity,
    addrcountry: addrcountry,
    addrtown: addrtown,
    addrvillage: String(raw.addrvillage || "").trim(),
    provinceid: provinceid,
    cityid: cityid,
    countryid: countryid,
    townid: townid,
    usersex: sex.usersex,
    usersexname: sex.usersexname,
    birthdate: birthdate,
    age: age,
    ptype: 1
  };

  return withTicket(accountId, async function (account) {
    const previous = (findAccount(account.id) && findAccount(account.id).patients) || account.patients || [];
    const record = await callApi("patient", "app/commonpeople/insert", body, null, { ticket: account.ticket });
    const payload = payloadOf(record);
    const people = await loadPeople(account);
    let accountPublic = storePeople(account.id, people);
    const added = patientProfile.findAddedPatient(people, previous, username, idcard);
    if (added && added.userid) {
      patientProfile.saveSecret(account.id, added.userid, {
        username: username,
        idcard: idcard,
        phone: phone
      });
      accountPublic = publicAccount(findAccount(account.id));
    }
    if (raw.mine && added && added.userid) {
      accountPublic = setPatientMine(account.id, added.userid, true);
    }
    let message = "添加成功";
    if (typeof payload === "string" && payload) message = payload;
    else if (payload && (payload.msg || payload.message)) message = payload.msg || payload.message;
    return {
      ok: true,
      message: message,
      account: accountPublic,
      patients: accountPublic.patients || []
    };
  });
}

function fillPatientProfile(accountId, patientUserId, input) {
  const account = findAccount(accountId);
  if (!account) {
    const error = new Error("下单账号不存在");
    error.status = 404;
    throw error;
  }
  const person = (account.patients || []).find(function (item) {
    return String(item.userid) === String(patientUserId || "");
  });
  if (!person) {
    const error = new Error("就诊人不存在或已删除");
    error.status = 404;
    throw error;
  }
  patientProfile.saveSecret(account.id, person.userid, {
    username: (input && input.username) || person.username,
    idcard: input && input.idcard,
    phone: input && input.phone
  });
  return publicAccount(findAccount(account.id));
}

async function removePatient(accountId, patientUserId, options) {
  const opts = options || {};
  const userid = String(patientUserId || "").trim();
  if (!userid) {
    const error = new Error("缺少就诊人");
    error.status = 400;
    throw error;
  }
  return withTicket(accountId, async function (account) {
    const people = account.patients || await loadPeople(account);
    const left = remainingDeleteCount(people);
    if (left === 0) {
      const error = new Error("本月删除就诊人次数已达上限2次，无法删除就诊人");
      error.status = 400;
      throw error;
    }
    const target = people.find(function (person) {
      return String(person.userid) === userid;
    });
    if (!target) {
      const error = new Error("就诊人不存在或已删除");
      error.status = 404;
      throw error;
    }

    const record = await callApi("patient", "app/commonpeople/deleteAndQuery", {
      userid: userid
    }, null, { ticket: account.ticket });
    const payload = payloadOf(record) || {};
    const hasRelation = Boolean(payload.hasRelation);
    let cardDeleted = false;
    if (hasRelation && opts.deleteCard === true) {
      try {
        await callApi("patient", "app/commonpeople/deleteEHealthCard", {
          userid: userid
        }, null, { ticket: account.ticket });
        cardDeleted = true;
      } catch (error) {
        // 就诊人已删，电子卡清理失败不阻断主流程
      }
    }

    const refreshed = await loadPeople(account);
    const accountPublic = storePeople(account.id, refreshed);
    let message = "删除成功";
    if (typeof payload === "string" && payload) message = payload;
    else if (payload.msg || payload.message) message = payload.msg || payload.message;
    return {
      ok: true,
      message: message,
      hasRelation: hasRelation,
      cardDeleted: cardDeleted,
      removedUserId: userid,
      account: accountPublic,
      patients: accountPublic.patients || []
    };
  });
}

async function removePatientCard(accountId, patientUserId) {
  const userid = String(patientUserId || "").trim();
  if (!userid) {
    const error = new Error("缺少就诊人");
    error.status = 400;
    throw error;
  }
  return withTicket(accountId, async function (account) {
    await callApi("patient", "app/commonpeople/deleteEHealthCard", {
      userid: userid
    }, null, { ticket: account.ticket });
    return { ok: true, message: "电子就诊卡已删除", userid: userid };
  });
}

module.exports = {
  configure: configure,
  listAccounts: listAccounts,
  findAccount: findAccount,
  withTicket: withTicket,
  treatType: treatType,
  setActive: setActive,
  removeAccount: removeAccount,
  refreshPatients: refreshPatients,
  setPatientMine: setPatientMine,
  checkOnline: checkOnline,
  checkAllOnline: checkAllOnline,
  fetchAvatar: fetchAvatar,
  loginWithPassword: loginWithPassword,
  listAccountOrders: listAccountOrders,
  listAllUnpaidOrders: listAllUnpaidOrders,
  cancelOrder: cancelOrder,
  deleteOrder: deleteOrder,
  cancelReasons: cancelReasons,
  queryAreas: queryAreas,
  addPatient: addPatient,
  fillPatientProfile: fillPatientProfile,
  removePatient: removePatient,
  removePatientCard: removePatientCard,
  loadResources: loadResources,
  normalizeTargets: normalizeTargets,
  mergeTargets: mergeTargets,
  lockOpened: lockOpened,
  publicOrder: publicOrder,
  loginAdmin: loginAdmin,
  adminCookie: adminCookie,
  logoutAdmin: logoutAdmin,
  listRecords: listRecords,
  listSuccessLocks: listSuccessLocks,
  removeSuccessLock: removeSuccessLock,
  backfillDoctorPicture: backfillDoctorPicture,
  getLockCooldownMs: getLockCooldownMs,
  LOCK_COOLDOWN_MS: LOCK_COOLDOWN_MS
};
