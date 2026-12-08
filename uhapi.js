const { encryptRequest, decryptResponse } = require("./encrypt");
const { ProxyAgent } = require("undici");

const BASE = "https://uhapi.sxyygh.com/";
const PREFIX = {
  patient: "patient/",
  oralcolumn: "oralcolumn/",
  native: "native/",
  api: "api/",
  user: "user/"
};

function ApiError(message, record) {
  const error = new Error(message);
  error.record = record;
  error.auth = Boolean(record && record.auth);
  error.transport = Boolean(record && record.transport);
  return error;
}

function isTransportError(error) {
  if (!error) return false;
  if (error.auth || error.name === "AbortError") return false;
  if (error.transport) return true;
  const record = error.record;
  if (!record) return true;
  if (record.response != null) return false;
  return Boolean(record.transport || record.error);
}

async function requestOnce(url, headers, body, signal, proxyUrl, dispatcher) {
  const timeout = AbortSignal.timeout(15000);
  const usedSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const opts = {
    method: "POST",
    headers: headers,
    body: body,
    signal: usedSignal
  };
  let ownedAgent = null;
  if (dispatcher) {
    opts.dispatcher = dispatcher;
  } else if (proxyUrl) {
    ownedAgent = new ProxyAgent(String(proxyUrl));
    opts.dispatcher = ownedAgent;
  }
  try {
    return await fetch(url, opts);
  } finally {
    if (ownedAgent && typeof ownedAgent.close === "function") {
      try {
        ownedAgent.close();
      } catch (error) {}
    }
  }
}

async function callApi(service, apiPath, data, signal, options) {
  options = options || {};
  const prefix = PREFIX[service];
  if (!prefix) throw new Error("未知服务 " + service);
  const url = BASE + prefix + apiPath;
  const record = {
    url: url,
    request: data,
    response: null,
    auth: false,
    error: null,
    transport: false,
    proxy: options.proxyUrl || ""
  };
  const headers = {
    "content-type": "application/json",
    channel: "UH_RDSP_HOSPXCX",
    Referer: "https://servicewechat.com/wx2184acfbec0b5f08/755/page-frame.html",
    "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.49"
  };
  if (options.ticket) headers.ticket = options.ticket;
  const body = JSON.stringify(encryptRequest(data));
  let response;
  const proxyUrl = options.proxyUrl || "";
  const dispatcher = options.dispatcher || null;
  try {
    response = await requestOnce(url, headers, body, signal, proxyUrl, dispatcher);
  } catch (error) {
    if (error.name === "AbortError") {
      const aborted = ApiError("已停止", record);
      aborted.name = "AbortError";
      throw aborted;
    }
    record.transport = true;
    record.error = error.name === "TimeoutError" ? "请求超时" : error.message;
    // 代理失败时允许调用方回退直连
    if (proxyUrl && options.proxyFallback !== false) {
      try {
        if (typeof options.onProxyFallback === "function") options.onProxyFallback(error);
        record.proxy = "";
        record.transport = false;
        record.error = null;
        response = await requestOnce(url, headers, body, signal, "", null);
      } catch (directError) {
        if (directError.name === "AbortError") {
          const aborted = ApiError("已停止", record);
          aborted.name = "AbortError";
          throw aborted;
        }
        record.transport = true;
        record.error = directError.name === "TimeoutError" ? "请求超时" : directError.message;
        throw ApiError(record.error, record);
      }
    } else {
      throw ApiError(record.error, record);
    }
  }

  const raw = await response.text();
  let wrapper = null;
  try {
    wrapper = raw ? JSON.parse(raw) : null;
  } catch (error) {
    record.error = "响应不是 JSON";
    record.response = raw.slice(0, 500);
    throw ApiError(record.error, record);
  }

  let plain = null;
  if (wrapper && typeof wrapper.result === "string" && wrapper.code != 0 && wrapper.code != 403) {
    try {
      plain = decryptResponse(wrapper.result, "v120");
    } catch (error) {
      record.error = "解密失败: " + error.message;
      record.response = { code: wrapper.code, msg: wrapper.msg };
      throw ApiError(record.error, record);
    }
  }

  record.response = plain != null ? plain : wrapper;

  if (wrapper && wrapper.code == 403) {
    record.auth = true;
    record.error = wrapper.msg || "小程序登录已过期";
    throw ApiError(record.error, record);
  }
  if (plain && !Array.isArray(plain) && plain.code == 403) {
    record.auth = true;
    record.error = plain.msg || "小程序登录已过期";
    throw ApiError(record.error, record);
  }
  if (!response.ok || (wrapper && wrapper.code == 0)) {
    record.error = (wrapper && wrapper.msg) || "请求失败";
    throw ApiError(record.error, record);
  }
  if (plain && !Array.isArray(plain) && plain.code == 0) {
    record.error = plain.msg || "接口返回失败";
    throw ApiError(record.error, record);
  }
  if (plain == null && wrapper && typeof wrapper.result === "string") {
    record.error = "响应没有解开";
    throw ApiError(record.error, record);
  }
  return record;
}

module.exports = {
  callApi: callApi,
  isTransportError: isTransportError
};
