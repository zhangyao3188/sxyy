const fs = require("fs");
const path = require("path");

const DATA_DIR = path.join(__dirname, "data");
const SECRET_FILE = path.join(DATA_DIR, "patient-secrets.json");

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

function secretKey(accountId, userid) {
  return String(accountId || "") + ":" + String(userid || "");
}

function loadStore() {
  const data = readJson(SECRET_FILE, { items: {} });
  if (!data.items || typeof data.items !== "object") data.items = {};
  return data;
}

function saveStore(data) {
  writeJson(SECRET_FILE, data);
}

function normalizePhone(value) {
  return String(value || "").trim().replace(/\s+/g, "");
}

function normalizeIdCard(value) {
  return String(value || "").trim().toUpperCase();
}

function isFullIdCard(value) {
  const id = normalizeIdCard(value);
  if (!/^\d{17}[\dX]$/.test(id)) return false;
  const weights = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
  const codes = ["1", "0", "X", "9", "8", "7", "6", "5", "4", "3", "2"];
  let sum = 0;
  for (let i = 0; i < 17; i++) sum += Number(id.charAt(i)) * weights[i];
  return codes[sum % 11] === id.charAt(17);
}

function isFullPhone(value) {
  return /^1\d{10}$/.test(normalizePhone(value));
}

function getSecret(accountId, userid) {
  const item = loadStore().items[secretKey(accountId, userid)];
  if (!item) return null;
  return {
    accountId: String(item.accountId || accountId || ""),
    userid: String(item.userid || userid || ""),
    username: String(item.username || "").trim(),
    idcard: normalizeIdCard(item.idcard),
    phone: normalizePhone(item.phone),
    updatedAt: item.updatedAt || ""
  };
}

function saveSecret(accountId, userid, input) {
  const raw = input || {};
  const username = String(raw.username || "").trim();
  const idcard = normalizeIdCard(raw.idcard);
  const phone = normalizePhone(raw.phone);
  if (!accountId || !userid) {
    const error = new Error("缺少就诊人");
    error.status = 400;
    throw error;
  }
  if (!username) {
    const error = new Error("请输入姓名");
    error.status = 400;
    throw error;
  }
  if (!isFullIdCard(idcard)) {
    const error = new Error("请输入正确的身份证号");
    error.status = 400;
    throw error;
  }
  if (!isFullPhone(phone)) {
    const error = new Error("请输入正确的手机号");
    error.status = 400;
    throw error;
  }
  const data = loadStore();
  data.items[secretKey(accountId, userid)] = {
    accountId: String(accountId),
    userid: String(userid),
    username: username,
    idcard: idcard,
    phone: phone,
    updatedAt: new Date().toISOString()
  };
  saveStore(data);
  return getSecret(accountId, userid);
}

function addressReady(person) {
  const item = person || {};
  return Boolean(
    String(item.address || "").trim() &&
    String(item.addrprovince || "").trim() &&
    String(item.addrcity || "").trim() &&
    String(item.addrcountry || "").trim() &&
    String(item.addrtown || "").trim()
  );
}

function profileStatus(accountId, person) {
  const secret = getSecret(accountId, person && person.userid);
  const missing = [];
  if (!secret || !secret.username) missing.push("姓名");
  if (!secret || !isFullIdCard(secret.idcard)) missing.push("身份证");
  if (!secret || !isFullPhone(secret.phone)) missing.push("手机号");
  if (!addressReady(person)) missing.push("地址");
  return {
    complete: missing.length === 0,
    missing: missing,
    secret: secret
  };
}

function idTailMatch(masked, full) {
  const left = String(masked || "").trim().toUpperCase();
  const right = normalizeIdCard(full);
  if (!left || !right) return false;
  if (left === right) return true;
  if (left.indexOf("*") < 0) return false;
  const prefix = left.split("*")[0];
  const suffix = left.split("*").pop();
  return Boolean(prefix && suffix && right.indexOf(prefix) === 0 && right.slice(-suffix.length) === suffix);
}

function findAddedPatient(people, previous, username, idcard) {
  const prevIds = {};
  (previous || []).forEach(function (person) {
    if (person && person.userid != null) prevIds[String(person.userid)] = true;
  });
  const newcomers = (people || []).filter(function (person) {
    return person && person.userid != null && !prevIds[String(person.userid)];
  });
  if (newcomers.length === 1) return newcomers[0];
  const named = (people || []).filter(function (person) {
    return String(person.username || "") === String(username || "");
  });
  const matched = named.find(function (person) {
    return idTailMatch(person.idcard, idcard);
  });
  if (matched) return matched;
  return newcomers.find(function (person) {
    return String(person.username || "") === String(username || "");
  }) || null;
}

module.exports = {
  getSecret: getSecret,
  saveSecret: saveSecret,
  profileStatus: profileStatus,
  addressReady: addressReady,
  isFullIdCard: isFullIdCard,
  isFullPhone: isFullPhone,
  findAddedPatient: findAddedPatient,
  idTailMatch: idTailMatch
};
