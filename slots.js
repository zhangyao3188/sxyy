function normDate(value) {
  if (value == null || value === "") return "";
  const text = String(value).trim();
  const matched = text.match(/(\d{4})[-/年](\d{1,2})[-/月](\d{1,2})/);
  if (!matched) return text;
  return matched[1] + "-" + matched[2].padStart(2, "0") + "-" + matched[3].padStart(2, "0");
}

function asHospitals(decoded) {
  if (Array.isArray(decoded)) return decoded;
  if (decoded && Array.isArray(decoded.result)) return decoded.result;
  if (decoded && Array.isArray(decoded.data)) return decoded.data;
  return [];
}

function flattenWorks(decoded) {
  const slots = [];
  asHospitals(decoded).forEach(function (hosp) {
    (hosp.doctorList || []).forEach(function (doc) {
      (doc.workinfo || []).forEach(function (day) {
        (day.workList || []).forEach(function (work) {
          slots.push({
            workId: work.id,
            workUid: work.id,
            scheduleWorkId: work.workid || "",
            workdate: work.workdate || day.workdate || day.wdate || "",
            weekinfo: work.weekinfo || day.weekinfo || "",
            periodcode: work.periodcode,
            periodname: work.periodname || "",
            availablecount: Number(work.availablecount || 0),
            endtreat: Number(work.endtreat || 0),
            hospitaluid: work.hospitaluid || doc.hospitaluid || hosp.hospitaluid || "",
            hospitalname: work.hospitalname || doc.hospitalname || hosp.hospitalname || "",
            deptuid: work.deptuid || doc.deptuid || "",
            deptname: work.deptname || doc.deptname || "",
            doctoruid: work.doctoruid || doc.id || "",
            orderprice: work.orderprice,
            noplace: work.noplace || "",
            accesstype: work.accesstype,
            orderparam: work.orderparam || ""
          });
        });
      });
    });
  });
  return slots;
}

function sameSlot(work, target) {
  if (normDate(work.workdate) !== normDate(target.workdate)) return false;
  if (!target.supplemented) {
    if (target.hospitaluid && work.hospitaluid && String(work.hospitaluid) !== String(target.hospitaluid)) return false;
    if (target.deptuid && work.deptuid && String(work.deptuid) !== String(target.deptuid)) return false;
  }
  if (target.periodcode != null && target.periodcode !== "" && work.periodcode != null && work.periodcode !== "") {
    return String(work.periodcode) === String(target.periodcode);
  }
  return String(work.periodname || "") === String(target.periodname || "");
}

function isOpen(work) {
  return Number(work.availablecount) > 0 && Number(work.endtreat) !== 1;
}

function slotKey(slot) {
  return [
    slot.hospitaluid || "",
    slot.deptuid || "",
    normDate(slot.workdate),
    slot.periodcode != null ? slot.periodcode : "",
    slot.periodname || ""
  ].join("|");
}

function workCell(work, day, period, fallback) {
  const date = normDate((work && work.workdate) || (day && (day.wdate || day.workdate)) || "");
  return {
    empty: !work,
    workdate: date,
    weekinfo: (work && work.weekinfo) || (day && day.weekinfo) || "",
    periodcode: period.periodcode,
    periodname: (work && work.periodname) || period.periodname,
    availablecount: work ? Number(work.availablecount || 0) : null,
    endtreat: work ? Number(work.endtreat || 0) : 0,
    hospitaluid: (work && work.hospitaluid) || fallback.hospitaluid || "",
    hospitalname: (work && work.hospitalname) || fallback.hospitalname || "",
    deptuid: (work && work.deptuid) || fallback.deptuid || "",
    deptname: (work && work.deptname) || fallback.deptname || "",
    doctoruid: (work && work.doctoruid) || fallback.doctoruid || "",
    workuid: work ? (work.id || work.workuid || "") : "",
    workUid: work ? (work.id || work.workuid || "") : "",
    scheduleWorkId: work ? (work.workid || "") : "",
    orderprice: work ? work.orderprice : "",
    noplace: work ? (work.noplace || "") : "",
    accesstype: work ? work.accesstype : "",
    orderparam: work ? (work.orderparam || "") : ""
  };
}

function workIdentity(work, date) {
  return [
    work.hospitaluid || "",
    work.deptuid || "",
    String(work.periodcode == null ? "" : work.periodcode),
    normDate(work.workdate || date)
  ].join("|");
}

function localToday() {
  const date = new Date();
  const pad = function (value) {
    return String(value).padStart(2, "0");
  };
  return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
}

function addDays(text, count) {
  const parts = String(text || "").split("-");
  if (parts.length < 3) return "";
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(date.getTime())) return "";
  date.setDate(date.getDate() + count);
  const pad = function (value) {
    return String(value).padStart(2, "0");
  };
  return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
}

function weekdayLabel(text) {
  const parts = String(text || "").split("-");
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][date.getDay()] || "";
}

function buildSupplementedBoard(fallback) {
  const anchor = localToday();
  const days = [];
  for (let i = 0; i < 15; i += 1) {
    const full = addDays(anchor, i);
    days.push({
      wdate: full,
      workdate: full.slice(5),
      weekinfo: weekdayLabel(full),
      today: i === 0 ? "1" : i === 1 ? "2" : ""
    });
  }
  const periods = [
    { periodcode: 1, periodname: "上午" },
    { periodcode: 3, periodname: "下午" }
  ];
  const columns = days.map(function (day) {
    return {
      workdate: day.wdate,
      weekinfo: day.weekinfo,
      label: day.today === "1" ? "今天" : day.today === "2" ? "明天" : day.workdate
    };
  });
  const rows = periods.map(function (period) {
    return days.map(function (day) {
      return {
        empty: true,
        supplemented: true,
        workdate: day.wdate,
        weekinfo: day.weekinfo,
        periodcode: period.periodcode,
        periodname: period.periodname,
        availablecount: null,
        endtreat: 0,
        hospitaluid: fallback.hospitaluid || "",
        hospitalname: fallback.hospitalname || "",
        deptuid: fallback.deptuid || "",
        deptname: fallback.deptname || "",
        doctoruid: fallback.doctoruid || "",
        workuid: "",
        workUid: "",
        scheduleWorkId: "",
        orderprice: "",
        noplace: "",
        accesstype: "",
        orderparam: ""
      };
    });
  });
  return [{
    hospitaluid: fallback.hospitaluid || "",
    hospitalname: fallback.hospitalname || "",
    deptuid: fallback.deptuid || "",
    deptname: fallback.deptname || "",
    supplemented: true,
    columns: columns,
    periods: periods,
    rows: rows
  }];
}

function buildBoards(decoded, doctorFallback) {
  const dayMap = new Map();
  let fallback = null;
  asHospitals(decoded).forEach(function (hosp) {
    (hosp.doctorList || []).forEach(function (doc) {
      if (!fallback) {
        fallback = {
          hospitaluid: doc.hospitaluid || hosp.hospitaluid || "",
          hospitalname: doc.hospitalname || hosp.hospitalname || "",
          deptuid: doc.deptuid || "",
          deptname: doc.deptname || "",
          doctoruid: doc.id || ""
        };
      }
      (doc.workinfo || []).forEach(function (day) {
        const date = normDate(day.wdate || day.workdate);
        if (!date) return;
        if (!dayMap.has(date)) {
          dayMap.set(date, {
            wdate: day.wdate || date,
            workdate: day.workdate,
            weekinfo: day.weekinfo || "",
            today: day.today,
            works: [],
            seen: new Set()
          });
        }
        const bucket = dayMap.get(date);
        (day.workList || []).forEach(function (work) {
          const key = workIdentity(work, date);
          if (bucket.seen.has(key)) return;
          bucket.seen.add(key);
          bucket.works.push(work);
        });
      });
    });
  });
  const days = Array.from(dayMap.values());
  if (!days.length) {
    const supFallback = fallback || (doctorFallback ? {
      hospitaluid: doctorFallback.hospitaluid || "",
      hospitalname: doctorFallback.hospitalname || "",
      deptuid: doctorFallback.deptuid || "",
      deptname: doctorFallback.deptname || "",
      doctoruid: doctorFallback.id || doctorFallback.doctoruid || ""
    } : null);
    return supFallback ? buildSupplementedBoard(supFallback) : [];
  }
  if (!fallback) return [];
  const anchor = (days.find(function (day) {
    return String(day.today) === "1";
  }) && normDate(days.find(function (day) {
    return String(day.today) === "1";
  }).wdate)) || localToday();
  const latest = days.reduce(function (max, day) {
    const date = normDate(day.wdate || day.workdate);
    return date > max ? date : max;
  }, "");
  const horizon = addDays(anchor, 14);
  if (latest && horizon && latest === addDays(anchor, 13)) {
    days.push({
      wdate: horizon,
      workdate: horizon.slice(5),
      weekinfo: weekdayLabel(horizon),
      today: "",
      works: [],
      seen: new Set(),
      pendingRelease: true
    });
  }
  const periodMap = new Map();
  periodMap.set("1", { periodcode: 1, periodname: "上午" });
  periodMap.set("3", { periodcode: 3, periodname: "下午" });
  days.forEach(function (day) {
    day.works.forEach(function (work) {
      if (work.periodcode == null || work.periodcode === "") return;
      const key = String(work.periodcode);
      if (!periodMap.has(key)) {
        periodMap.set(key, { periodcode: work.periodcode, periodname: work.periodname || key });
      }
    });
  });
  const preferred = ["1", "2", "3", "4"];
  const periods = [];
  preferred.forEach(function (key) {
    if (periodMap.has(key)) periods.push(periodMap.get(key));
  });
  periodMap.forEach(function (period, key) {
    if (preferred.indexOf(key) === -1) periods.push(period);
  });
  const columns = days.map(function (day) {
    const full = normDate(day.wdate || day.workdate);
    const today = String(day.today);
    return {
      workdate: full,
      weekinfo: day.weekinfo || "",
      label: today === "1" ? "今天" : today === "2" ? "明天" : (day.workdate || full.slice(5))
    };
  });
  const rows = periods.map(function (period) {
    return days.map(function (day, index) {
      const matches = day.works.filter(function (work) {
        return String(work.periodcode) === String(period.periodcode);
      });
      const work = matches.find(function (item) {
        return String(item.hospitaluid) === String(fallback.hospitaluid) && String(item.deptuid) === String(fallback.deptuid);
      }) || matches[0] || null;
      const cell = workCell(work, day, period, fallback);
      cell.workdate = columns[index].workdate || cell.workdate;
      if (day.pendingRelease) {
        cell.empty = false;
        cell.pendingRelease = true;
        cell.availablecount = null;
      }
      return cell;
    });
  });
  return [{
    hospitaluid: fallback.hospitaluid,
    hospitalname: fallback.hospitalname,
    deptuid: fallback.deptuid,
    deptname: fallback.deptname,
    columns: columns,
    periods: periods,
    rows: rows
  }];
}

module.exports = {
  normDate: normDate,
  asHospitals: asHospitals,
  flattenWorks: flattenWorks,
  sameSlot: sameSlot,
  isOpen: isOpen,
  slotKey: slotKey,
  buildBoards: buildBoards
};
