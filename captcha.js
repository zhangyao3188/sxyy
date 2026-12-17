/**
 * 云码（jfbym）图形码识别。
 * 文档：https://zhuce.jfbym.com/demo.html
 * 通用类识别：POST http://api.jfbym.com/api/YmServer/customApi
 * 注意：调用走直连，不走业务代理。
 */

const API_URL = "http://api.jfbym.com/api/YmServer/customApi";
const DEFAULT_TYPE = "10110"; // 与 env.captchaType 一致；调用方未传 type 时的兜底

function normalizeImageBase64(raw) {
  let text = String(raw || "").trim();
  if (!text) return "";
  const dataUri = text.match(/^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/s);
  if (dataUri) text = dataUri[1];
  return text.replace(/\s+/g, "");
}

function pickCaptchaAnswer(body) {
  if (!body || typeof body !== "object") return "";
  const data = body.data;
  if (data == null) return "";
  if (typeof data === "string" || typeof data === "number") return String(data).trim();
  if (typeof data === "object") {
    if (data.data != null && data.data !== "") return String(data.data).trim();
    if (data.result != null && data.result !== "") return String(data.result).trim();
    if (data.code != null && typeof data.code !== "number") return String(data.code).trim();
  }
  return "";
}

async function recognizeCaptcha(imageRaw, options) {
  options = options || {};
  const token = String(options.token || "").trim();
  if (!token) {
    const error = new Error("未配置 captchaToken（env.js）");
    error.captchaRecognize = true;
    throw error;
  }
  const image = normalizeImageBase64(imageRaw);
  if (!image) {
    const error = new Error("图形码图片为空");
    error.captchaRecognize = true;
    throw error;
  }
  const type = String(options.type || DEFAULT_TYPE).trim() || DEFAULT_TYPE;
  const timeoutMs = Number(options.timeoutMs) > 0 ? Number(options.timeoutMs) : 30000;
  const outer = options.signal;
  const timeout = AbortSignal.timeout(timeoutMs);
  const signal = outer ? AbortSignal.any([outer, timeout]) : timeout;

  let response;
  try {
    // 故意不传 dispatcher / 代理：三方识别必须直连
    response = await fetch(API_URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        token: token,
        type: type,
        image: image
      }),
      signal: signal
    });
  } catch (error) {
    if (error && error.name === "AbortError") throw error;
    const failed = new Error("图形码识别请求失败：" + ((error && error.message) || "网络异常"));
    failed.captchaRecognize = true;
    throw failed;
  }

  const raw = await response.text();
  let body = null;
  try {
    body = raw ? JSON.parse(raw) : null;
  } catch (error) {
    const failed = new Error("图形码识别响应不是 JSON");
    failed.captchaRecognize = true;
    throw failed;
  }

  const code = body && body.code != null ? Number(body.code) : NaN;
  // 文档：识别成功 code=10000；答案在 data.data
  if (code === 10000) {
    const answer = pickCaptchaAnswer(body);
    if (!answer) {
      const failed = new Error("图形码识别成功但未返回结果");
      failed.captchaRecognize = true;
      failed.payload = body;
      throw failed;
    }
    return {
      code: answer,
      type: type,
      time: body && body.data && body.data.time != null ? String(body.data.time) : "",
      raw: body
    };
  }

  const failed = new Error((body && body.msg) || ("图形码识别失败 code=" + (body && body.code)));
  failed.captchaRecognize = true;
  failed.payload = body;
  throw failed;
}

module.exports = {
  API_URL: API_URL,
  DEFAULT_TYPE: DEFAULT_TYPE,
  normalizeImageBase64: normalizeImageBase64,
  recognizeCaptcha: recognizeCaptcha
};
