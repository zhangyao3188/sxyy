const ui = {
  pushToken: document.querySelector("#push-token"),
  tokenState: document.querySelector("#token-state"),
  keyword: document.querySelector("#keyword"),
  searchButton: document.querySelector("#search-form button[type='submit']"),
  doctorList: document.querySelector("#doctor-list"),
  loadMore: document.querySelector("#load-more"),
  schedule: document.querySelector("#schedule"),
  start: document.querySelector("#start-monitor"),
  interval: document.querySelector("#interval"),
  intervalMask: document.querySelector("#interval-mask"),
  intervalDoctor: document.querySelector("#interval-doctor"),
  intervalForm: document.querySelector("#interval-form"),
  queueInterval: document.querySelector("#queue-interval"),
  intervalClose: document.querySelector("#interval-close"),
  channels: document.querySelector("#channels"),
  accountEntry: document.querySelector("#account-entry"),
  scanHint: document.querySelector("#scan-hint"),
  accountMask: document.querySelector("#account-mask"),
  accountCurrent: document.querySelector("#account-current"),
  accountList: document.querySelector("#account-list"),
  accountClose: document.querySelector("#account-close"),
  clearAccount: document.querySelector("#clear-account"),
  loginAccount: document.querySelector("#login-account"),
  viewOrders: document.querySelector("#view-orders"),
  viewUnpaidOrders: document.querySelector("#view-unpaid-orders"),
  viewPatients: document.querySelector("#view-patients"),
  patientsMask: document.querySelector("#patients-mask"),
  patientsClose: document.querySelector("#patients-close"),
  patientsBack: document.querySelector("#patients-back"),
  patientsAccount: document.querySelector("#patients-account"),
  patientsList: document.querySelector("#patients-list"),
  patientsAdd: document.querySelector("#patients-add"),
  patientsRefresh: document.querySelector("#patients-refresh"),
  proxyEntry: document.querySelector("#proxy-entry"),
  boostEntry: document.querySelector("#boost-entry"),
  proxyMask: document.querySelector("#proxy-mask"),
  proxyClose: document.querySelector("#proxy-close"),
  proxyForm: document.querySelector("#proxy-form"),
  proxyEnabled: document.querySelector("#proxy-enabled"),
  proxyTradeNo: document.querySelector("#proxy-trade-no"),
  proxyApiKey: document.querySelector("#proxy-api-key"),
  proxySubmit: document.querySelector("#proxy-submit"),
  proxyRefresh: document.querySelector("#proxy-refresh"),
  proxyTest: document.querySelector("#proxy-test"),
  proxySummary: document.querySelector("#proxy-summary"),
  proxyMessage: document.querySelector("#proxy-message"),
  proxyTestResult: document.querySelector("#proxy-test-result"),
  loginMask: document.querySelector("#login-mask"),
  loginForm: document.querySelector("#login-form"),
  loginPhone: document.querySelector("#login-phone"),
  loginPassword: document.querySelector("#login-password"),
  loginSubmit: document.querySelector("#login-submit"),
  loginMessage: document.querySelector("#login-message"),
  loginClose: document.querySelector("#login-close"),
  ordersMask: document.querySelector("#orders-mask"),
  ordersClose: document.querySelector("#orders-close"),
  ordersBack: document.querySelector("#orders-back"),
  ordersAccount: document.querySelector("#orders-account"),
  ordersList: document.querySelector("#orders-list"),
  ordersMore: document.querySelector("#orders-more"),
  unpaidMask: document.querySelector("#unpaid-mask"),
  unpaidBack: document.querySelector("#unpaid-back"),
  unpaidClose: document.querySelector("#unpaid-close"),
  unpaidSummary: document.querySelector("#unpaid-summary"),
  unpaidRefresh: document.querySelector("#unpaid-refresh"),
  unpaidList: document.querySelector("#unpaid-list"),
  unpaidErrors: document.querySelector("#unpaid-errors"),
  patientMask: document.querySelector("#patient-mask"),
  patientClose: document.querySelector("#patient-close"),
  patientForm: document.querySelector("#patient-form"),
  patientName: document.querySelector("#patient-name"),
  patientRelation: document.querySelector("#patient-relation"),
  patientIdcard: document.querySelector("#patient-idcard"),
  patientPhone: document.querySelector("#patient-phone"),
  patientProvince: document.querySelector("#patient-province"),
  patientCity: document.querySelector("#patient-city"),
  patientCountry: document.querySelector("#patient-country"),
  patientTown: document.querySelector("#patient-town"),
  patientSmart: document.querySelector("#patient-smart"),
  patientSmartBtn: document.querySelector("#patient-smart-btn"),
  patientAddress: document.querySelector("#patient-address"),
  patientAddressGen: document.querySelector("#patient-address-gen"),
  patientSubmit: document.querySelector("#patient-submit"),
  patientMessage: document.querySelector("#patient-message"),
  patientMine: document.querySelector("#patient-mine"),
  firstRelease: document.querySelector("#first-release"),
  autoWaitlist: document.querySelector("#auto-waitlist"),
  autoWaitlistRow: document.querySelector("#auto-waitlist-row"),
  waitlistEntry: document.querySelector("#waitlist-entry"),
  waitlistMask: document.querySelector("#waitlist-mask"),
  waitlistClose: document.querySelector("#waitlist-close"),
  waitlistForm: document.querySelector("#waitlist-form"),
  waitlistPhone: document.querySelector("#waitlist-phone"),
  waitlistLookup: document.querySelector("#waitlist-lookup"),
  waitlistVip: document.querySelector("#waitlist-vip"),
  waitlistOnlyNotMine: document.querySelector("#waitlist-only-not-mine"),
  waitlistOnlyFirst: document.querySelector("#waitlist-only-first"),
  waitlistMessage: document.querySelector("#waitlist-message"),
  profileMask: document.querySelector("#profile-mask"),
  profileClose: document.querySelector("#profile-close"),
  profileForm: document.querySelector("#profile-form"),
  profileName: document.querySelector("#profile-name"),
  profileIdcard: document.querySelector("#profile-idcard"),
  profilePhone: document.querySelector("#profile-phone"),
  profileSmart: document.querySelector("#profile-smart"),
  profileSmartBtn: document.querySelector("#profile-smart-btn"),
  profileMessage: document.querySelector("#profile-message"),
  orderBox: document.querySelector("#order-box"),
  alarmToggle: document.querySelector("#alarm-toggle"),
  alarmLabel: document.querySelector("#alarm-label"),
  onlineToggle: document.querySelector("#online-toggle"),
  onlineResults: document.querySelector("#online-results"),
  monitorPause: document.querySelector("#monitor-pause")
};

const page = {
  keyword: "",
  page: 1,
  doctors: [],
  doctorTab: "search",
  favorites: [],
  searching: false,
  submitting: false,
  activeId: "",
  doctor: null,
  boards: [],
  selected: new Set(),
  channels: [],
  monitorTab: "running",
  hits: [],
  lockRecords: [],
  accounts: [],
  activeAccountId: "",
  patients: [],
  refreshingPatients: false,
  pickedPatients: new Set(),
  onlineState: {},
  checkingOnline: false,
  resourceGroups: [],
  pickedPoints: new Set(),
  manualTimes: {},
  anyGroups: new Set(),
  loginBusy: false,
  ordersTab: "upcoming",
  ordersPage: 1,
  ordersHasMore: false,
  ordersLoading: false,
  ordersAccountId: "",
  ordersCounts: { upcoming: null, history: null },
  cancelBusy: "",
  patientBusy: false,
  areaBusy: false,
  areaCache: {
    province: [],
    city: [],
    country: [],
    town: []
  },
  shanxiAddresses: null,
  addressGenBusy: false,
  monitorPaused: false,
  patientQuery: "",
  proxy: {
    enabled: false,
    ready: false,
    configured: false,
    boostEnabled: false,
    boost: null,
    tradeNo: "",
    apiKeySet: false,
    apiKeyMasked: "",
    balance: null,
    balanceError: ""
  }
};
let boostPollTimer = null;

const pendingStop = new Set();
const pendingStart = new Set();
const pendingDelete = new Set();
const pendingDrop = new Set();
const mobileQuery = window.matchMedia("(max-width: 980px)");

function setStep(next) {
  document.body.dataset.step = String(next);
  document.querySelectorAll(".step").forEach(function (button) {
    const current = Number(button.getAttribute("data-step"));
    button.classList.toggle("active", current === next);
    button.classList.toggle("done", current < next);
    button.disabled = current === 2 && !page.doctor;
  });
}

document.querySelector(".steps").addEventListener("click", function (event) {
  const button = event.target.closest("[data-step]");
  if (!button || button.disabled) return;
  setStep(Number(button.getAttribute("data-step")));
});

setStep(1);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function paintUiCheck(options) {
  const opts = options || {};
  const wrap = el("label", "ui-check" + (opts.className ? " " + opts.className : ""));
  const input = document.createElement("input");
  input.type = "checkbox";
  input.className = "ui-check-input";
  input.checked = Boolean(opts.checked);
  if (opts.id) input.id = opts.id;
  const box = el("span", "ui-check-box");
  box.setAttribute("aria-hidden", "true");
  wrap.append(input, box);
  if (opts.label) wrap.append(el("span", "", opts.label));
  if (typeof opts.onChange === "function") {
    input.addEventListener("change", function () {
      opts.onChange(input.checked, input, wrap);
    });
  }
  wrap.checkInput = input;
  return wrap;
}

function copyText(text) {
  const value = String(text == null ? "" : text);
  if (!value) return Promise.resolve(false);

  function fallbackCopy() {
    let copied = false;
    function onCopy(event) {
      const data = event.clipboardData || window.clipboardData;
      if (!data || typeof data.setData !== "function") return;
      data.setData("text/plain", value);
      try { data.setData("text", value); } catch (error) {}
      event.preventDefault();
      copied = true;
    }
    const area = document.createElement("textarea");
    area.value = value;
    area.setAttribute("aria-hidden", "true");
    area.contentEditable = "true";
    area.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;outline:none;opacity:0;font-size:16px;";
    document.body.appendChild(area);
    const selection = window.getSelection();
    const previous = selection && selection.rangeCount ? selection.getRangeAt(0) : null;
    document.addEventListener("copy", onCopy, true);
    area.focus();
    area.select();
    try {
      area.setSelectionRange(0, value.length);
    } catch (error) {}
    if (selection) {
      const range = document.createRange();
      range.selectNodeContents(area);
      selection.removeAllRanges();
      selection.addRange(range);
      try {
        area.setSelectionRange(0, value.length);
      } catch (error) {}
    }
    let commanded = false;
    try {
      commanded = document.execCommand("copy");
    } catch (error) {
      commanded = false;
    }
    document.removeEventListener("copy", onCopy, true);
    area.remove();
    if (selection) {
      selection.removeAllRanges();
      if (previous) selection.addRange(previous);
    }
    return copied || commanded;
  }

  // 点击手势内先走同步复制，兼容手机 HTTP 页面和旧版浏览器
  if (fallbackCopy()) return Promise.resolve(true);
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    return navigator.clipboard.writeText(value).then(function () {
      return true;
    }).catch(function () {
      return false;
    });
  }
  return Promise.resolve(false);
}

function showNotice(message, options) {
  const opts = options || {};
  return new Promise(function (resolve) {
    const mask = document.querySelector("#notice-mask");
    const title = document.querySelector("#notice-title");
    const body = document.querySelector("#notice-body");
    const ok = document.querySelector("#notice-ok");
    const cancel = document.querySelector("#notice-cancel");
    if (!mask || !body || !ok) {
      resolve(true);
      return;
    }
    if (title) title.textContent = opts.title || "提示";
    body.replaceChildren();
    String(message || "").split("\n").forEach(function (line) {
      body.append(el("p", "", line));
    });
    const needConfirm = Boolean(opts.confirm);
    if (cancel) cancel.classList.toggle("hidden", !needConfirm);
    ok.textContent = opts.okText || "确定";
    if (cancel) cancel.textContent = opts.cancelText || "取消";
    mask.classList.remove("hidden");
    function finish(result) {
      mask.classList.add("hidden");
      ok.removeEventListener("click", onOk);
      if (cancel) cancel.removeEventListener("click", onCancel);
      mask.removeEventListener("click", onMask);
      document.removeEventListener("keydown", onKey);
      resolve(result);
    }
    function onOk() { finish(true); }
    function onCancel() { finish(false); }
    function onMask(event) {
      if (event.target === mask) finish(!needConfirm);
    }
    function onKey(event) {
      if (event.key === "Escape") finish(!needConfirm);
      if (event.key === "Enter") finish(true);
    }
    ok.addEventListener("click", onOk);
    if (cancel) cancel.addEventListener("click", onCancel);
    mask.addEventListener("click", onMask);
    document.addEventListener("keydown", onKey);
    ok.focus();
  });
}

function showConfirm(message, options) {
  return showNotice(message, Object.assign({ confirm: true }, options || {}));
}

function showToast(message, type) {
  let container = document.querySelector(".toast-container");
  if (!container) {
    container = el("div", "toast-container");
    document.body.append(container);
  }
  const toast = el("div", "toast" + (type ? " " + type : ""), message);
  container.append(toast);
  requestAnimationFrame(function () {
    toast.classList.add("show");
  });
  setTimeout(function () {
    toast.classList.remove("show");
    setTimeout(function () {
      toast.remove();
      if (container && !container.childElementCount) container.remove();
    }, 300);
  }, 2400);
}

function safeImage(url) {
  if (typeof url !== "string") return "";
  const value = url.trim();
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("//")) return "https:" + value;
  return "";
}

function avatar(url, name) {
  const src = safeImage(url);
  if (!src) {
    return el("div", "avatar-fallback", (name || "医").slice(0, 1));
  }
  const image = el("img", "avatar");
  image.alt = "";
  image.src = src;
  image.addEventListener("error", function () {
    image.replaceWith(el("div", "avatar-fallback", (name || "医").slice(0, 1)));
  });
  return image;
}

const ACCESS_TOKEN_KEY = "slot-access-token";
let appBooted = false;
let authRedirecting = false;

function getAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY) || "";
}

function setAccessToken(token) {
  const value = String(token || "").trim();
  if (!value) {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    return;
  }
  localStorage.setItem(ACCESS_TOKEN_KEY, value);
}

function showAuthGate(message) {
  document.body.classList.add("auth-pending");
  const shell = document.querySelector("#app-shell");
  const gate = document.querySelector("#auth-gate");
  if (shell) shell.classList.add("hidden");
  if (gate) gate.classList.remove("hidden");
  const text = document.querySelector("#auth-message");
  if (text) text.textContent = message || "";
  const input = document.querySelector("#auth-password");
  if (input) {
    input.value = "";
    setTimeout(function () {
      input.focus();
    }, 0);
  }
}

function showAppShell() {
  document.body.classList.remove("auth-pending");
  const shell = document.querySelector("#app-shell");
  const gate = document.querySelector("#auth-gate");
  if (shell) shell.classList.remove("hidden");
  if (gate) gate.classList.add("hidden");
}

function forceReauth(message) {
  if (authRedirecting) return;
  authRedirecting = true;
  setAccessToken("");
  showAuthGate(message || "授权已失效，请重新输入口令");
}

async function logoutAccess() {
  try {
    await api("/api/auth/logout", {});
  } catch (error) {
    // 即使接口失败也清本地授权，确保回到授权页
  }
  setAccessToken("");
  authRedirecting = false;
  showAuthGate("");
}

async function api(path, body) {
  const headers = {};
  if (body != null) headers["Content-Type"] = "application/json";
  const token = getAccessToken();
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch(path, {
    method: body == null ? "GET" : "POST",
    headers: headers,
    body: body == null ? undefined : JSON.stringify(body)
  });
  const data = await response.json().catch(function () {
    return { message: "服务没有返回 JSON" };
  });
  if (response.status === 401 && path.indexOf("/api/auth/") !== 0) {
    forceReauth(data.message || "未授权或授权已失效，请重新输入口令");
    throw new Error(data.message || "未授权或授权已失效，请重新输入口令");
  }
  if (!response.ok) throw new Error(data.message || "请求失败");
  return data;
}

function slotIdentity(slot) {
  return [slot.hospitaluid || "", slot.deptuid || "", slot.workdate || "", slot.periodcode || "", slot.periodname || ""].join("|");
}

function allCells() {
  const cells = [];
  page.boards.forEach(function (board) {
    board.rows.forEach(function (row) {
      row.forEach(function (cell) {
        cells.push(cell);
      });
    });
  });
  return cells;
}

function syncActions() {
  ui.start.disabled = page.selected.size === 0;
  renderOrderBox();
}

function doctorPlace(doctor) {
  return [doctor.hospitalname, doctor.deptname].filter(Boolean).join(" · ");
}

function mergeDoctors(list) {
  const map = new Map();
  list.forEach(function (doctor) {
    const key = doctor.unique_code ? "code:" + doctor.unique_code : "id:" + doctor.id;
    const place = doctorPlace(doctor);
    const prev = map.get(key);
    if (!prev) {
      const copy = Object.assign({}, doctor);
      copy.places = doctor.places && doctor.places.length ? doctor.places.slice() : (place ? [place] : []);
      map.set(key, copy);
      return;
    }
    if (place && prev.places.indexOf(place) < 0) prev.places.push(place);
    if (!prev.pictureurl && doctor.pictureurl) prev.pictureurl = doctor.pictureurl;
    if (!prev.skill && doctor.skill) prev.skill = doctor.skill;
  });
  return Array.from(map.values());
}

function doctorFavKey(doctor) {
  if (!doctor || typeof doctor !== "object") return "";
  return String(doctor.unique_code || doctor.id || "");
}

function isFavoritedDoctor(doctor) {
  const key = doctorFavKey(doctor);
  if (!key) return false;
  return (page.favorites || []).some(function (item) {
    return doctorFavKey(item) === key;
  });
}

function favStarSvg(filled) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M12 3l2.9 5.88 6.5.94-4.7 4.58 1.11 6.47L12 17.8l-5.81 3.07 1.11-6.47-4.7-4.58 6.5-.94L12 3z");
  path.setAttribute("fill", filled ? "currentColor" : "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "1.8");
  path.setAttribute("stroke-linejoin", "round");
  svg.append(path);
  return svg;
}

function paintDoctorTabs() {
  const count = (page.favorites || []).length;
  document.querySelectorAll("[data-doctor-tab]").forEach(function (button) {
    const tab = button.getAttribute("data-doctor-tab") || "search";
    button.classList.toggle("active", tab === page.doctorTab);
    if (tab === "favorites") {
      button.textContent = count ? ("收藏医生 (" + count + ")") : "收藏医生";
    }
  });
  if (ui.searchForm) ui.searchForm.classList.toggle("hidden", page.doctorTab === "favorites");
  if (ui.loadMore && page.doctorTab === "favorites") ui.loadMore.classList.add("hidden");
}

async function loadFavorites() {
  try {
    const data = await api("/api/favorites");
    page.favorites = Array.isArray(data && data.items) ? data.items : [];
    paintDoctorTabs();
    renderDoctors();
    if (page.doctor) renderSchedule();
  } catch (error) {}
}

async function toggleFavoriteDoctor(doctor) {
  if (!doctor) return;
  try {
    const data = await api("/api/favorites/toggle", { doctor: doctor });
    page.favorites = Array.isArray(data && data.items) ? data.items : [];
    paintDoctorTabs();
    renderDoctors();
    if (page.doctor) renderSchedule();
  } catch (error) {
    alert(error.message || "收藏操作失败");
  }
}

function makeFavButton(doctor) {
  const active = isFavoritedDoctor(doctor);
  const btn = el("button", "fav-btn" + (active ? " active" : ""));
  btn.type = "button";
  btn.title = active ? "取消收藏" : "收藏医生";
  btn.setAttribute("aria-label", btn.title);
  btn.append(favStarSvg(active));
  btn.addEventListener("click", function (event) {
    event.stopPropagation();
    toggleFavoriteDoctor(doctor);
  });
  return btn;
}

function renderDoctors() {
  paintDoctorTabs();
  ui.doctorList.replaceChildren();
  const isFavTab = page.doctorTab === "favorites";
  const list = isFavTab ? (page.favorites || []) : (page.doctors || []);
  if (!list.length) {
    ui.doctorList.append(el("p", "empty", isFavTab ? "暂无收藏医生，点击医生右上角星标即可收藏" : "没有医生结果"));
    return;
  }
  list.forEach(function (doctor) {
    const active = Boolean(page.activeId) && String(page.activeId) === String(doctor.id);
    const card = el("div", "doctor-card" + (active ? " active" : ""));
    card.setAttribute("role", "button");
    card.tabIndex = 0;
    card.append(avatar(doctor.pictureurl, doctor.doctorname));
    const info = el("div");
    const places = doctor.places && doctor.places.length ? doctor.places : [doctorPlace(doctor)].filter(Boolean);
    const place = places.length > 1 ? places[0] + " 等" + places.length + "处" : (places[0] || "");
    const title = el("div", "title-line");
    const nameText = [doctor.doctorname || "未命名", doctor.doctorrank].filter(Boolean).join(" ");
    title.append(el("span", "name", doctor.doctorname || "未命名"));
    if (doctor.doctorrank) title.append(el("span", "rank", doctor.doctorrank));
    title.title = nameText;
    info.append(title);
    const sub = el("div", "sub", place);
    sub.title = places.join("\n");
    info.append(sub);
    if (doctor.skill) {
      const skill = el("div", "skill", doctor.skill);
      skill.title = doctor.skill;
      info.append(skill);
    }
    card.title = [nameText, places.join("\n"), doctor.skill].filter(Boolean).join("\n");
    info.className = "info";
    card.append(info);
    card.append(makeFavButton(doctor));
    card.addEventListener("click", function () {
      loadSchedule(doctor);
    });
    card.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        loadSchedule(doctor);
      }
    });
    ui.doctorList.append(card);
  });
}

function cellText(cell, board) {
  if (cell.supplemented) return "补全/待放";
  if (cell.pendingRelease) return "未放号";
  if (cell.empty) return "";
  if (Number(cell.endtreat) === 1) return "停诊";
  if (Number(cell.availablecount) > 0) return "预约 余" + cell.availablecount;
  const other = cell.deptname && board.deptname && cell.deptname !== board.deptname ? cell.deptname : "";
  return other ? "约满 " + other : "约满";
}

function renderSchedule() {
  ui.schedule.replaceChildren();
  if (!page.doctor) {
    ui.schedule.append(el("p", "empty", "选择一位医生"));
    syncActions();
    return;
  }
  const head = el("div", "who");
  head.append(avatar(page.doctor.pictureurl, page.doctor.doctorname));
  const meta = el("div");
  meta.append(el("div", "name", page.doctor.doctorname));
  meta.append(el("div", "sub", [page.doctor.hospitalname, page.doctor.deptname, page.doctor.doctorrank].filter(Boolean).join(" · ")));
  head.append(meta);
  head.append(makeFavButton(page.doctor));
  ui.schedule.append(head);

  if (!page.boards.length) {
    ui.schedule.append(el("p", "empty", "暂无排班"));
    syncActions();
    return;
  }

  page.boards.forEach(function (board) {
    const box = el("div", "point");
    const headRowBox = el("div", "board-head-row");
    headRowBox.append(el("h3", "", [board.hospitalname, board.deptname].filter(Boolean).join(" · ") || "排班"));
    if (board.supplemented) {
      headRowBox.append(el("span", "board-tag-sup", "系统补全排班（原系统无排班表）"));
    }
    box.append(headRowBox);
    if (board.supplemented) {
      box.append(el("p", "board-sup-tip", "原系统暂未返回该医生排班表，当前展示为本系统补全的未来15天排班，可直接勾选时段加入监控。"));
    }
    const scroll = el("div", "grid-scroll");
    const table = el("table", "slot-grid");
    const thead = el("thead");
    const headRow = el("tr");
    headRow.append(el("th", "", ""));
    board.columns.forEach(function (column) {
      const th = el("th");
      th.append(el("div", "", column.weekinfo || ""));
      th.append(el("div", "", column.label || ""));
      headRow.append(th);
    });
    thead.append(headRow);
    table.append(thead);
    const tbody = el("tbody");
    board.rows.forEach(function (row, rowIndex) {
      const tr = el("tr");
      tr.append(el("th", "period-label", board.periods[rowIndex].periodname));
      row.forEach(function (cell) {
        const td = el("td");
        const key = slotIdentity(cell);
        const cls = "cell-btn" +
          (cell.pendingRelease ? " pending" : "") +
          (cell.supplemented ? " supplemented" : "") +
          (page.selected.has(key) ? " checked" : "");
        const button = el("button", cls, cellText(cell, board));
        button.type = "button";
        button.addEventListener("click", function () {
          if (page.selected.has(key)) page.selected.delete(key);
          else page.selected.add(key);
          button.classList.toggle("checked", page.selected.has(key));
          syncActions();
        });
        td.append(button);
        tr.append(td);
      });
      tbody.append(tr);
    });
    table.append(tbody);
    scroll.append(table);
    box.append(scroll);
    ui.schedule.append(box);
  });
  syncActions();
}

function watchText(item) {
  const place = [item.hospitalname, item.deptname, item.workdate, item.periodname].filter(Boolean).join(" ");
  if (!item.present) return place + " 未出诊";
  if (Number(item.endtreat) === 1) return place + " 停诊";
  if (item.availablecount == null) return place + " 无号";
  return place + " 余" + item.availablecount;
}

function samePeriodRow(point, row) {
  if (String(point.workdate || "") !== String(row.workdate || "")) return false;
  if (String(point.periodname || "") !== String(row.periodname || "")) return false;
  if (point.hospitalname && row.hospitalname && point.hospitalname !== row.hospitalname) return false;
  if (point.deptname && row.deptname && point.deptname !== row.deptname) return false;
  return true;
}

function pointIdentity(point) {
  return [
    point.hospitaluid || point.hospitalname || "",
    point.deptuid || point.deptname || "",
    point.workdate || "",
    point.periodcode != null && point.periodcode !== "" ? point.periodcode : (point.periodname || "")
  ].join("|");
}

function periodHintLabel(point) {
  return [point.workdate, point.periodname].filter(Boolean).join(" ") || "该时段";
}

function orderWatchPoints(order) {
  if (!order) return [];
  if (Array.isArray(order.points) && order.points.length) return order.points;
  return [];
}

function sameAccountPeriodConflicts(entries) {
  const byAccount = new Map();
  (entries || []).forEach(function (entry) {
    if (!entry || entry.accountId == null || entry.accountId === "") return;
    const accountId = String(entry.accountId);
    if (!byAccount.has(accountId)) byAccount.set(accountId, []);
    byAccount.get(accountId).push(entry);
  });
  const conflicts = [];
  byAccount.forEach(function (people, accountId) {
    const unique = [];
    const seenPatient = new Set();
    people.forEach(function (person) {
      const patientId = String(person.patientId || person.userid || person.patientName || "");
      if (!patientId || seenPatient.has(patientId)) return;
      seenPatient.add(patientId);
      unique.push(person);
    });
    if (unique.length < 2) return;
    const periodMap = new Map();
    unique.forEach(function (person) {
      (person.points || []).forEach(function (point) {
        if (!point) return;
        const key = pointIdentity(point);
        if (!String(key).replace(/\|/g, "")) return;
        if (!periodMap.has(key)) {
          periodMap.set(key, { label: periodHintLabel(point), names: [] });
        }
        const row = periodMap.get(key);
        const name = person.patientName || person.username || "就诊人";
        if (row.names.indexOf(name) < 0) row.names.push(name);
      });
    });
    const periods = [];
    periodMap.forEach(function (row) {
      if (row.names.length >= 2) periods.push(row);
    });
    if (!periods.length) return;
    conflicts.push({
      accountId: accountId,
      phone: people[0].phone || accountId,
      names: unique.map(function (person) {
        return person.patientName || person.username || "就诊人";
      }),
      periods: periods
    });
  });
  return conflicts;
}

function sameAccountPeriodHint(conflicts) {
  if (!conflicts || !conflicts.length) return "";
  return conflicts.map(function (item) {
    const periods = item.periods.map(function (row) {
      return row.label + "（" + row.names.join("、") + "）";
    }).join("；");
    return "账号 " + item.phone + " 有多名就诊人监听同一时段：" + periods + "。同一账号会串行下单，放号时容易触发“操作太频繁”。";
  }).join("\n");
}

function selectedSameAccountConflicts(selectedSlots) {
  const picked = selectedPatientRows();
  const points = (selectedSlots && selectedSlots.length) ? periodPoints(selectedSlots) : [];
  return sameAccountPeriodConflicts(picked.map(function (item) {
    return {
      accountId: item.accountId,
      phone: item.phone || item.accountId,
      patientId: item.userid,
      patientName: item.username,
      points: points
    };
  }));
}

function channelSameAccountConflicts(channel) {
  const entries = ((channel && channel.orders) || []).map(function (order) {
    return {
      accountId: order.accountId,
      phone: orderAccountPhone(order) || order.accountName || order.accountId,
      patientId: order.patientId,
      patientName: order.patientName,
      points: orderWatchPoints(order)
    };
  });
  return sameAccountPeriodConflicts(entries);
}

function startMonitorConflictEntries(selectedSlots, picked) {
  const points = periodPoints(selectedSlots);
  const entries = (picked || []).map(function (item) {
    return {
      accountId: item.accountId,
      phone: item.phone || item.accountId,
      patientId: item.userid,
      patientName: item.username,
      points: points
    };
  });
  const doctor = page.doctor || {};
  (page.channels || []).forEach(function (channel) {
    if (!stillMonitoring(channel)) return;
    const other = channel.doctor || {};
    if (String(other.unique_code || other.id || "") !== String(doctor.unique_code || doctor.id || "")) return;
    (channel.orders || []).forEach(function (order) {
      entries.push({
        accountId: order.accountId,
        phone: orderAccountPhone(order) || order.accountName || order.accountId,
        patientId: order.patientId,
        patientName: order.patientName,
        points: orderWatchPoints(order).length ? orderWatchPoints(order) : (channel.slots || [])
      });
    });
  });
  return sameAccountPeriodConflicts(entries);
}

function personSlotEntries(item, rows) {
  const seen = new Set();
  const lines = [];
  (item.points || []).forEach(function (point) {
    const key = pointIdentity(point);
    if (seen.has(key)) return;
    seen.add(key);
    const row = (rows || []).find(function (candidate) {
      return samePeriodRow(point, candidate);
    });
    lines.push({
      point: point,
      text: row ? watchText(row) : [point.hospitalname, point.deptname, point.workdate, point.periodname].filter(Boolean).join(" ")
    });
  });
  return lines;
}

function watchingCount(channel) {
  return (channel.orders || []).filter(function (item) {
    return !item.locked && !item.blocked;
  }).length;
}

function paintDoctorName(header, channel) {
  const name = header.querySelector(".name");
  if (!name) return;
  name.replaceChildren(document.createTextNode(channel.doctor.doctorname || ""));
  if (channel.orders && channel.orders.length) {
    name.append(el("span", "watch-count", watchingCount(channel) + "位就诊人"));
  }
  if (channel.firstRelease || channel.autoWaitlist) {
    const tags = el("span", "channel-tags");
    if (channel.firstRelease) tags.append(el("span", "first-release-tag", "首次放号"));
    if (channel.autoWaitlist) tags.append(el("span", "first-release-tag", "失败转候补"));
    name.append(tags);
  }
}

function monitorPatientProfile(item) {
  if (item && item.profileComplete != null) {
    return {
      complete: Boolean(item.profileComplete),
      missing: item.missingProfile || []
    };
  }
  const account = (page.accounts || []).find(function (row) {
    return String(row.id) === String(item && item.accountId);
  });
  const person = account && (account.patients || []).find(function (row) {
    return String(row.userid) === String(item && item.patientId);
  });
  if (!person) return { complete: true, missing: [] };
  return {
    complete: Boolean(person.profileComplete),
    missing: person.missingProfile || []
  };
}

function gearIcon() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "2");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  path.setAttribute("d", "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8A1.7 1.7 0 0 0 3.1 14H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9 4.6 1.7 1.7 0 0 0 10 3.1V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8 1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z");
  svg.append(path);
  return svg;
}

function statusLabel(status) {
  if (status === "running") return "监控中";
  if (status === "paused") return "已暂停";
  if (status === "hit") return "监控成功，已停止";
  if (status === "error") return "出错";
  return "已停止";
}

function paintMonitorPause() {
  if (!ui.monitorPause) return;
  ui.monitorPause.classList.toggle("is-paused", Boolean(page.monitorPaused));
  ui.monitorPause.setAttribute("aria-pressed", page.monitorPaused ? "true" : "false");
  ui.monitorPause.textContent = page.monitorPaused ? "开启监控" : "暂停监控";
}

function fillChannel(card, channel) {
  let header = card.querySelector("header");
  if (!header) {
    header = el("header");
    const who = el("div", "who");
    who.append(avatar(channel.doctor.pictureurl, channel.doctor.doctorname));
    const meta = el("div");
    meta.append(el("div", "name", channel.doctor.doctorname));
    who.append(meta);
    const tools = el("div", "channel-tools");
    const settings = el("button", "icon-btn");
    settings.type = "button";
    settings.setAttribute("data-settings", channel.id);
    settings.setAttribute("aria-label", "设置请求间隔");
    settings.append(gearIcon());
    tools.append(settings);
    tools.append(el("span", "status"));
    header.append(who);
    header.append(tools);
    card.append(header);
  }
  const settingsButton = header.querySelector("[data-settings]");
  if (settingsButton) settingsButton.setAttribute("data-settings", channel.id);
  paintDoctorName(header, channel);
  const status = header.querySelector(".status");
  status.className = "status " + channel.status;
  status.textContent = statusLabel(channel.status);
  let error = card.querySelector(".error-text");
  if (channel.lastError) {
    if (!error) {
      error = el("div", "error-text");
      header.insertAdjacentElement("afterend", error);
    }
    error.textContent = channel.lastError;
  } else if (error) {
    error.remove();
  }
  let list = card.querySelector(".watch");
  const rows = channel.status === "hit" ? (channel.hit || []) : (channel.watch || []);
  const ordersHaveSlots = (channel.orders || []).some(function (item) {
    return item.points && item.points.length;
  });
  const sharedRows = ordersHaveSlots ? rows.filter(function (row) {
    return !(channel.orders || []).some(function (item) {
      return (item.points || []).some(function (point) {
        return samePeriodRow(point, row);
      });
    });
  }) : rows;
  if (sharedRows.length) {
    if (!list) {
      list = el("ul", "watch");
      const stop = card.querySelector("[data-stop]");
      if (stop) card.insertBefore(list, stop);
      else card.append(list);
    }
    list.replaceChildren();
    sharedRows.forEach(function (item) {
      list.append(el("li", "", watchText(item)));
    });
  } else if (list) {
    list.remove();
  }
  let orders = card.querySelector(".order-lines");
  if (channel.orders && channel.orders.length) {
    if (!orders) {
      orders = el("ul", "order-lines");
      const stop = card.querySelector("[data-stop]");
      if (stop) card.insertBefore(orders, stop);
      else card.append(orders);
    }
    orders.replaceChildren();
    channel.orders.slice().sort(function (a, b) {
      return (a.locked ? 0 : 1) - (b.locked ? 0 : 1) || (a.blocked ? 1 : 0) - (b.blocked ? 1 : 0);
    }).forEach(function (item) {
      const success = isLockSuccess(item);
      const freezeText = freezeCountdownText(item);
      const stateText = success
        ? ("已锁号" + (item.orderNo ? " " + item.orderNo : "") + (freezeText ? "" : "（有号继续抢）"))
        : (item.blocked ? "已停止监控" : "有号后随机锁号");
      const person = el("li", "order-person");
      const head = el("div", "order-head");
      const main = el("div", "order-main");
      const accountText = orderAccountPhone(item);
      if (accountText) main.append(el("span", "", "账号：" + accountText));
      main.append(el("span", "", "就诊人：" + (item.patientName || "")));
      if (channel.autoWaitlist) {
        const profile = monitorPatientProfile(item);
        if (!profile.complete) {
          const missing = (profile.missing || []).join("、");
          main.append(el("span", "profile-warn", missing ? ("资料待补：" + missing + "，失败后不转候补") : "资料待补，失败后不转候补"));
        }
      }
      main.append(el("span", success ? "success-time" : "", stateText));
      if (freezeText) {
        const freeze = el("span", "freeze-time", freezeText);
        freeze.setAttribute("data-cooldown-until", item.cooldownUntil || "");
        freeze.setAttribute("data-locked-at", item.lockedAt || "");
        main.append(freeze);
      }
      if (success) {
        const lockedText = successSlotText(item);
        if (lockedText) main.append(el("span", "", lockedText));
        main.append(el("span", "", "请求方式：" + requestModeText(item.proxyIp)));
      }
      if (item.blocked && item.blockReason) main.append(el("span", "", item.blockReason));
      head.append(main);
      person.append(head);
      // 已成功也继续展示监控时段，方便续抢；删除仍按就诊人整条处理
      const lines = personSlotEntries(item, rows);
      if (lines.length) {
        const slotList = el("ul", "order-slots");
        lines.forEach(function (entry) {
          const row = el("li", "order-slot");
          const line = el("div", "order-slot-row");
          line.append(el("span", "", entry.text));
          const drop = el("button", "order-drop", "删除");
          drop.type = "button";
          drop.setAttribute("data-drop-order", channel.id);
          drop.setAttribute("data-account-id", item.accountId || "");
          drop.setAttribute("data-patient-id", item.patientId || "");
          drop.setAttribute("data-workdate", entry.point.workdate || "");
          drop.setAttribute("data-periodname", entry.point.periodname || "");
          drop.setAttribute("data-periodcode", entry.point.periodcode != null ? String(entry.point.periodcode) : "");
          drop.setAttribute("data-hospitaluid", entry.point.hospitaluid || "");
          drop.setAttribute("data-hospitalname", entry.point.hospitalname || "");
          drop.setAttribute("data-deptuid", entry.point.deptuid || "");
          drop.setAttribute("data-deptname", entry.point.deptname || "");
          line.append(drop);
          row.append(line);
          slotList.append(row);
        });
        person.append(slotList);
      } else {
        const drop = el("button", "order-drop", "删除");
        drop.type = "button";
        drop.setAttribute("data-drop-order", channel.id);
        drop.setAttribute("data-account-id", item.accountId || "");
        drop.setAttribute("data-patient-id", item.patientId || "");
        head.append(drop);
      }
      orders.append(person);
    });
  } else if (orders) {
    orders.remove();
  }
  const accountConflicts = channelSameAccountConflicts(channel);
  let accountTip = card.querySelector(".same-account-tip");
  if (accountConflicts.length) {
    if (!accountTip) {
      accountTip = el("p", "same-account-tip");
      const stopBtn = card.querySelector("[data-stop]");
      const actionsBox = card.querySelector(".channel-actions");
      if (stopBtn) card.insertBefore(accountTip, stopBtn);
      else if (actionsBox) card.insertBefore(accountTip, actionsBox);
      else card.append(accountTip);
    }
    accountTip.textContent = sameAccountPeriodHint(accountConflicts);
  } else if (accountTip) {
    accountTip.remove();
  }
  let stop = card.querySelector("[data-stop]");
  let actions = card.querySelector(".channel-actions");
  if (channel.status === "running") {
    if (actions) actions.remove();
    if (!stop) {
      stop = el("button", "danger", "停止");
      stop.type = "button";
      stop.setAttribute("data-stop", channel.id);
      card.append(stop);
    }
  } else if (channel.status === "paused") {
    if (stop) stop.remove();
    if (!actions) {
      actions = el("div", "channel-actions");
      const remove = el("button", "danger", "删除");
      remove.type = "button";
      remove.setAttribute("data-delete", channel.id);
      actions.append(remove);
      card.append(actions);
    } else {
      const again = actions.querySelector("[data-start]");
      if (again) again.remove();
      if (!actions.querySelector("[data-delete]")) {
        const remove = el("button", "danger", "删除");
        remove.type = "button";
        remove.setAttribute("data-delete", channel.id);
        actions.append(remove);
      }
    }
  } else {
    if (stop) stop.remove();
    if (!actions) {
      actions = el("div", "channel-actions");
      const again = el("button", "text-btn", "重新开启");
      again.type = "button";
      again.setAttribute("data-start", channel.id);
      const remove = el("button", "danger", "删除");
      remove.type = "button";
      remove.setAttribute("data-delete", channel.id);
      actions.append(again, remove);
      card.append(actions);
    } else if (!actions.querySelector("[data-start]")) {
      const again = el("button", "text-btn", "重新开启");
      again.type = "button";
      again.setAttribute("data-start", channel.id);
      actions.insertBefore(again, actions.firstChild);
    }
  }
}

function stillMonitoring(channel) {
  if (!channel || channel.status === "hit") return false;
  // 锁号成功后仍留在监控中，直到用户手动停止/删除
  return channel.status === "running" || channel.status === "paused" || channel.status === "error" || channel.status === "stopped";
}

function isLockSuccess(order) {
  return Boolean(order && (order.locked || order.orderNo || order.lockedAt || (order.lockedSlot && (order.lockedSlot.workdate || order.lockedSlot.starttime))));
}

function successRows() {
  const rows = [];
  const seen = new Set();
  page.channels.forEach(function (channel) {
    (channel.orders || []).forEach(function (order) {
      // 监控中通道里的锁号成功，也要出现在「已成功」
      if (!isLockSuccess(order)) return;
      const key = [
        channel.doctor && channel.doctor.doctorname || "",
        order.patientName || "",
        order.orderNo || "",
        (order.lockedSlot && order.lockedSlot.workdate) || "",
        (order.lockedSlot && order.lockedSlot.starttime) || ""
      ].join("|");
      seen.add(key);
      rows.push({ channel: channel, order: order, source: "channel" });
    });
  });
  // 持久化成功记录：即使监控通道已删除/被阻断停止，仍保留在「已成功」
  (page.lockRecords || []).forEach(function (record) {
    const key = [
      record.doctorName || "",
      record.patientName || "",
      record.orderNo || "",
      (record.lockedSlot && record.lockedSlot.workdate) || "",
      (record.lockedSlot && record.lockedSlot.starttime) || ""
    ].join("|");
    if (seen.has(key)) return;
    seen.add(key);
    rows.push({
      channel: {
        id: "record:" + (record.id || key),
        doctor: {
          doctorname: record.doctorName || "",
          pictureurl: record.pictureurl || doctorPictureByName(record.doctorName)
        },
        status: "hit",
        orders: []
      },
      order: {
        locked: true,
        lockedAt: record.lockedAt || "",
        accountName: record.accountName || "",
        patientName: record.patientName || "",
        orderNo: record.orderNo || "",
        lockedSlot: record.lockedSlot || null,
        proxyIp: record.proxyIp || "",
        accountId: "",
        patientId: "",
        recordId: record.id || ""
      },
      source: "record"
    });
  });
  rows.sort(function (a, b) {
    return String(b.order.lockedAt || "").localeCompare(String(a.order.lockedAt || ""));
  });
  return rows;
}

function clockLabel(value) {
  const date = new Date(value || "");
  if (!value || Number.isNaN(date.getTime())) return "";
  const pad = function (item) {
    return String(item).padStart(2, "0");
  };
  return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) + " " + pad(date.getHours()) + ":" + pad(date.getMinutes()) + ":" + pad(date.getSeconds());
}

const LOCK_FREEZE_MS = 3 * 60 * 1000;
let freezeTickTimer = null;

function doctorPictureByName(name) {
  const doctorName = String(name || "").trim();
  if (!doctorName) return "";
  const hit = (page.channels || []).find(function (channel) {
    return channel && channel.doctor && String(channel.doctor.doctorname || "").trim() === doctorName && channel.doctor.pictureurl;
  });
  if (hit) return hit.doctor.pictureurl || "";
  const record = (page.lockRecords || []).find(function (item) {
    return item && String(item.doctorName || "").trim() === doctorName && item.pictureurl;
  });
  return (record && record.pictureurl) || "";
}

function freezeLeftMs() {
  return 0;
}

function freezeCountdownText() {
  return "";
}

function paintFreezeCountdowns() {
  document.querySelectorAll(".freeze-time[data-cooldown-until], .freeze-time[data-locked-at]").forEach(function (node) {
    const text = freezeCountdownText({
      cooldownUntil: node.getAttribute("data-cooldown-until") || "",
      lockedAt: node.getAttribute("data-locked-at") || "",
      locked: true
    });
    if (!text) {
      node.remove();
      return;
    }
    node.textContent = text;
  });
}

function ensureFreezeTick() {
  if (freezeTickTimer) return;
  freezeTickTimer = setInterval(paintFreezeCountdowns, 1000);
}

function successSlotText(order) {
  const slot = order.lockedSlot || {};
  const line = [slot.hospitalname, slot.deptname, slot.workdate, slot.periodname, slot.starttime].filter(Boolean).join(" ");
  if (line) return line;
  const point = (order.points || [])[0] || {};
  return [point.hospitalname, point.deptname, point.workdate, point.periodname, point.starttime].filter(Boolean).join(" ");
}

function requestModeText(proxyIp) {
  const ip = String(proxyIp || "").trim();
  return ip ? ("代理 " + ip) : "直连";
}

const copiedSuccessPhones = new Set();

function successCopyKey(channel, order, accountText) {
  return [
    (channel && channel.id) || "",
    (order && (order.recordId || order.orderNo || order.patientId || order.patientName)) || "",
    accountText || ""
  ].join("|");
}

function fillSuccess(card, channel, order) {
  let header = card.querySelector("header");
  if (!header) {
    header = el("header");
    const who = el("div", "who");
    who.append(avatar(channel.doctor.pictureurl, channel.doctor.doctorname));
    const meta = el("div");
    meta.append(el("div", "name"));
    who.append(meta);
    header.append(who);
    header.append(el("span", "status hit", "已锁号"));
    card.append(header);
  } else {
    const who = header.querySelector(".who");
    if (who) {
      const next = avatar(channel.doctor.pictureurl, channel.doctor.doctorname);
      const prev = who.querySelector(".avatar, .avatar-fallback");
      if (prev) prev.replaceWith(next);
      else who.insertBefore(next, who.firstChild);
    }
  }
  header.querySelector(".name").textContent = channel.doctor.doctorname || "";
  let body = card.querySelector(".order-lines");
  if (!body) {
    body = el("ul", "order-lines");
    card.append(body);
  }
  body.replaceChildren();
  const person = el("li", "order-person");
  const head = el("div", "order-head");
  const main = el("div", "order-main");
  const when = clockLabel(order.lockedAt);
  if (when) main.append(el("span", "success-time", "成功时间：" + when));
  const accountText = orderAccountPhone(order);
  if (accountText) {
    const accountLine = el("span", "account-copy-line");
    accountLine.append(el("span", "account-copy-text", "账号：" + accountText));
    const copyKey = successCopyKey(channel, order, accountText);
    const alreadyCopied = copiedSuccessPhones.has(copyKey);
    const copyBtn = el("button", "copy-phone" + (alreadyCopied ? " is-copied" : ""), alreadyCopied ? "复制成功" : "复制");
    copyBtn.type = "button";
    copyBtn.title = "复制账号手机号";
    copyBtn.setAttribute("aria-label", "复制账号手机号 " + accountText);
    copyBtn.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();
      copyText(accountText).then(function (ok) {
        if (ok) {
          copiedSuccessPhones.add(copyKey);
          copyBtn.textContent = "复制成功";
          copyBtn.classList.add("is-copied");
          showToast("已复制账号 " + accountText, "success");
        } else {
          showToast("复制失败，请长按号码手动复制", "error");
        }
      });
    });
    accountLine.append(copyBtn);
    main.append(accountLine);
  }
  main.append(el("span", "", "就诊人：" + (order.patientName || "")));
  if (order.orderNo) main.append(el("span", "success-time", "订单号：" + order.orderNo));
  main.append(el("span", "", "请求方式：" + requestModeText(order.proxyIp)));
  const slotText = successSlotText(order);
  if (slotText) main.append(el("span", "", slotText));
  const monitoring = stillMonitoring(channel);
  if (monitoring) main.append(el("span", "", "对应监控仍在进行，有号会继续抢"));
  const drop = el("button", "order-drop", "删除");
  drop.type = "button";
  drop.setAttribute("data-drop-order", channel.id || "");
  drop.setAttribute("data-account-id", order.accountId || "");
  drop.setAttribute("data-patient-id", order.patientId || "");
  drop.setAttribute("data-patient-name", order.patientName || "");
  if (order.recordId) drop.setAttribute("data-record-id", order.recordId);
  if (order.orderNo) drop.setAttribute("data-order-no", order.orderNo);
  head.append(main, drop);
  person.append(head);
  body.append(person);
  const leftover = card.querySelector(".channel-actions");
  if (leftover) leftover.remove();
}

function paintMonitorTabs() {
  const running = page.channels.filter(stillMonitoring).length;
  const success = successRows().length;
  document.querySelectorAll("[data-monitor-tab]").forEach(function (button) {
    const tab = button.getAttribute("data-monitor-tab");
    button.classList.toggle("active", tab === page.monitorTab);
    button.textContent = tab === "success" ? "已成功 " + success : "监控中 " + running;
  });
}

function renderChannels() {
  paintMonitorTabs();
  if (page.monitorTab === "success") {
    const rows = successRows();
    if (!rows.length) {
      ui.channels.replaceChildren(el("p", "empty", "还没有锁单成功的记录。"));
      return;
    }
    const seen = new Set();
    const placeholder = ui.channels.querySelector(".empty");
    if (placeholder) placeholder.remove();
    rows.forEach(function (row) {
      const key = row.channel.id + ":" + (row.order.patientId || row.order.patientName || "");
      seen.add(key);
      let card = ui.channels.querySelector('[data-success="' + key + '"]');
      if (!card) {
        card = el("article", "channel");
        card.setAttribute("data-success", key);
        ui.channels.append(card);
      }
      fillSuccess(card, row.channel, row.order);
    });
    ui.channels.querySelectorAll("[data-channel], [data-success]").forEach(function (card) {
      const key = card.getAttribute("data-success");
      if (!key || !seen.has(key)) card.remove();
    });
    return;
  }
  const visible = page.channels.filter(stillMonitoring).sort(function (a, b) {
    return (a.status === "running" ? 0 : 1) - (b.status === "running" ? 0 : 1);
  });
  if (!visible.length) {
    ui.channels.replaceChildren(el("p", "empty", "还没有监控中的队列。"));
    return;
  }
  const placeholder = ui.channels.querySelector(".empty");
  if (placeholder) placeholder.remove();
  const seen = new Set();
  visible.forEach(function (channel) {
    seen.add(channel.id);
    let card = ui.channels.querySelector('[data-channel="' + channel.id + '"]');
    if (!card) {
      card = el("article", "channel");
      card.setAttribute("data-channel", channel.id);
      ui.channels.append(card);
    }
    fillChannel(card, channel);
  });
  ui.channels.querySelectorAll("[data-channel], [data-success]").forEach(function (card) {
    const id = card.getAttribute("data-channel");
    if (!id || !seen.has(id)) card.remove();
  });
}

function activeAccount() {
  return page.accounts.find(function (account) {
    return String(account.id) === String(page.activeAccountId);
  }) || null;
}

function accountImage(account) {
  const image = el("img", "face-img");
  image.alt = "";
  const token = getAccessToken();
  image.src = "/api/accounts/" + encodeURIComponent(account.id) + "/avatar" +
    (token ? "?access_token=" + encodeURIComponent(token) : "");
  image.addEventListener("error", function () {
    image.remove();
  });
  return image;
}

function fullPhone(account) {
  if (!account) return "";
  const phone = String(account.phone || "").replace(/\D/g, "");
  if (/^1\d{10}$/.test(phone)) return phone;
  const id = String(account.id || "").replace(/\D/g, "");
  return /^1\d{10}$/.test(id) ? id : "";
}

function orderAccountPhone(order) {
  if (!order) return "";
  const direct = String(order.accountPhone || "").replace(/\D/g, "");
  if (/^1\d{10}$/.test(direct)) return direct;
  const fromName = String(order.accountName || "").replace(/\D/g, "");
  if (/^1\d{10}$/.test(fromName)) return fromName;
  const account = (page.accounts || []).find(function (item) {
    return String(item.id) === String(order.accountId || "");
  });
  if (account) {
    const phone = fullPhone(account);
    if (phone) return phone;
  }
  const fromId = String(order.accountId || "").replace(/\D/g, "");
  if (/^1\d{10}$/.test(fromId)) return fromId;
  return order.accountPhone || order.accountName || "";
}

function paintAccountButton() {
  if (!ui.accountEntry) return;
  const list = Array.isArray(page.accounts) ? page.accounts : [];
  const count = list.length;
  const expiredCount = list.filter(function (item) {
    return Boolean(item && item.scanExpired);
  }).length;
  ui.accountEntry.classList.remove("expired", "empty");
  ui.scanHint.classList.add("hidden");
  ui.accountEntry.textContent = String(count);
  if (!count) {
    ui.accountEntry.classList.add("empty");
    ui.accountEntry.title = "暂无登录账号，点击添加";
    ui.accountEntry.setAttribute("aria-label", "暂无登录账号，点击添加");
    return;
  }
  const label = expiredCount
    ? "已登录 " + count + " 个账号（" + expiredCount + " 个已过期）"
    : "已登录 " + count + " 个账号，点击管理";
  ui.accountEntry.title = label;
  ui.accountEntry.setAttribute("aria-label", label);
  ui.accountEntry.classList.toggle("expired", expiredCount > 0);
  ui.scanHint.classList.toggle("hidden", expiredCount === 0);
}

function renderAccountDialog(current) {
  ui.accountCurrent.replaceChildren();
  ui.accountList.replaceChildren();
  if (ui.viewOrders) ui.viewOrders.disabled = !current;
  if (ui.viewUnpaidOrders) ui.viewUnpaidOrders.disabled = !page.accounts.length;
  if (ui.viewPatients) ui.viewPatients.disabled = !current;
  if (!current) return;
  const phoneText = fullPhone(current);
  ui.accountCurrent.append(el("p", "name", phoneText || "未绑定手机号"));
  if (current.scanExpired) {
    ui.accountCurrent.append(el("p", "scan-hint-text", current.scanMessage || "登录已过期，请重新登录"));
  }
  ui.loginAccount.textContent = current.scanExpired ? "重新登录" : "添加账号";
  if (page.accounts.length < 2) return;
  page.accounts.forEach(function (account) {
    const phone = fullPhone(account);
    const button = el("button", "account-chip" + (String(account.id) === String(current.id) ? " checked" : "") + (account.scanExpired ? " expired" : ""));
    button.type = "button";
    button.title = phone || "账号";
    button.textContent = phone || "账号";
    button.addEventListener("click", function () {
      if (String(account.id) === String(page.activeAccountId)) return;
      const nextId = String(account.id);
      page.activeAccountId = nextId;
      page.pickedPatients = new Set();
        renderAccountSwitch();
      api("/api/accounts/active", { id: nextId }).then(function (data) {
        page.accounts = data.accounts || page.accounts;
        if (data.activeId) page.activeAccountId = data.activeId;
        renderAccountSwitch();
        return refreshPatientList();
      }).catch(function (error) {
        alert(error.message);
        renderAccountSwitch();
      });
    });
    ui.accountList.append(button);
  });
}

function renderOnlineResults() {
  ui.onlineResults.replaceChildren();
  ui.onlineToggle.disabled = page.checkingOnline || !page.accounts.length;
  ui.onlineToggle.textContent = page.checkingOnline ? "验证中" : "验证在线";
  page.accounts.forEach(function (account) {
    const record = page.onlineState[account.id];
    if (!record) return;
    const row = el("div", "online-row");
    row.append(el("span", "who", fullPhone(account) || "账号"));
    row.append(el("span", record.state, record.text));
    ui.onlineResults.append(row);
  });
}

async function checkAccountOnline() {
  if (page.checkingOnline || !page.accounts.length) return;
  page.checkingOnline = true;
  page.accounts.forEach(function (account) {
    page.onlineState[account.id] = { state: "checking", text: "验证中", nickname: account.nickname || "" };
  });
  renderOnlineResults();
  try {
    const data = await api("/api/accounts/online", {});
    page.accounts = data.accounts || page.accounts;
    if (data.activeId) page.activeAccountId = data.activeId;
    const current = activeAccount();
    page.patients = current ? (current.patients || []) : [];
    (data.results || []).forEach(function (item) {
      page.onlineState[item.id] = { state: item.state, text: item.message, nickname: item.nickname || "" };
    });
    renderAccountSwitch();
  } catch (error) {
    page.accounts.forEach(function (account) {
      const record = page.onlineState[account.id];
      if (record && record.state === "checking") {
        page.onlineState[account.id] = { state: "failed", text: error.message || "验证失败", nickname: account.nickname || "" };
      }
    });
    renderAccountSwitch();
  } finally {
    page.checkingOnline = false;
    renderOnlineResults();
  }
}

function renderAccountSwitch() {
  const current = activeAccount();
  page.patients = current ? (current.patients || []) : [];
  paintAccountButton(current);
  renderAccountDialog(current);
  renderOnlineResults();
  renderOrderBox();
}

async function loadAccounts() {
  const data = await api("/api/accounts");
  page.accounts = data.accounts || [];
  page.activeAccountId = data.activeId || (page.accounts[0] && page.accounts[0].id) || "";
  renderAccountSwitch();
}

ui.onlineToggle.addEventListener("click", function () {
  checkAccountOnline();
});

if (ui.accountEntry) {
  ui.accountEntry.addEventListener("click", function () {
  if (!activeAccount()) {
    openLogin();
    return;
  }
  ui.accountMask.classList.remove("hidden");
});
}

ui.scanHint.addEventListener("click", function () {
  if (!activeAccount()) {
    openLogin();
    return;
  }
  ui.accountMask.classList.remove("hidden");
});

ui.accountClose.addEventListener("click", function () {
  ui.accountMask.classList.add("hidden");
});

function periodPoints(slots) {
  return slots.map(function (slot) {
    return {
      any: true,
      workdate: slot.workdate,
      weekinfo: slot.weekinfo || "",
      periodcode: slot.periodcode,
      periodname: slot.periodname || "",
      hospitaluid: slot.hospitaluid || "",
      hospitalname: slot.hospitalname || "",
      deptuid: slot.deptuid || "",
      deptname: slot.deptname || "",
      workuid: slot.workuid || slot.workUid || "",
      workUid: slot.workUid || slot.workuid || "",
      scheduleWorkId: slot.scheduleWorkId || "",
      orderprice: slot.orderprice,
      noplace: slot.noplace || "",
      doctoruid: slot.doctoruid || "",
      accesstype: slot.accesstype,
      orderparam: slot.orderparam || "",
      supplemented: Boolean(slot.supplemented)
    };
  });
}

function refreshIcon() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const arc = document.createElementNS("http://www.w3.org/2000/svg", "path");
  arc.setAttribute("d", "M20 12a8 8 0 1 1-2.3-5.7");
  arc.setAttribute("fill", "none");
  arc.setAttribute("stroke", "currentColor");
  arc.setAttribute("stroke-width", "2");
  arc.setAttribute("stroke-linecap", "round");
  const arrow = document.createElementNS("http://www.w3.org/2000/svg", "path");
  arrow.setAttribute("d", "M20 4v6h-6");
  arrow.setAttribute("fill", "none");
  arrow.setAttribute("stroke", "currentColor");
  arrow.setAttribute("stroke-width", "2");
  arrow.setAttribute("stroke-linecap", "round");
  arrow.setAttribute("stroke-linejoin", "round");
  svg.append(arc, arrow);
  return svg;
}

async function refreshPatientList() {
  const account = activeAccount();
  if (!account || page.refreshingPatients) return;
  page.refreshingPatients = true;
  renderOrderBox();
  try {
    const data = await api("/api/accounts/patients", { id: account.id });
    page.accounts = data.accounts || page.accounts;
    const current = activeAccount();
    page.patients = current ? (current.patients || []) : [];
    const valid = new Set(allAccountPatients().map(function (item) {
      return item.key;
    }));
    Array.from(page.pickedPatients).forEach(function (key) {
      if (!valid.has(key)) page.pickedPatients.delete(key);
    });
  } catch (error) {
    alert(error.message);
  } finally {
    page.refreshingPatients = false;
    renderOrderBox();
  }
}

function patientPickKey(accountId, patientId) {
  return String(accountId || "") + "\u0001" + String(patientId || "");
}

function allAccountPatients() {
  const rows = [];
  (page.accounts || []).forEach(function (account) {
    const phone = fullPhone(account) || account.phone || account.id || "";
    (account.patients || []).forEach(function (person) {
      if (!person || person.userid == null || person.userid === "") return;
      rows.push({
        key: patientPickKey(account.id, person.userid),
        accountId: String(account.id),
        phone: phone,
        userid: person.userid,
        username: person.username || "就诊人",
        userelation: person.userelation || "",
        mine: Boolean(person.mine)
      });
    });
  });
  return rows;
}

function selectedPatientRows() {
  const map = new Map(allAccountPatients().map(function (item) {
    return [item.key, item];
  }));
  return Array.from(page.pickedPatients).map(function (key) {
    return map.get(key);
  }).filter(Boolean);
}

function renderOrderBox() {
  const box = ui.orderBox;
  const pool = allAccountPatients();
  if (!(page.accounts || []).length) {
    box.classList.add("hidden");
    box.replaceChildren();
    return;
  }
  box.classList.remove("hidden");
  box.replaceChildren();

  const bar = el("div", "patient-picker-bar");
  bar.append(el("h3", "", "就诊人（" + page.pickedPatients.size + "）"));
  const searchWrap = el("div", "patient-search");
  const input = el("input", "patient-search-input");
  input.type = "search";
  input.placeholder = "搜姓名";
  input.value = page.patientQuery || "";
  input.autocomplete = "off";
  let suggest = document.getElementById("patient-suggest-layer");
  if (!suggest) {
    suggest = el("div", "patient-suggest hidden");
    suggest.id = "patient-suggest-layer";
    document.body.append(suggest);
  }
  function placeSuggest() {
    const rect = input.getBoundingClientRect();
    const width = Math.min(260, Math.max(200, rect.width + 80), window.innerWidth - 16);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const preferUp = spaceBelow < 160 || spaceBelow < spaceAbove;
    const maxHeight = Math.max(120, Math.min(320, preferUp ? spaceAbove : spaceBelow));
    let left = rect.left;
    if (left + width > window.innerWidth - 8) left = Math.max(8, window.innerWidth - width - 8);
    suggest.style.width = width + "px";
    suggest.style.maxHeight = maxHeight + "px";
    suggest.style.left = left + "px";
    if (preferUp) {
      suggest.style.top = "auto";
      suggest.style.bottom = (window.innerHeight - rect.top + 6) + "px";
    } else {
      suggest.style.bottom = "auto";
      suggest.style.top = (rect.bottom + 6) + "px";
    }
  }
  function hideSuggest() {
    suggest.classList.add("hidden");
  }
  function paintSuggest() {
    const q = String(page.patientQuery || "").trim().toLowerCase();
    suggest.replaceChildren();
    if (!q) {
      hideSuggest();
    return;
  }
    const matched = pool.filter(function (item) {
      return String(item.username || "").toLowerCase().indexOf(q) >= 0;
    }).slice(0, 30);
    if (!matched.length) {
      suggest.append(el("p", "empty", "无匹配"));
      placeSuggest();
      suggest.classList.remove("hidden");
      return;
    }
    matched.forEach(function (item) {
      const row = el("button", "patient-suggest-item" + (page.pickedPatients.has(item.key) ? " checked" : ""));
      row.type = "button";
      row.append(el("span", "who", item.username + (item.mine ? " · 我的" : "")));
      row.append(el("span", "meta", item.phone + (item.userelation ? " · " + item.userelation : "")));
      row.addEventListener("mousedown", function (event) {
        event.preventDefault();
      });
      row.addEventListener("click", function () {
        if (page.pickedPatients.has(item.key)) page.pickedPatients.delete(item.key);
        else page.pickedPatients.add(item.key);
        page.patientQuery = "";
        hideSuggest();
        renderOrderBox();
        const next = ui.orderBox.querySelector(".patient-search-input");
        if (next) next.focus();
      });
      suggest.append(row);
    });
    placeSuggest();
    suggest.classList.remove("hidden");
  }
  input.addEventListener("input", function () {
    page.patientQuery = input.value || "";
    paintSuggest();
  });
  input.addEventListener("focus", paintSuggest);
  input.addEventListener("blur", function () {
    setTimeout(hideSuggest, 150);
  });
  if (!window.__patientSuggestResizeBound) {
    window.__patientSuggestResizeBound = true;
    window.addEventListener("resize", function () {
      const layer = document.getElementById("patient-suggest-layer");
      if (!layer || layer.classList.contains("hidden")) return;
      const active = ui.orderBox && ui.orderBox.querySelector(".patient-search-input");
      if (!active) return;
      const rect = active.getBoundingClientRect();
      const width = Math.min(260, Math.max(200, rect.width + 80), window.innerWidth - 16);
      const spaceBelow = window.innerHeight - rect.bottom - 12;
      const spaceAbove = rect.top - 12;
      const preferUp = spaceBelow < 160 || spaceBelow < spaceAbove;
      const maxHeight = Math.max(120, Math.min(320, preferUp ? spaceAbove : spaceBelow));
      let left = rect.left;
      if (left + width > window.innerWidth - 8) left = Math.max(8, window.innerWidth - width - 8);
      layer.style.width = width + "px";
      layer.style.maxHeight = maxHeight + "px";
      layer.style.left = left + "px";
      if (preferUp) {
        layer.style.top = "auto";
        layer.style.bottom = (window.innerHeight - rect.top + 6) + "px";
      } else {
        layer.style.bottom = "auto";
        layer.style.top = (rect.bottom + 6) + "px";
      }
    });
  }
  searchWrap.append(input);
  bar.append(searchWrap);
  box.append(bar);

  const selected = selectedPatientRows();
  if (!selected.length) {
    box.append(el("p", "empty tiny", pool.length ? "输入姓名选择就诊人" : "暂无就诊人，请到账号信息中添加"));
    return;
  }
  const pickedSlots = allCells().filter(function (slot) {
    return page.selected.has(slotIdentity(slot));
  });
  const pickerConflicts = selectedSameAccountConflicts(pickedSlots);
  if (pickerConflicts.length) {
    box.append(el("p", "same-account-tip", sameAccountPeriodHint(pickerConflicts)));
  } else {
    const sameAccountPicked = new Map();
    selected.forEach(function (item) {
      const accountId = String(item.accountId || "");
      if (!accountId) return;
      if (!sameAccountPicked.has(accountId)) sameAccountPicked.set(accountId, []);
      sameAccountPicked.get(accountId).push(item);
    });
    const pending = [];
    sameAccountPicked.forEach(function (people, accountId) {
      if (people.length < 2) return;
      pending.push("账号 " + (people[0].phone || accountId) + " 已选多名就诊人：" + people.map(function (item) {
        return item.username;
      }).join("、") + "。开始监控后他们会监听同一批时段，同一账号会串行下单。");
    });
    if (pending.length) box.append(el("p", "same-account-tip", pending.join("\n")));
  }
  const people = el("div", "patient-list compact");
  selected.forEach(function (item) {
    const card = el("div", "patient-item checked compact");
    const main = el("div", "patient-card static");
    const whoLine = el("div", "who-line");
    whoLine.append(el("span", "who", item.username));
    if (item.userelation) whoLine.append(el("span", "tag", item.userelation));
    if (item.mine) whoLine.append(el("span", "tag mine", "我的"));
    const metaLine = el("div", "meta-line");
    metaLine.append(el("span", "phone", item.phone || ""));
    main.append(whoLine, metaLine);
    const del = el("button", "patient-del");
    del.type = "button";
    del.title = "取消选择";
    del.setAttribute("aria-label", "取消选择");
    del.append(patientDeleteIcon());
    del.addEventListener("click", function () {
      page.pickedPatients.delete(item.key);
      renderOrderBox();
    });
    card.append(main, del);
    people.append(card);
  });
  box.append(people);
}

function patientDeleteIcon() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", "M6 6l12 12M18 6L6 18");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "2");
  path.setAttribute("stroke-linecap", "round");
  svg.append(path);
  return svg;
}

async function setPatientMineFlag(person, account, mine, control) {
  if (!account || !person || !person.userid || page.patientBusy) return;
  page.patientBusy = true;
  if (control) control.classList.add("is-busy");
  try {
    const result = await api("/api/accounts/patients/tag", {
      id: account.id,
      userid: person.userid,
      mine: Boolean(mine)
    });
    page.accounts = result.accounts || page.accounts;
    if (result.activeId) page.activeAccountId = result.activeId;
    const current = activeAccount();
    page.patients = current ? (current.patients || []) : [];
    renderAccountSwitch();
    renderAccountPatientsDialog();
    renderOrderBox();
  } catch (error) {
    alert(error.message || "标记失败");
    renderAccountPatientsDialog();
  } finally {
    page.patientBusy = false;
    if (control) control.classList.remove("is-busy");
  }
}

async function removeAccountPatient(person, accountOverride) {
  const account = accountOverride || activeAccount();
  if (!account || !person || !person.userid) return;
  if (page.patientBusy) return;
  const name = person.username || "该就诊人";
  if (!window.confirm("每月删除次数有限，确定删除就诊人「" + name + "」？")) return;
  page.patientBusy = true;
  try {
    const result = await api("/api/accounts/patients/remove", {
      id: account.id,
      userid: person.userid
    });
    page.accounts = result.accounts || page.accounts;
    if (result.activeId) page.activeAccountId = result.activeId;
    const current = activeAccount();
    page.patients = current ? (current.patients || []) : [];
    page.pickedPatients.delete(patientPickKey(account.id, person.userid));
    renderAccountSwitch();
    renderAccountPatientsDialog();
    if (result.hasRelation) {
      if (window.confirm("该就诊人有对应电子就诊卡，是否一并删除？")) {
        try {
          await api("/api/accounts/patients/remove-card", {
            id: account.id,
            userid: person.userid
          });
        } catch (error) {
          alert(error.message || "电子就诊卡删除失败");
        }
      }
    }
    alert(result.message || "删除成功");
  } catch (error) {
    alert(error.message || "删除失败");
  } finally {
    page.patientBusy = false;
  }
}

function renderAccountPatientsDialog() {
  if (!ui.patientsList) return;
  const account = activeAccount();
  if (!account) {
    ui.patientsList.replaceChildren(el("p", "empty", "请先选择账号"));
    return;
  }
  if (ui.patientsAccount) {
    const count = (account.patients || []).length;
    ui.patientsAccount.textContent = (fullPhone(account) || "账号") + "（" + count + "人）";
  }
  const people = account.patients || [];
  if (!people.length) {
    ui.patientsList.replaceChildren(el("p", "empty", "这个账号还没有就诊人"));
    return;
  }
  ui.patientsList.replaceChildren();
  people.forEach(function (person) {
    const row = el("div", "account-patient-row");
    const top = el("div", "account-patient-top");
    const main = el("div", "account-patient-main");
    const head = el("div", "who-line");
    head.append(el("span", "who", person.username || "就诊人"));
    if (person.userelation) head.append(el("span", "tag", person.userelation));
    if (person.hasRelation) head.append(el("span", "tag soft", "电子卡"));
    if (person.mine) head.append(el("span", "tag mine", "我的"));
    if (person.profileComplete) head.append(el("span", "tag soft", "资料完整"));
    else head.append(el("span", "tag warn", "资料待补"));
    main.append(head);
    const idText = person.idcardMasked || person.idcard || "";
    if (idText) main.append(el("span", "meta", "身份证：" + idText));
    const phoneText = person.phoneMasked || person.phone || "";
    if (phoneText) main.append(el("span", "meta", "手机：" + phoneText));
    const profile = [person.usersexname, person.birthdate].filter(Boolean).join(" · ");
    if (profile) main.append(el("span", "meta", "资料：" + profile));
    if (person.address) main.append(el("span", "meta", "地址：" + person.address));
    if (person.canDeleteCount != null && !Number.isNaN(Number(person.canDeleteCount))) {
      main.append(el("span", "meta", "本月还可删：" + person.canDeleteCount + " 次"));
    }
    if (person.userid) main.append(el("span", "meta dim", "ID：" + String(person.userid).slice(0, 8) + "…"));
    const actions = el("div", "account-patient-actions");
    if (!person.profileComplete) {
      const fill = el("button", "patient-fill", "补录");
      fill.type = "button";
      fill.addEventListener("click", function () {
        openProfileDialog(person, account);
      });
      actions.append(fill);
    }
    const del = el("button", "order-drop", "删除");
    del.type = "button";
    del.addEventListener("click", function () {
      removeAccountPatient(person, account);
    });
    actions.append(del);
    top.append(main, actions);
    const foot = el("div", "account-patient-foot");
    const mineCheck = paintUiCheck({
      checked: Boolean(person.mine),
      label: "我的",
      onChange: function (checked, input, wrap) {
        setPatientMineFlag(person, account, checked, wrap);
      }
    });
    foot.append(mineCheck);
    row.append(top, foot);
    ui.patientsList.append(row);
  });
}

function paintWaitlistLookup(lookup) {
  if (!ui.waitlistVip) return;
  if (!lookup) {
    ui.waitlistVip.textContent = "尚未查询";
    return;
  }
  if (!lookup.found) {
    ui.waitlistVip.textContent = lookup.message || "当前登录账号中没有这个手机号";
    return;
  }
  ui.waitlistVip.textContent = lookup.isHealthVip
    ? (lookup.vipLabel + "，当前可候补 " + lookup.remaining + " 人")
    : (lookup.vipLabel + "，还不能候补");
}

async function loadWaitlistConfig() {
  const data = await api("/api/waitlist/config");
  page.waitlistConfig = data;
  if (ui.waitlistPhone) ui.waitlistPhone.value = data.phone || "";
  if (ui.waitlistOnlyNotMine) ui.waitlistOnlyNotMine.checked = data.onlyNotMine !== false;
  if (ui.waitlistOnlyFirst) ui.waitlistOnlyFirst.checked = data.onlyFirstRelease !== false;
  paintWaitlistLookup(data.lookup);
  return data;
}

function openWaitlistDialog() {
  if (ui.waitlistMask) ui.waitlistMask.classList.remove("hidden");
  if (ui.waitlistMessage) ui.waitlistMessage.textContent = "";
  loadWaitlistConfig().catch(function (error) {
    if (ui.waitlistMessage) ui.waitlistMessage.textContent = error.message;
  });
}

function syncAutoWaitlistOption() {
  const on = Boolean(ui.firstRelease && ui.firstRelease.checked);
  if (ui.autoWaitlistRow) ui.autoWaitlistRow.classList.toggle("hidden", !on);
  if (!on && ui.autoWaitlist) ui.autoWaitlist.checked = false;
}

function openProfileDialog(person, account) {
  page.profileTarget = { person: person, account: account };
  if (ui.profileSmart) ui.profileSmart.value = "";
  if (ui.profileName) ui.profileName.value = person.username || "";
  if (ui.profileIdcard) ui.profileIdcard.value = "";
  if (ui.profilePhone) ui.profilePhone.value = "";
  if (ui.profileMessage) ui.profileMessage.textContent = "";
  if (ui.profileMask) ui.profileMask.classList.remove("hidden");
}

function applyProfileIdentityParse(text) {
  const parsed = parseIdentityText(text);
  if (!parsed) {
    if (ui.profileMessage) ui.profileMessage.textContent = "未识别到姓名/身份证/手机号";
    return false;
  }
  if (parsed.name && ui.profileName) ui.profileName.value = parsed.name;
  if (parsed.idcard && ui.profileIdcard) ui.profileIdcard.value = parsed.idcard;
  if (parsed.phone && ui.profilePhone) ui.profilePhone.value = parsed.phone;
  const parts = [];
  if (parsed.name) parts.push("姓名");
  if (parsed.idcard) parts.push("身份证");
  if (parsed.phone) parts.push("手机号");
  if (ui.profileMessage) ui.profileMessage.textContent = "已识别并回填：" + parts.join("、");
  return true;
}

function waitlistPreviewText(preview) {
  const lines = [];
  if (preview.lookup && preview.lookup.found) {
    lines.push(preview.lookup.isHealthVip
      ? ("健康会员账号可候补 " + preview.remaining + " 人")
      : "健康会员账号当前不能候补");
  } else {
    lines.push((preview.lookup && preview.lookup.message) || "请先配置健康会员账号");
  }
  (preview.complete || []).forEach(function (item) {
    lines.push(item.username + "：资料完整，没问题");
  });
  (preview.incomplete || []).forEach(function (item) {
    lines.push(item.username + "：资料不完整（" + (item.missing || []).join("、") + "），失败后不转候补");
  });
  return lines.join("\n");
}

function openAccountPatients() {
  const account = activeAccount();
  if (!account) {
    openLogin();
    return;
  }
  ui.accountMask.classList.add("hidden");
  if (ui.patientsMask) ui.patientsMask.classList.remove("hidden");
  renderAccountPatientsDialog();
  refreshPatientList().then(function () {
    renderAccountPatientsDialog();
  });
}

function backToAccountFromPatients() {
  if (ui.patientsMask) ui.patientsMask.classList.add("hidden");
  if (!activeAccount()) {
    openLogin();
    return;
  }
  ui.accountMask.classList.remove("hidden");
}

function applyProxyInfo(data) {
  const ready = Boolean(data && (data.ready || (data.tradeNo && data.apiKeySet)));
  const enabled = data && Object.prototype.hasOwnProperty.call(data, "enabled")
    ? Boolean(data.enabled)
    : ready;
  const configured = Boolean(data && data.configured != null ? data.configured : (enabled && ready));
  page.proxy = {
    enabled: enabled,
    ready: ready,
    configured: configured,
    boostEnabled: Boolean(data && data.boostEnabled && configured),
    boost: (data && data.boost) || null,
    tradeNo: (data && data.tradeNo) || "",
    apiKeySet: Boolean(data && data.apiKeySet),
    apiKeyMasked: (data && data.apiKeyMasked) || "",
    balance: data && data.balance != null && data.balance !== "" ? Number(data.balance) : null,
    balanceError: (data && data.balanceError) || ""
  };
  if (page.proxy.balance != null && !Number.isFinite(page.proxy.balance)) page.proxy.balance = null;
  if (ui.proxyEnabled) ui.proxyEnabled.checked = page.proxy.enabled;
  paintProxyEntry();
  paintProxySummary();
  paintBoostEntry();
  ensureBoostPoll();
}

function formatBoostTip(boost) {
  const ready = boost && boost.ready != null ? boost.ready : 0;
  const target = boost && boost.target != null ? boost.target : 0;
  const warmed = boost && boost.warmed != null ? boost.warmed : 0;
  const lines = ["放号加速中：可用 " + ready + " / 目标 " + target + "，已预热 " + warmed];
  if (boost && boost.lastError) lines.push("异常：" + boost.lastError);
  const items = Array.isArray(boost && boost.items) ? boost.items.slice() : [];
  items.sort(function (a, b) {
    return (b.leftMs || 0) - (a.leftMs || 0);
  });
  // 每个 IP 一行；最多展示 6 个，超出省略
  const list = items.slice(0, 6);
  if (!list.length) {
    lines.push("暂无可用IP");
  } else {
    list.forEach(function (item) {
      const left = item.leftMs != null ? Math.max(0, Math.ceil(Number(item.leftMs) / 1000)) : 0;
      lines.push((item.display || "-") + "  剩" + left + "s" + (item.warmed ? "" : " 未预热"));
    });
    if (items.length > list.length) {
      lines.push("…其余 " + (items.length - list.length) + " 个");
    }
  }
  return lines.join("\n");
}

function paintBoostEntry() {
  if (!ui.boostEntry) return;
  const canUse = Boolean(page.proxy && page.proxy.configured);
  const on = Boolean(page.proxy && page.proxy.boostEnabled && canUse);
  ui.boostEntry.disabled = !canUse;
  ui.boostEntry.classList.toggle("is-on", on);
  ui.boostEntry.setAttribute("aria-pressed", on ? "true" : "false");
  ui.boostEntry.removeAttribute("title");
  if (!canUse) {
    ui.boostEntry.textContent = "加速";
    ui.boostEntry.dataset.tip = "需先开启代理IP";
    return;
  }
  if (!on) {
    ui.boostEntry.textContent = "加速";
    ui.boostEntry.dataset.tip = "开启后预热代理池，放号时更快下单";
    return;
  }
  const boost = page.proxy.boost || {};
  const ready = boost.ready != null ? boost.ready : 0;
  const target = boost.target != null ? boost.target : 0;
  ui.boostEntry.textContent = "加速 " + ready + "/" + target;
  ui.boostEntry.dataset.tip = formatBoostTip(boost);
}

function bindBoostTip() {
  if (!ui.boostEntry || ui.boostEntry.dataset.tipBound) return;
  ui.boostEntry.dataset.tipBound = "1";
  let tipNode = null;
  function hideTip() {
    if (tipNode) {
      tipNode.remove();
      tipNode = null;
    }
  }
  function showTip() {
    const text = ui.boostEntry.dataset.tip || "";
    if (!text) return;
    hideTip();
    tipNode = el("div", "boost-tip");
    tipNode.textContent = text;
    document.body.append(tipNode);
    const rect = ui.boostEntry.getBoundingClientRect();
    const tipRect = tipNode.getBoundingClientRect();
    let left = rect.left;
    let top = rect.bottom + 6;
    if (left + tipRect.width > window.innerWidth - 8) {
      left = Math.max(8, window.innerWidth - tipRect.width - 8);
    }
    if (top + tipRect.height > window.innerHeight - 8) {
      top = Math.max(8, rect.top - tipRect.height - 6);
    }
    tipNode.style.left = left + "px";
    tipNode.style.top = top + "px";
  }
  ui.boostEntry.addEventListener("mouseenter", showTip);
  ui.boostEntry.addEventListener("focus", showTip);
  ui.boostEntry.addEventListener("mouseleave", hideTip);
  ui.boostEntry.addEventListener("blur", hideTip);
  ui.boostEntry.addEventListener("click", hideTip);
}

function ensureBoostPoll() {
  const need = Boolean(page.proxy && page.proxy.boostEnabled && page.proxy.configured);
  if (!need) {
    if (boostPollTimer) {
      clearInterval(boostPollTimer);
      boostPollTimer = null;
    }
    return;
  }
  if (boostPollTimer) return;
  boostPollTimer = setInterval(function () {
    refreshBoostStatus().catch(function () {});
  }, 3000);
}

async function refreshBoostStatus() {
  const data = await api("/api/proxy/boost");
  applyProxyInfo(Object.assign({}, page.proxy, data));
  return data;
}

async function toggleBoostMode() {
  if (!(page.proxy && page.proxy.configured)) {
    showToast("请先开启并配置代理IP", "warn");
    return;
  }
  const next = !(page.proxy && page.proxy.boostEnabled);
  try {
    const data = await api("/api/proxy/boost", { enabled: next });
    applyProxyInfo(data);
    showToast(next ? "放号加速已开启，正在预热代理池" : "放号加速已关闭", "ok");
  } catch (error) {
    showToast(error.message || "切换失败", "warn");
  }
}

function formatProxyBalance(balance) {
  const n = Number(balance);
  if (!Number.isFinite(n)) return "";
  if (n >= 10000) {
    const text = (n / 10000).toFixed(n % 10000 === 0 ? 0 : 1);
    return text.replace(/\.0$/, "") + "万";
  }
  return String(Math.round(n));
}

function paintProxyEntry() {
  if (!ui.proxyEntry) return;
  const active = Boolean(page.proxy && page.proxy.configured);
  const ready = Boolean(page.proxy && page.proxy.ready);
  ui.proxyEntry.classList.toggle("is-on", active);
  ui.proxyEntry.classList.toggle("is-off", ready && !active);
  if (!ready) {
    ui.proxyEntry.textContent = "代理";
    ui.proxyEntry.title = "代理IP未配置";
    return;
  }
  if (!active) {
    ui.proxyEntry.textContent = "代理·关";
    ui.proxyEntry.title = "代理已关闭，下单直连";
    return;
  }
  if (page.proxy.balance != null) {
    const bal = formatProxyBalance(page.proxy.balance);
    ui.proxyEntry.textContent = "代理·余" + bal;
    ui.proxyEntry.title = "代理已开启，IP余量 " + page.proxy.balance;
  } else {
    ui.proxyEntry.textContent = "代理·开";
    ui.proxyEntry.title = "代理已开启";
  }
}

function paintProxySummary() {
  if (!ui.proxySummary) return;
  ui.proxySummary.replaceChildren();
  if (!(page.proxy && page.proxy.ready)) {
    ui.proxySummary.classList.add("hidden");
    return;
  }
  ui.proxySummary.classList.remove("hidden");
  ui.proxySummary.append(el("div", "line", "状态：" + (page.proxy.enabled ? "已开启" : "已关闭（下单直连）")));
  ui.proxySummary.append(el("div", "line", "业务编号：" + (page.proxy.tradeNo || "-")));
  ui.proxySummary.append(el("div", "line", "API Key：" + (page.proxy.apiKeyMasked || "已保存")));
  if (page.proxy.balance != null) {
    ui.proxySummary.append(el("div", "line balance", "IP余量：" + page.proxy.balance));
  } else if (page.proxy.balanceError) {
    ui.proxySummary.append(el("div", "line warn", "余量：" + page.proxy.balanceError));
  } else {
    ui.proxySummary.append(el("div", "line", "IP余量：查询中…"));
  }
}

async function refreshProxyBalance() {
  if (!(page.proxy && page.proxy.ready)) return null;
  try {
    const data = await api("/api/proxy/balance");
    applyProxyInfo(Object.assign({}, page.proxy, {
      ready: true,
      enabled: page.proxy.enabled,
      configured: page.proxy.enabled,
      balance: data.balance,
      balanceError: "",
      tradeNo: data.tradeNo || page.proxy.tradeNo,
      apiKeyMasked: data.apiKeyMasked || page.proxy.apiKeyMasked,
      apiKeySet: true
    }));
    return data;
  } catch (error) {
    page.proxy.balanceError = error.message || "余额查询失败";
    paintProxyEntry();
    paintProxySummary();
    throw error;
  }
}

function paintProxyTestResult(result, testingText) {
  if (!ui.proxyTestResult) return;
  ui.proxyTestResult.replaceChildren();
  ui.proxyTestResult.classList.remove("ok", "fail", "hidden");
  if (testingText) {
    ui.proxyTestResult.append(el("p", "line title", testingText));
    return;
  }
  if (!result) {
    ui.proxyTestResult.classList.add("hidden");
    return;
  }
  ui.proxyTestResult.classList.add(result.ok ? "ok" : "fail");
  ui.proxyTestResult.append(el("p", "line title", (result.ok ? "✓ " : "✗ ") + (result.message || (result.ok ? "代理可用" : "代理不可用"))));
  if (result.publicIp || result.whitelistStatus) {
    const wlLine = [
      result.publicIp ? ("本机公网IP：" + result.publicIp) : "",
      result.whitelistStatus || ""
    ].filter(Boolean).join(" · ");
    ui.proxyTestResult.append(el("p", "line", wlLine));
  }
  if (result.proxyIp) {
    ui.proxyTestResult.append(el("p", "line", "测试节点：" + result.proxyIp + (result.latencyMs ? ("（" + result.latencyMs + "ms）") : "")));
  }
}

function openProxyDialog() {
  if (!ui.proxyMask) return;
  if (ui.proxyEnabled) ui.proxyEnabled.checked = Boolean(page.proxy && page.proxy.enabled);
  if (ui.proxyTradeNo) ui.proxyTradeNo.value = (page.proxy && page.proxy.tradeNo) || "";
  if (ui.proxyApiKey) {
    ui.proxyApiKey.value = (page.proxy && page.proxy.apiKeyMasked) || "";
    ui.proxyApiKey.dataset.masked = (page.proxy && page.proxy.apiKeyMasked) || "";
    ui.proxyApiKey.placeholder = page.proxy && page.proxy.apiKeySet ? "已保存，修改请直接覆盖" : "API Key";
  }
  paintProxySummary();
  paintProxyTestResult(page.proxy && page.proxy.lastTest);
  if (ui.proxyMessage) {
    if (page.proxy && page.proxy.configured) {
      ui.proxyMessage.textContent = "代理已开启，下单将优先走代理";
    } else if (page.proxy && page.proxy.ready) {
      ui.proxyMessage.textContent = "代理已关闭，下单直连（凭证仍保留）";
    } else {
      ui.proxyMessage.textContent = "未配置时下单直连";
    }
  }
  ui.proxyMask.classList.remove("hidden");
  if (page.proxy && page.proxy.ready) {
    refreshProxyBalance().catch(function (error) {
      if (ui.proxyMessage) ui.proxyMessage.textContent = error.message || "余量查询失败";
    });
  }
}

async function loadProxyConfig() {
  try {
    const data = await api("/api/proxy/config");
    applyProxyInfo(data);
  } catch (error) {
    paintProxyEntry();
  }
}

ui.clearAccount.addEventListener("click", function () {
  const account = activeAccount();
  if (!account) return;
  const name = fullPhone(account) || "该账号";
  if (!window.confirm("清除「" + name + "」？登录信息和正在使用这个账号的监控会一起删除。")) return;
  api("/api/accounts/remove", { id: account.id }).then(function (data) {
    page.pickedPatients = new Set();
    page.accounts = data.accounts || [];
    page.activeAccountId = data.activeId || "";
    ui.accountMask.classList.add("hidden");
    renderAccountSwitch();
  }).catch(function (error) {
    alert(error.message);
  });
});

function openLogin() {
  ui.accountMask.classList.add("hidden");
  ui.loginMask.classList.remove("hidden");
  ui.loginMessage.textContent = "";
  if (ui.loginPassword) ui.loginPassword.value = "";
  if (ui.loginPhone) {
    const current = activeAccount();
    if (current && current.scanExpired && /^\d{11}$/.test(String(current.id || ""))) {
      ui.loginPhone.value = String(current.id);
    }
    setTimeout(function () {
      ui.loginPhone.focus();
    }, 0);
  }
}

async function submitLogin(event) {
  if (event) event.preventDefault();
  if (page.loginBusy) return;
  const phone = String((ui.loginPhone && ui.loginPhone.value) || "").trim();
  const password = String((ui.loginPassword && ui.loginPassword.value) || "");
  if (!/^1\d{10}$/.test(phone)) {
    ui.loginMessage.textContent = "请输入正确的手机号";
    return;
  }
  if (!password) {
    ui.loginMessage.textContent = "请输入密码";
    return;
  }
  page.loginBusy = true;
  if (ui.loginSubmit) ui.loginSubmit.disabled = true;
  ui.loginMessage.textContent = "正在登录…";
  try {
    const data = await api("/api/accounts/login", { phone: phone, password: password });
    page.accounts = data.accounts || [];
    page.activeAccountId = data.activeId || (data.account && data.account.id) || "";
    page.pickedPatients = new Set();
    ui.loginMask.classList.add("hidden");
    ui.loginMessage.textContent = "";
    if (ui.loginPassword) ui.loginPassword.value = "";
    renderAccountSwitch();
  } catch (error) {
    ui.loginMessage.textContent = error.message || "登录失败";
  } finally {
    page.loginBusy = false;
    if (ui.loginSubmit) ui.loginSubmit.disabled = false;
  }
}

const ORDER_STATE_MAP = {
  "0": "待就诊",
  "1": "已取号",
  "2": "爽约",
  "3": "已取消",
  "9": "无效",
  "10": "待支付"
};

function orderStateText(item) {
  if (item.stateText) return item.stateText;
  if (item.isused) return "已就诊";
  if (item.surplusdate != null && Number(item.surplusdate) < 0) return "已过期";
  if (item.state != null && item.state !== "" && ORDER_STATE_MAP[String(item.state)]) {
    return ORDER_STATE_MAP[String(item.state)];
  }
  if (item.payStateText) return item.payStateText;
  if (item.paystatus === "1") return "已支付";
  if (item.paystatus === "0") return "待支付";
  return "";
}

async function cancelAccountOrder(item) {
  const account = activeAccount();
  if (!account || !item || !item.orderid) return;
  if (page.cancelBusy) return;
  const reason = window.prompt(
    "确认取消该待支付订单？\n可填写取消原因，默认：已寻求其他就医方式",
    "已寻求其他就医方式"
  );
  if (reason == null) return;
  const cancelreason = String(reason).trim() || "已寻求其他就医方式";
  if (!window.confirm("确定取消「" + (item.doctorname || "该医生") + "」的待支付订单吗？")) return;
  page.cancelBusy = String(item.orderid);
  renderOrders(page._ordersCache || [], false);
  try {
    const result = await api("/api/accounts/orders/cancel", {
      id: account.id,
      orderid: item.orderid,
      cancelreason: cancelreason
    });
    alert(result.message || "取消成功");
    loadAccountOrders({ reset: true });
  } catch (error) {
    alert(error.message || "取消失败");
    renderOrders(page._ordersCache || [], false);
  } finally {
    page.cancelBusy = "";
  }
}

async function deleteAccountOrder(item) {
  const account = activeAccount();
  if (!account || !item || !item.orderid) return;
  if (page.cancelBusy) return;
  if (!window.confirm("确定删除「" + (item.doctorname || "该医生") + "」的已取消订单吗？")) return;
  page.cancelBusy = String(item.orderid);
  renderOrders(page._ordersCache || [], false);
  try {
    const result = await api("/api/accounts/orders/delete", {
      id: account.id,
      orderid: item.orderid
    });
    alert(result.message || "删除成功");
    loadAccountOrders({ reset: true });
  } catch (error) {
    alert(error.message || "删除失败");
    renderOrders(page._ordersCache || [], false);
  } finally {
    page.cancelBusy = "";
  }
}

function paintOrdersTabs() {
  document.querySelectorAll("[data-orders-tab]").forEach(function (button) {
    const tab = button.getAttribute("data-orders-tab") || "history";
    const label = tab === "upcoming" ? "未就诊" : "历史";
    const count = page.ordersCounts && page.ordersCounts[tab];
    button.textContent = count == null ? label : (label + " " + count);
    button.classList.toggle("active", tab === page.ordersTab);
  });
}

async function prefetchOrdersTabCount(tab) {
  const account = activeAccount();
  if (!account || !tab) return;
  try {
    const data = await api("/api/accounts/orders", {
      id: account.id,
      tab: tab,
      currentPageNo: 1,
      pageSize: 1
    });
    if (String(page.ordersAccountId) !== String(account.id)) return;
    page.ordersCounts[tab] = Number(data.totalCount) || (data.items || []).length || 0;
    paintOrdersTabs();
  } catch (error) {
    // 数量预取失败不影响当前列表
  }
}

function sortMineOrders(items) {
  return (items || []).slice().sort(function (a, b) {
    return Number(Boolean(b && b.mine)) - Number(Boolean(a && a.mine));
  });
}

function renderOrders(items, append) {
  if (!append) {
    page._ordersCache = sortMineOrders(items);
  } else {
    page._ordersCache = sortMineOrders((page._ordersCache || []).concat(items));
  }
  ui.ordersList.replaceChildren();
  const list = page._ordersCache || [];
  if (!list.length) {
    ui.ordersList.append(el("p", "empty", "暂无订单"));
    return;
  }
  list.forEach(function (item) {
    const card = el("article", "order-card");
    const head = el("div", "order-card-head");
    const avatar = el("img", "order-doctor-avatar");
    avatar.alt = item.doctorname || "医生";
    avatar.src = item.pictureurl || "https://weixin.sxyygh.com/images/doctor_logo.png";
    avatar.addEventListener("error", function () {
      if (avatar.dataset.fallback === "1") return;
      avatar.dataset.fallback = "1";
      avatar.src = "https://weixin.sxyygh.com/images/doctor_logo.png";
    });
    const titleWrap = el("div", "order-title-wrap");
    const titleLine = el("p", "title");
    if (item.mine) titleLine.append(el("span", "tag mine", "我的"));
    titleLine.append(document.createTextNode(item.doctorname || "医生"));
    if (item.workrank) titleLine.append(el("span", "rank", item.workrank));
    titleWrap.append(titleLine);
    if (item.patientName || item.orderid) {
      const sub = el("p", "sub");
      sub.append(document.createTextNode(
        [item.patientName || "", item.orderid ? "预约号：" + item.orderid : ""].filter(Boolean).join(" · ")
      ));
      titleWrap.append(sub);
    }
    head.append(avatar, titleWrap);
    const state = orderStateText(item);
    if (state) {
      const badge = el("span", "order-badge" + (state === "已就诊" || state === "已过期" ? " done" : ""));
      badge.textContent = state;
      head.append(badge);
    }
    card.append(head);
    const visitBits = [item.visitdate, item.weekinfo, item.periodname, item.starttime].filter(Boolean);
    if (item.regid) visitBits.push("第" + item.regid + "号");
    const lines = [
      [item.hospitalname, item.deptname].filter(Boolean).join(" · "),
      visitBits.join(" "),
      item.admitaddress ? "地点：" + item.admitaddress : "",
      item.fee ? "费用：" + item.fee + "元" : "",
      item.payStateText ? "支付：" + item.payStateText : "",
      item.orderno ? "单号：" + item.orderno : ""
    ].filter(Boolean);
    lines.forEach(function (line) {
      card.append(el("p", "meta", line));
    });
    if (item.orderid && (item.canCancel || item.canDelete)) {
      const actions = el("div", "order-card-actions");
      if (item.canCancel) {
        const cancelBtn = el("button", "danger");
        cancelBtn.type = "button";
        cancelBtn.textContent = page.cancelBusy === String(item.orderid) ? "取消中…" : "取消订单";
        cancelBtn.disabled = Boolean(page.cancelBusy);
        cancelBtn.addEventListener("click", function () {
          cancelAccountOrder(item);
        });
        actions.append(cancelBtn);
      }
      if (item.canDelete) {
        const deleteBtn = el("button", "order-drop");
        deleteBtn.type = "button";
        deleteBtn.textContent = page.cancelBusy === String(item.orderid) ? "删除中…" : "删除";
        deleteBtn.disabled = Boolean(page.cancelBusy);
        deleteBtn.addEventListener("click", function () {
          deleteAccountOrder(item);
        });
        actions.append(deleteBtn);
      }
      card.append(actions);
    }
    ui.ordersList.append(card);
  });
}

async function loadAccountOrders(options) {
  const opts = options || {};
  const account = activeAccount();
  if (!account || page.ordersLoading) return;
  if (opts.reset) {
    page.ordersPage = 1;
    page.ordersHasMore = false;
    ui.ordersList.replaceChildren(el("p", "empty", "加载中…"));
  }
  page.ordersLoading = true;
  page.ordersAccountId = String(account.id);
  ui.ordersAccount.textContent = fullPhone(account) || "账号";
  ui.ordersMore.classList.add("hidden");
  paintOrdersTabs();
  try {
    const data = await api("/api/accounts/orders", {
      id: account.id,
      tab: page.ordersTab,
      currentPageNo: page.ordersPage,
      pageSize: 20
    });
    page.ordersHasMore = Boolean(data.hasMore);
    if (page.ordersPage === 1) {
      page.ordersCounts[page.ordersTab] = Number(data.totalCount) || (data.items || []).length || 0;
      paintOrdersTabs();
    }
    renderOrders(data.items || [], page.ordersPage > 1);
    ui.ordersMore.classList.toggle("hidden", !page.ordersHasMore);
    if (opts.reset || opts.prefetchOther) {
      const other = page.ordersTab === "upcoming" ? "history" : "upcoming";
      if (page.ordersCounts[other] == null || opts.reset) prefetchOrdersTabCount(other);
    }
  } catch (error) {
    if (page.ordersPage === 1) ui.ordersList.replaceChildren(el("p", "empty", error.message || "加载失败"));
    else alert(error.message || "加载失败");
  } finally {
    page.ordersLoading = false;
  }
}

function openOrders() {
  const account = activeAccount();
  if (!account) {
    openLogin();
    return;
  }
  ui.accountMask.classList.add("hidden");
  ui.ordersMask.classList.remove("hidden");
  page.ordersTab = "upcoming";
  page.ordersCounts = { upcoming: null, history: null };
  paintOrdersTabs();
  loadAccountOrders({ reset: true, prefetchOther: true });
}

ui.loginAccount.addEventListener("click", openLogin);

if (ui.viewOrders) {
  ui.viewOrders.addEventListener("click", openOrders);
}

function paintAllOrdersTabs() {
  const currentTab = page.allOrdersTab || "upcoming";
  document.querySelectorAll("[data-all-orders-tab]").forEach(function (button) {
    const tab = button.getAttribute("data-all-orders-tab") || "upcoming";
    const label = tab === "upcoming" ? "未就诊" : "历史";
    const count = page.allOrdersCounts && page.allOrdersCounts[tab];
    button.textContent = count == null ? label : (label + " " + count);
    button.classList.toggle("active", tab === currentTab);
  });
}

async function cancelUnpaidOrder(item) {
  if (!item || !item.orderid || !item.accountId || page.cancelBusy) return;
  const reason = window.prompt(
    "确认取消该订单？\n可填写取消原因，默认：已寻求其他就医方式",
    "已寻求其他就医方式"
  );
  if (reason == null) return;
  const cancelreason = String(reason).trim() || "已寻求其他就医方式";
  if (!window.confirm("确定取消「" + (item.doctorname || "该医生") + "」（账号 " + (item.accountPhone || item.accountName || item.accountId) + "）的订单吗？")) return;
  page.cancelBusy = String(item.orderid);
  if (page._allOrdersCache) renderUnpaidOrders(page._allOrdersCache);
  try {
    const result = await api("/api/accounts/orders/cancel", {
      id: item.accountId,
      orderid: item.orderid,
      cancelreason: cancelreason
    });
    alert(result.message || "取消成功");
    await loadAllUnpaidOrders();
  } catch (error) {
    alert(error.message || "取消失败");
    if (page._allOrdersCache) renderUnpaidOrders(page._allOrdersCache);
  } finally {
    page.cancelBusy = "";
  }
}

async function deleteAllOrder(item) {
  if (!item || !item.orderid || !item.accountId || page.cancelBusy) return;
  if (!window.confirm("确定删除「" + (item.doctorname || "该医生") + "」（账号 " + (item.accountPhone || item.accountName || item.accountId) + "）的已取消订单吗？")) return;
  page.cancelBusy = String(item.orderid);
  if (page._allOrdersCache) renderUnpaidOrders(page._allOrdersCache);
  try {
    const result = await api("/api/accounts/orders/delete", {
      id: item.accountId,
      orderid: item.orderid
    });
    alert(result.message || "删除成功");
    await loadAllUnpaidOrders();
  } catch (error) {
    alert(error.message || "删除失败");
    if (page._allOrdersCache) renderUnpaidOrders(page._allOrdersCache);
  } finally {
    page.cancelBusy = "";
  }
}

function renderUnpaidOrders(data) {
  page._allOrdersCache = data;
  const items = sortMineOrders((data && data.items) || []);
  const errors = (data && data.errors) || [];
  const tab = (data && data.tab) || page.allOrdersTab || "upcoming";
  const tabLabel = tab === "upcoming" ? "未就诊" : "历史";
  if (!page.allOrdersCounts) page.allOrdersCounts = { upcoming: null, history: null };
  page.allOrdersCounts[tab] = items.length;
  paintAllOrdersTabs();
  if (ui.unpaidSummary) {
    const totalAccounts = Number(data && data.totalAccounts) || page.accounts.length;
    ui.unpaidSummary.textContent = "共扫描 " + totalAccounts + " 个账号，" + tabLabel + "订单 " + items.length + " 笔";
  }
  if (ui.unpaidErrors) {
    if (errors.length) {
      ui.unpaidErrors.textContent = "部分账号查询失败：" + errors.map(function (e) {
        return (e.accountPhone || e.accountId) + "（" + (e.message || "失败") + "）";
      }).join("；");
      ui.unpaidErrors.classList.remove("hidden");
    } else {
      ui.unpaidErrors.textContent = "";
      ui.unpaidErrors.classList.add("hidden");
    }
  }
  if (!ui.unpaidList) return;
  ui.unpaidList.replaceChildren();
  if (!items.length) {
    ui.unpaidList.append(el("p", "empty", "全部账号当前暂无" + tabLabel + "订单"));
    return;
  }
  items.forEach(function (item) {
    const card = el("article", "order-card");
    const head = el("div", "order-card-head");
    const avatar = el("img", "order-doctor-avatar");
    avatar.alt = item.doctorname || "医生";
    avatar.src = item.pictureurl || "https://weixin.sxyygh.com/images/doctor_logo.png";
    avatar.addEventListener("error", function () {
      if (avatar.dataset.fallback === "1") return;
      avatar.dataset.fallback = "1";
      avatar.src = "https://weixin.sxyygh.com/images/doctor_logo.png";
    });
    const titleWrap = el("div", "order-title-wrap");
    const titleLine = el("p", "title");
    if (item.mine) titleLine.append(el("span", "tag mine", "我的"));
    titleLine.append(document.createTextNode(item.doctorname || "医生"));
    if (item.workrank) titleLine.append(el("span", "rank", item.workrank));
    titleWrap.append(titleLine);
    const accountLabel = item.accountPhone || item.accountId || "";
    const sub = el("p", "sub");
    sub.append(document.createTextNode(
      [
        accountLabel ? "所属账号：" + accountLabel : "",
        item.patientName || "",
        item.orderid ? "预约号：" + item.orderid : ""
      ].filter(Boolean).join(" · ")
    ));
    titleWrap.append(sub);
    head.append(avatar, titleWrap);
    const state = orderStateText(item);
    if (state) {
      const badge = el("span", "order-badge" + (state === "已就诊" || state === "已过期" ? " done" : ""));
      badge.textContent = state;
      head.append(badge);
    }
    card.append(head);
    const visitBits = [item.visitdate, item.weekinfo, item.periodname, item.starttime].filter(Boolean);
    if (item.regid) visitBits.push("第" + item.regid + "号");
    const lines = [
      [item.hospitalname, item.deptname].filter(Boolean).join(" · "),
      visitBits.join(" "),
      item.admitaddress ? "地点：" + item.admitaddress : "",
      item.fee ? "费用：" + item.fee + "元" : "",
      item.payStateText ? "支付：" + item.payStateText : "",
      item.orderno ? "单号：" + item.orderno : ""
    ].filter(Boolean);
    lines.forEach(function (line) {
      card.append(el("p", "meta", line));
    });
    if (item.orderid && (item.canCancel || item.canDelete)) {
      const actions = el("div", "order-card-actions");
      if (item.canCancel) {
        const cancelBtn = el("button", "danger");
        cancelBtn.type = "button";
        cancelBtn.textContent = page.cancelBusy === String(item.orderid) ? "取消中…" : "取消订单";
        cancelBtn.disabled = Boolean(page.cancelBusy);
        cancelBtn.addEventListener("click", function () {
          cancelUnpaidOrder(item);
        });
        actions.append(cancelBtn);
      }
      if (item.canDelete) {
        const deleteBtn = el("button", "order-drop");
        deleteBtn.type = "button";
        deleteBtn.textContent = page.cancelBusy === String(item.orderid) ? "删除中…" : "删除";
        deleteBtn.disabled = Boolean(page.cancelBusy);
        deleteBtn.addEventListener("click", function () {
          deleteAllOrder(item);
        });
        actions.append(deleteBtn);
      }
      card.append(actions);
    }
    ui.unpaidList.append(card);
  });
}

async function loadAllUnpaidOrders(tabOverride) {
  if (tabOverride) page.allOrdersTab = tabOverride;
  const tab = page.allOrdersTab || "upcoming";
  const tabLabel = tab === "upcoming" ? "未就诊" : "历史";
  paintAllOrdersTabs();
  if (page.unpaidLoading) return;
  page.unpaidLoading = true;
  if (ui.unpaidRefresh) {
    ui.unpaidRefresh.disabled = true;
    ui.unpaidRefresh.classList.add("spinning");
  }
  if (ui.unpaidSummary) ui.unpaidSummary.textContent = "正在查询全部账号" + tabLabel + "订单…";
  if (ui.unpaidErrors) ui.unpaidErrors.classList.add("hidden");
  if (ui.unpaidList) ui.unpaidList.replaceChildren(el("p", "empty", "加载中…"));
  try {
    const data = await api("/api/accounts/all-orders", { tab: tab });
    renderUnpaidOrders(data);
  } catch (error) {
    if (ui.unpaidSummary) ui.unpaidSummary.textContent = "查询失败";
    if (ui.unpaidList) ui.unpaidList.replaceChildren(el("p", "empty", error.message || "加载失败"));
  } finally {
    page.unpaidLoading = false;
    if (ui.unpaidRefresh) {
      ui.unpaidRefresh.disabled = false;
      ui.unpaidRefresh.classList.remove("spinning");
    }
  }
}

document.querySelectorAll("[data-all-orders-tab]").forEach(function (button) {
  button.addEventListener("click", function () {
    const tab = button.getAttribute("data-all-orders-tab") || "upcoming";
    if (tab === (page.allOrdersTab || "upcoming") && !page.unpaidLoading) return;
    page.allOrdersTab = tab;
    paintAllOrdersTabs();
    loadAllUnpaidOrders(tab);
  });
});

function openUnpaidOrders() {
  if (!page.accounts.length) {
    openLogin();
    return;
  }
  page.allOrdersTab = "upcoming";
  page.allOrdersCounts = { upcoming: null, history: null };
  paintAllOrdersTabs();
  ui.accountMask.classList.add("hidden");
  if (ui.unpaidMask) ui.unpaidMask.classList.remove("hidden");
  loadAllUnpaidOrders("upcoming");
}

if (ui.viewUnpaidOrders) {
  ui.viewUnpaidOrders.addEventListener("click", openUnpaidOrders);
}

if (ui.unpaidRefresh) {
  ui.unpaidRefresh.addEventListener("click", loadAllUnpaidOrders);
}

if (ui.unpaidClose) {
  ui.unpaidClose.addEventListener("click", function () {
    if (ui.unpaidMask) ui.unpaidMask.classList.add("hidden");
  });
}

if (ui.unpaidBack) {
  ui.unpaidBack.addEventListener("click", function () {
    if (ui.unpaidMask) ui.unpaidMask.classList.add("hidden");
    if (ui.accountMask) ui.accountMask.classList.remove("hidden");
  });
}

if (ui.viewPatients) {
  ui.viewPatients.addEventListener("click", openAccountPatients);
}

if (ui.patientsClose) {
  ui.patientsClose.addEventListener("click", function () {
    ui.patientsMask.classList.add("hidden");
  });
}

if (ui.patientsBack) {
  ui.patientsBack.addEventListener("click", backToAccountFromPatients);
}

if (ui.patientsAdd) {
  ui.patientsAdd.addEventListener("click", function () {
    if (ui.patientsMask) ui.patientsMask.classList.add("hidden");
    openPatientDialog();
  });
}

if (ui.patientsRefresh) {
  ui.patientsRefresh.addEventListener("click", function () {
    refreshPatientList().then(function () {
      renderAccountPatientsDialog();
    });
  });
}

if (ui.proxyEntry) {
  ui.proxyEntry.addEventListener("click", openProxyDialog);
}
if (ui.waitlistEntry) {
  ui.waitlistEntry.addEventListener("click", openWaitlistDialog);
}
if (ui.waitlistClose) {
  ui.waitlistClose.addEventListener("click", function () {
    ui.waitlistMask.classList.add("hidden");
  });
}
if (ui.waitlistLookup) {
  ui.waitlistLookup.addEventListener("click", async function () {
    if (ui.waitlistMessage) ui.waitlistMessage.textContent = "正在查询…";
    try {
      const lookup = await api("/api/waitlist/lookup", { phone: ui.waitlistPhone.value.trim() });
      paintWaitlistLookup(lookup);
      if (ui.waitlistMessage) ui.waitlistMessage.textContent = "";
    } catch (error) {
      if (ui.waitlistMessage) ui.waitlistMessage.textContent = error.message;
    }
  });
}
if (ui.waitlistForm) {
  ui.waitlistForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (ui.waitlistMessage) ui.waitlistMessage.textContent = "正在保存…";
    try {
      const data = await api("/api/waitlist/config", {
        phone: ui.waitlistPhone.value.trim(),
        onlyNotMine: Boolean(ui.waitlistOnlyNotMine && ui.waitlistOnlyNotMine.checked),
        onlyFirstRelease: Boolean(ui.waitlistOnlyFirst && ui.waitlistOnlyFirst.checked)
      });
      page.waitlistConfig = data;
      paintWaitlistLookup(data.lookup);
      if (ui.waitlistMessage) ui.waitlistMessage.textContent = "已保存";
    } catch (error) {
      if (ui.waitlistMessage) ui.waitlistMessage.textContent = error.message;
    }
  });
}
if (ui.firstRelease) {
  ui.firstRelease.addEventListener("change", syncAutoWaitlistOption);
}
if (ui.profileClose) {
  ui.profileClose.addEventListener("click", function () {
    ui.profileMask.classList.add("hidden");
  });
}
if (ui.profileSmartBtn) {
  ui.profileSmartBtn.addEventListener("click", function () {
    applyProfileIdentityParse(ui.profileSmart && ui.profileSmart.value);
  });
}
if (ui.profileSmart) {
  ui.profileSmart.addEventListener("paste", function () {
    setTimeout(function () {
      applyProfileIdentityParse(ui.profileSmart.value);
    }, 0);
  });
  ui.profileSmart.addEventListener("change", function () {
    if (String(ui.profileSmart.value || "").trim()) applyProfileIdentityParse(ui.profileSmart.value);
  });
}
if (ui.profileName) {
  ui.profileName.addEventListener("paste", function () {
    setTimeout(function () {
      const text = ui.profileName.value;
      if (/1[3-9]\d{9}/.test(text) || /\d{17}[\dXx]/.test(text)) applyProfileIdentityParse(text);
    }, 0);
  });
}
if (ui.profileForm) {
  ui.profileForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const target = page.profileTarget || {};
    if (!target.person || !target.account) return;
    if (ui.profileMessage) ui.profileMessage.textContent = "正在保存…";
    try {
      const result = await api("/api/accounts/patients/profile", {
        id: target.account.id,
        userid: target.person.userid,
        username: ui.profileName.value.trim(),
        idcard: ui.profileIdcard.value.trim(),
        phone: ui.profilePhone.value.trim()
      });
      page.accounts = result.accounts || page.accounts;
      ui.profileMask.classList.add("hidden");
      renderAccountPatientsDialog();
      renderOrderBox();
    } catch (error) {
      if (ui.profileMessage) ui.profileMessage.textContent = error.message;
    }
  });
}

if (ui.boostEntry) {
  bindBoostTip();
  ui.boostEntry.addEventListener("click", function () {
    toggleBoostMode();
  });
}

if (ui.proxyClose) {
  ui.proxyClose.addEventListener("click", function () {
    ui.proxyMask.classList.add("hidden");
  });
}

if (ui.proxyRefresh) {
  ui.proxyRefresh.addEventListener("click", function () {
    refreshProxyBalance().then(function () {
      if (ui.proxyMessage) ui.proxyMessage.textContent = "余量已更新";
    }).catch(function (error) {
      if (ui.proxyMessage) ui.proxyMessage.textContent = error.message || "余量查询失败";
    });
  });
}

if (ui.proxyTest) {
  ui.proxyTest.addEventListener("click", async function () {
    ui.proxyTest.disabled = true;
    paintProxyTestResult(null, "正在校验白名单并提取代理IP测试连通性…");
    try {
      const data = await api("/api/proxy/test", {});
      applyProxyInfo(data);
      paintProxyTestResult(data.testResult);
      if (ui.proxyMessage) {
        ui.proxyMessage.textContent = data.testResult && data.testResult.ok ? "代理测试通过" : "代理测试失败";
      }
    } catch (error) {
      paintProxyTestResult({ ok: false, message: error.message || "测试失败" });
    } finally {
      ui.proxyTest.disabled = false;
    }
  });
}

if (ui.proxyForm) {
  ui.proxyForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (ui.proxySubmit) ui.proxySubmit.disabled = true;
    if (ui.proxyTest) ui.proxyTest.disabled = true;
    try {
      const enabled = ui.proxyEnabled ? Boolean(ui.proxyEnabled.checked) : false;
      const tradeNo = ui.proxyTradeNo ? String(ui.proxyTradeNo.value || "").trim() : "";
      const typedKey = ui.proxyApiKey ? String(ui.proxyApiKey.value || "").trim() : "";
      const masked = (ui.proxyApiKey && ui.proxyApiKey.dataset.masked) || (page.proxy && page.proxy.apiKeyMasked) || "";
      const keepKey = Boolean(page.proxy && page.proxy.apiKeySet);
      if (enabled && !tradeNo) throw new Error("开启代理时请填写业务编号");
      if (enabled && !typedKey && !keepKey) throw new Error("开启代理时请填写 API Key");
      const body = {
        tradeNo: tradeNo,
        enabled: enabled
      };
      if (typedKey && typedKey !== masked) body.apiKey = typedKey;
      if (enabled) {
        if (ui.proxyMessage) ui.proxyMessage.textContent = "已保存，正在校验白名单并测试代理IP…";
        paintProxyTestResult(null, "正在校验白名单并提取代理IP测试连通性…");
      }
      const data = await api("/api/proxy/config", body);
      applyProxyInfo(data);
      if (enabled && data.testResult) {
        paintProxyTestResult(data.testResult);
        if (ui.proxyMessage) {
          ui.proxyMessage.textContent = data.testResult.ok ? "代理已开启且测试通过" : "代理已保存，但连通测试失败，请查看下方详情";
        }
        showToast(
          data.testResult.ok ? "代理已开启，测试通过" : "代理连通测试失败，请查看详情",
          data.testResult.ok ? "ok" : "error"
        );
      } else {
        if (ui.proxyMessage) ui.proxyMessage.textContent = "已保存";
        showToast(
          page.proxy.configured ? "代理已开启" : (page.proxy.ready ? "代理已关闭" : "已清空业务编号"),
          "ok"
        );
        ui.proxyMask.classList.add("hidden");
      }
    } catch (error) {
      if (ui.proxyMessage) ui.proxyMessage.textContent = error.message || "保存失败";
    } finally {
      if (ui.proxySubmit) ui.proxySubmit.disabled = false;
      if (ui.proxyTest) ui.proxyTest.disabled = false;
    }
  });
}

ui.loginClose.addEventListener("click", function () {
  if (page.loginBusy) return;
  ui.loginMask.classList.add("hidden");
});

if (ui.loginForm) {
  ui.loginForm.addEventListener("submit", submitLogin);
}

if (ui.ordersClose) {
  ui.ordersClose.addEventListener("click", function () {
    ui.ordersMask.classList.add("hidden");
  });
}

if (ui.ordersBack) {
  ui.ordersBack.addEventListener("click", function () {
    if (ui.ordersMask) ui.ordersMask.classList.add("hidden");
    if (ui.accountMask) ui.accountMask.classList.remove("hidden");
  });
}

document.querySelectorAll("[data-orders-tab]").forEach(function (button) {
  button.addEventListener("click", function () {
    const tab = button.getAttribute("data-orders-tab") || "history";
    if (tab === page.ordersTab && !page.ordersLoading) return;
    page.ordersTab = tab;
    paintOrdersTabs();
    loadAccountOrders({ reset: true });
  });
});

if (ui.ordersMore) {
  ui.ordersMore.addEventListener("click", function () {
    if (!page.ordersHasMore || page.ordersLoading) return;
    page.ordersPage += 1;
    loadAccountOrders();
  });
}

function fillAreaSelect(select, areas, placeholder) {
  if (!select) return;
  const current = select.value;
  select.replaceChildren();
  const first = document.createElement("option");
  first.value = "";
  first.textContent = placeholder || "请选择";
  select.append(first);
  (areas || []).forEach(function (area) {
    const option = document.createElement("option");
    option.value = area.areaid;
    option.textContent = area.areaname;
    select.append(option);
  });
  if (current && (areas || []).some(function (area) { return String(area.areaid) === String(current); })) {
    select.value = current;
  }
}

function selectedArea(select, cacheKey) {
  const id = select && select.value;
  if (!id) return null;
  return (page.areaCache[cacheKey] || []).find(function (item) {
    return String(item.areaid) === String(id);
  }) || null;
}

function resetAreaSelect(select, placeholder, disabled) {
  if (!select) return;
  select.disabled = Boolean(disabled);
  fillAreaSelect(select, [], placeholder);
}

async function loadAreas(parentId, level) {
  const account = activeAccount();
  while (page.areaBusy) {
    await new Promise(function (resolve) { setTimeout(resolve, 40); });
  }
  page.areaBusy = true;
  try {
    const data = await api("/api/accounts/areas", {
      id: account ? account.id : "",
      parentId: parentId || ""
    });
    const areas = data.areas || [];
    page.areaCache[level] = areas;
    return areas;
  } finally {
    page.areaBusy = false;
  }
}

async function loadShanxiAddresses() {
  if (page.shanxiAddresses && page.shanxiAddresses.length) return page.shanxiAddresses;
  const response = await fetch("/shanxi-addresses.json", { cache: "no-store" });
  if (!response.ok) throw new Error("本地山西省地址库加载失败");
  const data = await response.json();
  page.shanxiAddresses = Array.isArray(data.items) ? data.items : [];
  return page.shanxiAddresses;
}

function buildVirtualDoorNo() {
  const building = Math.floor(Math.random() * 18) + 1;
  const unit = Math.floor(Math.random() * 4) + 1;
  // 约 40% 只精确到单元楼，其余再带虚拟门牌号
  if (Math.random() < 0.4) {
    return building + "号楼" + unit + "单元";
  }
  const floor = Math.floor(Math.random() * 24) + 1;
  const room = Math.floor(Math.random() * 4) + 1;
  return building + "号楼" + unit + "单元" + String(floor * 100 + room);
}

function ensureAreaOption(select, area, placeholder) {
  if (!select || !area || !area.areaid) return;
  const id = String(area.areaid);
  const exists = Array.from(select.options).some(function (option) {
    return String(option.value) === id;
  });
  if (!exists) {
    const option = document.createElement("option");
    option.value = id;
    option.textContent = area.areaname || id;
    select.append(option);
  }
  select.disabled = false;
  select.value = id;
}

async function applyAreaSelection(record) {
  if (!record) return;
  if (!page.areaCache.province || !page.areaCache.province.length) {
    const provinces = await loadAreas("", "province");
    fillAreaSelect(ui.patientProvince, provinces, "省");
  }
  ensureAreaOption(ui.patientProvince, { areaid: "14", areaname: "山西省" }, "省");
  await onProvinceChange();
  ensureAreaOption(ui.patientCity, { areaid: record.cityid, areaname: record.cityname }, "市");
  if (!(page.areaCache.city || []).some(function (item) { return String(item.areaid) === String(record.cityid); })) {
    page.areaCache.city = (page.areaCache.city || []).concat([{ areaid: String(record.cityid), areaname: record.cityname }]);
  }
  await onCityChange();
  ensureAreaOption(ui.patientCountry, { areaid: record.countryid, areaname: record.countryname }, "区/县");
  if (!(page.areaCache.country || []).some(function (item) { return String(item.areaid) === String(record.countryid); })) {
    page.areaCache.country = (page.areaCache.country || []).concat([{ areaid: String(record.countryid), areaname: record.countryname }]);
  }
  await onCountryChange();
  ensureAreaOption(ui.patientTown, { areaid: record.townid, areaname: record.townname }, "街道/乡镇");
  if (!(page.areaCache.town || []).some(function (item) { return String(item.areaid) === String(record.townid); })) {
    page.areaCache.town = (page.areaCache.town || []).concat([{ areaid: String(record.townid), areaname: record.townname }]);
  }
}

async function fillGeneratedAddress() {
  if (!ui.patientAddress || page.addressGenBusy) return;
  page.addressGenBusy = true;
  if (ui.patientAddressGen) ui.patientAddressGen.disabled = true;
  if (ui.patientMessage) ui.patientMessage.textContent = "正在生成山西省真实地址…";
  try {
    const list = await loadShanxiAddresses();
    if (!list.length) throw new Error("地址库为空");
    const record = list[Math.floor(Math.random() * list.length)];
    await applyAreaSelection(record);
    const detail = String(record.community || "") + buildVirtualDoorNo();
    ui.patientAddress.value = detail;
    if (ui.patientMessage) ui.patientMessage.textContent = "已回填：" + record.cityname + record.countryname + record.townname + " / " + record.community;
    ui.patientAddress.focus();
  } catch (error) {
    if (ui.patientMessage) ui.patientMessage.textContent = error.message || "地址生成失败";
  } finally {
    page.addressGenBusy = false;
    if (ui.patientAddressGen) ui.patientAddressGen.disabled = false;
  }
}

function parseIdentityText(text) {
  const raw = String(text || "").replace(/\s+/g, "");
  if (!raw) return null;
  // 先按身份证生日段精确匹配，避免与手机号数字粘连误识别
  const idStrict = raw.match(/[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx]/);
  const idLoose = idStrict ? null : raw.match(/(?:^|[^\d])(\d{17}[\dXx])(?:[^\d]|$)/i);
  const idcard = (idStrict ? idStrict[0] : (idLoose ? idLoose[1] : "")).toUpperCase();
  let work = raw;
  if (idcard) work = work.replace(new RegExp(idcard, "i"), "");
  work = work.replace(/手机号|手机|电话|联系方式|联系电话|身份证号|身份证|证件号|姓名/g, "");
  let phone = "";
  const phoneMatch = work.match(/1[3-9]\d{9}/);
  if (phoneMatch) {
    phone = phoneMatch[0];
    work = work.replace(phone, "");
  }
  let name = "";
  const nameMatch = work.match(/[\u4e00-\u9fa5·]{2,8}/);
  if (nameMatch) name = nameMatch[0].replace(/[·]+/g, "·");
  if (!name && idcard) {
    const idx = raw.toUpperCase().indexOf(idcard);
    if (idx > 0) {
      const before = raw.slice(0, idx).match(/[\u4e00-\u9fa5·]{2,8}$/);
      if (before) name = before[0];
    }
  }
  if (!name && !idcard && !phone) return null;
  return { name: name || "", idcard: idcard || "", phone: phone || "" };
}

function applyIdentityParse(text) {
  const parsed = parseIdentityText(text);
  if (!parsed) {
    if (ui.patientMessage) ui.patientMessage.textContent = "未识别到姓名/身份证/手机号";
    return false;
  }
  if (parsed.name && ui.patientName) ui.patientName.value = parsed.name;
  if (parsed.idcard && ui.patientIdcard) ui.patientIdcard.value = parsed.idcard;
  if (parsed.phone && ui.patientPhone) ui.patientPhone.value = parsed.phone;
  const parts = [];
  if (parsed.name) parts.push("姓名");
  if (parsed.idcard) parts.push("身份证");
  if (parsed.phone) parts.push("手机号");
  if (ui.patientMessage) ui.patientMessage.textContent = "已识别并回填：" + parts.join("、");
  return true;
}

async function ensureAccountOnline() {
  const account = activeAccount();
  if (!account) return null;
  if (!account.scanExpired) return account;
  try {
    const data = await api("/api/accounts/online", {});
    page.accounts = data.accounts || page.accounts;
    if (data.activeId) page.activeAccountId = data.activeId;
    renderAccountSwitch();
    return activeAccount();
  } catch (error) {
    return activeAccount();
  }
}

async function openPatientDialog() {
  let account = activeAccount();
  if (!account) {
    openLogin();
    return;
  }
  ui.patientMessage.textContent = "";
  if (ui.patientForm) ui.patientForm.reset();
  if (ui.patientSmart) ui.patientSmart.value = "";
  if (ui.patientRelation) ui.patientRelation.value = "其他";
  if (ui.patientMine) ui.patientMine.checked = false;
  if (ui.patientPhone) ui.patientPhone.value = fullPhone(account) || "";
  resetAreaSelect(ui.patientProvince, "省", false);
  resetAreaSelect(ui.patientCity, "市", true);
  resetAreaSelect(ui.patientCountry, "区/县", true);
  resetAreaSelect(ui.patientTown, "街道/乡镇", true);
  ui.patientMask.classList.remove("hidden");
  if (account.scanExpired) {
    ui.patientMessage.textContent = "账号掉线，正在自动重登…";
    account = await ensureAccountOnline();
    if (!account || account.scanExpired) {
      ui.patientMessage.textContent = (account && account.scanMessage) || "登录已过期，请重新登录";
      return;
    }
    ui.patientMessage.textContent = "";
    if (ui.patientPhone) ui.patientPhone.value = fullPhone(account) || ui.patientPhone.value;
  }
  try {
    const areas = await loadAreas("", "province");
    if (!areas.length) {
      ui.patientMessage.textContent = "未获取到地区数据，请稍后重试";
      return;
    }
    fillAreaSelect(ui.patientProvince, areas, "省");
    const shanxi = areas.find(function (item) {
      return item.areaname === "山西省" || String(item.areaid) === "14";
    });
    if (shanxi) {
      ui.patientProvince.value = shanxi.areaid;
      await onProvinceChange();
    }
  } catch (error) {
    ui.patientMessage.textContent = error.message || "地区加载失败";
  }
}

async function onProvinceChange() {
  resetAreaSelect(ui.patientCity, "市", true);
  resetAreaSelect(ui.patientCountry, "区/县", true);
  resetAreaSelect(ui.patientTown, "街道/乡镇", true);
  const province = selectedArea(ui.patientProvince, "province");
  if (!province) return;
  const areas = await loadAreas(province.areaid, "city");
  fillAreaSelect(ui.patientCity, areas, "市");
  ui.patientCity.disabled = !areas.length;
}

async function onCityChange() {
  resetAreaSelect(ui.patientCountry, "区/县", true);
  resetAreaSelect(ui.patientTown, "街道/乡镇", true);
  const city = selectedArea(ui.patientCity, "city");
  if (!city) return;
  const areas = await loadAreas(city.areaid, "country");
  fillAreaSelect(ui.patientCountry, areas, "区/县");
  ui.patientCountry.disabled = !areas.length;
}

async function onCountryChange() {
  resetAreaSelect(ui.patientTown, "街道/乡镇", true);
  const country = selectedArea(ui.patientCountry, "country");
  if (!country) return;
  const areas = await loadAreas(country.areaid, "town");
  fillAreaSelect(ui.patientTown, areas, "街道/乡镇");
  ui.patientTown.disabled = !areas.length;
}

async function submitPatient(event) {
  if (event) event.preventDefault();
  if (page.patientBusy) return;
  const account = activeAccount();
  if (!account) return;
  const province = selectedArea(ui.patientProvince, "province");
  const city = selectedArea(ui.patientCity, "city");
  const country = selectedArea(ui.patientCountry, "country");
  const town = selectedArea(ui.patientTown, "town");
  if (!province || !city || !country || !town) {
    ui.patientMessage.textContent = "请完整选择现居地址";
    return;
  }
  page.patientBusy = true;
  if (ui.patientSubmit) ui.patientSubmit.disabled = true;
  ui.patientMessage.textContent = "正在保存…";
  try {
    const result = await api("/api/accounts/patients/add", {
      id: account.id,
      username: ui.patientName.value.trim(),
      userelation: ui.patientRelation.value,
      idcard: ui.patientIdcard.value.trim(),
      phone: ui.patientPhone.value.trim(),
      address: ui.patientAddress.value.trim(),
      addrprovince: province.areaname,
      addrcity: city.areaname,
      addrcountry: country.areaname,
      addrtown: town.areaname,
      provinceid: province.areaid,
      cityid: city.areaid,
      countryid: country.areaid,
      townid: town.areaid,
      mine: Boolean(ui.patientMine && ui.patientMine.checked)
    });
    page.accounts = result.accounts || page.accounts;
    if (result.activeId) page.activeAccountId = result.activeId;
    const current = activeAccount();
    page.patients = current ? (current.patients || []) : [];
    ui.patientMask.classList.add("hidden");
    ui.patientMessage.textContent = "";
    renderAccountSwitch();
    alert(result.message || "添加成功");
  } catch (error) {
    ui.patientMessage.textContent = error.message || "添加失败";
  } finally {
    page.patientBusy = false;
    if (ui.patientSubmit) ui.patientSubmit.disabled = false;
  }
}

if (ui.patientClose) {
  ui.patientClose.addEventListener("click", function () {
    if (page.patientBusy) return;
    ui.patientMask.classList.add("hidden");
  });
}
if (ui.patientForm) {
  ui.patientForm.addEventListener("submit", submitPatient);
}
if (ui.patientAddressGen) {
  ui.patientAddressGen.addEventListener("click", function () {
    fillGeneratedAddress().catch(function (error) {
      if (ui.patientMessage) ui.patientMessage.textContent = error.message || "地址生成失败";
    });
  });
}
if (ui.patientSmartBtn) {
  ui.patientSmartBtn.addEventListener("click", function () {
    applyIdentityParse(ui.patientSmart && ui.patientSmart.value);
  });
}
if (ui.patientSmart) {
  ui.patientSmart.addEventListener("paste", function () {
    setTimeout(function () {
      applyIdentityParse(ui.patientSmart.value);
    }, 0);
  });
  ui.patientSmart.addEventListener("change", function () {
    if (String(ui.patientSmart.value || "").trim()) applyIdentityParse(ui.patientSmart.value);
  });
}
// 姓名框也可粘贴整段身份信息
if (ui.patientName) {
  ui.patientName.addEventListener("paste", function () {
    setTimeout(function () {
      const text = ui.patientName.value;
      if (/1[3-9]\d{9}/.test(text) || /\d{17}[\dXx]/.test(text)) applyIdentityParse(text);
    }, 0);
  });
}
if (ui.patientProvince) {
  ui.patientProvince.addEventListener("change", function () {
    onProvinceChange().catch(function (error) {
      ui.patientMessage.textContent = error.message || "地区加载失败";
    });
  });
}
if (ui.patientCity) {
  ui.patientCity.addEventListener("change", function () {
    onCityChange().catch(function (error) {
      ui.patientMessage.textContent = error.message || "地区加载失败";
    });
  });
}
if (ui.patientCountry) {
  ui.patientCountry.addEventListener("change", function () {
    onCountryChange().catch(function (error) {
      ui.patientMessage.textContent = error.message || "地区加载失败";
    });
  });
}

document.querySelector("#token-form").addEventListener("submit", async function (event) {
  event.preventDefault();
  try {
    const result = await api("/api/push-token", { token: ui.pushToken.value.trim() });
    sessionStorage.setItem("slot-push-token", ui.pushToken.value.trim());
    ui.tokenState.textContent = result.pushTokenSet ? "已填写" : "未填写";
  } catch (error) {
    ui.tokenState.textContent = error.message;
  }
});

document.querySelector("#search-form").addEventListener("submit", function (event) {
  event.preventDefault();
  page.keyword = ui.keyword.value.trim();
  page.page = 1;
  page.doctors = [];
  searchDoctors();
});

ui.loadMore.addEventListener("click", function () {
  page.page += 1;
  searchDoctors();
});

function doctorLoadingRow(text) {
  const row = el("div", "doctor-loading");
  row.append(el("span", "spinner"));
  row.append(el("span", "", text));
  return row;
}

function removeLoadingRow() {
  const row = ui.doctorList.querySelector(".doctor-loading");
  if (row) row.remove();
}

function paintSearchControl() {
  const busy = page.searching;
  if (ui.searchButton) ui.searchButton.disabled = busy;
  ui.loadMore.disabled = busy;
}

async function searchDoctors() {
  if (page.searching) return;
  page.searching = true;
  if (page.page === 1) {
    ui.doctorList.replaceChildren(doctorLoadingRow("正在查询医生…"));
  } else {
    removeLoadingRow();
    ui.doctorList.append(doctorLoadingRow("正在加载更多…"));
  }
  paintSearchControl();
  try {
    const result = await api("/api/doctors/search", { keyword: page.keyword, page: page.page });
    const incoming = page.page === 1 ? result.doctors : page.doctors.concat(result.doctors);
    page.doctors = mergeDoctors(incoming);
    ui.loadMore.classList.toggle("hidden", !result.hasMore);
    renderDoctors();
  } catch (error) {
    removeLoadingRow();
    if (!page.doctors.length) {
      ui.doctorList.replaceChildren(el("p", "empty", error.message));
    } else {
      alert(error.message);
    }
  } finally {
    page.searching = false;
    paintSearchControl();
  }
}

async function loadSchedule(doctor) {
  page.activeId = doctor.id;
  page.pickedPatients = new Set();
  renderOrderBox();
  renderDoctors();
  ui.schedule.replaceChildren(el("p", "empty", "正在读取排班…"));
  try {
    const result = await api("/api/doctors/schedule", { doctor: doctor });
    page.doctor = result.doctor;
    page.boards = result.boards || [];
    page.selected = new Set();
    renderSchedule();
    if (mobileQuery.matches) setStep(2);
  } catch (error) {
    page.doctor = null;
    ui.schedule.replaceChildren(el("p", "empty", error.message));
    ui.start.disabled = true;
  }
}

ui.start.addEventListener("click", async function () {
  if (!page.doctor || page.submitting) return;
  const seen = new Set();
  const selected = allCells().filter(function (slot) {
    const key = slotIdentity(slot);
    if (!page.selected.has(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  page.submitting = true;
  const originalText = ui.start.textContent;
  ui.start.disabled = true;
  ui.start.textContent = "提交中…";
  try {
    const payload = {
      doctor: page.doctor,
      slots: selected,
      intervalSeconds: Number(ui.interval.value) || 1,
      firstRelease: Boolean(ui.firstRelease && ui.firstRelease.checked),
      autoWaitlist: Boolean(ui.autoWaitlist && ui.autoWaitlist.checked)
    };
    const picked = selectedPatientRows();
    if (payload.autoWaitlist) {
      const preview = await api("/api/waitlist/preview", {
        autoWaitlist: true,
        firstRelease: payload.firstRelease,
        patients: picked.map(function (item) {
          return { accountId: item.accountId, userid: item.userid, username: item.username };
        })
      });
      await showNotice(waitlistPreviewText(preview), { title: "候补资料检查" });
    }
    if (picked.length) {
      const conflicts = startMonitorConflictEntries(selected, picked);
      if (conflicts.length) {
        const go = await showConfirm(sameAccountPeriodHint(conflicts) + "\n\n仍要继续提交监控吗？", { title: "提交确认" });
        if (!go) return;
      }
      const points = periodPoints(selected);
      payload.orders = {
        patients: picked.map(function (item) {
          return {
            accountId: item.accountId,
            userid: item.userid,
            username: item.username,
            userelation: item.userelation
          };
        }),
        points: points
      };
    } else if ((page.accounts || []).length) {
      throw new Error("请选择就诊人");
    }
    const result = await api("/api/monitors", payload);
    const newChannel = result && result.channel;
    if (newChannel) {
      const existing = page.channels.find(function (c) {
        return String(c.id) === String(newChannel.id);
      });
      if (existing) {
        Object.assign(existing, newChannel);
      } else {
        page.channels.push(newChannel);
      }
      renderChannels();
    }
    page.selected = new Set();
    page.pickedPatients = new Set();
    if (ui.firstRelease) ui.firstRelease.checked = false;
    if (ui.autoWaitlist) ui.autoWaitlist.checked = false;
    syncAutoWaitlistOption();
    renderSchedule();
    showToast("已提交监控：" + selected.length + " 个号源", "success");
    if (mobileQuery.matches) setStep(3);
  } catch (error) {
    await showNotice(error.message);
  } finally {
    page.submitting = false;
    ui.start.textContent = originalText;
    syncActions();
  }
});

let editingChannelId = "";

function openIntervalDialog(channel) {
  editingChannelId = channel.id;
  ui.intervalDoctor.textContent = (channel.doctor && channel.doctor.doctorname) || "";
  ui.queueInterval.value = String(Math.max(1, Math.round((Number(channel.intervalMs) || 1000) / 1000)));
  ui.intervalMask.classList.remove("hidden");
  ui.queueInterval.focus();
}

ui.intervalClose.addEventListener("click", function () {
  ui.intervalMask.classList.add("hidden");
});

ui.intervalForm.addEventListener("submit", function (event) {
  event.preventDefault();
  const seconds = Number(ui.queueInterval.value);
  if (!editingChannelId || !Number.isFinite(seconds) || seconds < 1) {
    alert("间隔至少 1 秒");
    return;
  }
  const id = editingChannelId;
  const channel = page.channels.find(function (item) {
    return item.id === id;
  });
  if (channel) channel.intervalMs = Math.round(seconds) * 1000;
  api("/api/monitors/" + encodeURIComponent(id) + "/interval", { intervalSeconds: seconds }).then(function () {
    ui.intervalMask.classList.add("hidden");
  }).catch(function (error) {
    alert(error.message);
  });
});

const doctorTabsEl = document.querySelector(".doctor-tabs");
if (doctorTabsEl) {
  doctorTabsEl.addEventListener("click", function (event) {
    const button = event.target.closest("[data-doctor-tab]");
    if (!button) return;
    page.doctorTab = button.getAttribute("data-doctor-tab") || "search";
    renderDoctors();
  });
}

document.querySelector(".monitor-tabs").addEventListener("click", function (event) {
  const button = event.target.closest("[data-monitor-tab]");
  if (!button) return;
  page.monitorTab = button.getAttribute("data-monitor-tab");
  renderChannels();
});

function dropKey(channelId, accountId, patientId, slot) {
  const base = String(channelId) + "\u0001" + String(accountId) + "\u0001" + String(patientId);
  if (!slot) return base;
  return base + "\u0001" + pointIdentity(slot);
}

function slotFromDropButton(button) {
  if (!button) return null;
  const workdate = button.getAttribute("data-workdate") || "";
  const periodname = button.getAttribute("data-periodname") || "";
  const periodcode = button.getAttribute("data-periodcode") || "";
  const hospitaluid = button.getAttribute("data-hospitaluid") || "";
  const hospitalname = button.getAttribute("data-hospitalname") || "";
  const deptuid = button.getAttribute("data-deptuid") || "";
  const deptname = button.getAttribute("data-deptname") || "";
  if (!workdate && !periodname && !periodcode && !hospitaluid && !deptuid && !hospitalname && !deptname) return null;
  return {
    workdate: workdate,
    periodname: periodname,
    periodcode: periodcode,
    hospitaluid: hospitaluid,
    hospitalname: hospitalname,
    deptuid: deptuid,
    deptname: deptname
  };
}

function sameDropSlot(point, slot) {
  if (!slot) return true;
  if (String(point.workdate || "") !== String(slot.workdate || "")) return false;
  if (slot.periodcode && point.periodcode != null && point.periodcode !== "" && String(point.periodcode) === String(slot.periodcode)) {
    if (slot.hospitaluid && point.hospitaluid && String(slot.hospitaluid) !== String(point.hospitaluid)) return false;
    if (slot.deptuid && point.deptuid && String(slot.deptuid) !== String(point.deptuid)) return false;
    return true;
  }
  if (String(point.periodname || "") !== String(slot.periodname || "")) return false;
  if (slot.hospitalname && point.hospitalname && String(slot.hospitalname) !== String(point.hospitalname)) return false;
  if (slot.deptname && point.deptname && String(slot.deptname) !== String(point.deptname)) return false;
  return true;
}

function dropPatient(channel, accountId, patientId, slot) {
  const key = dropKey(channel.id, accountId, patientId, slot);
  if (pendingDrop.has(key)) return;
  const target = (channel.orders || []).find(function (item) {
    return String(item.accountId) === String(accountId) && String(item.patientId) === String(patientId);
  });
  const patientName = (target && target.patientName) || "";
  const orderNo = (target && target.orderNo) || "";
  const slotText = slot
    ? [slot.hospitalname, slot.deptname, slot.workdate, slot.periodname].filter(Boolean).join(" ")
    : "";
  const tip = slotText
    ? "确定删除就诊人【" + patientName + "】的时段【" + slotText + "】吗？删除后不可恢复。"
    : "确定删除就诊人【" + patientName + "】的这条记录吗？删除后不可恢复。";
  if (!window.confirm(tip)) return;
  pendingDrop.add(key);
  const removingLocked = Boolean(target && isLockSuccess(target) && (!slot || target.locked));
  channel.orders = (channel.orders || []).map(function (item) {
    if (!(String(item.accountId) === String(accountId) && String(item.patientId) === String(patientId))) return item;
    if (!slot || item.locked) return null;
    const kept = (item.points || []).filter(function (point) {
      return !sameDropSlot(point, slot);
    });
    if (!kept.length) return null;
    return Object.assign({}, item, { points: kept });
  }).filter(Boolean);
  if (!channel.orders.length) {
    pendingDelete.add(channel.id);
    page.channels = page.channels.filter(function (item) {
      return item.id !== channel.id;
    });
  }
  if (removingLocked && orderNo) {
    page.lockRecords = (page.lockRecords || []).filter(function (item) {
      return String(item.orderNo || "") !== String(orderNo);
    });
  }
  renderChannels();
  const payload = { accountId: accountId, patientId: patientId };
  if (slot) payload.slot = slot;
  api("/api/monitors/" + encodeURIComponent(channel.id) + "/patient", payload).then(function () {
    if (removingLocked && orderNo) {
      return api("/api/lock-records/delete", { orderNo: orderNo }).catch(function () {});
    }
  }).catch(function (error) {
    pendingDrop.delete(key);
    pendingDelete.delete(channel.id);
    alert(error.message);
  });
}

function dropLockRecord(recordId, orderNo, patientName) {
  const tip = "确定删除就诊人【" + (patientName || "该就诊人") + "】的这条成功记录吗？仅删除本地展示，不影响医院订单。";
  if (!window.confirm(tip)) return;
  const before = (page.lockRecords || []).slice();
  page.lockRecords = before.filter(function (item) {
    if (recordId && item.id) return String(item.id) !== String(recordId);
    if (orderNo) return String(item.orderNo || "") !== String(orderNo);
    return true;
  });
  renderChannels();
  api("/api/lock-records/delete", {
    id: recordId || "",
    orderNo: orderNo || ""
  }).catch(function (error) {
    page.lockRecords = before;
    renderChannels();
    alert(error.message || "删除失败");
  });
}

ui.channels.addEventListener("pointerdown", function (event) {
  const drop = event.target.closest("[data-drop-order]");
  if (drop) {
    const id = drop.getAttribute("data-drop-order") || "";
    const recordId = drop.getAttribute("data-record-id") || "";
    if (recordId || id.indexOf("record:") === 0) {
      dropLockRecord(
        recordId || id.replace(/^record:/, ""),
        drop.getAttribute("data-order-no") || "",
        drop.getAttribute("data-patient-name") || ""
      );
      return;
    }
    const channel = page.channels.find(function (item) {
      return item.id === id;
    });
    if (channel) {
      dropPatient(
        channel,
        drop.getAttribute("data-account-id"),
        drop.getAttribute("data-patient-id"),
        slotFromDropButton(drop)
      );
    }
    return;
  }
  const settings = event.target.closest("[data-settings]");
  if (settings) {
    const id = settings.getAttribute("data-settings");
    const channel = page.channels.find(function (item) {
      return item.id === id;
    });
    if (channel) openIntervalDialog(channel);
    return;
  }
  const stop = event.target.closest("[data-stop]");
  const start = event.target.closest("[data-start]");
  const remove = event.target.closest("[data-delete]");
  const button = stop || start || remove;
  if (!button) return;
  const id = button.getAttribute("data-stop") || button.getAttribute("data-start") || button.getAttribute("data-delete");
  const channel = page.channels.find(function (item) {
    return item.id === id;
  });
  if (stop) {
    if (pendingStop.has(id)) return;
    pendingStop.add(id);
    pendingStart.delete(id);
    if (channel) channel.status = "stopped";
    renderChannels();
    api("/api/monitors/" + encodeURIComponent(id) + "/stop", {}).catch(function (error) {
      pendingStop.delete(id);
      alert(error.message);
    });
    return;
  }
  if (start) {
    if (pendingStart.has(id)) return;
    pendingStart.add(id);
    pendingStop.delete(id);
    if (channel) channel.status = "running";
    renderChannels();
    api("/api/monitors/" + encodeURIComponent(id) + "/start", {}).catch(function (error) {
      pendingStart.delete(id);
      if (channel) channel.status = "stopped";
      renderChannels();
      alert(error.message);
    });
    return;
  }
  if (!window.confirm("确定删除该医生的记录吗？删除后不可恢复。")) return;
  if (pendingDelete.has(id)) return;
  pendingDelete.add(id);
  page.channels = page.channels.filter(function (item) {
    return item.id !== id;
  });
  renderChannels();
  api("/api/monitors/" + encodeURIComponent(id) + "/delete", {}).catch(function (error) {
    pendingDelete.delete(id);
    alert(error.message);
  });
});

function applyState(data) {
  ui.tokenState.textContent = data.pushTokenSet ? "已填写" : "未填写";
  page.channels = data.channels || [];
  page.hits = data.hits || [];
  page.lockRecords = data.lockRecords || [];
  if (Object.prototype.hasOwnProperty.call(data, "monitorPaused")) {
    page.monitorPaused = Boolean(data.monitorPaused);
  }
  if (data.proxy) applyProxyInfo(data.proxy);
  else paintProxyEntry();
  paintMonitorPause();
  noteLockAlarm(page.channels);
  renderChannels();
  renderOrderBox();
  if (page.proxy && page.proxy.ready && page.proxy.balance == null) {
    refreshProxyBalance().catch(function () {});
  }
}

ui.monitorPause.addEventListener("click", async function () {
  const pausing = !page.monitorPaused;
  ui.monitorPause.disabled = true;
  try {
    const data = await api(pausing ? "/api/monitors/pause" : "/api/monitors/resume", {});
    page.monitorPaused = Boolean(data.monitorPaused);
    paintMonitorPause();
    showToast(page.monitorPaused ? "已暂停全部监控和下单" : "已开启监控", page.monitorPaused ? "" : "ok");
  } catch (error) {
    alert(error.message);
  } finally {
    ui.monitorPause.disabled = false;
  }
});

let alarmCtx = null;
let alarmTimer = 0;
let knownLocks = null;

function ensureAudio() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!alarmCtx) alarmCtx = new AudioCtx();
  return alarmCtx;
}

function lockIdentity(channel, order) {
  return [channel.id, order.accountId || "", order.patientId || order.patientName || ""].join("\u0001");
}

function noteLockAlarm(channels) {
  const keys = new Set();
  (channels || []).forEach(function (channel) {
    (channel.orders || []).forEach(function (order) {
      if (order.locked) keys.add(lockIdentity(channel, order));
    });
  });
  if (!knownLocks) {
    knownLocks = keys;
    return;
  }
  let fresh = false;
  keys.forEach(function (key) {
    if (!knownLocks.has(key)) fresh = true;
  });
  knownLocks = keys;
  if (fresh) startAlarm();
}

function playAlarmPulse() {
  const ctx = alarmCtx;
  if (!ctx || ctx.state !== "running") return;
  const now = ctx.currentTime;
  [880, 1175].forEach(function (freq, index) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = now + index * 0.28;
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.22, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.22);
  });
}

function paintAlarm() {
  const playing = Boolean(alarmTimer);
  ui.alarmToggle.classList.toggle("playing", playing);
  ui.alarmToggle.setAttribute("aria-pressed", playing ? "true" : "false");
  ui.alarmLabel.textContent = playing ? "播放中" : "播放";
}

function startAlarm() {
  const ctx = ensureAudio();
  if (ctx && ctx.state === "suspended") ctx.resume();
  if (!alarmTimer) {
    alarmTimer = setInterval(playAlarmPulse, 1200);
    playAlarmPulse();
  }
  paintAlarm();
}

function stopAlarm() {
  if (alarmTimer) clearInterval(alarmTimer);
  alarmTimer = 0;
  paintAlarm();
}

document.addEventListener("pointerdown", function () {
  const ctx = ensureAudio();
  if (ctx && ctx.state === "suspended") ctx.resume();
}, true);

ui.alarmToggle.addEventListener("click", function () {
  if (alarmTimer) {
    stopAlarm();
    return;
  }
  const ctx = ensureAudio();
  if (ctx && ctx.state === "suspended") {
    ctx.resume().then(startAlarm).catch(startAlarm);
    return;
  }
  startAlarm();
});

const savedToken = sessionStorage.getItem("slot-push-token") || "";
if (savedToken) ui.pushToken.value = savedToken;

function listen() {
  // 监控 SSE 不做授权校验，避免实时推送被鉴权拖慢
  const source = new EventSource("/api/events");
  source.addEventListener("channels", function (event) {
    const data = JSON.parse(event.data);
    const arrived = new Set((data.channels || []).map(function (channel) {
      return channel.id;
    }));
    pendingDelete.forEach(function (id) {
      if (!arrived.has(id)) pendingDelete.delete(id);
    });
    pendingDrop.forEach(function (key) {
      const parts = key.split("\u0001");
      const found = (data.channels || []).find(function (channel) {
        return channel.id === parts[0];
      });
      if (!found) {
        pendingDrop.delete(key);
        return;
      }
      const order = (found.orders || []).find(function (item) {
        return String(item.accountId) === parts[1] && String(item.patientId) === parts[2];
      });
      if (!order) {
        pendingDrop.delete(key);
        return;
      }
      if (parts.length >= 4) {
        const still = (order.points || []).some(function (point) {
          return pointIdentity(point) === parts[3];
        });
        if (!still) pendingDrop.delete(key);
      }
    });
    page.channels = (data.channels || []).filter(function (channel) {
      return !pendingDelete.has(channel.id);
    }).map(function (channel) {
      channel.orders = (channel.orders || []).map(function (order) {
        if (pendingDrop.has(dropKey(channel.id, order.accountId, order.patientId))) return null;
        const keptPoints = (order.points || []).filter(function (point) {
          return !pendingDrop.has(dropKey(channel.id, order.accountId, order.patientId, point));
        });
        if ((order.points || []).length && !keptPoints.length && !order.locked) return null;
        if (keptPoints.length !== (order.points || []).length) {
          return Object.assign({}, order, { points: keptPoints });
        }
        return order;
      }).filter(Boolean);
      if (pendingStop.has(channel.id) && channel.status === "running") {
        channel.status = "stopped";
        return channel;
      }
      if (pendingStart.has(channel.id) && channel.status !== "running") {
        channel.status = "running";
        return channel;
      }
      pendingStop.delete(channel.id);
      pendingStart.delete(channel.id);
      return channel;
    });
    page.hits = data.hits || [];
    page.lockRecords = data.lockRecords || [];
    if (Object.prototype.hasOwnProperty.call(data, "monitorPaused")) {
      page.monitorPaused = Boolean(data.monitorPaused);
      paintMonitorPause();
    }
    noteLockAlarm(page.channels);
    renderChannels();
  });
  source.addEventListener("accounts", function (event) {
    const data = JSON.parse(event.data);
    page.accounts = data.accounts || [];
    if (data.activeId) page.activeAccountId = data.activeId;
    renderAccountSwitch();
  });
}

function bootApp() {
  if (appBooted) return;
  appBooted = true;
  authRedirecting = false;
  showAppShell();
  ensureFreezeTick();
  loadAccounts().catch(function (error) {
    ui.loginAccount.textContent = error.message;
  });
  loadFavorites();
  loadProxyConfig();
  loadWaitlistConfig().catch(function () {});
  syncAutoWaitlistOption();
  api("/api/state").then(function (data) {
    applyState(data);
    listen();
    if (savedToken && !data.pushTokenSet) {
      return api("/api/push-token", { token: savedToken }).then(function (result) {
        ui.tokenState.textContent = result.pushTokenSet ? "已填写" : "未填写";
      });
    }
  }).catch(function (error) {
    if (getAccessToken()) ui.tokenState.textContent = error.message;
    if (getAccessToken()) listen();
  });
}

async function verifyAccess() {
  const token = getAccessToken();
  if (!token) {
    showAuthGate("");
    return false;
  }
  const response = await fetch("/api/auth/verify", {
    headers: { Authorization: "Bearer " + token }
  });
  if (!response.ok) {
    setAccessToken("");
    showAuthGate("授权已失效，请重新输入口令");
    return false;
  }
  return true;
}

document.querySelector("#auth-form").addEventListener("submit", async function (event) {
  event.preventDefault();
  const message = document.querySelector("#auth-message");
  const input = document.querySelector("#auth-password");
  const button = document.querySelector("#auth-form button[type='submit']");
  message.textContent = "";
  button.disabled = true;
  try {
    const data = await api("/api/auth/login", { password: input.value });
    setAccessToken(data.token || "");
    authRedirecting = false;
    if (appBooted) showAppShell();
    else bootApp();
  } catch (error) {
    message.textContent = error.message || "授权失败";
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#auth-logout").addEventListener("click", function () {
  logoutAccess();
});

verifyAccess().then(function (ok) {
  if (ok) bootApp();
}).catch(function () {
  showAuthGate("授权校验失败，请重新输入口令");
});
