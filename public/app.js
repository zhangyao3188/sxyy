const ui = {
  pushToken: document.querySelector("#push-token"),
  tokenState: document.querySelector("#token-state"),
  keyword: document.querySelector("#keyword"),
  doctorList: document.querySelector("#doctor-list"),
  loadMore: document.querySelector("#load-more"),
  schedule: document.querySelector("#schedule"),
  start: document.querySelector("#start-monitor"),
  selectAll: document.querySelector("#select-all"),
  interval: document.querySelector("#interval"),
  channels: document.querySelector("#channels")
};

const page = {
  keyword: "",
  page: 1,
  doctors: [],
  activeId: "",
  doctor: null,
  boards: [],
  selected: new Set(),
  channels: [],
  hits: []
};

const pendingStop = new Set();
const pendingStart = new Set();
const pendingDelete = new Set();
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

async function api(path, body) {
  const response = await fetch(path, {
    method: body == null ? "GET" : "POST",
    headers: body == null ? {} : { "Content-Type": "application/json" },
    body: body == null ? undefined : JSON.stringify(body)
  });
  const data = await response.json().catch(function () {
    return { message: "服务没有返回 JSON" };
  });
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
  const cells = allCells();
  const allOn = cells.length > 0 && cells.every(function (cell) {
    return page.selected.has(slotIdentity(cell));
  });
  ui.selectAll.disabled = cells.length === 0;
  ui.selectAll.textContent = allOn ? "取消全选" : "全选";
  ui.start.disabled = page.selected.size === 0;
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
    const place = [doctor.hospitalname, doctor.deptname].filter(Boolean).join(" · ");
    const title = el("div", "title-line");
    const nameText = [doctor.doctorname || "未命名", doctor.doctorrank].filter(Boolean).join(" ");
    title.append(el("span", "name", doctor.doctorname || "未命名"));
    if (doctor.doctorrank) title.append(el("span", "rank", doctor.doctorrank));
    title.title = nameText;
    info.append(title);
    const sub = el("div", "sub", place);
    sub.title = place;
    info.append(sub);
    if (doctor.skill) {
      const skill = el("div", "skill", doctor.skill);
      skill.title = doctor.skill;
      info.append(skill);
    }
    card.title = [nameText, place, doctor.skill].filter(Boolean).join("\n");
    info.className = "info";
    card.append(info);
    card.addEventListener("click", function () {
      loadSchedule(doctor);
    });
    ui.doctorList.append(card);
  });
}

function cellText(cell, board) {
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
        const button = el("button", "cell-btn" + (page.selected.has(key) ? " checked" : ""), cellText(cell, board));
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

function statusLabel(status) {
  if (status === "running") return "监控中";
  if (status === "hit") return "监控成功，已停止";
  if (status === "error") return "出错";
  return "已停止";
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
    header.append(who);
    header.append(el("span", "status"));
    card.append(header);
  }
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
  const showWatch = channel.status !== "hit" && channel.watch && channel.watch.length;
  if (showWatch) {
    if (!list) {
      list = el("ul", "watch");
      const stop = card.querySelector("[data-stop]");
      if (stop) card.insertBefore(list, stop);
      else card.append(list);
    }
    list.replaceChildren();
    channel.watch.forEach(function (item) {
      list.append(el("li", "", watchText(item)));
    });
  } else if (list) {
    list.remove();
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
    }
  }
}

function renderChannels() {
  const visible = page.channels.filter(function (item) {
    return item.status === "running" || item.status === "error" || item.status === "stopped" || item.status === "hit";
  });
  if (!visible.length) {
    ui.channels.replaceChildren(el("p", "empty", "还没有监控通道。"));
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
  ui.channels.querySelectorAll("[data-channel]").forEach(function (card) {
    if (!seen.has(card.getAttribute("data-channel"))) card.remove();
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

async function searchDoctors() {
  try {
    const result = await api("/api/doctors/search", { keyword: page.keyword, page: page.page });
    if (page.page === 1) page.doctors = result.doctors;
    else page.doctors = page.doctors.concat(result.doctors);
    ui.loadMore.classList.toggle("hidden", result.doctors.length < 20);
    renderDoctors();
  } catch (error) {
    alert(error.message);
  }
}

async function loadSchedule(doctor) {
  page.activeId = doctor.id;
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

ui.selectAll.addEventListener("click", function () {
  const cells = allCells();
  const allOn = cells.length > 0 && cells.every(function (cell) {
    return page.selected.has(slotIdentity(cell));
  });
  if (allOn) page.selected = new Set();
  else {
    page.selected = new Set(cells.map(function (cell) {
      return slotIdentity(cell);
    }));
  }
  renderSchedule();
});

ui.start.addEventListener("click", async function () {
  if (!page.doctor) return;
  const seen = new Set();
  const selected = allCells().filter(function (slot) {
    const key = slotIdentity(slot);
    if (!page.selected.has(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  try {
    await api("/api/monitors", {
      doctor: page.doctor,
      slots: selected,
      intervalSeconds: Number(ui.interval.value) || 1
    });
    if (mobileQuery.matches) setStep(3);
  } catch (error) {
    alert(error.message);
  }
});

ui.channels.addEventListener("pointerdown", function (event) {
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
  renderChannels();
}

const savedToken = sessionStorage.getItem("slot-push-token") || "";
if (savedToken) ui.pushToken.value = savedToken;

function listen() {
  const source = new EventSource("/api/events");
  source.addEventListener("channels", function (event) {
    const data = JSON.parse(event.data);
    const arrived = new Set((data.channels || []).map(function (channel) {
      return channel.id;
    }));
    pendingDelete.forEach(function (id) {
      if (!arrived.has(id)) pendingDelete.delete(id);
    });
    page.channels = (data.channels || []).filter(function (channel) {
      return !pendingDelete.has(channel.id);
    }).map(function (channel) {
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
    renderChannels();
  });
}

api("/api/state").then(function (data) {
  applyState(data);
  listen();
  if (savedToken && !data.pushTokenSet) {
    return api("/api/push-token", { token: savedToken }).then(function (result) {
      ui.tokenState.textContent = result.pushTokenSet ? "已填写" : "未填写";
    });
  }
}).catch(function (error) {
  ui.tokenState.textContent = error.message;
  listen();
});
