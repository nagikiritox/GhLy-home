(function () {
  "use strict";

  const cfg = window.SITE_CONFIG || {};
  const users = cfg.users || {};
  const cloud = window.GhLyCloud || { enabled: false };
  let cloudSaveTimer = null;
  const KEY = "gl-joint-archive-v4";
  const LEGACY_KEY = "gl-joint-archive-v3";
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  const defaultMoods = ["开心", "伤心", "焦虑", "愤怒", "烦躁", "平静", "期待", "寂寞", "思念"];
  const defaults = () => ({
    current: null,
    bound: false,
    moods: [...defaultMoods],
    profiles: {
      gh: { name: "GH", avatar: "", signature: "", wallpaper: "", info: { phone: "", email: "", wechat: "", qq: "", address: "" } },
      ly: { name: "LY", avatar: "", signature: "", wallpaper: "", info: { phone: "", email: "", wechat: "", qq: "", address: "" } },
    },
    spaces: {
      gh: { diary: [], timeline: [] },
      ly: { diary: [], timeline: [] },
    },
    shared: { album: [], anniversary: [], events: [], messages: [], music: [], watch: [] },
  });

  function mergeState(saved) {
    const base = defaults();
    const merged = {
      ...base,
      ...saved,
      moods: Array.isArray(saved.moods) && saved.moods.length ? saved.moods : base.moods,
      profiles: { ...base.profiles },
      spaces: { ...base.spaces },
      shared: { ...base.shared, ...(saved.shared || {}) },
    };
    for (const id of ["gh", "ly"]) {
      merged.profiles[id] = {
        ...base.profiles[id],
        ...(saved.profiles?.[id] || {}),
        info: { ...base.profiles[id].info, ...(saved.profiles?.[id]?.info || {}) },
      };
      merged.spaces[id] = { ...base.spaces[id], ...(saved.spaces?.[id] || {}) };
    }
    return merged;
  }

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (saved && saved.profiles && saved.spaces && saved.shared) return mergeState(saved);
      const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) || "null");
      if (legacy && legacy.profiles && legacy.spaces && legacy.shared) return mergeState(legacy);
    } catch (e) {}
    return defaults();
  }

  let state = loadState();
  let route = { view: "home" };

  function saveState() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      return false;
    }
    if (cloud.enabled && state.cloud?.userId) {
      clearTimeout(cloudSaveTimer);
      cloudSaveTimer = setTimeout(() => {
        cloud.saveState(state).catch((error) => console.warn("[GhLyCloud] save failed:", error.message));
      }, 450);
    }
    return true;
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function profile(id) {
    const base = users[id] || {};
    const local = state.profiles[id] || {};
    return {
      ...base,
      ...local,
      name: local.name || base.name || "UNKNOWN",
      avatar: local.avatar || "",
      signature: local.signature || "",
      wallpaper: local.wallpaper || "",
      info: { phone: "", email: "", wechat: "", qq: "", address: "", ...(local.info || {}) },
    };
  }

  function currentUser() {
    return state.current ? profile(state.current) : null;
  }

  function partnerId() {
    if (!state.current || !state.bound) return null;
    return state.current === "gh" ? "ly" : "gh";
  }

  function partnerUser() {
    const id = partnerId();
    return id ? profile(id) : null;
  }

  function setText(id, value) {
    const node = document.getElementById(id);
    if (node) node.textContent = value;
  }

  function setStateLabel(node, text, live) {
    if (!node) return;
    node.textContent = text;
    node.classList.toggle("is-live", Boolean(live));
  }

  function avatarHtml(user) {
    if (!user) return "?";
    return user.avatar
      ? `<img src="${escapeHtml(user.avatar)}" alt="${escapeHtml(user.name)} 的头像">`
      : escapeHtml(user.name.slice(0, 1));
  }

  function setAvatar(node, user) {
    if (!node) return;
    node.innerHTML = avatarHtml(user);
  }

  function updateUI() {
    const me = currentUser();
    const partner = partnerUser();
    const guestPanel = $("#guestPanel");
    const userPanel = $("#userPanel");
    if (guestPanel) guestPanel.hidden = Boolean(me);
    if (userPanel) userPanel.hidden = !me;

    const loginTrigger = $("#loginTrigger");
    if (loginTrigger) loginTrigger.innerHTML = me ? `${escapeHtml(me.name)} / 空间 <span>↗</span>` : "登录 <span>↗</span>";

    const logout = $("#logoutBtn");
    if (logout) logout.hidden = !me;

    setText("authStatus", me ? "AUTHORIZED" : "UNAUTHORIZED");
    $("#authStatus")?.classList.toggle("is-auth", Boolean(me));

    if (me) {
      setText("currentAvatar", me.avatar ? "" : me.name.slice(0, 1));
      $("#currentAvatar").innerHTML = avatarHtml(me);
      setText("currentName", me.name);
      setText("bindingStatus", partner ? `${partner.name} / LINKED` : "未绑定");
      $("#bindingStatus")?.classList.toggle("is-linked", Boolean(partner));
      setText("myCode", state.cloud?.bindCode || me.code || "---");
    } else {
      setText("myCode", "---");
    }

    setText("leftLabel", me ? me.label : "SUBJECT A");
    setText("leftState", me ? "AUTHORIZED" : "UNAUTHORIZED");
    setAvatar($("#leftAvatar"), me);
    setText("leftName", me ? me.name : "未登录");
    setText("leftRole", me ? me.role : "NO IDENTITY SIGNAL");
    setText("leftId", me ? `RL-${me.id.toUpperCase()}-07` : "---");
    setText("leftClearance", me ? me.clearance : "--");
    setText("leftLink", partner ? `LINKED / ${partner.name}` : "UNBOUND");
    setStateLabel($("#leftState"), me ? "AUTHORIZED" : "UNAUTHORIZED", Boolean(me));

    setText("rightLabel", partner ? partner.label : "SUBJECT B");
    setText("rightState", partner ? "LINKED" : "WAITING");
    setAvatar($("#rightAvatar"), partner);
    setText("rightName", partner ? partner.name : "未绑定");
    setText("rightRole", partner ? partner.role : "NO PARTNER SIGNAL");
    setText("rightId", partner ? `RL-${partner.id.toUpperCase()}-07` : "---");
    setText("rightClearance", partner ? partner.clearance : "--");
    setText("rightLink", partner ? "READ ONLY" : "LOCKED");
    setStateLabel($("#rightState"), partner ? "LINKED" : "WAITING", Boolean(partner));

    const enterLeft = $("#enterLeft");
    const enterRight = $("#enterRight");
    if (enterLeft) enterLeft.disabled = !me;
    if (enterRight) enterRight.disabled = !partner;

    const bind = $("#bindBtn");
    if (bind) bind.hidden = Boolean(partner);
    const sideBind = $("#bindBtnSide");
    if (sideBind) sideBind.hidden = !me || Boolean(partner);

    const sharedBtn = $("#enterShared");
    if (sharedBtn) sharedBtn.disabled = !me || !partner;
    setText("sharedBtnText", !me ? "先登录" : !partner ? "等待绑定" : "进入共同空间");
    $("#sharedEntry")?.classList.toggle("is-locked", !me || !partner);
  }

  function openDialog(dialog) {
    if (!dialog) return;
    dialog.showModal();
    document.body.classList.add("has-modal");
  }

  function closeDialog(dialog) {
    if (!dialog) return;
    dialog.close();
    document.body.classList.remove("has-modal");
  }

  function setupDialogs() {
    const loginDialog = $("#loginDialog");
    const bindDialog = $("#bindDialog");
    const openLogin = () => {
      $("#loginForm").hidden = false;
      $("#cloudPanel").hidden = true;
      openDialog(loginDialog);
    };
    $("#loginBtn")?.addEventListener("click", openLogin);
    $("#loginTrigger")?.addEventListener("click", () => {
      if (currentUser()) go({ view: "personal", side: "self", tab: "diary" });
      else openLogin();
    });
    $("#bindBtn")?.addEventListener("click", () => openDialog(bindDialog));
    $("#bindBtnSide")?.addEventListener("click", () => openDialog(bindDialog));
    $("#enterLeft")?.addEventListener("click", () => {
      if (!currentUser()) return openDialog(loginDialog);
      go({ view: "personal", side: "self", tab: "diary" });
    });
    // Return-to-terminal always goes home; mouse gestures use history.
    $("#enterRight")?.addEventListener("click", () => {
      if (!partnerId()) return openDialog(bindDialog);
      go({ view: "personal", side: "partner", tab: "diary" });
    });
    $("#enterShared")?.addEventListener("click", () => {
      if (!currentUser()) return openDialog(loginDialog);
      if (!partnerId()) return openDialog(bindDialog);
      go({ view: "shared", tab: "album" });
    });

    $$("[data-close-dialog]").forEach((button) => {
      button.addEventListener("click", () => closeDialog(button.closest("dialog")));
    });
    [loginDialog, bindDialog].forEach((dialog) => {
      if (!dialog) return;
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) closeDialog(dialog);
      });
      dialog.addEventListener("close", () => document.body.classList.remove("has-modal"));
    });
    $$('input[name="profile"]').forEach((input) => {
      input.addEventListener("change", () => {
        const user = users[input.value];
        if (user) $("#accessCode").value = user.code;
      });
    });
    $("#accessCode").value = users.gh?.code || "";
  }

  function setupLogin() {
    $("#loginForm")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const id = new FormData(form).get("profile");
      const code = ($("#accessCode").value || "").trim().toUpperCase();
      const account = users[id];
      const error = $("#loginError");
      if (!account || code !== account.code) {
        error.textContent = "访问码不匹配。请使用 GH-2049 或 LY-1024。";
        return;
      }
      state.current = account.id;
      saveState();
      error.textContent = "";
      closeDialog($("#loginDialog"));
      updateUI();
      go({ view: "home" }, true);
    });
  }

  function setupBind() {
    $("#bindForm")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const me = currentUser();
      const code = ($("#bindCode").value || "").trim().toUpperCase();
      const error = $("#bindError");
      if (!me) {
        error.textContent = "请先登录个人档案。";
        return;
      }

      if (cloud.enabled && state.cloud?.userId) {
        try {
          await cloud.bind(code);
          const result = await cloud.loadState();
          state = result.state;
          saveState();
          error.textContent = "";
          closeDialog($("#bindDialog"));
          updateUI();
          go({ view: "home" }, true);
        } catch (err) {
          error.textContent = "云端绑定失败：" + (err.message || "请检查绑定码。");
        }
        return;
      }

      const target = Object.values(users).find((user) => user.code === code);
      if (!target || target.id === me.id) {
        error.textContent = "请输入另一位用户的绑定码。";
        return;
      }
      state.bound = true;
      saveState();
      error.textContent = "";
      closeDialog($("#bindDialog"));
      updateUI();
      go({ view: "home" }, true);
    });
  }

  function persistLocalOnly() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  function applyCloudResult(result) {
    if (!result) return;
    state = result.state;
    state.cloud = result.cloud;
    persistLocalOnly();
    updateUI();
  }

  function setupCloud() {
    const show = $("#showCloud");
    const panel = $("#cloudPanel");
    const demo = $("#loginForm");
    const form = $("#cloudForm");

    show?.addEventListener("click", () => {
      if (!cloud.enabled) {
        alert("Supabase 尚未配置。\n\n请先在 site.config.js 中填写 supabase.url 和 supabase.anonKey，然后执行 supabase/schema.sql。");
        return;
      }
      demo.hidden = true;
      panel.hidden = false;
      $("#cloudEmail")?.focus();
    });
    $("#backDemo")?.addEventListener("click", () => {
      panel.hidden = true;
      demo.hidden = false;
    });

    function cloudInput() {
      const email = $("#cloudEmail").value.trim();
      const password = $("#cloudPassword").value;
      const error = $("#cloudError");
      if (!/^\S+@\S+\.\S+$/.test(email)) {
        error.textContent = "请先填写有效的邮箱地址。";
        $("#cloudEmail")?.focus();
        return null;
      }
      if (password.length < 6) {
        error.textContent = "密码至少需要 6 位。";
        $("#cloudPassword")?.focus();
        return null;
      }
      return { email, password };
    }

    form?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const error = $("#cloudError");
      error.textContent = "";
      const values = cloudInput();
      if (!values) return;
      error.textContent = "正在验证身份…";
      try {
        await cloud.signIn(values.email, values.password);
        error.textContent = "正在加载云端空间…";
        applyCloudResult(await cloud.loadState());
        closeDialog($("#loginDialog"));
        panel.hidden = true;
        demo.hidden = false;
        go({ view: "home" }, true);
      } catch (err) {
        error.textContent = "登录失败：" + (err.message || "检查邮箱和密码。");
      }
    });

    $("#cloudSignUp")?.addEventListener("click", async () => {
      const error = $("#cloudError");
      error.textContent = "";
      const values = cloudInput();
      if (!values) return;
      error.textContent = "正在创建云端账户…";
      try {
        const result = await cloud.signUp(values.email, values.password, $("#cloudName").value.trim());
        if (!result.session) {
          error.textContent = "注册成功，请先到邮箱完成验证，然后回到这里登录。";
          return;
        }
        error.textContent = "正在加载云端空间…";
        applyCloudResult(await cloud.loadState());
        closeDialog($("#loginDialog"));
        panel.hidden = true;
        demo.hidden = false;
        go({ view: "home" }, true);
      } catch (err) {
        error.textContent = "注册失败：" + (err.message || "检查邮箱和密码。");
      }
    });

    if (cloud.enabled) {
      cloud.restore().then((result) => {
        if (result) {
          applyCloudResult(result);
          updateUI();
        }
      });
    }
  }

  function setupLogout() {
    $("#logoutBtn")?.addEventListener("click", async () => {
      if (cloud.enabled && state.cloud) {
        try { await cloud.signOut(); } catch (e) {}
      }
      state.current = null;
      state.cloud = null;
      state.bound = false;
      saveState();
      updateUI();
      go({ view: "home" }, true);
    });
  }

  /* ---------------- history + mouse gestures ---------------- */
  function hashFor(next) {
    if (next.view === "personal") return `#space/${next.side}/${next.tab || "diary"}`;
    if (next.view === "shared") return `#shared/${next.tab || "album"}`;
    return "#home";
  }

  function routeFromHash() {
    const parts = (location.hash || "#home").replace(/^#/, "").split("/");
    if (parts[0] === "space" && ["self", "partner"].includes(parts[1])) {
      return { view: "personal", side: parts[1], tab: parts[2] || "diary" };
    }
    if (parts[0] === "shared") return { view: "shared", tab: parts.slice(1).join("/") || "album" };
    return { view: "home" };
  }

  function go(next, replace) {
    route = next;
    const method = replace ? "replaceState" : "pushState";
    history[method]({ route }, "", hashFor(next));
    renderRoute();
  }

  function validRoute(next) {
    const me = currentUser();
    if (next.view === "home") return next;
    if (!me) return { view: "home" };
    if (next.view === "personal") {
      if (next.side === "partner" && !partnerId()) return { view: "home" };
      return next;
    }
    if (next.view === "shared" && !partnerId()) return { view: "home" };
    return next;
  }

  function renderRoute() {
    const next = validRoute({ ...route });
    if (hashFor(next) !== location.hash) history.replaceState({ route: next }, "", hashFor(next));
    route = next;
    const room = $("#roomView");
    const home = $("#homeView");
    if (next.view === "home") {
      room.hidden = true;
      room.setAttribute("aria-hidden", "true");
      home.hidden = false;
      document.body.classList.remove("room-open");
      document.body.style.overflow = "";
      document.title = "G&L // JOINT ARCHIVE";
      updateUI();
      return;
    }
    home.hidden = true;
    room.hidden = false;
    room.setAttribute("aria-hidden", "false");
    document.body.classList.add("room-open");
    renderRoom(next);
    room.scrollTop = 0;
  }

  function setupHistory() {
    history.replaceState({ route: routeFromHash() }, "", location.hash || "#home");
    route = routeFromHash();
    renderRoute();
    window.addEventListener("popstate", (event) => {
      route = event.state?.route || routeFromHash();
      renderRoute();
    });
    window.addEventListener("hashchange", () => {
      const next = routeFromHash();
      if (hashFor(next) !== hashFor(route)) {
        route = next;
        renderRoute();
      }
    });
    $("#navBack")?.addEventListener("click", () => history.back());
    $("#navFwd")?.addEventListener("click", () => history.forward());
    $("#roomBack")?.addEventListener("click", () => go({ view: "home" }));

    // Mouse side buttons (3 = back, 4 = forward).
    window.addEventListener("mousedown", (event) => {
      if (event.button === 3) {
        event.preventDefault();
        history.back();
      } else if (event.button === 4) {
        event.preventDefault();
        history.forward();
      }
    });
    window.addEventListener("auxclick", (event) => {
      if (event.button === 3 || event.button === 4) event.preventDefault();
    });

    // Hold right button and drag: left = back, right = forward.
    let gesture = null;
    let suppressContext = false;
    window.addEventListener("mousedown", (event) => {
      if (event.button === 2) gesture = { x: event.clientX, y: event.clientY, moved: false };
    });
    window.addEventListener("mousemove", (event) => {
      if (!gesture || !(event.buttons & 2)) return;
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy)) return;
      gesture = null;
      suppressContext = true;
      if (dx < 0) history.back();
      else history.forward();
    });
    window.addEventListener("contextmenu", (event) => {
      if (suppressContext) {
        event.preventDefault();
        suppressContext = false;
      }
    });
    window.addEventListener("mouseup", (event) => {
      if (event.button === 2) {
        gesture = null;
        setTimeout(() => { suppressContext = false; }, 100);
      }
    });
  }

  /* ---------------- room rendering ---------------- */
  const personalTabs = [
    { id: "diary", label: "个人日记" },
    { id: "timeline", label: "每日时间线" },
    { id: "profile", label: "账户设置" },
  ];
  const sharedTabs = [
    { id: "album", label: "相册" },
    { id: "anniversary", label: "纪念日" },
    { id: "events", label: "小事件" },
    { id: "messages", label: "留言板" },
    { id: "music", label: "一起听" },
    { id: "watch", label: "观剧收藏" },
  ];

  let diaryMonth = new Date().toISOString().slice(0, 7);
  let diaryDate = new Date().toISOString().slice(0, 10);
  let diaryShowAll = false;
  let pendingAudio = "";
  let recorder = null;
  let recordedChunks = [];
  let timelineDate = new Date().toISOString().slice(0, 10);
  let musicSource = "qq";
  let musicResults = [];
  let musicMessage = "";
  let albumSelection = new Set();
  let cropSource = null;
  let cropZoom = 1;
  let cropRotate = 0;

  function roomContext(next) {
    const me = currentUser();
    if (next.view === "shared") {
      return { kind: "shared", owner: null, editable: Boolean(me && partnerId()), title: "共同空间", eyebrow: "SHARED SPACE / BOTH EDIT" };
    }
    const id = next.side === "partner" ? partnerId() : state.current;
    return {
      kind: "personal",
      owner: id,
      editable: next.side === "self",
      title: next.side === "self" ? "我的空间" : "对方空间",
      eyebrow: next.side === "self" ? "PERSONAL SPACE / EDIT" : "PARTNER SPACE / READ ONLY",
    };
  }

  function renderRoom(next) {
    const ctx = roomContext(next);
    const owner = ctx.kind === "shared" ? null : profile(ctx.owner);
    const readonly = !ctx.editable;
    const tabs = ctx.kind === "shared" ? sharedTabs : personalTabs;
    const requested = next.tab || tabs[0].id;
    const baseTab = requested.split("/")[0];
    const active = tabs.some((tab) => tab.id === baseTab) ? requested : tabs[0].id;
    route = { ...next, tab: active };

    setText("roomEyebrow", ctx.eyebrow);
    setText("roomHeading", ctx.kind === "shared" ? "共同空间" : `${owner.name} 的${next.side === "self" ? "私人" : "个人"}空间`);
    setText("roomMode", readonly ? "READ ONLY" : "EDIT");
    $("#roomMode")?.classList.toggle("is-readonly", readonly);
    setText("roomName", ctx.kind === "shared" ? `${profile("gh").name} & ${profile("ly").name}` : owner.name);
    setText("roomRole", ctx.kind === "shared" ? "SHARED MEMORY UNIT" : owner.role);
    setText("roomSignature", ctx.kind === "shared" ? "TWO PEOPLE, ONE SKY" : owner.signature || "");
    setText("roomAccess", readonly ? "READ ACCESS" : "EDIT ACCESS");
    setAvatar($("#roomAvatar"), ctx.kind === "shared" ? { name: "&", avatar: "" } : owner);
    $("#roomAvatar").classList.toggle("is-shared", ctx.kind === "shared");
    $(".room-side")?.classList.toggle("is-readonly", readonly);

    const wall = $("#roomWallpaper");
    wall.style.backgroundImage = ctx.kind !== "shared" && owner.wallpaper ? `url("${owner.wallpaper.replaceAll('"', "%22")}")` : "";
    wall.classList.toggle("is-visible", Boolean(ctx.kind !== "shared" && owner.wallpaper));

    const nav = $("#roomNav");
    nav.innerHTML = tabs.map((tab) => `<button type="button" data-tab="${tab.id}" class="${tab.id === baseTab ? "is-active" : ""}">${tab.label}</button>`).join("");
    $$("#roomNav [data-tab]").forEach((button) => {
      button.addEventListener("click", () => go({ ...route, tab: button.dataset.tab }));
    });

    const main = $("#roomMain");
    if (ctx.kind === "shared") {
      main.innerHTML = renderShared(active);
    } else {
      main.innerHTML = renderPersonal(active, ctx);
    }
    bindRoomEvents();
    document.title = `${ctx.kind === "shared" ? "共同空间" : owner.name} · G&L`;
  }

  function roomHead(title, desc, count) {
    return `<div class="room-head"><div><p class="micro">${escapeHtml(title)}</p><h2>${escapeHtml(desc)}</h2></div><span class="room-count">${escapeHtml(count)}</span></div>`;
  }

  function empty(text) {
    return `<div class="empty-state"><strong>还没有记录</strong>${escapeHtml(text)}</div>`;
  }

  function today() {
    return new Date().toISOString().slice(0, 10);
  }

  function formField(label, name, type = "text", value = "", extra = "") {
    return `<label class="field"><span>${label}</span><input name="${name}" type="${type}" value="${escapeHtml(value)}" ${extra}></label>`;
  }

  function renderPersonal(tab, ctx) {
    const data = state.spaces[ctx.owner] || { diary: [], timeline: [] };
    const editable = ctx.editable;
    const banner = editable ? "" : `<div class="readonly-banner">READ ONLY / 你正在查看对方的空间，只能阅读，不能修改。</div>`;

    if (tab === "profile") return renderProfile(ctx, banner);
    if (tab === "timeline") return renderTimeline(data, ctx, banner);
    return renderDiary(data, ctx, banner);
  }

  function renderDiary(data, ctx, banner) {
    const editable = ctx.editable;
    const entries = [...data.diary].sort((a, b) => b.date.localeCompare(a.date));
    const shown = diaryShowAll ? entries : entries.filter((item) => item.date === diaryDate);
    const byDate = {};
    entries.forEach((item) => { byDate[item.date] = item; });

    return `${roomHead("PERSONAL DIARY", "个人日记", `${entries.length} NOTES`)}
      ${banner}
      <div class="diary-layout">
        <div class="calendar-card">
          <div class="calendar-head"><button type="button" data-cal-nav="-1">←</button><strong>${escapeHtml(monthLabel(diaryMonth))}</strong><button type="button" data-cal-nav="1">→</button></div>
          <div class="calendar-week">${["日","一","二","三","四","五","六"].map((d) => `<span>${d}</span>`).join("")}</div>
          <div class="calendar-grid">${calendarDays(diaryMonth, byDate)}</div>
          <div class="calendar-foot"><span>${escapeHtml(diaryDate)}</span><button type="button" data-diary-all>${diaryShowAll ? "只看当天" : "查看全部"}</button></div>
        </div>
        <div class="diary-editor">
          ${editable ? `<form class="entry-card diary-form" data-form="diary"><h3>${escapeHtml(diaryDate)} · 写一篇日记</h3>
            <div class="form-grid">
              ${formField("DATE / 日期", "date", "date", diaryDate)}
              ${formField("TITLE / 标题", "title", "text", "", 'maxlength="60" required')}
              <label class="field"><span>MOOD / 心情</span><select name="mood">${state.moods.map((m) => `<option>${escapeHtml(m)}</option>`).join("")}</select></label>
              <button class="mood-add" type="button" data-add-mood>+ 自定义心情</button>
            </div>
            <label class="field"><span>CONTENT / 内容</span><textarea name="text" required maxlength="1000" placeholder="只写给自己看的一段话…"></textarea></label>
            <div class="record-row"><button class="secondary-btn" type="button" data-record>● 录制语音</button><button class="secondary-btn" type="button" data-record-stop hidden>■ 停止录音</button><span class="record-status" data-record-status>${pendingAudio ? "已有录音，保存后随日记写入" : "未录音"}</span></div>
            ${pendingAudio ? `<audio class="audio-preview" controls src="${pendingAudio}"></audio>` : ""}
            <div class="form-actions"><button class="primary-btn" type="submit">保存日记 <span>↗</span></button><p class="form-message" data-message></p></div>
          </form>` : ""}
          <div class="data-list">${shown.length ? shown.map((item) => `<article class="data-item diary-item"><span class="data-date">${escapeHtml(item.date)}</span><div class="data-body"><div class="diary-title-row"><h3>${escapeHtml(item.title)}</h3>${item.mood ? `<span class="mood-tag">${escapeHtml(item.mood)}</span>` : ""}</div><p>${escapeHtml(item.text)}</p>${item.audio ? `<audio controls src="${item.audio}"></audio>` : ""}</div>${editable ? `<button class="delete-btn" type="button" data-delete="diary" data-id="${item.id}">删除</button>` : ""}</article>`).join("") : empty(editable ? "点击日历上的日期，写下那天的事。" : "对方还没有留下日记。")}</div>
        </div>
      </div>`;
  }

  function monthLabel(month) {
    const [year, m] = month.split("-");
    return `${year} / ${m}`;
  }

  function calendarDays(month, byDate) {
    const [year, m] = month.split("-").map(Number);
    const first = new Date(year, m - 1, 1).getDay();
    const days = new Date(year, m, 0).getDate();
    const cells = [];
    for (let i = 0; i < first; i++) cells.push('<span class="calendar-blank"></span>');
    for (let d = 1; d <= days; d++) {
      const date = `${month}-${String(d).padStart(2, "0")}`;
      const entry = byDate[date];
      cells.push(`<button type="button" class="calendar-day ${date === diaryDate ? "is-selected" : ""} ${entry ? "has-entry" : ""}" data-cal-date="${date}"><span>${d}</span>${entry ? `<i>${escapeHtml(entry.mood || "·")}</i>` : ""}</button>`);
    }
    return cells.join("");
  }

  function sunTimes(date) {
    const month = Number((date || today()).slice(5, 7)) - 1;
    const sunrise = [7.1, 6.7, 6.2, 5.5, 4.9, 4.7, 5.0, 5.4, 5.8, 6.3, 6.8, 7.2][month];
    const sunset = [17.1, 17.6, 18.1, 18.6, 19.0, 19.3, 19.2, 18.8, 18.2, 17.5, 16.9, 16.8][month];
    return { sunrise, sunset };
  }

  function timeText(hour) {
    return `${String(hour % 24).padStart(2, "0")}:00`;
  }

  function renderTimeline(data, ctx, banner) {
    const editable = ctx.editable;
    const { sunrise, sunset } = sunTimes(timelineDate);
    const entries = data.timeline.filter((item) => item.date === timelineDate);
    const points = [];
    const width = 960;
    const height = 180;
    for (let i = 0; i < 24; i++) {
      const x = 24 + (i / 23) * (width - 48);
      const y = 90 - Math.sin((i / 24) * Math.PI * 2) * 58;
      points.push({ x, y, hour: i, day: i >= Math.floor(sunrise) && i < Math.ceil(sunset) });
    }
    const path = points.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
    const slots = points.map((p) => {
      const cards = entries.filter((item) => Number((item.start || "00:00").slice(0, 2)) === p.hour);
      const night = !p.day;
      return `<div class="timeline-slot ${night ? "is-night" : ""}">
        <button class="timeline-point" type="button" style="top:${p.y}px" data-slot="${p.hour}" aria-label="${timeText(p.hour)} 添加卡片">${String(p.hour).padStart(2, "0")}</button>
        <div class="timeline-cards">${cards.map((item) => `<article class="timeline-card ${night ? "is-night" : ""}"><span>${escapeHtml(item.start)}–${escapeHtml(item.end)}</span><p>${escapeHtml(item.text)}</p>${editable ? `<button class="delete-btn" type="button" data-delete="timeline" data-id="${item.id}">×</button>` : ""}</article>`).join("")}${editable ? `<button class="slot-add" type="button" data-slot="${p.hour}">+</button>` : ""}</div>
      </div>`;
    }).join("");

    return `${roomHead("DAILY TIMELINE", "每日时间线", `${entries.length} CARDS`)}
      ${banner}
      <div class="timeline-toolbar"><label class="field inline-field"><span>DATE / 日期</span><input id="timelineDate" type="date" value="${escapeHtml(timelineDate)}"></label><span class="sun-label">☀ 日出 ${timeText(Math.floor(sunrise))} · 日落 ${timeText(Math.ceil(sunset))} · 北京时间</span></div>
      <div class="timeline-scroll"><div class="timeline-canvas">
        <svg class="wave-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true"><path d="${path}"/></svg>
        <div class="timeline-grid">${slots}</div>
      </div></div>
      ${editable ? `<form class="entry-card timeline-form" data-form="timeline"><h3>添加一张时间卡片</h3><div class="form-grid">
        ${formField("DATE / 日期", "date", "date", timelineDate)}
        <label class="field"><span>START / 开始</span><select name="start">${points.map((p) => `<option value="${timeText(p.hour)}" ${p.hour === 9 ? "selected" : ""}>${timeText(p.hour)}</option>`).join("")}</select></label>
        <label class="field"><span>END / 结束</span><select name="end">${points.map((p) => `<option value="${timeText(p.hour + 1)}" ${p.hour === 10 ? "selected" : ""}>${timeText(p.hour + 1)}</option>`).join("")}</select></label>
        <label class="field full"><span>WHAT HAPPENED / 记录</span><textarea name="text" required maxlength="240" placeholder="这个时间点做了什么？"></textarea></label>
      </div><div class="form-actions"><button class="primary-btn" type="submit">加入时间线 <span>↗</span></button><p class="form-message" data-message></p></div></form>` : ""}`;
  }

  function renderProfile(ctx, banner) {
    const owner = profile(ctx.owner);
    const editable = ctx.editable;
    const info = owner.info || {};
    const infos = [
      ["PHONE / 手机号", "phone", info.phone],
      ["EMAIL / 邮箱", "email", info.email],
      ["WECHAT / 微信号", "wechat", info.wechat],
      ["QQ / QQ号", "qq", info.qq],
    ];
    return `${roomHead("IDENTITY FILE", "身份档案", "IDENTITY / 01")}
      ${banner}
      <div class="profile-editor">
        <div class="avatar-editor">
          <div class="avatar-preview" id="avatarPreview">${avatarHtml(owner)}</div>
          ${editable ? `<label>更换头像<input type="file" id="avatarFile" accept="image/*"></label>` : ""}
          <p class="form-message">${editable ? "上传后可裁剪、旋转与缩放。" : "对方头像"}</p>
        </div>
        <div class="profile-fields">
          <div class="profile-head"><div><span class="micro">SIGNATURE</span><p class="signature-text">${escapeHtml(owner.signature || "还没有个性签名。")}</p></div><span class="profile-status">${editable ? "EDIT" : "READ ONLY"}</span></div>
          ${editable ? `<form data-form="profile"><div class="form-grid">
            ${formField("DISPLAY NAME / 名称", "name", "text", owner.name, 'maxlength="20" required')}
            <label class="field full"><span>SIGNATURE / 个性签名</span><textarea name="signature" maxlength="160" placeholder="写一句留给对方的话…">${escapeHtml(owner.signature || "")}</textarea></label>
            ${infos.map(([label, name, value]) => formField(label, name, "text", value, 'maxlength="80"')).join("")}
            <label class="field full"><span>ADDRESS / 快递地址</span><input name="address" type="text" maxlength="160" value="${escapeHtml(info.address || "")}" placeholder="仅对方验证密码后可查看"></label>
            <label class="field"><span>WALLPAPER URL / 壁纸地址</span><input name="wallpaper" type="url" value="${escapeHtml(owner.wallpaper || "")}" placeholder="https://…"></label>
            <label class="field"><span>OR UPLOAD / 上传壁纸</span><input type="file" name="wallpaperFile" accept="image/*"></label>
          </div><div class="form-actions"><button class="primary-btn" type="submit">保存档案 <span>↗</span></button><p class="form-message" data-message></p></div></form>` : `<div class="info-list">${infos.map(([label, , value]) => `<div><span>${label}</span><strong>${escapeHtml(value || "—")}</strong></div>`).join("")}<div><span>ADDRESS / 快递地址</span><div class="protected-value"><strong id="protectedAddress">••••••</strong><button class="secondary-btn" type="button" data-reveal-address>验证对方密码</button></div></div></div>`}
        </div>
      </div>`;
  }

  function renderShared(tab) {
    const s = state.shared;
    const canEdit = Boolean(currentUser() && partnerId());
    if (tab.startsWith("album")) return renderAlbum(tab, canEdit);

    if (tab === "anniversary") return renderAnniversary(canEdit);

    if (tab === "events") {
      const items = [...s.events].sort((a, b) => b.date.localeCompare(a.date));
      return `${roomHead("SMALL EVENTS", "小事件", `${items.length} EVENTS`)}
        ${canEdit ? `<form class="entry-card" data-form="events"><h3>记录一件小事</h3><div class="form-grid">
          ${formField("DATE / 日期", "date", "date", today())}
          ${formField("TITLE / 标题", "title", "text", "", 'maxlength="50" required')}
          <label class="field full"><span>DETAIL / 详情</span><textarea name="text" maxlength="300" placeholder="那天发生了什么？"></textarea></label>
        </div><div class="form-actions"><button class="primary-btn" type="submit">记录事件 <span>↗</span></button><p class="form-message" data-message></p></div></form>` : ""}
        <div class="data-list">${items.length ? items.map((item) => `<article class="data-item"><span class="data-date">${escapeHtml(item.date)}</span><div class="data-body"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text || "")}</p></div>${canEdit ? `<button class="delete-btn" type="button" data-delete="events" data-id="${item.id}">删除</button>` : ""}</article>`).join("") : empty("小事也值得被记住。")}</div>`;
    }

    if (tab === "messages") return renderMessages(canEdit);
    if (tab === "music") return renderMusic(canEdit);

    return `${roomHead("WATCH LIST", "观剧收藏", `${s.watch.length} TITLES`)}
      ${canEdit ? `<form class="entry-card" data-form="watch"><h3>收藏一部剧</h3><div class="form-grid">
        ${formField("TITLE / 片名", "title", "text", "", 'maxlength="80" required')}
        ${formField("TYPE / 类型", "type", "text", "", 'maxlength="30" placeholder="电影 / 剧集 / 动画"')}
        <label class="field"><span>STATUS / 状态</span><select name="status"><option>想看</option><option>在看</option><option>看完</option></select></label>
        <label class="field"><span>NOTE / 备注</span><input name="note" type="text" maxlength="120" placeholder="想一起看的原因…"></label>
      </div><div class="form-actions"><button class="primary-btn" type="submit">加入收藏 <span>↗</span></button><p class="form-message" data-message></p></div></form>` : ""}
      ${s.watch.length ? `<div class="collection-grid">${[...s.watch].reverse().map((item) => `<article class="collection-card"><span class="micro">${escapeHtml(item.type || "SCREEN")}</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.note || "")}</p><span class="watch-status">${escapeHtml(item.status)}</span>${canEdit ? `<button class="delete-btn" type="button" data-delete="watch" data-id="${item.id}">删除</button>` : ""}</article>`).join("")}</div>` : empty("下一部一起看的剧，放在这里。")}`;
  }

  function renderAlbum(tab, canEdit) {
    const collections = state.shared.album;
    const collectionId = tab.split("/")[1];
    const collection = collections.find((item) => item.id === collectionId);

    if (collection) {
      const photos = collection.photos || [];
      return `${roomHead("ALBUM COLLECTION", collection.title, `${photos.length} PHOTOS`)}
        <div class="album-detail-bar"><button class="secondary-btn" type="button" data-album-back>← 相册合集</button><span class="micro">${escapeHtml(collection.date || "")} · ${escapeHtml(collection.note || "")}</span></div>
        ${canEdit ? `<div class="album-drop" id="albumDrop" data-album-id="${collection.id}">
          <input id="albumPhotos" type="file" accept="image/*" multiple>
          <label for="albumPhotos"><strong>拖入照片 / 点击导入</strong><span>支持一次选择多张，图片会压缩后保存到本地</span></label>
        </div>
        <div class="album-toolbar"><button class="secondary-btn" type="button" data-select-all>全选</button><button class="secondary-btn" type="button" data-batch-edit>批量备注</button><button class="secondary-btn" type="button" data-delete-selected>删除所选</button><span class="micro" id="selectedCount">0 SELECTED</span></div>` : ""}
        ${photos.length ? `<div class="photo-grid">${photos.map((photo) => `<figure class="photo-card ${albumSelection.has(photo.id) ? "is-selected" : ""}"><img src="${escapeHtml(photo.src)}" alt="${escapeHtml(photo.note || "相册照片")}">${canEdit ? `<label class="photo-check"><input type="checkbox" data-photo-select="${photo.id}" ${albumSelection.has(photo.id) ? "checked" : ""}></label>` : ""}<figcaption>${escapeHtml(photo.date || "")} ${escapeHtml(photo.note || "")}</figcaption></figure>`).join("")}</div>` : empty("暂无照片，拖入第一张回忆。")}
        ${canEdit ? `<button class="delete-btn collection-delete" type="button" data-delete-collection="${collection.id}">删除整个合集</button>` : ""}`;
    }

    return `${roomHead("SHARED ALBUM", "相册合集", `${collections.length} COLLECTIONS`)}
      ${canEdit ? `<form class="entry-card" data-form="album-collection"><h3>新建一个相册合集</h3><div class="form-grid">
        ${formField("TITLE / 合集名称", "title", "text", "", 'maxlength="50" required')}
        ${formField("DATE / 日期", "date", "date", today())}
        <label class="field full"><span>NOTE / 备注</span><input name="note" type="text" maxlength="120" placeholder="这个合集记录什么？"></label>
      </div><div class="form-actions"><button class="primary-btn" type="submit">创建合集 <span>↗</span></button><p class="form-message" data-message></p></div></form>` : ""}
      ${collections.length ? `<div class="album-collections">${[...collections].reverse().map((item, index) => `<article class="collection-line" data-open-album="${item.id}">
        <span class="collection-index">${String(index + 1).padStart(2, "0")}</span>
        <div class="collection-name"><span class="micro">${escapeHtml(item.date || "")} / ${item.photos?.length || 0} PHOTOS</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.note || "未填写合集说明")}</p></div>
        <span class="collection-count">${String(item.photos?.length || 0).padStart(2, "0")} <small>FILES</small></span>
        <span class="collection-arrow">↗</span>
      </article>`).join("")}</div>` : empty("把照片按合集整理，像档案一样保存。")}`;
  }

  function renderAnniversary(canEdit) {
    const items = [...state.shared.anniversary].sort((a, b) => a.date.localeCompare(b.date));
    return `${roomHead("ANNIVERSARY GALAXY", "纪念日星系", `${items.length} STARS`)}
      <div class="galaxy">${items.length ? items.map((item, index) => {
        const x = 8 + ((index * 31) % 82);
        const y = 14 + ((index * 27) % 64);
        return `<button class="star" type="button" data-star="${item.id}" style="left:${x}%;top:${y}%"><i></i><span>${escapeHtml(item.title)}</span><small>${escapeHtml(item.date)}</small></button>`;
      }).join("") : `<div class="galaxy-empty"><span>✦</span><p>还没有星星。添加第一个纪念日，让这里亮起来。</p></div>`}</div>
      ${canEdit ? `<form class="entry-card" data-form="anniversary"><h3>让一个日子成为星星</h3><div class="form-grid">
        ${formField("TITLE / 名称", "title", "text", "", 'maxlength="50" required')}
        ${formField("DATE / 日期", "date", "date", today())}
        <label class="field full"><span>NOTE / 备注</span><input name="note" type="text" maxlength="120" placeholder="这一天为什么重要？"></label>
      </div><div class="form-actions"><button class="primary-btn" type="submit">点亮星星 <span>↗</span></button><p class="form-message" data-message></p></div></form>` : ""}`;
  }

  function renderMessages(canEdit) {
    const groups = {};
    state.shared.messages.forEach((item) => {
      const date = item.date || (item.time || "").slice(0, 10) || today();
      (groups[date] ||= []).push(item);
    });
    const dates = Object.keys(groups).sort((a, b) => b.localeCompare(a));
    return `${roomHead("MESSAGE BOARD", "留言板", `${state.shared.messages.length} MESSAGES`)}
      <div class="chat-days">${dates.length ? dates.map((date) => `<section class="chat-day"><div class="chat-date"><span>${escapeHtml(date)}</span><i></i></div><div class="chat-thread">${groups[date].map((item) => `<article class="message ${item.authorId === state.current ? "is-me" : ""}"><div class="message-meta"><span>${escapeHtml(item.author)}</span><span>${escapeHtml((item.time || "").replace(/^.*?\s/, ""))}</span></div><p>${escapeHtml(item.text)}</p>${canEdit ? `<div class="message-actions"><button class="delete-btn" type="button" data-edit-message="${item.id}">编辑</button><button class="delete-btn" type="button" data-delete="messages" data-id="${item.id}">删除</button></div>` : ""}</article>`).join("")}</div></section>`).join("") : empty("给彼此留一句话。")}</div>
      ${canEdit ? `<form class="entry-card message-form" data-form="messages"><label class="field"><span>MESSAGE / 留言</span><textarea name="text" required maxlength="300" placeholder="写点什么…"></textarea></label><div class="form-actions"><button class="primary-btn" type="submit">发送留言 <span>↗</span></button><p class="form-message" data-message></p></div></form>` : ""}`;
  }

  function renderMusic(canEdit) {
    const tracks = [...state.shared.music].reverse();
    const current = tracks[0];
    const api = cfg.musicApis?.[musicSource] || "";
    return `${roomHead("LISTEN TOGETHER", "一起听", `${tracks.length} TRACKS`)}
      <div class="music-layout">
        <div class="vinyl-stage"><div class="vinyl ${current ? "has-track" : ""}" id="vinyl"><div class="vinyl-grooves"></div><div class="vinyl-label"><span>${escapeHtml(current?.title?.slice(0, 12) || "GhLy")}</span><small>${escapeHtml(current?.artist || "SELECT A TRACK")}</small></div><i class="vinyl-hole"></i></div><div class="vinyl-caption">${current ? `<strong>${escapeHtml(current.title)}</strong><span>${escapeHtml(current.artist || "")}</span>` : "选一首歌，让唱片转起来。"}</div></div>
        <div class="music-browser">
          <div class="music-source-tabs"><button type="button" class="${musicSource === "qq" ? "is-active" : ""}" data-music-source="qq">QQ 音乐</button><button type="button" class="${musicSource === "netease" ? "is-active" : ""}" data-music-source="netease">网易云音乐</button></div>
          <form class="music-search" data-form="music-search"><input name="q" type="search" placeholder="搜索歌曲 / 歌手…" required><button class="primary-btn" type="submit">搜索 <span>↗</span></button></form>
          <p class="music-api-state">${api ? `API READY · ${escapeHtml(api)}` : "API 未配置：在 site.config.js 的 musicApis 中填入代理接口。"}</p>
          ${musicMessage ? `<p class="form-message">${escapeHtml(musicMessage)}</p>` : ""}
          <div class="music-results">${musicResults.map((track, index) => `<article class="track-result"><div><strong>${escapeHtml(track.title)}</strong><span>${escapeHtml(track.artist || "")}</span></div><button class="secondary-btn" type="button" data-add-result="${index}">收藏</button></article>`).join("")}</div>
          ${canEdit ? `<form class="entry-card" data-form="music"><h3>手动收藏一首歌</h3><div class="form-grid">${formField("TITLE / 歌曲", "title", "text", "", 'maxlength="80" required')}${formField("ARTIST / 艺人", "artist", "text", "", 'maxlength="60"')}${formField("LINK / 链接", "link", "url", "", 'placeholder="https://…"')}<label class="field"><span>NOTE / 备注</span><input name="note" type="text" maxlength="120" placeholder="为什么想一起听？"></label></div><div class="form-actions"><button class="primary-btn" type="submit">加入收藏 <span>↗</span></button><p class="form-message" data-message></p></div></form>` : ""}
          <div class="track-list">${tracks.length ? tracks.map((item) => `<article class="track-row">${item.link ? `<a href="${escapeHtml(item.link)}" target="_blank" rel="noreferrer">${escapeHtml(item.title)} ↗</a>` : `<strong>${escapeHtml(item.title)}</strong>`}<span>${escapeHtml(item.artist || "UNKNOWN")}</span><p>${escapeHtml(item.note || "")}</p>${canEdit ? `<button class="delete-btn" type="button" data-delete="music" data-id="${item.id}">删除</button>` : ""}</article>`).join("") : empty("把想一起听的歌留在这里。")}</div>
        </div>
      </div>`;
  }

  function dayLabel(date) {
    const target = new Date(date + "T00:00:00");
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const days = Math.round((target - now) / 86400000);
    if (Number.isNaN(days)) return "";
    if (days === 0) return "就是今天";
    if (days > 0) return `还有 ${days} 天`;
    return `已经 ${Math.abs(days)} 天`;
  }

  function readImage(file, max = 1200) {
    return new Promise((resolve, reject) => {
      if (!file) return resolve("");
      if (!file.type.startsWith("image/")) return reject(new Error("请选择图片文件。"));
      if (file.size > 8 * 1024 * 1024) return reject(new Error("图片不能超过 8MB。"));
      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(objectUrl);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("图片读取失败。"));
      };
      img.src = objectUrl;
    });
  }

  function showMessage(form, text) {
    const node = form.querySelector("[data-message]");
    if (node) node.textContent = text;
  }

  function bindRoomEventsLegacy() {
    const main = $("#roomMain");
    const ctx = roomContext(route);
    const editable = ctx.kind === "shared" ? Boolean(currentUser() && partnerId()) : ctx.editable;

    main.querySelector("#avatarFile")?.addEventListener("change", async (event) => {
      try {
        const image = await readImage(event.target.files[0], 320);
        $("#avatarPreview").innerHTML = `<img src="${escapeHtml(image)}" alt="头像预览">`;
        $("#avatarPreview").dataset.image = image;
      } catch (error) {
        alert(error.message);
      }
    });

    main.onsubmit = async (event) => {
      const form = event.target.closest("[data-form]");
      if (!form) return;
      event.preventDefault();
      if (!editable) return;
      const kind = form.dataset.form;
      const values = new FormData(form);

      try {
        if (kind === "profile") {
          const name = String(values.get("name") || "").trim();
          if (!name) return showMessage(form, "名称不能为空。");
          state.profiles[state.current].name = name;
          const preview = $("#avatarPreview")?.dataset.image;
          if (preview) state.profiles[state.current].avatar = preview;
          if (!saveState()) return showMessage(form, "本地存储空间不足，头像可能过大。");
          updateUI();
          renderRoom(route);
          return;
        }
        if (kind === "diary") {
          state.spaces[ctx.owner].diary.push({
            id: uid(), date: values.get("date") || today(), title: String(values.get("title") || "").trim(), text: String(values.get("text") || "").trim(),
          });
        } else if (kind === "timeline") {
          state.spaces[ctx.owner].timeline.push({
            id: uid(), date: values.get("date") || today(), time: values.get("time") || "00:00", text: String(values.get("text") || "").trim(),
          });
        } else if (kind === "album") {
          let image = String(values.get("image") || "").trim();
          const file = values.get("file");
          if (file && file.size) image = await readImage(file, 1200);
          if (!image) return showMessage(form, "请填写图片地址或上传一张图片。");
          state.shared.album.push({ id: uid(), title: String(values.get("title") || "").trim(), date: values.get("date") || today(), image });
        } else if (kind === "anniversary") {
          state.shared.anniversary.push({ id: uid(), title: String(values.get("title") || "").trim(), date: values.get("date") || today(), note: String(values.get("note") || "").trim() });
        } else if (kind === "events") {
          state.shared.events.push({ id: uid(), title: String(values.get("title") || "").trim(), date: values.get("date") || today(), text: String(values.get("text") || "").trim() });
        } else if (kind === "messages") {
          state.shared.messages.push({ id: uid(), authorId: state.current, author: profile(state.current).name, time: new Date().toLocaleString("zh-CN", { hour12: false }), text: String(values.get("text") || "").trim() });
        } else if (kind === "music") {
          state.shared.music.push({ id: uid(), title: String(values.get("title") || "").trim(), artist: String(values.get("artist") || "").trim(), link: String(values.get("link") || "").trim(), note: String(values.get("note") || "").trim() });
        } else if (kind === "watch") {
          state.shared.watch.push({ id: uid(), title: String(values.get("title") || "").trim(), type: String(values.get("type") || "").trim(), status: String(values.get("status") || "想看"), note: String(values.get("note") || "").trim() });
        }
        if (!saveState()) {
          showMessage(form, "本地存储空间不足，请删除部分内容后再试。");
          return;
        }
        renderRoom(route);
      } catch (error) {
        showMessage(form, error.message || "保存失败。");
      }
    };

    main.onclick = (event) => {
      const button = event.target.closest("[data-delete]");
      if (!button) return;
      if (!editable) return;
      const kind = button.dataset.delete;
      const id = button.dataset.id;
      if (kind === "diary" || kind === "timeline") {
        state.spaces[ctx.owner][kind] = state.spaces[ctx.owner][kind].filter((item) => item.id !== id);
      } else if (state.shared[kind]) {
        state.shared[kind] = state.shared[kind].filter((item) => item.id !== id);
      }
      if (saveState()) renderRoom(route);
    };
  }

  function readImageRaw(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith("image/")) return reject(new Error("请选择图片文件。"));
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("图片读取失败。"));
      reader.readAsDataURL(file);
    });
  }

  let cropImageEl = null;
  function drawCrop() {
    const canvas = $("#cropCanvas");
    if (!canvas || !cropImageEl) return;
    const ctx = canvas.getContext("2d");
    const size = canvas.width;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = "#111214";
    ctx.fillRect(0, 0, size, size);
    const base = Math.max(size / cropImageEl.width, size / cropImageEl.height) * cropZoom;
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate((cropRotate * Math.PI) / 180);
    ctx.drawImage(cropImageEl, -cropImageEl.width * base / 2, -cropImageEl.height * base / 2, cropImageEl.width * base, cropImageEl.height * base);
    ctx.restore();
  }

  function openCrop(file) {
    readImageRaw(file).then((src) => {
      cropSource = src;
      cropZoom = 1;
      cropRotate = 0;
      $("#cropZoom").value = "1";
      $("#cropRotate").value = "0";
      cropImageEl = new Image();
      cropImageEl.onload = drawCrop;
      cropImageEl.src = src;
      openDialog($("#cropDialog"));
    }).catch((error) => alert(error.message));
  }

  function setupCrop() {
    $("#cropZoom")?.addEventListener("input", (event) => { cropZoom = Number(event.target.value); drawCrop(); });
    $("#cropRotate")?.addEventListener("input", (event) => { cropRotate = Number(event.target.value); drawCrop(); });
    $("#cropApply")?.addEventListener("click", () => {
      const canvas = $("#cropCanvas");
      if (!canvas || !state.current) return;
      state.profiles[state.current].avatar = canvas.toDataURL("image/jpeg", 0.86);
      if (!saveState()) return alert("本地存储空间不足。");
      closeDialog($("#cropDialog"));
      updateUI();
      renderRoom(route);
    });
    $("#cropDialog")?.addEventListener("close", () => { cropSource = null; cropImageEl = null; });
  }

  async function addAlbumPhotos(collectionId, files) {
    const collection = state.shared.album.find((item) => item.id === collectionId);
    if (!collection || !files?.length) return;
    for (const file of Array.from(files)) {
      try {
        const src = await readImage(file, 1400);
        collection.photos.push({ id: uid(), src, date: today(), note: file.name });
      } catch (error) {
        alert(error.message);
      }
    }
    if (saveState()) renderRoom(route);
  }

  async function searchMusic(query) {
    const api = cfg.musicApis?.[musicSource];
    if (!api) {
      musicMessage = "API 未配置：请先在 site.config.js 的 musicApis 中填入 QQ / 网易云代理接口。";
      musicResults = [];
      renderRoom(route);
      return;
    }
    try {
      const url = api + (api.includes("?") ? "&" : "?") + "keywords=" + encodeURIComponent(query);
      const response = await fetch(url);
      if (!response.ok) throw new Error("API 请求失败：" + response.status);
      const raw = await response.json();
      const list = Array.isArray(raw) ? raw : raw.data || raw.songs || raw.result?.songs || raw.result || [];
      musicResults = (Array.isArray(list) ? list : []).slice(0, 10).map((item) => ({
        title: item.name || item.title || item.songname || "UNTITLED",
        artist: Array.isArray(item.artists) ? item.artists.map((a) => a.name).join(" / ") : item.artist || item.singer || "",
        link: item.url || item.link || "",
      }));
      musicMessage = musicResults.length ? "" : "没有找到结果，检查代理接口返回格式。";
      renderRoom(route);
    } catch (error) {
      musicMessage = "搜索失败：" + error.message;
      musicResults = [];
      renderRoom(route);
    }
  }

  function bindRoomEvents() {
    const main = $("#roomMain");
    const ctx = roomContext(route);
    const editable = ctx.kind === "shared" ? Boolean(currentUser() && partnerId()) : ctx.editable;

    main.querySelector("#avatarFile")?.addEventListener("change", (event) => {
      if (event.target.files[0]) openCrop(event.target.files[0]);
    });

    main.querySelector("#timelineDate")?.addEventListener("change", (event) => {
      timelineDate = event.target.value || today();
      renderRoom(route);
    });

    main.querySelector("#albumPhotos")?.addEventListener("change", (event) => {
      const id = event.target.closest("#albumDrop")?.dataset.albumId;
      addAlbumPhotos(id, event.target.files);
    });

    const drop = main.querySelector("#albumDrop");
    if (drop) {
      drop.ondragover = (event) => { event.preventDefault(); drop.classList.add("is-drag"); };
      drop.ondragleave = () => drop.classList.remove("is-drag");
      drop.ondrop = (event) => {
        event.preventDefault();
        drop.classList.remove("is-drag");
        addAlbumPhotos(drop.dataset.albumId, event.dataTransfer.files);
      };
    }

    main.onsubmit = async (event) => {
      const form = event.target.closest("[data-form]");
      if (!form) return;
      event.preventDefault();
      if (!editable && form.dataset.form !== "music-search") return;
      const kind = form.dataset.form;
      const values = new FormData(form);

      try {
        if (kind === "music-search") {
          await searchMusic(String(values.get("q") || "").trim());
          return;
        }
        if (kind === "profile") {
          const name = String(values.get("name") || "").trim();
          if (!name) return showMessage(form, "名称不能为空。");
          const target = state.profiles[state.current];
          target.name = name;
          target.signature = String(values.get("signature") || "").trim();
          target.info = {
            phone: String(values.get("phone") || "").trim(),
            email: String(values.get("email") || "").trim(),
            wechat: String(values.get("wechat") || "").trim(),
            qq: String(values.get("qq") || "").trim(),
            address: String(values.get("address") || "").trim(),
          };
          const wallpaperFile = values.get("wallpaperFile");
          let wallpaper = String(values.get("wallpaper") || "").trim();
          if (wallpaperFile && wallpaperFile.size) wallpaper = await readImage(wallpaperFile, 1600);
          target.wallpaper = wallpaper;
          if (!saveState()) return showMessage(form, "本地存储空间不足，请使用更小的壁纸。");
          updateUI();
          renderRoom(route);
          return;
        }
        if (kind === "diary") {
          const date = values.get("date") || today();
          state.spaces[ctx.owner].diary.push({
            id: uid(), date, title: String(values.get("title") || "").trim(),
            text: String(values.get("text") || "").trim(), mood: String(values.get("mood") || "平静"),
            audio: pendingAudio,
          });
          pendingAudio = "";
          diaryDate = date;
          diaryMonth = date.slice(0, 7);
          diaryShowAll = false;
        } else if (kind === "timeline") {
          const date = values.get("date") || today();
          state.spaces[ctx.owner].timeline.push({
            id: uid(), date, start: values.get("start") || "00:00", end: values.get("end") || "01:00",
            text: String(values.get("text") || "").trim(),
          });
          timelineDate = date;
        } else if (kind === "album-collection") {
          const id = uid();
          state.shared.album.push({ id, title: String(values.get("title") || "").trim(), date: values.get("date") || today(), note: String(values.get("note") || "").trim(), photos: [] });
          if (!saveState()) return showMessage(form, "保存失败。");
          go({ ...route, tab: "album/" + id });
          return;
        } else if (kind === "anniversary") {
          state.shared.anniversary.push({ id: uid(), title: String(values.get("title") || "").trim(), date: values.get("date") || today(), note: String(values.get("note") || "").trim() });
        } else if (kind === "events") {
          state.shared.events.push({ id: uid(), title: String(values.get("title") || "").trim(), date: values.get("date") || today(), text: String(values.get("text") || "").trim() });
        } else if (kind === "messages") {
          const now = new Date();
          state.shared.messages.push({
            id: uid(), authorId: state.current, author: profile(state.current).name,
            date: today(), time: now.toLocaleTimeString("zh-CN", { hour12: false }).slice(0, 5),
            text: String(values.get("text") || "").trim(),
          });
        } else if (kind === "music") {
          state.shared.music.push({ id: uid(), title: String(values.get("title") || "").trim(), artist: String(values.get("artist") || "").trim(), link: String(values.get("link") || "").trim(), note: String(values.get("note") || "").trim() });
        } else if (kind === "watch") {
          state.shared.watch.push({ id: uid(), title: String(values.get("title") || "").trim(), type: String(values.get("type") || "").trim(), status: String(values.get("status") || "想看"), note: String(values.get("note") || "").trim() });
        }
        if (!saveState()) return showMessage(form, "本地存储空间不足，请删除部分内容后再试。");
        renderRoom(route);
      } catch (error) {
        showMessage(form, error.message || "保存失败。");
      }
    };

    main.onchange = (event) => {
      if (event.target.matches("[data-photo-select]")) {
        const id = event.target.dataset.photoSelect;
        if (event.target.checked) albumSelection.add(id);
        else albumSelection.delete(id);
        event.target.closest(".photo-card")?.classList.toggle("is-selected", event.target.checked);
        const count = main.querySelector("#selectedCount");
        if (count) count.textContent = `${albumSelection.size} SELECTED`;
      }
    };

    main.onclick = async (event) => {
      const target = event.target.closest("button, [data-open-album]");
      if (!target) return;

      if (target.dataset.calNav) {
        const [year, month] = diaryMonth.split("-").map(Number);
        const next = new Date(year, month - 1 + Number(target.dataset.calNav), 1);
        diaryMonth = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`;
        renderRoom(route);
        return;
      }
      if (target.dataset.calDate) {
        diaryDate = target.dataset.calDate;
        diaryShowAll = false;
        renderRoom(route);
        requestAnimationFrame(() => main.querySelector('form[data-form="diary"] input[name="title"]')?.focus());
        return;
      }
      if (target.hasAttribute("data-diary-all")) {
        diaryShowAll = !diaryShowAll;
        renderRoom(route);
        return;
      }
      if (target.hasAttribute("data-add-mood")) {
        const mood = prompt("输入一个新的心情：");
        if (mood && !state.moods.includes(mood)) {
          state.moods.push(mood);
          if (saveState()) renderRoom(route);
        }
        return;
      }
      if (target.hasAttribute("data-record")) {
        startRecording();
        return;
      }
      if (target.hasAttribute("data-record-stop")) {
        recorder?.stop();
        return;
      }
      if (target.dataset.slot) {
        const hour = Number(target.dataset.slot);
        const form = main.querySelector('form[data-form="timeline"]');
        if (form) {
          form.querySelector('select[name="start"]').value = timeText(hour);
          form.querySelector('select[name="end"]').value = timeText(hour + 1);
          form.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        return;
      }
      if (target.dataset.openAlbum) {
        albumSelection = new Set();
        go({ ...route, tab: "album/" + target.dataset.openAlbum });
        return;
      }
      if (target.hasAttribute("data-album-back")) {
        albumSelection = new Set();
        go({ ...route, tab: "album" });
        return;
      }
      if (target.hasAttribute("data-select-all")) {
        const collection = state.shared.album.find((item) => item.id === route.tab.split("/")[1]);
        (collection?.photos || []).forEach((photo) => albumSelection.add(photo.id));
        renderRoom(route);
        return;
      }
      if (target.hasAttribute("data-batch-edit")) {
        const collection = state.shared.album.find((item) => item.id === route.tab.split("/")[1]);
        if (!collection || !albumSelection.size) return;
        const note = prompt("为选中的照片填写统一备注：");
        if (note === null) return;
        collection.photos.forEach((photo) => {
          if (albumSelection.has(photo.id)) photo.note = note.trim();
        });
        if (saveState()) renderRoom(route);
        return;
      }
      if (target.hasAttribute("data-delete-selected")) {
        const collection = state.shared.album.find((item) => item.id === route.tab.split("/")[1]);
        if (!collection || !albumSelection.size) return;
        collection.photos = collection.photos.filter((photo) => !albumSelection.has(photo.id));
        albumSelection = new Set();
        if (saveState()) renderRoom(route);
        return;
      }
      if (target.dataset.deleteCollection) {
        if (!confirm("删除整个相册合集？")) return;
        state.shared.album = state.shared.album.filter((item) => item.id !== target.dataset.deleteCollection);
        if (saveState()) go({ ...route, tab: "album" });
        return;
      }
      if (target.dataset.star) {
        const item = state.shared.anniversary.find((entry) => entry.id === target.dataset.star);
        if (!item) return;
        $("#anniversaryDialogContent").innerHTML = `<div class="anniversary-zoom"><p class="micro">STELLAR RECORD</p><h2>${escapeHtml(item.title)}</h2><p class="anniversary-date">${escapeHtml(item.date)}</p><span class="data-tag">${dayLabel(item.date)}</span>
          <form data-anniversary-form data-id="${item.id}">
            <label class="field"><span>TITLE / 名称</span><input name="title" type="text" maxlength="50" value="${escapeHtml(item.title)}" required></label>
            <label class="field"><span>DATE / 日期</span><input name="date" type="date" value="${escapeHtml(item.date)}" required></label>
            <label class="field"><span>NOTE / 备注</span><input name="note" type="text" maxlength="120" value="${escapeHtml(item.note || "")}"></label>
            <div class="anniversary-actions"><button class="primary-btn" type="submit">保存修改 <span>↗</span></button><button class="delete-btn" type="button" data-anniversary-delete>删除这颗星</button></div>
          </form>
        </div>`;
        openDialog($("#anniversaryDialog"));
        return;
      }
      if (target.dataset.revealAddress !== undefined) {
        const code = prompt("输入对方的访问码以查看快递地址：");
        if (!code) return;
        let address = profile(ctx.owner).info?.address || "未填写";
        if (cloud.enabled && state.cloud) {
          try {
            address = (await cloud.revealAddress(code)) || "未填写";
          } catch (error) {
            return alert("验证失败：" + (error.message || "访问码不正确。"));
          }
        } else if (code.trim().toUpperCase() !== (profile(ctx.owner).code || users[ctx.owner]?.code)) {
          return alert("访问码不正确。");
        }
        const node = main.querySelector("#protectedAddress");
        if (node) node.textContent = address;
        target.remove();
        return;
      }
      if (target.dataset.editMessage) {
        const item = state.shared.messages.find((message) => message.id === target.dataset.editMessage);
        if (!item) return;
        const text = prompt("修改这条留言：", item.text);
        if (!text?.trim()) return;
        item.text = text.trim();
        if (saveState()) renderRoom(route);
        return;
      }
      if (target.dataset.musicSource) {
        musicSource = target.dataset.musicSource;
        musicResults = [];
        musicMessage = "";
        renderRoom(route);
        return;
      }
      if (target.dataset.addResult !== undefined) {
        const track = musicResults[Number(target.dataset.addResult)];
        if (!track) return;
        state.shared.music.push({ id: uid(), ...track, note: "" });
        if (saveState()) renderRoom(route);
        return;
      }
      if (target.dataset.delete) {
        if (!editable) return;
        const kind = target.dataset.delete;
        const id = target.dataset.id;
        if (kind === "diary" || kind === "timeline") {
          state.spaces[ctx.owner][kind] = state.spaces[ctx.owner][kind].filter((item) => item.id !== id);
        } else if (state.shared[kind]) {
          state.shared[kind] = state.shared[kind].filter((item) => item.id !== id);
        }
        if (saveState()) renderRoom(route);
      }
    };
  }

  let activeRecorder = null;
  async function startRecording() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      alert("当前浏览器不支持录音。");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recordedChunks = [];
      recorder = new MediaRecorder(stream);
      activeRecorder = recorder;
      recorder.ondataavailable = (event) => { if (event.data.size) recordedChunks.push(event.data); };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunks, { type: recorder.mimeType || "audio/webm" });
        const reader = new FileReader();
        reader.onload = () => {
          pendingAudio = reader.result;
          const status = document.querySelector("[data-record-status]");
          if (status) status.textContent = "录音完成，保存日记时写入";
          const row = document.querySelector(".record-row");
          if (row && !document.querySelector(".audio-preview")) {
            const audio = document.createElement("audio");
            audio.className = "audio-preview";
            audio.controls = true;
            audio.src = pendingAudio;
            row.after(audio);
          }
          document.querySelector("[data-record-stop]")?.setAttribute("hidden", "");
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach((track) => track.stop());
      };
      recorder.start();
      document.querySelector("[data-record-stop]")?.removeAttribute("hidden");
      const status = document.querySelector("[data-record-status]");
      if (status) status.textContent = "录音中…";
    } catch (error) {
      alert("无法录音：" + error.message);
    }
  }

  function setupAnniversary() {
    const dialog = $("#anniversaryDialog");
    dialog?.addEventListener("submit", (event) => {
      const form = event.target.closest("[data-anniversary-form]");
      if (!form) return;
      event.preventDefault();
      const item = state.shared.anniversary.find((entry) => entry.id === form.dataset.id);
      if (!item) return;
      const data = new FormData(form);
      item.title = String(data.get("title") || "").trim();
      item.date = data.get("date") || item.date;
      item.note = String(data.get("note") || "").trim();
      if (saveState()) {
        closeDialog(dialog);
        renderRoom(route);
      }
    });
    dialog?.addEventListener("click", (event) => {
      if (!event.target.closest("[data-anniversary-delete]")) return;
      const form = event.target.closest("[data-anniversary-form]");
      if (!form || !confirm("删除这颗纪念日星星？")) return;
      state.shared.anniversary = state.shared.anniversary.filter((entry) => entry.id !== form.dataset.id);
      if (saveState()) {
        closeDialog(dialog);
        renderRoom(route);
      }
    });
  }

  /* ---------------- boot / clock ---------------- */
  function setupBoot() {
    const boot = $("#boot");
    if (!boot) return;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      boot.classList.add("is-done");
      setTimeout(() => boot.remove(), 200);
    };
    $("#skipBoot")?.addEventListener("click", finish);
    setTimeout(finish, 1000);
    setTimeout(() => setText("bootStatus", "LINKING IDENTITY..."), 250);
    setTimeout(() => setText("bootStatus", "VERIFYING JOINT ARCHIVE..."), 550);
    setTimeout(() => setText("bootStatus", "READY."), 850);
  }

  function setupClock() {
    const fmt = new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", hour: "2-digit", minute: "2-digit", hour12: false });
    const tick = () => $$("[data-clock]").forEach((node) => { node.textContent = fmt.format(new Date()); });
    tick();
    setInterval(tick, 30000);
  }

  updateUI();
  setupBoot();
  setupDialogs();
  setupCloud();
  setupLogin();
  setupBind();
  setupLogout();
  setupCrop();
  setupAnniversary();
  setupHistory();
  setupClock();
})();
