const fs = require("fs");
const path = require("path");
const { callApi } = require("./uhapi");
const profile = require("./patient-profile");

const DATA_DIR = path.join(__dirname, "data");
const CONFIG_FILE = path.join(DATA_DIR, "waitlist-config.json");

let order = null;
let writeOrderLog = function () {};
const runtime = {
  remaining: null,
  occupied: []
};

function bind(orderModule, options) {
  order = orderModule;
  if (options && typeof options.writeOrderLog === "function") writeOrderLog = options.writeOrderLog;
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
  fs.writeFileSync(temp, JSON.stringify(data, null, 2));
  fs.renameSync(temp, file);
}

function defaultConfig() {
  return {
    phone: "",
    accountId: "",
    onlyNotMine: true,
    onlyFirstRelease: true
  };
}

function loadConfig() {
  return Object.assign(defaultConfig(), readJson(CONFIG_FILE, {}));
}

function saveConfig(input) {
  const next = Object.assign(loadConfig(), input || {});
  next.phone = String(next.phone || "").trim();
  next.accountId = String(next.accountId || "").trim();
  next.onlyNotMine = next.onlyNotMine !== false;
  next.onlyFirstRelease = next.onlyFirstRelease !== false;
  writeJson(CONFIG_FILE, next);
  return next;
}

function payloadOf(record) {
  const value = record && record.response;
  if (value && value.data && typeof value.data === "object") return value.data;
  return value;
}

function vipLimit(level) {
  const vipLevel = Number(level) || 0;
  if (vipLevel >= 5) return 5;
  if (vipLevel >= 2) return 2;
  return 0;
}

function vipLabel(level) {
  const vipLevel = Number(level) || 0;
  if (vipLevel >= 5) return "尊享会员";
  if (vipLevel >= 2) return "健康达人会员";
  if (vipLevel >= 1) return "普通会员";
  return "非会员";
}

function findAccountByPhone(phone) {
  const target = String(phone || "").replace(/\D/g, "");
  if (!target) return null;
  const data = order.listAccounts();
  return (data.accounts || []).find(function (account) {
    const current = String(account.phone || account.id || "").replace(/\D/g, "");
    return current === target || String(account.id) === target;
  }) || null;
}

async function queryVipInfo(accountId) {
  return order.withTicket(accountId, async function (account) {
    const record = await callApi("user", "vip/getUserVipInfo", { resultProcess: false }, null, { ticket: account.ticket });
    const value = payloadOf(record) || {};
    const info = value.result && typeof value.result === "object" ? value.result : value;
    return {
      vipLevel: Number(info.vipLevel) || 0,
      overtime: info.overtime || "",
      userid: account.userid || info.userid || ""
    };
  });
}

async function queryPendingCount(accountId) {
  return order.withTicket(accountId, async function (account) {
    const record = await callApi("oralcolumn", "docserver/api/candidate/getCandidateStateCount", {}, null, { ticket: account.ticket });
    const value = payloadOf(record);
    const list = Array.isArray(value) ? value : (value && Array.isArray(value.result) ? value.result : []);
    const pending = list.find(function (item) {
      return Number(item.state) === 1;
    });
    return pending ? Number(pending.cnt) || 0 : 0;
  });
}

async function lookupPhone(phone) {
  const account = findAccountByPhone(phone);
  if (!account) {
    return {
      found: false,
      phone: String(phone || "").trim(),
      message: "当前登录账号中没有这个手机号"
    };
  }
  const vip = await queryVipInfo(account.id);
  const pending = vip.vipLevel >= 2 ? await queryPendingCount(account.id) : 0;
  const limit = vipLimit(vip.vipLevel);
  return {
    found: true,
    phone: account.phone || account.id,
    accountId: String(account.id),
    nickname: account.nickname || account.phone || "",
    vipLevel: vip.vipLevel,
    vipLabel: vipLabel(vip.vipLevel),
    isHealthVip: vip.vipLevel >= 2,
    limit: limit,
    pending: pending,
    remaining: Math.max(0, limit - pending)
  };
}

async function publicConfig() {
  const config = loadConfig();
  let lookup = null;
  if (config.phone) {
    try {
      lookup = await lookupPhone(config.phone);
    } catch (error) {
      lookup = {
        found: Boolean(findAccountByPhone(config.phone)),
        phone: config.phone,
        message: (error && error.message) || "会员信息查询失败"
      };
    }
  }
  return Object.assign({}, config, {
    lookup: lookup,
    remaining: runtime.remaining
  });
}

async function saveAndLookup(input) {
  const raw = input || {};
  const phone = String(raw.phone || "").trim();
  const lookup = phone ? await lookupPhone(phone) : null;
  const saved = saveConfig({
    phone: phone,
    accountId: lookup && lookup.found ? lookup.accountId : "",
    onlyNotMine: raw.onlyNotMine !== false,
    onlyFirstRelease: raw.onlyFirstRelease !== false
  });
  return Object.assign({}, saved, { lookup: lookup });
}

function channelEnabled(channel) {
  const config = loadConfig();
  if (!channel || !channel.autoWaitlist) return false;
  if (!config.phone || !config.accountId) return false;
  if (config.onlyFirstRelease && !channel.firstRelease) return false;
  return true;
}

function patientEligible(person, config) {
  if (!person) return false;
  if (config.onlyNotMine) {
    const account = order.findAccount(person.accountId);
    const known = account && (account.patients || []).find(function (item) {
      return String(item.userid) === String(person.patientId);
    });
    if (known && known.mine) return false;
  }
  return true;
}

function previewPatients(patients) {
  return (patients || []).map(function (item) {
    const account = order.findAccount(item.accountId);
    const person = account && (account.patients || []).find(function (row) {
      return String(row.userid) === String(item.userid || item.patientId);
    });
    const status = profile.profileStatus(item.accountId, person || {});
    return {
      accountId: String(item.accountId || ""),
      userid: String(item.userid || item.patientId || ""),
      username: (person && person.username) || item.username || "就诊人",
      mine: Boolean(person && person.mine),
      complete: status.complete,
      missing: status.missing
    };
  });
}

async function previewSubmit(body) {
  const config = loadConfig();
  const autoWaitlist = Boolean(body && body.autoWaitlist);
  const firstRelease = Boolean(body && body.firstRelease);
  const patients = Array.isArray(body && body.patients) ? body.patients : [];
  const accountIds = [];
  patients.forEach(function (item) {
    const id = String(item.accountId || "");
    if (id && accountIds.indexOf(id) < 0) accountIds.push(id);
  });
  for (let i = 0; i < accountIds.length; i++) {
    try {
      await order.refreshPatients(accountIds[i]);
    } catch (error) {}
  }
  const checked = previewPatients(patients).filter(function (item) {
    return !config.onlyNotMine || !item.mine;
  });
  let lookup = null;
  if (config.phone) lookup = await lookupPhone(config.phone);
  const enabled = autoWaitlist && (!config.onlyFirstRelease || firstRelease);
  if (enabled && lookup && lookup.found && lookup.isHealthVip) {
    runtime.remaining = lookup.remaining;
    runtime.occupied = [];
  }
  return {
    enabled: enabled,
    config: config,
    lookup: lookup,
    remaining: lookup && lookup.found ? lookup.remaining : 0,
    patients: checked,
    complete: checked.filter(function (item) { return item.complete; }),
    incomplete: checked.filter(function (item) { return !item.complete; })
  };
}

function occupySlot(person) {
  if (runtime.remaining == null) runtime.remaining = 0;
  if (runtime.remaining <= 0) return false;
  runtime.remaining -= 1;
  runtime.occupied.push({
    accountId: person.accountId,
    patientId: person.patientId,
    patientName: person.patientName || ""
  });
  return true;
}

function slotWork(channel, point) {
  const slots = (channel && channel.slots) || [];
  const found = slots.find(function (slot) {
    return String(slot.workdate || "") === String((point && point.workdate) || "") &&
      String(slot.periodname || "") === String((point && point.periodname) || "");
  }) || slots[0] || {};
  return {
    workUid: found.workUid || found.workuid || "",
    workId: found.scheduleWorkId || found.workid || "",
    orderprice: found.orderprice,
    noplace: found.noplace || "",
    doctoruid: found.doctoruid || (channel.doctor && (channel.doctor.id || channel.doctor.doctoruid)) || "",
    hospitaluid: found.hospitaluid || (channel.doctor && channel.doctor.hospitaluid) || "",
    hospitalname: found.hospitalname || "",
    deptname: found.deptname || "",
    workdate: found.workdate || (point && point.workdate) || "",
    periodname: found.periodname || (point && point.periodname) || ""
  };
}

async function ensureVipPatient(vipAccountId, sourceAccountId, sourcePerson, secret) {
  const vipAccount = await order.refreshPatients(vipAccountId);
  const current = (vipAccount.patients || []);
  if (String(vipAccountId) === String(sourceAccountId)) {
    return sourcePerson;
  }
  const existed = current.find(function (item) {
    return String(item.username || "") === String(secret.username || sourcePerson.username || "") &&
      profile.idTailMatch(item.idcard, secret.idcard);
  });
  if (existed) return existed;
  if (current.length >= 10) {
    const error = new Error("最多可添加10个就诊人");
    error.full = true;
    throw error;
  }
  try {
    await order.addPatient(vipAccountId, {
      username: secret.username || sourcePerson.username,
      userelation: sourcePerson.userelation || "其他",
      idcard: secret.idcard,
      phone: secret.phone,
      address: sourcePerson.address,
      addrprovince: sourcePerson.addrprovince,
      addrcity: sourcePerson.addrcity,
      addrcountry: sourcePerson.addrcountry,
      addrtown: sourcePerson.addrtown,
      addrvillage: sourcePerson.addrvillage || "",
      provinceid: sourcePerson.provinceid,
      cityid: sourcePerson.cityid,
      countryid: sourcePerson.countryid,
      townid: sourcePerson.townid,
      mine: false
    });
  } catch (error) {
    const message = (error && error.message) || "";
    if (/最多可添加10个就诊人|就诊人.*满|不能超过10/.test(message)) {
      error.full = true;
    }
    throw error;
  }
  const refreshed = await order.refreshPatients(vipAccountId);
  const added = (refreshed.patients || []).find(function (item) {
    return String(item.username || "") === String(secret.username || sourcePerson.username || "") &&
      profile.idTailMatch(item.idcard, secret.idcard);
  });
  if (!added) throw new Error("就诊人已提交，但未在健康会员账号中找到");
  return added;
}

async function insertCandidate(vipAccountId, vipPatient, channel, work) {
  const vip = order.findAccount(vipAccountId);
  const type = await order.treatType(vip.ticket);
  const body = {
    commonData: work.workdate,
    workId: work.workId,
    workUid: work.workUid,
    hospitalUid: work.hospitaluid,
    doctorId: work.doctoruid,
    treatType: type,
    mType: "3",
    commonPeopleId: vipPatient.userid,
    examineAmount: work.orderprice,
    getSourceAddress: work.noplace,
    mainId: vip.userid,
    hospitalName: work.hospitalname || (channel.doctor && channel.doctor.hospitalname) || "",
    officeName: work.deptname || (channel.doctor && channel.doctor.deptname) || "",
    doctorName: (channel.doctor && channel.doctor.doctorname) || "",
    commonPeopleName: vipPatient.username,
    resultProcess: false
  };
  const record = await callApi("oralcolumn", "docserver/api/candidate/insertCandidate", body, null, { ticket: vip.ticket });
  const payload = payloadOf(record) || {};
  const code = payload.code != null ? Number(payload.code) : (record.response && record.response.code);
  if (code != null && code !== 1 && code !== 200) {
    throw new Error(payload.msg || payload.message || "候补失败");
  }
  return payload;
}

function logLines(lines) {
  writeOrderLog(["=============="].concat(lines).concat(["==============", ""]));
}

async function afterOrders(channel, outcome) {
  if (!channelEnabled(channel)) return;
  const config = loadConfig();
  const failed = (channel.orders || []).filter(function (person) {
    if (!person || person.locked) return false;
    if (person.waitlistHandled) return false;
    const result = ((outcome && outcome.results) || []).find(function (item) {
      return String(item.accountId) === String(person.accountId) && String(item.patientId) === String(person.patientId);
    });
    return Boolean(result) && !result.success;
  });
  if (!failed.length) return;
  const lines = [new Date().toISOString() + "-开始自动候补：医生【" + ((channel.doctor && channel.doctor.doctorname) || "") + "】"];
  for (let i = 0; i < failed.length; i++) {
    const person = failed[i];
    const name = person.patientName || "就诊人";
    if (!patientEligible(person, config)) {
      lines.push(name + "：【我的】就诊人，跳过候补");
      continue;
    }
    const account = order.findAccount(person.accountId);
    const source = account && (account.patients || []).find(function (item) {
      return String(item.userid) === String(person.patientId);
    });
    const status = profile.profileStatus(person.accountId, source || {});
    if (!status.complete) {
      lines.push(name + "：本地资料不完整（" + status.missing.join("、") + "），继续监控，不转候补");
      continue;
    }
    if (!occupySlot(person)) {
      person.waitlistHandled = true;
      lines.push(name + "：候补名额已满，放弃加入候补");
      continue;
    }
    person.waitlistHandled = true;
    const work = slotWork(channel, (person.points && person.points[0]) || {});
    if (!work.workUid || !work.workId) {
      lines.push(name + "：排班字段尚未补全，放弃本次候补");
      continue;
    }
    try {
      const vipPatient = await ensureVipPatient(config.accountId, person.accountId, source, status.secret);
      await insertCandidate(config.accountId, vipPatient, channel, work);
      lines.push(name + "：已加入健康会员账号并提交候补");
    } catch (error) {
      if (error && error.full) {
        lines.push(name + "：健康会员账号就诊人已满，取消加入候补");
      } else {
        lines.push(name + "：候补失败 " + ((error && error.message) || "未知错误"));
      }
    }
  }
  logLines(lines);
}

module.exports = {
  bind: bind,
  publicConfig: publicConfig,
  saveAndLookup: saveAndLookup,
  lookupPhone: lookupPhone,
  previewSubmit: previewSubmit,
  afterOrders: afterOrders,
  channelEnabled: channelEnabled
};
