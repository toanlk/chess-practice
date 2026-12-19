/* ck-doc v2 — progressive enhancement for ck task files. The page reads fine without it:
   this script adds the sidebar navigation, the summary stats and the part dividers. */
(function () {
  "use strict";
  var meta = {};
  try {
    var node = document.getElementById("ck-meta");
    meta = node ? JSON.parse(node.textContent) : {};
  } catch (e) { meta = {}; }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function pad(n) { return n < 10 ? "0" + n : String(n); }

  var TYPE_LABEL = { bug: "Bug", feature: "Tính năng mới", task: "Task" };
  // Sections grouped into parts so the request and the proposed solution never blur together.
  var PARTS = [
    { id: "problem", label: "Vấn đề", lead: "Ticket yêu cầu gì và hệ thống hiện tại ra sao.",
      sections: ["request", "annotations", "analysis"] },
    { id: "solution", label: "Giải pháp đề xuất", lead: "Cách làm, quy tắc phải giữ, tiêu chí kiểm tra và task.",
      sections: ["solution", "runbook", "invariants", "acceptance", "tasks", "visual-spec", "subtasks"] },
    { id: "delivery", label: "Thực hiện", lead: "Thay đổi đã làm, kết quả kiểm tra và cập nhật tracker.",
      sections: ["changes", "verification", "jira"] }
  ];
  function partOf(name) {
    for (var i = 0; i < PARTS.length; i++) if (PARTS[i].sections.indexOf(name) !== -1) return PARTS[i];
    return null;
  }

  var acs = document.querySelectorAll("[data-ac]");
  var passed = document.querySelectorAll('[data-ac][data-status="pass"], [data-ac][data-status="n-a"]').length;
  var tasks = document.querySelectorAll("[data-task]");
  var done = document.querySelectorAll('[data-task][data-done="true"]').length;
  var verify = meta.verify || {};

  function nextCommand(m) {
    if (!m.key) return "";
    if (m.status === "analyzed") return m.lane === "standard" ? "/task " + m.key + " (rồi trả lời confirm)" : "/fix " + m.key;
    if (m.status === "confirmed" || m.status === "in-progress") return "/build " + m.key;
    if (m.status === "done" && !(m.jira && m.jira.comment_id) && /^jira:|^redmine:/.test(m.source || "")) return "/ship " + m.key;
    if (m.status === "stopped" && m.verify && m.verify.report) return m.verify.report;
    return "";
  }

  // type tag in the eyebrow
  var eyebrow = document.querySelector(".ck-eyebrow");
  if (eyebrow && TYPE_LABEL[meta.type] && !eyebrow.querySelector(".ck-type")) {
    eyebrow.insertBefore(el("span", "ck-type " + meta.type, TYPE_LABEL[meta.type]), eyebrow.firstChild);
  }

  // status badges + summary stats
  var status = document.querySelector("[data-ck-status]");
  if (status) {
    var tone = { done: "ok", stopped: "bad", confirmed: "warn", "in-progress": "warn" };
    var badges = [
      ["lane: " + (meta.lane || "?"), ""],
      ["status: " + (meta.status || "?"), tone[meta.status] || ""]
    ];
    if (meta.agent_hint === "local-ok") badges.push(["local model OK", "ok"]);
    badges.forEach(function (b) { status.appendChild(el("span", "ck-badge " + b[1], b[0])); });

    var next = nextCommand(meta);
    if (next) {
      var wrap = el("span", "ck-next");
      wrap.appendChild(el("span", "ck-badge", "tiếp theo: " + next));
      var btn = el("button", null, "Copy");
      btn.type = "button";
      btn.addEventListener("click", function () {
        if (navigator.clipboard) navigator.clipboard.writeText(next).then(function () { btn.textContent = "Đã copy"; }, function () {});
      });
      wrap.appendChild(btn);
      status.appendChild(wrap);
    }

    var stats = [];
    if (meta.lane === "parent") {
      var subs = document.querySelectorAll("[data-subtask]");
      var closed = document.querySelectorAll('[data-subtask][data-state="done"], [data-subtask][data-state="skipped"]').length;
      stats.push([closed + "/" + subs.length, "Subtask đã xong"]);
    } else if (meta.lane !== "legacy") {
      stats.push([passed + "/" + acs.length, "Tiêu chí đạt"]);
      stats.push([done + "/" + tasks.length, "Task hoàn thành"]);
      stats.push([verify.result || "—", "Kiểm tra · vòng " + (verify.rounds || 0) + "/" + (verify.max_rounds || 2)]);
    }
    if (stats.length) {
      var row = el("div", "ck-stats");
      stats.forEach(function (s) {
        var cell = el("div", "ck-stat");
        cell.appendChild(el("b", null, s[0]));
        cell.appendChild(el("span", null, s[1]));
        row.appendChild(cell);
      });
      status.parentNode.insertBefore(row, status.nextSibling);
    }
  }

  // subtask chips (lane + state)
  document.querySelectorAll("tr[data-subtask]").forEach(function (row) {
    var cell = row.querySelector("td");
    if (!cell) return;
    ["data-lane", "data-state"].forEach(function (name) {
      var value = row.getAttribute(name);
      if (value) cell.appendChild(el("span", "ck-chip " + value, value));
    });
  });

  // numbered section headings + part dividers + sidebar navigation
  var main = document.querySelector(".ck-main");
  var header = document.querySelector(".ck-header");
  var sections = main ? main.querySelectorAll("section[data-section]") : [];
  if (main && header && sections.length && !document.querySelector(".ck-layout")) {
    var nav = el("nav", "ck-nav");
    nav.setAttribute("aria-label", "Mục lục");
    var links = [];
    var lastPart = null;
    var partNo = 0;
    Array.prototype.forEach.call(sections, function (s, i) {
      var name = s.getAttribute("data-section");
      if (!s.id) s.id = "s-" + name;
      var part = partOf(name);
      if (part && part !== lastPart) {
        partNo += 1;
        var divider = el("div", "ck-part");
        divider.setAttribute("data-part", part.id);
        divider.id = "part-" + part.id;
        divider.appendChild(el("p", "ck-part-no", "Phần " + partNo));
        divider.appendChild(el("h2", null, part.label));
        divider.appendChild(el("p", "ck-part-lead", part.lead));
        s.parentNode.insertBefore(divider, s);
        nav.appendChild(el("p", "ck-nav-group " + part.id, part.label));
      }
      if (part) s.setAttribute("data-part", part.id);
      lastPart = part || lastPart;

      var h = s.querySelector("h2");
      var title = h ? h.textContent : name;
      if (h && !h.querySelector(".ck-num")) h.insertBefore(el("span", "ck-num", pad(i + 1)), h.firstChild);
      var a = el("a");
      a.href = "#" + s.id;
      a.appendChild(el("span", null, pad(i + 1)));
      a.appendChild(document.createTextNode(title));
      nav.appendChild(a);
      links.push([s, a]);
    });

    var side = el("aside", "ck-sidebar");
    var brand = el("div", "ck-brand");
    brand.appendChild(document.createTextNode(meta.key || document.title));
    brand.appendChild(el("small", null, (TYPE_LABEL[meta.type] || "Task file") + (meta.lane ? " · " + meta.lane : "")));
    side.appendChild(brand);
    side.appendChild(nav);
    if (tasks.length) {
      var foot = el("div", "ck-side-note");
      var label = el("div", "ck-progress-label");
      label.appendChild(el("span", null, "Tiến độ task"));
      label.appendChild(el("b", null, done + "/" + tasks.length));
      foot.appendChild(label);
      var bar = el("progress");
      bar.max = tasks.length;
      bar.value = done;
      foot.appendChild(bar);
      if (meta.updated_at) foot.appendChild(el("p", null, "Cập nhật " + String(meta.updated_at).slice(0, 16).replace("T", " ")));
      side.appendChild(foot);
    }

    var layout = el("div", "ck-layout");
    var content = el("div", "ck-content");
    header.parentNode.insertBefore(layout, header);
    layout.appendChild(side);
    layout.appendChild(content);
    content.appendChild(header);
    content.appendChild(main);

    // highlight the section being read: the last one whose top passed 25% of the viewport
    var current = null;
    var ticking = false;
    function markCurrent() {
      ticking = false;
      var line = window.innerHeight * 0.25;
      var active = links[0];
      links.forEach(function (pair) { if (pair[0].getBoundingClientRect().top <= line) active = pair; });
      if (!active || active[1] === current) return;
      if (current) current.removeAttribute("aria-current");
      current = active[1];
      current.setAttribute("aria-current", "true");
      // phone layout: the nav is a horizontal strip, keep the active link visible
      if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft = current.offsetLeft - nav.offsetLeft - 24;
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; setTimeout(markCurrent, 60); }
    }, { passive: true });
    markCurrent();
  }

  // AC filter
  var acSection = document.querySelector('[data-section="acceptance"]');
  if (acSection && acSection.querySelectorAll("[data-ac]").length > 3) {
    var filter = el("div", "ck-filter");
    ["all", "pending", "pass", "fail", "blocked"].forEach(function (f) {
      var b = el("button", null, f);
      b.type = "button";
      b.setAttribute("aria-pressed", f === "all" ? "true" : "false");
      b.addEventListener("click", function () {
        filter.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        acSection.querySelectorAll("[data-ac]").forEach(function (li) {
          li.hidden = !(f === "all" || li.getAttribute("data-status") === f);
        });
      });
      filter.appendChild(b);
    });
    var h2 = acSection.querySelector("h2");
    acSection.insertBefore(filter, h2 ? h2.nextSibling : acSection.firstChild);
  }
})();
