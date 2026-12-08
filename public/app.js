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
  accountAvatar: document.querySelector("#account-avatar"),
  scanHint: document.querySelector("#scan-hint"),
  accountMask: document.querySelector("#account-mask"),
  accountCurrent: document.querySelector("#account-current"),
  accountList: document.querySelector("#account-list"),
  accountClose: document.querySelector("#account-close"),
  clearAccount: document.querySelector("#clear-account"),
  loginAccount: document.querySelector("#login-account"),
  loginMask: document.querySelector("#login-mask"),
  loginMessage: document.querySelector("#login-message"),
  loginQr: document.querySelector("#login-qr"),
  loginRefresh: document.querySelector("#login-refresh"),
  loginClose: document.querySelector("#login-close"),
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
  searching: false,
  submitting: false,
  activeId: "",
  doctor: null,
  boards: [],
  selected: new Set(),
  channels: [],
  monitorTab: "running",
  hits: [],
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
  scanTimer: 0,
  scanId: "",
  monitorPaused: false
};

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

function renderDoctors() {
  ui.doctorList.replaceChildren();
  if (!page.doctors.length) {
    ui.doctorList.append(el("p", "empty", "没有医生结果"));
    return;
  }
  page.doctors.forEach(function (doctor) {
    const card = el("button", "doctor-card" + (String(page.activeId) === String(doctor.id) ? " active" : ""));
    card.type = "button";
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
    card.addEventListener("click", function () {
      loadSchedule(doctor);
    });
    ui.doctorList.append(card);
  });
}

function cellText(cell, board) {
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
  ui.schedule.append(head);

  if (!page.boards.length) {
    ui.schedule.append(el("p", "empty", "暂无排班"));
    syncActions();
    return;
  }

  page.boards.forEach(function (board) {
    const box = el("div", "point");
    box.append(el("h3", "", [board.hospitalname, board.deptname].filter(Boolean).join(" · ") || "排班"));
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
        const button = el("button", "cell-btn" + (cell.pendingRelease ? " pending" : "") + (page.selected.has(key) ? " checked" : ""), cellText(cell, board));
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
      const stateText = success
        ? ("已锁号" + (item.orderNo ? " " + item.orderNo : "") + "（有号继续抢）")
        : (item.blocked ? "已停止监控" : "有号后随机锁号");
      const person = el("li", "order-person");
      const head = el("div", "order-head");
      const main = el("div", "order-main");
      if (item.accountName) main.append(el("span", "", "微信：" + item.accountName));
      main.append(el("span", "", "就诊人：" + (item.patientName || "")));
      main.append(el("span", success ? "success-time" : "", stateText));
      if (success) {
        const lockedText = successSlotText(item);
        if (lockedText) main.append(el("span", "", lockedText));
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
  page.channels.forEach(function (channel) {
    (channel.orders || []).forEach(function (order) {
      // 监控中通道里的锁号成功，也要出现在「已成功」
      if (isLockSuccess(order)) rows.push({ channel: channel, order: order });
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

function successSlotText(order) {
  const slot = order.lockedSlot || {};
  const line = [slot.hospitalname, slot.deptname, slot.workdate, slot.periodname, slot.starttime].filter(Boolean).join(" ");
  if (line) return line;
  const point = (order.points || [])[0] || {};
  return [point.hospitalname, point.deptname, point.workdate, point.periodname, point.starttime].filter(Boolean).join(" ");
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
  if (order.accountName) main.append(el("span", "", "微信：" + order.accountName));
  main.append(el("span", "", "就诊人：" + (order.patientName || "")));
  if (order.orderNo) main.append(el("span", "success-time", "订单号：" + order.orderNo));
  const slotText = successSlotText(order);
  if (slotText) main.append(el("span", "", slotText));
  const monitoring = stillMonitoring(channel);
  if (monitoring) main.append(el("span", "", "对应监控仍在进行，有号会继续抢"));
  const drop = el("button", "order-drop", "删除");
  drop.type = "button";
  drop.setAttribute("data-drop-order", channel.id);
  drop.setAttribute("data-account-id", order.accountId || "");
  drop.setAttribute("data-patient-id", order.patientId || "");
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

function paintAccountButton(account) {
  ui.accountAvatar.replaceChildren();
  ui.accountAvatar.classList.remove("expired");
  ui.scanHint.classList.add("hidden");
  if (!account) {
    ui.accountAvatar.append(el("span", "face-letter", "+"));
    ui.accountAvatar.setAttribute("aria-label", "登录下单账号");
    return;
  }
  ui.accountAvatar.append(el("span", "face-letter", (account.nickname || "微").slice(0, 1)));
  ui.accountAvatar.append(accountImage(account));
  ui.accountAvatar.setAttribute("aria-label", account.scanExpired ? "微信登录已过期，请重新扫码" : (account.nickname || "微信账号"));
  ui.accountAvatar.classList.toggle("expired", Boolean(account.scanExpired));
  ui.scanHint.classList.toggle("hidden", !account.scanExpired);
}

function renderAccountDialog(current) {
  ui.accountCurrent.replaceChildren();
  ui.accountList.replaceChildren();
  if (!current) return;
  const face = el("div", "face");
  face.append(el("span", "face-letter", (current.nickname || "微").slice(0, 1)));
  face.append(accountImage(current));
  ui.accountCurrent.append(face, el("p", "name", current.nickname || "微信用户"));
  if (current.scanExpired) {
    face.classList.add("expired");
    ui.accountCurrent.append(el("p", "scan-hint-text", current.scanMessage || "微信登录已过期，请重新扫码"));
  }
  ui.loginAccount.textContent = current.scanExpired ? "重新扫码" : "添加账号";
  if (page.accounts.length < 2) return;
  page.accounts.forEach(function (account) {
    const button = el("button", "mini-avatar" + (String(account.id) === String(current.id) ? " checked" : "") + (account.scanExpired ? " expired" : ""));
    button.type = "button";
    button.title = account.nickname || "微信用户";
    button.append(el("span", "face-letter", (account.nickname || "微").slice(0, 1)));
    button.append(accountImage(account));
    button.addEventListener("click", function () {
      if (String(account.id) === String(page.activeAccountId)) return;
      page.activeAccountId = String(account.id);
      page.pickedPatients = new Set();
      api("/api/accounts/active", { id: page.activeAccountId }).then(function () {
        renderAccountSwitch();
      }).catch(function (error) {
        alert(error.message);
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
    row.append(el("span", "who", account.nickname || record.nickname || "微信用户"));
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

ui.accountAvatar.addEventListener("click", function () {
  if (!activeAccount()) {
    openLogin();
    return;
  }
  ui.accountMask.classList.remove("hidden");
});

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
      workuid: slot.workuid || "",
      accesstype: slot.accesstype,
      orderparam: slot.orderparam || ""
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
    const ids = new Set(page.patients.map(function (person) {
      return String(person.userid);
    }));
    Array.from(page.pickedPatients).forEach(function (id) {
      if (!ids.has(id)) page.pickedPatients.delete(id);
    });
  } catch (error) {
    alert(error.message);
  } finally {
    page.refreshingPatients = false;
    renderOrderBox();
  }
}

function renderOrderBox() {
  const box = ui.orderBox;
  if (!page.activeAccountId) {
    box.classList.add("hidden");
    box.replaceChildren();
    return;
  }
  box.classList.remove("hidden");
  box.replaceChildren();
  const head = el("div", "patient-head");
  head.append(el("h3", "", "就诊人"));
  const refresh = el("button", "icon-btn" + (page.refreshingPatients ? " busy" : ""));
  refresh.type = "button";
  refresh.setAttribute("aria-label", "刷新就诊人");
  refresh.disabled = page.refreshingPatients;
  refresh.append(refreshIcon());
  refresh.addEventListener("click", refreshPatientList);
  head.append(refresh);
  box.append(head);
  if (!page.patients.length) {
    box.append(el("p", "empty", "这个账号还没有就诊人"));
    return;
  }
  const people = el("div", "patient-list");
  page.patients.forEach(function (person) {
    const id = String(person.userid);
    const card = el("button", "patient-card" + (page.pickedPatients.has(id) ? " checked" : ""));
    card.type = "button";
    card.append(el("span", "who", person.username || "就诊人"));
    if (person.userelation) card.append(el("span", "tag", person.userelation));
    card.addEventListener("click", function () {
      if (page.pickedPatients.has(id)) page.pickedPatients.delete(id);
      else page.pickedPatients.add(id);
      card.classList.toggle("checked", page.pickedPatients.has(id));
    });
    people.append(card);
  });
  box.append(people);
}

ui.clearAccount.addEventListener("click", function () {
  const account = activeAccount();
  if (!account) return;
  const name = account.nickname || "该微信账号";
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

function showScan(session) {
  ui.loginMessage.textContent = session.message || "";
  if (session.qrImage) {
    ui.loginQr.src = session.qrImage;
    ui.loginQr.classList.remove("hidden");
  }
  ui.loginRefresh.classList.toggle("hidden", session.status !== "error");
  if (session.status === "done") {
    clearTimeout(page.scanTimer);
    ui.loginMask.classList.add("hidden");
    loadAccounts().catch(function (error) {
      alert(error.message);
    });
  }
}

async function refreshQr() {
  clearTimeout(page.scanTimer);
  page.scanId = "";
  ui.loginQr.classList.add("hidden");
  ui.loginRefresh.classList.add("hidden");
  ui.loginMessage.textContent = "正在获取二维码…";
  const session = await api("/api/accounts/scan", {});
  page.scanId = session.id;
  showScan(session);
  pollScan();
}

async function pollScan() {
  clearTimeout(page.scanTimer);
  if (!page.scanId || ui.loginMask.classList.contains("hidden")) return;
  try {
    const session = await api("/api/accounts/scan/" + encodeURIComponent(page.scanId));
    showScan(session);
    if (session.status === "done" || session.status === "error") return;
  } catch (error) {
    ui.loginMessage.textContent = error.message;
    ui.loginRefresh.classList.remove("hidden");
    return;
  }
  page.scanTimer = setTimeout(pollScan, 1200);
}

function openLogin() {
  ui.accountMask.classList.add("hidden");
  ui.loginMask.classList.remove("hidden");
  refreshQr().catch(function (error) {
    ui.loginMessage.textContent = error.message;
    ui.loginRefresh.classList.remove("hidden");
  });
}

ui.loginAccount.addEventListener("click", openLogin);

ui.loginClose.addEventListener("click", function () {
  clearTimeout(page.scanTimer);
  ui.loginMask.classList.add("hidden");
});

ui.loginRefresh.addEventListener("click", function () {
  refreshQr().catch(function (error) {
    ui.loginMessage.textContent = error.message;
  });
});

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
      intervalSeconds: Number(ui.interval.value) || 1
    };
    if (page.activeAccountId) {
      const patients = page.patients.filter(function (person) {
        return page.pickedPatients.has(String(person.userid));
      });
      if (!patients.length) throw new Error("请选择就诊人");
      const points = periodPoints(selected);
      payload.orders = {
        accountId: page.activeAccountId,
        patients: patients,
        points: points
      };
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
    renderSchedule();
    showToast("已提交监控：" + selected.length + " 个号源", "success");
    if (mobileQuery.matches) setStep(3);
  } catch (error) {
    alert(error.message);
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
  const slotText = slot
    ? [slot.hospitalname, slot.deptname, slot.workdate, slot.periodname].filter(Boolean).join(" ")
    : "";
  const tip = slotText
    ? "确定删除就诊人【" + patientName + "】的时段【" + slotText + "】吗？删除后不可恢复。"
    : "确定删除就诊人【" + patientName + "】的这条记录吗？删除后不可恢复。";
  if (!window.confirm(tip)) return;
  pendingDrop.add(key);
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
  renderChannels();
  const payload = { accountId: accountId, patientId: patientId };
  if (slot) payload.slot = slot;
  api("/api/monitors/" + encodeURIComponent(channel.id) + "/patient", payload).catch(function (error) {
    pendingDrop.delete(key);
    pendingDelete.delete(channel.id);
    alert(error.message);
  });
}

ui.channels.addEventListener("pointerdown", function (event) {
  const drop = event.target.closest("[data-drop-order]");
  if (drop) {
    const id = drop.getAttribute("data-drop-order");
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
  if (Object.prototype.hasOwnProperty.call(data, "monitorPaused")) {
    page.monitorPaused = Boolean(data.monitorPaused);
  }
  paintMonitorPause();
  noteLockAlarm(page.channels);
  renderChannels();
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
  loadAccounts().catch(function (error) {
    ui.loginAccount.textContent = error.message;
  });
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
