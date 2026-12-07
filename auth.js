const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const DATA_DIR = path.join(__dirname, "data");
const TOKEN_FILE = path.join(DATA_DIR, "access-tokens.json");
const COOKIE_NAME = "access_token";

let getEnv = function () {
  return require("./env");
};

function configure(reader) {
  if (typeof reader === "function") getEnv = reader;
}

function readStore() {
  try {
    const data = JSON.parse(fs.readFileSync(TOKEN_FILE, "utf8"));
    if (!Array.isArray(data.tokens)) return { tokens: [] };
    return { tokens: data.tokens.map(String).filter(Boolean) };
  } catch (error) {
    return { tokens: [] };
  }
}

function writeStore(tokens) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const temp = TOKEN_FILE + ".tmp";
  fs.writeFileSync(temp, JSON.stringify({ tokens: tokens }));
  fs.renameSync(temp, TOKEN_FILE);
}

function accessPassword() {
  return String(getEnv().accessPassword || getEnv().adminPassword || "").trim();
}

function issueToken() {
  const token = crypto.randomBytes(24).toString("hex");
  const store = readStore();
  if (store.tokens.indexOf(token) === -1) {
    store.tokens.push(token);
    writeStore(store.tokens);
  }
  return token;
}

function isValidToken(token) {
  const value = String(token || "").trim();
  if (!value) return false;
  return readStore().tokens.indexOf(value) !== -1;
}

function revokeToken(token) {
  const value = String(token || "").trim();
  if (!value) return false;
  const store = readStore();
  const next = store.tokens.filter(function (item) {
    return item !== value;
  });
  if (next.length === store.tokens.length) return false;
  writeStore(next);
  return true;
}

function login(password) {
  const expected = accessPassword();
  if (!expected) {
    const error = new Error("请先在 env.js 填写 accessPassword");
    error.status = 500;
    throw error;
  }
  if (String(password || "") !== expected) {
    const error = new Error("授权口令不正确");
    error.status = 401;
    throw error;
  }
  return issueToken();
}

function cookieHeader(token) {
  // 默认永久：约 10 年；同设备刷新可复用，换设备无 cookie/localStorage 需重新授权
  return COOKIE_NAME + "=" + encodeURIComponent(token) + "; Path=/; Max-Age=315360000; SameSite=Lax";
}

function clearCookieHeader() {
  return COOKIE_NAME + "=; Path=/; Max-Age=0; SameSite=Lax";
}

function tokenFromRequest(req, url) {
  const header = String((req.headers && (req.headers.authorization || req.headers.Authorization)) || "");
  const bearer = header.match(/^Bearer\s+(.+)$/i);
  if (bearer && bearer[1]) return String(bearer[1]).trim();
  const named = String((req.headers && (req.headers["x-access-token"] || "")) || "").trim();
  if (named) return named;
  if (url && url.searchParams) {
    const query = String(url.searchParams.get("access_token") || "").trim();
    if (query) return query;
  }
  const cookie = String((req.headers && req.headers.cookie) || "");
  const matched = cookie.match(new RegExp("(?:^|;\\s*)" + COOKIE_NAME + "=([^;]+)"));
  if (matched) {
    try {
      return decodeURIComponent(matched[1]).trim();
    } catch (error) {
      return String(matched[1] || "").trim();
    }
  }
  return "";
}

function requireAccess(req, url) {
  const token = tokenFromRequest(req, url);
  if (!isValidToken(token)) {
    const error = new Error("未授权或授权已失效，请重新输入口令");
    error.status = 401;
    throw error;
  }
  return token;
}

function needsAccess(pathname) {
  if (!pathname || pathname.indexOf("/api/") !== 0) return false;
  if (pathname.indexOf("/api/auth/") === 0) return false;
  // 监控 SSE 不走本鉴权；后台轮询/下单链路本身不经 HTTP 鉴权；管理端沿用独立口令
  if (pathname === "/api/events") return false;
  if (pathname.indexOf("/api/admin/") === 0) return false;
  return true;
}

module.exports = {
  configure: configure,
  login: login,
  isValidToken: isValidToken,
  revokeToken: revokeToken,
  tokenFromRequest: tokenFromRequest,
  requireAccess: requireAccess,
  needsAccess: needsAccess,
  cookieHeader: cookieHeader,
  clearCookieHeader: clearCookieHeader
};
