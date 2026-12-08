const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { ProxyAgent } = require("undici");

const DATA_DIR = path.join(__dirname, "data");
const CONFIG_FILE = path.join(DATA_DIR, "proxy-config.json");
// 包时/包量（企业版）走 company 路径；普通按量仍可用 dynamic
const GET_IPS_URLS = [
  "http://v2.api.juliangip.com/company/dynamic/getips",
  "http://v2.api.juliangip.com/dynamic/getips"
];
const BALANCE_URL = "http://v2.api.juliangip.com/dynamic/balance";
const WARM_URL = "https://uhapi.sxyygh.com/";
const PROXY_TTL_MS = 60 * 1000;
const REFRESH_AHEAD_MS = 20 * 1000;
const POOL_TICK_MS = 2000;
const POOL_SPARE = 1;
const WARM_TIMEOUT_MS = 2000;
const WARM_FILL_ROUNDS = 4;

const boostState = {
  enabled: false,
  pool: [],
  timer: null,
  ensuring: false,
  lastError: "",
  lastFillAt: 0,
  demandFn: null
};

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    if (error && error.code === "ENOENT") return fallback;
    throw error;
  }
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = file + ".tmp";
  fs.writeFileSync(temp, JSON.stringify(data, null, 2));
  fs.renameSync(temp, file);
}

function getConfig() {
  const data = readJson(CONFIG_FILE, {});
  const tradeNo = String(data.tradeNo || "").trim();
  const apiKey = String(data.apiKey || "").trim();
  // 旧配置无 enabled 字段时：有凭证则默认开启，保持兼容
  const enabled = Object.prototype.hasOwnProperty.call(data, "enabled")
    ? Boolean(data.enabled)
    : Boolean(tradeNo && apiKey);
  return {
    tradeNo: tradeNo,
    apiKey: apiKey,
    enabled: enabled,
    boostEnabled: Boolean(data.boostEnabled)
  };
}

function saveConfig(input) {
  const prev = getConfig();
  const tradeNo = String((input && input.tradeNo) != null ? input.tradeNo : prev.tradeNo).trim();
  const incomingKey = input && Object.prototype.hasOwnProperty.call(input, "apiKey")
    ? String(input.apiKey || "").trim()
    : "";
  const apiKey = incomingKey || prev.apiKey;
  const enabled = input && Object.prototype.hasOwnProperty.call(input, "enabled")
    ? Boolean(input.enabled)
    : prev.enabled;
  let boostEnabled = input && Object.prototype.hasOwnProperty.call(input, "boostEnabled")
    ? Boolean(input.boostEnabled)
    : prev.boostEnabled;
  if (!enabled) boostEnabled = false;
  writeJson(CONFIG_FILE, {
    tradeNo: tradeNo,
    apiKey: apiKey,
    enabled: enabled,
    boostEnabled: boostEnabled
  });
  return getConfig();
}

function maskApiKey(apiKey) {
  const text = String(apiKey || "");
  if (!text) return "";
  if (text.length <= 8) return text.slice(0, 2) + "****" + text.slice(-2);
  return text.slice(0, 4) + "****" + text.slice(-4);
}

function publicConfig() {
  const cfg = getConfig();
  const ready = Boolean(cfg.tradeNo && cfg.apiKey);
  const configured = Boolean(cfg.enabled && ready);
  return {
    enabled: Boolean(cfg.enabled),
    ready: ready,
    configured: configured,
    boostEnabled: Boolean(boostState.enabled && configured),
    boost: publicBoost(),
    tradeNo: cfg.tradeNo,
    apiKeySet: Boolean(cfg.apiKey),
    apiKeyMasked: maskApiKey(cfg.apiKey)
  };
}

async function fetchBalance() {
  const cfg = getConfig();
  if (!cfg.tradeNo || !cfg.apiKey) {
    const error = new Error("未配置巨量IP");
    error.code = "PROXY_NOT_CONFIGURED";
    error.status = 400;
    throw error;
  }
  const params = { trade_no: cfg.tradeNo };
  params.sign = signParams(params, cfg.apiKey);
  const query = Object.keys(params).map(function (key) {
    return encodeURIComponent(key) + "=" + encodeURIComponent(params[key]);
  }).join("&");
  const response = await fetch(BALANCE_URL + "?" + query, {
    method: "GET",
    signal: AbortSignal.timeout(10000)
  });
  const text = String(await response.text() || "").trim();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch (error) {
    throw new Error(text.slice(0, 160) || "余额查询失败");
  }
  if (!response.ok || !json || Number(json.code) !== 200) {
    throw new Error((json && json.msg) || text.slice(0, 160) || "余额查询失败");
  }
  const balance = json.data && json.data.balance != null ? Number(json.data.balance) : NaN;
  if (!Number.isFinite(balance)) throw new Error("余额数据异常");
  return {
    balance: balance,
    tradeNo: cfg.tradeNo,
    apiKeyMasked: maskApiKey(cfg.apiKey),
    configured: true
  };
}

function md5(text) {
  return crypto.createHash("md5").update(String(text), "utf8").digest("hex");
}

function signParams(params, apiKey) {
  const keys = Object.keys(params).filter(function (key) {
    return key !== "sign" && params[key] != null && String(params[key]) !== "";
  }).sort();
  const content = keys.map(function (key) {
    return key + "=" + String(params[key]);
  }).join("&");
  return md5(content + "&key=" + apiKey);
}

function parseProxyItem(raw) {
  const text = String(raw || "").trim();
  if (!text || /^ERROR/i.test(text)) return null;
  const parts = text.split(":");
  if (parts.length < 2) return null;
  const ip = String(parts[0] || "").trim();
  const port = String(parts[1] || "").trim();
  if (!ip || !/^\d+$/.test(port)) return null;
  return {
    ip: ip,
    port: port,
    display: ip + ":" + port,
    url: "http://" + ip + ":" + port
  };
}

function parseGetIpsResponse(text) {
  const raw = String(text || "").trim();
  if (!raw) throw new Error("提取代理失败：空响应");
  if (/^ERROR/i.test(raw) || raw.indexOf("签名") >= 0 || raw.indexOf("请使用专属提取链接") >= 0) {
    throw new Error(raw.slice(0, 200) || "提取代理失败");
  }
  let list = [];
  if (raw.charAt(0) === "{") {
    const json = JSON.parse(raw);
    if (json && json.code != null && Number(json.code) !== 200) {
      throw new Error(json.msg || "提取代理失败");
    }
    const proxyList = json && json.data && json.data.proxy_list;
    if (Array.isArray(proxyList)) list = proxyList;
    else if (typeof proxyList === "string") list = proxyList.split(/\r?\n+|[,|]\s*/);
  }
  if (!list.length) {
    list = raw.split(/\r?\n+/).map(function (line) {
      return line.trim();
    }).filter(Boolean);
  }
  const proxies = list.map(parseProxyItem).filter(Boolean);
  if (!proxies.length) throw new Error(raw.slice(0, 160) || "未提取到可用代理");
  return proxies;
}

async function getIps(num) {
  const cfg = getConfig();
  if (!cfg.tradeNo || !cfg.apiKey) {
    const error = new Error("未配置巨量IP");
    error.code = "PROXY_NOT_CONFIGURED";
    throw error;
  }
  const count = Math.max(1, Math.min(100, Number(num) || 1));
  const params = {
    trade_no: cfg.tradeNo,
    num: String(count),
    pt: "1",
    result_type: "text",
    split: "1"
  };
  params.sign = signParams(params, cfg.apiKey);
  const query = Object.keys(params).map(function (key) {
    return encodeURIComponent(key) + "=" + encodeURIComponent(params[key]);
  }).join("&");
  let lastError = null;
  for (let i = 0; i < GET_IPS_URLS.length; i++) {
    const endpoint = GET_IPS_URLS[i];
    try {
      const response = await fetch(endpoint + "?" + query, {
        method: "GET",
        signal: AbortSignal.timeout(10000)
      });
      const text = String(await response.text() || "").trim();
      if (!response.ok) {
        throw new Error("提取代理失败 HTTP " + response.status + (text ? "：" + text.slice(0, 120) : ""));
      }
      return parseGetIpsResponse(text);
    } catch (error) {
      lastError = error;
      const message = String((error && error.message) || "");
      if (message.indexOf("专属提取链接") >= 0 || message.indexOf("企业版") >= 0) continue;
      throw error;
    }
  }
  throw lastError || new Error("提取代理失败");
}

function closeAgent(entry) {
  if (!entry || !entry.agent) return;
  try {
    if (typeof entry.agent.close === "function") entry.agent.close();
  } catch (error) {}
  entry.agent = null;
}

function makeEntry(proxyInfo) {
  const now = Date.now();
  const entry = {
    ip: proxyInfo.ip,
    port: proxyInfo.port,
    display: proxyInfo.display,
    url: proxyInfo.url,
    createdAt: now,
    expiresAt: now + PROXY_TTL_MS,
    warmed: false,
    warming: false,
    agent: null
  };
  try {
    entry.agent = new ProxyAgent(String(entry.url));
  } catch (error) {
    entry.agent = null;
  }
  return entry;
}

// 经该代理访问医院 API 根域名，打通 TLS/隧道即可；不调用下单业务接口
async function warmEntry(entry) {
  if (!entry) return false;
  if (entry.warmed) return true;
  if (entry.warming) return false;
  if (!entry.agent) {
    try {
      entry.agent = new ProxyAgent(String(entry.url));
    } catch (error) {
      closeAgent(entry);
      return false;
    }
  }
  entry.warming = true;
  try {
    const response = await fetch(WARM_URL, {
      method: "GET",
      dispatcher: entry.agent,
      signal: AbortSignal.timeout(WARM_TIMEOUT_MS)
    });
    // 能拿到任意 HTTP 响应即视为代理可用（404/403 也算连通）
    if (!response) {
      closeAgent(entry);
      return false;
    }
    entry.warmed = true;
    return true;
  } catch (error) {
    closeAgent(entry);
    return false;
  } finally {
    entry.warming = false;
  }
}

function prunePool() {
  const now = Date.now();
  const kept = [];
  boostState.pool.forEach(function (entry) {
    if (!entry) return;
    if (entry.expiresAt <= now || !entry.warmed) {
      closeAgent(entry);
      return;
    }
    kept.push(entry);
  });
  boostState.pool = kept;
}

function healthyCount() {
  const now = Date.now();
  return boostState.pool.filter(function (entry) {
    return entry && entry.warmed && entry.expiresAt - now > REFRESH_AHEAD_MS;
  }).length;
}

function aliveCount() {
  const now = Date.now();
  return boostState.pool.filter(function (entry) {
    return entry && entry.warmed && entry.expiresAt > now;
  }).length;
}

function resolveTargetSize() {
  if (!boostState.enabled) return 0;
  const demand = typeof boostState.demandFn === "function"
    ? Math.max(0, Number(boostState.demandFn()) || 0)
    : 0;
  return Math.max(demand, 1) + POOL_SPARE;
}

function publicBoost() {
  prunePool();
  const now = Date.now();
  const list = boostState.pool.map(function (entry) {
    return {
      display: entry.display,
      warmed: Boolean(entry.warmed),
      leftMs: Math.max(0, entry.expiresAt - now)
    };
  });
  return {
    enabled: Boolean(boostState.enabled),
    target: resolveTargetSize(),
    ready: aliveCount(),
    healthy: healthyCount(),
    warmed: list.filter(function (item) { return item.warmed; }).length,
    lastError: boostState.lastError || "",
    lastFillAt: boostState.lastFillAt || 0,
    items: list
  };
}

async function ensurePool() {
  if (!boostState.enabled || boostState.ensuring) return;
  const cfg = getConfig();
  if (!cfg.enabled || !cfg.tradeNo || !cfg.apiKey) {
    boostState.lastError = "代理未开启或未配置";
    return;
  }
  boostState.ensuring = true;
  try {
    prunePool();
    let round = 0;
    let dropped = 0;
    let accepted = 0;
    while (round < WARM_FILL_ROUNDS) {
      const target = resolveTargetSize();
      const need = Math.max(0, target - healthyCount());
      if (need <= 0) break;
      round += 1;
      // 多提一些以抵消预热失败
      const ask = Math.min(100, Math.max(need, Math.ceil(need * 1.5)));
      const got = await getIps(ask);
      const now = Date.now();
      const candidates = [];
      got.forEach(function (item) {
        if (!item) return;
        const exists = boostState.pool.some(function (entry) {
          return entry.display === item.display && entry.expiresAt > now;
        });
        if (exists) return;
        if (candidates.some(function (entry) { return entry.display === item.display; })) return;
        candidates.push(makeEntry(item));
      });
      const results = await Promise.all(candidates.map(async function (entry) {
        const ok = await warmEntry(entry);
        return { entry: entry, ok: ok };
      }));
      results.forEach(function (item) {
        if (item.ok) {
          boostState.pool.push(item.entry);
          accepted += 1;
        } else {
          dropped += 1;
          closeAgent(item.entry);
        }
      });
      boostState.lastFillAt = Date.now();
      if (healthyCount() >= target) break;
    }
    if (dropped && !accepted && healthyCount() <= 0) {
      boostState.lastError = "预热失败 " + dropped + " 个，池中暂无可用代理";
    } else if (healthyCount() < resolveTargetSize()) {
      boostState.lastError = dropped
        ? ("预热丢弃 " + dropped + " 个，可用 " + aliveCount() + "/" + resolveTargetSize())
        : "";
    } else {
      boostState.lastError = dropped ? ("本轮预热丢弃不可用IP " + dropped + " 个") : "";
    }
  } catch (error) {
    boostState.lastError = String((error && error.message) || "预热提取失败").slice(0, 180);
  } finally {
    boostState.ensuring = false;
  }
}

function startBoostTimer() {
  if (boostState.timer) return;
  boostState.timer = setInterval(function () {
    ensurePool().catch(function () {});
  }, POOL_TICK_MS);
  if (typeof boostState.timer.unref === "function") boostState.timer.unref();
}

function stopBoostTimer() {
  if (!boostState.timer) return;
  clearInterval(boostState.timer);
  boostState.timer = null;
}

function clearPool() {
  boostState.pool.forEach(closeAgent);
  boostState.pool = [];
}

function setDemandFn(fn) {
  boostState.demandFn = typeof fn === "function" ? fn : null;
}

function setBoostEnabled(on) {
  const cfg = getConfig();
  const want = Boolean(on);
  if (want) {
    if (!cfg.enabled || !cfg.tradeNo || !cfg.apiKey) {
      const error = new Error("请先开启并配置代理IP");
      error.code = "BOOST_NEED_PROXY";
      error.status = 400;
      throw error;
    }
  }
  boostState.enabled = want;
  saveConfig({ boostEnabled: want });
  if (want) {
    startBoostTimer();
    ensurePool().catch(function () {});
  } else {
    stopBoostTimer();
    clearPool();
    boostState.lastError = "";
  }
  return publicConfig();
}

function syncBoostFromConfig() {
  const cfg = getConfig();
  const want = Boolean(cfg.boostEnabled && cfg.enabled && cfg.tradeNo && cfg.apiKey);
  boostState.enabled = want;
  if (want) {
    startBoostTimer();
    ensurePool().catch(function () {});
  } else {
    stopBoostTimer();
    clearPool();
  }
}

function takeFromPool(count) {
  prunePool();
  const need = Math.max(0, Number(count) || 0);
  if (need <= 0) return [];
  const warmed = [];
  const rest = [];
  boostState.pool.forEach(function (entry) {
    if (entry && entry.warmed) warmed.push(entry);
    else rest.push(entry);
  });
  warmed.sort(function (a, b) {
    return b.expiresAt - a.expiresAt;
  });
  const taken = warmed.splice(0, Math.min(need, warmed.length));
  boostState.pool = warmed.concat(rest);
  ensurePool().catch(function () {});
  return taken;
}

function releaseToPool(entries) {
  const now = Date.now();
  (entries || []).forEach(function (entry) {
    if (!entry || !entry.url || !entry.warmed) {
      closeAgent(entry);
      return;
    }
    if (entry.expiresAt && entry.expiresAt <= now + 5000) {
      closeAgent(entry);
      return;
    }
    if (!entry.expiresAt) entry.expiresAt = now + PROXY_TTL_MS;
    const exists = boostState.pool.some(function (item) {
      return item.display === entry.display;
    });
    if (!exists) boostState.pool.push(entry);
  });
  ensurePool().catch(function () {});
}

function toPublicProxy(entry) {
  if (!entry) return null;
  return {
    ip: entry.ip,
    port: entry.port,
    display: entry.display,
    url: entry.url,
    agent: entry.agent || null,
    expiresAt: entry.expiresAt || 0,
    warmed: Boolean(entry.warmed),
    _entry: entry
  };
}

async function allocate(count) {
  const need = Math.max(0, Number(count) || 0);
  const empty = function () {
    return Array.from({ length: need }, function () {
      return null;
    });
  };
  if (need <= 0) return { proxies: [], error: "", fromPool: false, release: function () {} };
  const cfg = getConfig();
  if (!cfg.enabled) return { proxies: empty(), error: "代理已关闭", fromPool: false, release: function () {} };
  if (!cfg.tradeNo || !cfg.apiKey) return { proxies: empty(), error: "未配置巨量IP", fromPool: false, release: function () {} };

  const held = [];
  if (boostState.enabled) {
    const taken = takeFromPool(need);
    taken.forEach(function (entry) {
      held.push(entry);
    });
  }

  let error = "";
  let round = 0;
  while (held.length < need && round < WARM_FILL_ROUNDS) {
    round += 1;
    const shortfall = need - held.length;
    try {
      const ask = Math.min(100, Math.max(shortfall, Math.ceil(shortfall * 1.5)));
      const got = await getIps(ask);
      const candidates = got.filter(Boolean).map(makeEntry);
      const results = await Promise.all(candidates.map(async function (entry) {
        const ok = await warmEntry(entry);
        return { entry: entry, ok: ok };
      }));
      results.forEach(function (item) {
        if (item.ok) held.push(item.entry);
        else closeAgent(item.entry);
      });
      if (!results.some(function (item) { return item.ok; })) {
        error = "提取到的代理预热均失败或超时";
      } else {
        error = "";
      }
    } catch (err) {
      error = String((err && err.message) || "提取代理失败").slice(0, 180);
      break;
    }
  }

  const list = held.slice(0, need).map(toPublicProxy);
  while (list.length < need) list.push(null);

  return {
    proxies: list,
    error: list.filter(Boolean).length ? "" : error,
    fromPool: Boolean(boostState.enabled),
    release: function () {
      if (!boostState.enabled) {
        held.forEach(closeAgent);
        return;
      }
      releaseToPool(held);
    }
  };
}

function createDispatcher(proxyUrl) {
  if (!proxyUrl) return null;
  return new ProxyAgent(String(proxyUrl));
}

module.exports = {
  getConfig: getConfig,
  saveConfig: saveConfig,
  publicConfig: publicConfig,
  fetchBalance: fetchBalance,
  maskApiKey: maskApiKey,
  getIps: getIps,
  allocate: allocate,
  createDispatcher: createDispatcher,
  parseProxyItem: parseProxyItem,
  setBoostEnabled: setBoostEnabled,
  syncBoostFromConfig: syncBoostFromConfig,
  setDemandFn: setDemandFn,
  publicBoost: publicBoost,
  ensurePool: ensurePool,
  PROXY_TTL_MS: PROXY_TTL_MS,
  REFRESH_AHEAD_MS: REFRESH_AHEAD_MS
};
