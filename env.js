module.exports = {
  pushTokens: [
    "b68254cca27244c6bdecb1619faeb421",
    // "e64063823bdb40e7961ccb526ffc238a"
  ],
  miniAppId: "wx2184acfbec0b5f08",
  adminPassword: "zhangyao3188..",
  // 首页授权口令；通过后发放永久 token（存本机），换设备需重新输入
  accessPassword: "zhangyao3188..",
  // 云码图形识别 token（https://zhuce.jfbym.com 用户中心密钥）；识别请求直连，不走代理
  captchaToken: "gxA4vnfl7PoKSpkRK_r7MhUq2CxjLVdwlsAWmiQC9a0",
  // 10110 快；配合 minHold 防过快拒码。10103 更慢更贵作备用
  captchaType: "10110",
  // 自拉到图形码起至少等这么久再 ensure（扫参：≤500 不稳，700 偶发，≥800 稳；取 1000 留余量）
  captchaMinHoldMs: 1000,
  // validationRules.imgCode 缓存秒数（同医生反复查询可跳过）
  captchaRulesCacheSec: 1800
};
