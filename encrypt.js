/**
 * 接口入参、出参加解密。
 * 逻辑来自 wx2184acfbec0b5f08/utils/encryptModule.js，
 * 请求封装来自 wx2184acfbec0b5f08/utils/streamModule.js。
 *
 * 当前写死的 token 是 v120，入参和出参走 SM4-ECB、PKCS7，密文为 hex。
 * token 为 v110 时走 AES-128-CBC、PKCS7，密钥和 IV 按 UTF-8，密文为 base64。
 *
 * 加密请求体：{ params, endec: "on", token }
 * 解密响应：对 data.result 解密后再 JSON.parse。
 */
const crypto = require("crypto");

const TOKEN_SM4 = "v120";
const TOKEN_AES = "v110";
const ENDEC = "on";

const SM4_KEY_TEXT = "X2E10EJTMCTV58VJI76LN050CEBEW5N5";
const AES_KEY = "sxlkkjoefncxmggg";
const AES_IV = "0682036802830600";

/**
 * 与 miniprogram-sm-crypto 相同：按两位十六进制解析。
 * 非法十六进制 parseInt 得到 NaN，再与 0xff 按位与后变为 0。
 */
function parseSm4Key(text) {
  const key = Buffer.alloc(text.length / 2);
  for (let i = 0; i < text.length; i += 2) {
    key[i / 2] = parseInt(text.substr(i, 2), 16) & 0xff;
  }
  return key;
}

const SM4_KEY = parseSm4Key(SM4_KEY_TEXT);

function sm4Encrypt(data) {
  const plain = JSON.stringify(data);
  const cipher = crypto.createCipheriv("sm4-ecb", SM4_KEY, null);
  return Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]).toString("hex");
}

function sm4Decrypt(hex) {
  const decipher = crypto.createDecipheriv("sm4-ecb", SM4_KEY, null);
  return Buffer.concat([decipher.update(Buffer.from(hex, "hex")), decipher.final()]).toString("utf8");
}

function aesEncrypt(data) {
  const plain = JSON.stringify(data);
  const cipher = crypto.createCipheriv(
    "aes-128-cbc",
    Buffer.from(AES_KEY, "utf8"),
    Buffer.from(AES_IV, "utf8")
  );
  return Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]).toString("base64");
}

function aesDecrypt(base64) {
  const decipher = crypto.createDecipheriv(
    "aes-128-cbc",
    Buffer.from(AES_KEY, "utf8"),
    Buffer.from(AES_IV, "utf8")
  );
  return Buffer.concat([decipher.update(Buffer.from(base64, "base64")), decipher.final()]).toString("utf8");
}

function decryptionByKey(cipherText, key, iv) {
  const keyBuf = Buffer.from(key, "utf8");
  const algo = { 16: "aes-128-cbc", 24: "aes-192-cbc", 32: "aes-256-cbc" }[keyBuf.length];
  if (!algo) throw new Error("AES key length must be 16, 24 or 32 bytes");
  const decipher = crypto.createDecipheriv(algo, keyBuf, Buffer.from(iv, "utf8"));
  return Buffer.concat([
    decipher.update(Buffer.from(cipherText, "base64")),
    decipher.final()
  ]).toString("utf8");
}

function encryptRequest(data, token) {
  const useToken = token || TOKEN_SM4;
  const params = useToken === TOKEN_AES ? aesEncrypt(data) : sm4Encrypt(data);
  return {
    params: params,
    endec: ENDEC,
    token: useToken
  };
}

function decryptResponse(result, token) {
  const useToken = token || TOKEN_SM4;
  const text = useToken === TOKEN_AES ? aesDecrypt(result) : sm4Decrypt(result);
  return JSON.parse(text);
}

module.exports = {
  TOKEN_SM4: TOKEN_SM4,
  TOKEN_AES: TOKEN_AES,
  ENDEC: ENDEC,
  SM4_KEY_TEXT: SM4_KEY_TEXT,
  SM4_KEY: SM4_KEY,
  AES_KEY: AES_KEY,
  AES_IV: AES_IV,
  parseSm4Key: parseSm4Key,
  sm4Encrypt: sm4Encrypt,
  sm4Decrypt: sm4Decrypt,
  aesEncrypt: aesEncrypt,
  aesDecrypt: aesDecrypt,
  decryptionByKey: decryptionByKey,
  encryptRequest: encryptRequest,
  decryptResponse: decryptResponse,
  j_img666555_e_m: aesEncrypt,
  j_img666555_d_m: aesDecrypt
};
