(function () {
  "use strict";

  const cfg = window.SITE_CONFIG || {};
  const users = cfg.users || {};
  const KEY = "gl-joint-archive-v3";
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  const defaults = () => ({
    current: null,
    bound: false,
    profiles: {
      gh: { name: "GH", avatar: "" },
      ly: { name: "LY", avatar: "" },
    },
    spaces: {
      gh: { diary: [], timeline: [] },
      ly: { diary: [], timeline: [] },
    },
    shared: { album: [], anniversary: [], events: [], messages: [], music: [], watch: [] },
  });

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null");
      if (saved && saved.profiles && saved.spaces && saved.shared) {
        return {
          ...defaults(),
          ...saved,
          profiles: { ...defaults().profiles, ...saved.profiles },
          spaces: { ...defaults().spaces, ...saved.spaces },
          shared: { ...defaults().shared, ...saved.shared },
        };
      }
    } catch (e) {}
    return defaults();
  }

  let state = loadState();
  let route = { view: "home" };

  function saveState() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      return false;
    }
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
    return { ...base, name: local.name || base.name || "UNKNOWN", avatar: local.avatar || "" };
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
    $("#loginBtn")?.addEventListener("click", () => openDialog(loginDialog));
    $("#loginTrigger")?.addEventListener("click", () => {
      if (currentUser()) go({ view: "personal", side: "self", tab: "diary" });
      else openDialog(loginDialog);
    });
    $("#bindBtn")?.addEventListener("click", () => openDialog(bindDialog));
    $("#bindBtnSide")?.addEventListener("click", () => openDialog(bindDialog));
    $("#enterLeft")?.addEventListener("click", () => {
      if (!currentUser()) return openDialog(loginDialog);
      go({ view: "personal", side: "self", tab: "diary" });
    });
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
    $("#bindForm")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const me = currentUser();
      const code = ($("#bindCode").value || "").trim().toUpperCase();
      const target = Object.values(users).find((user) => user.code === code);
      const error = $("#bindError");
      if (!me) {
        error.textContent = "请先登录个人档案。";
        return;
      }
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

  function setupLogout() {
    $("#logoutBtn")?.addEventListener("click", () => {
      state.current = null;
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
    if (parts[0] === "shared") return { view: "shared", tab: parts[1] || "album" };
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
    $("#navBack")?.addEventListener("click", () => history.back());
    $("#navFwd")?.addEventListener("click", () => history.forward());
    $("#roomBack")?.addEventListener("click", () => history.back());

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
    const tabs = ctx.kind === "shared" ? sharedTabs : personalTabs.filter((tab) => tab.id !== "profile" || ctx.editable);
    const active = tabs.some((tab) => tab.id === next.tab) ? next.tab : tabs[0].id;
    route = { ...next, tab: active };

    setText("roomEyebrow", ctx.eyebrow);
    setText("roomHeading", ctx.kind === "shared" ? "共同空间" : `${owner.name} 的${next.side === "self" ? "私人" : "个人"}空间`);
    setText("roomMode", readonly ? "READ ONLY" : "EDIT");
    $("#roomMode")?.classList.toggle("is-readonly", readonly);
    setText("spaceCode", "");
    setText("roomName", ctx.kind === "shared" ? `${profile("gh").name} & ${profile("ly").name}` : owner.name);
    setText("roomRole", ctx.kind === "shared" ? "SHARED MEMORY UNIT" : owner.role);
    setText("roomAccess", readonly ? "READ ACCESS" : "EDIT ACCESS");
    setAvatar($("#roomAvatar"), ctx.kind === "shared" ? { name: "&", avatar: "" } : owner);
    $("#roomAvatar").classList.toggle("is-shared", ctx.kind === "shared");
    $(".room-side")?.classList.toggle("is-readonly", readonly);

    const nav = $("#roomNav");
    nav.innerHTML = tabs.map((tab) => `<button type="button" data-tab="${tab.id}" class="${tab.id === active ? "is-active" : ""}">${tab.label}</button>`).join("");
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

    if (tab === "profile") {
      const owner = profile(ctx.owner);
      return `${roomHead("ACCOUNT SETTINGS", "账户设置", "IDENTITY / 01")}
        <div class="profile-editor">
          <div class="avatar-editor">
            <div class="avatar-preview" id="avatarPreview">${avatarHtml(owner)}</div>
            <label>更换头像<input type="file" id="avatarFile" accept="image/*"></label>
          </div>
          <form class="profile-fields" data-form="profile">
            <label class="field"><span>DISPLAY NAME / 名称</span><input name="name" type="text" maxlength="20" value="${escapeHtml(owner.name)}" required></label>
            <p class="form-message">名称会同步显示在首页左右栏和共同空间。</p>
            <div class="form-actions"><button class="primary-btn" type="submit">保存设置 <span>↗</span></button><p class="form-message" data-message></p></div>
          </form>
        </div>`;
    }

    if (tab === "timeline") {
      const entries = [...data.timeline].sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));
      return `${roomHead("DAILY TIMELINE", "每日时间线", `${entries.length} ENTRIES`)}
        ${banner}
        ${editable ? `<form class="entry-card" data-form="timeline"><h3>记录今天的一个片段</h3><div class="form-grid">
          ${formField("DATE / 日期", "date", "date", today())}
          ${formField("TIME / 时间", "time", "time", new Date().toTimeString().slice(0, 5))}
          <label class="field full"><span>WHAT HAPPENED / 发生了什么</span><textarea name="text" required maxlength="240" placeholder="今天的一个小片段…"></textarea></label>
        </div><div class="form-actions"><button class="primary-btn" type="submit">加入时间线 <span>↗</span></button><p class="form-message" data-message></p></div></form>` : ""}
        <div class="data-list">${entries.length ? entries.map((item) => `<article class="data-item"><span class="data-date">${escapeHtml(item.date)}<br>${escapeHtml(item.time)}</span><div class="data-body"><p>${escapeHtml(item.text)}</p></div>${editable ? `<button class="delete-btn" type="button" data-delete="timeline" data-id="${item.id}">删除</button>` : ""}</article>`).join("") : empty("把今天值得记住的片刻写下来。")}</div>`;
    }

    const entries = [...data.diary].sort((a, b) => b.date.localeCompare(a.date));
    return `${roomHead("PERSONAL DIARY", "个人日记", `${entries.length} NOTES`)}
      ${banner}
      ${editable ? `<form class="entry-card" data-form="diary"><h3>写一篇日记</h3><div class="form-grid">
        ${formField("DATE / 日期", "date", "date", today())}
        ${formField("TITLE / 标题", "title", "text", "", 'maxlength="60" required')}
        <label class="field full"><span>CONTENT / 内容</span><textarea name="text" required maxlength="1000" placeholder="只写给自己看的一段话…"></textarea></label>
      </div><div class="form-actions"><button class="primary-btn" type="submit">保存日记 <span>↗</span></button><p class="form-message" data-message></p></div></form>` : ""}
      <div class="data-list">${entries.length ? entries.map((item) => `<article class="data-item"><span class="data-date">${escapeHtml(item.date)}</span><div class="data-body"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p></div>${editable ? `<button class="delete-btn" type="button" data-delete="diary" data-id="${item.id}">删除</button>` : ""}</article>`).join("") : empty(editable ? "记录只属于你的日常。" : "对方还没有留下日记。")}</div>`;
  }

  function renderShared(tab) {
    const s = state.shared;
    const canEdit = Boolean(currentUser() && partnerId());
    if (tab === "album") {
      return `${roomHead("SHARED ALBUM", "相册", `${s.album.length} PHOTOS`)}
        ${canEdit ? `<form class="entry-card" data-form="album"><h3>添加一张照片</h3><div class="form-grid">
          ${formField("TITLE / 标题", "title", "text", "", 'maxlength="50" required')}
          ${formField("DATE / 日期", "date", "date", today())}
          ${formField("IMAGE URL / 图片地址", "image", "url", "", 'placeholder="https://…"')}
          <label class="field"><span>OR UPLOAD / 或上传图片</span><input type="file" name="file" accept="image/*"></label>
        </div><div class="form-actions"><button class="primary-btn" type="submit">加入相册 <span>↗</span></button><p class="form-message" data-message></p></div></form>` : ""}
        ${s.album.length ? `<div class="album-grid">${[...s.album].reverse().map((item) => `<article class="album-card">${item.image ? `<img class="album-image" src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}">` : `<div class="album-image"></div>`}<div class="album-info"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.date)}${item.note ? " · " + escapeHtml(item.note) : ""}</p>${canEdit ? `<button class="delete-btn" type="button" data-delete="album" data-id="${item.id}">删除</button>` : ""}</div></article>`).join("")}</div>` : empty("把两个人的照片放进同一个相册。")}`;
    }

    if (tab === "anniversary") {
      const items = [...s.anniversary].sort((a, b) => a.date.localeCompare(b.date));
      return `${roomHead("ANNIVERSARY", "纪念日", `${items.length} DATES`)}
        ${canEdit ? `<form class="entry-card" data-form="anniversary"><h3>记住一个日子</h3><div class="form-grid">
          ${formField("TITLE / 名称", "title", "text", "", 'maxlength="50" required')}
          ${formField("DATE / 日期", "date", "date", today())}
          <label class="field full"><span>NOTE / 备注</span><input name="note" type="text" maxlength="120" placeholder="这一天为什么重要？"></label>
        </div><div class="form-actions"><button class="primary-btn" type="submit">保存纪念日 <span>↗</span></button><p class="form-message" data-message></p></div></form>` : ""}
        <div class="data-list">${items.length ? items.map((item) => `<article class="data-item"><span class="data-date">${escapeHtml(item.date)}</span><div class="data-body"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.note || "共同纪念日")}</p><span class="data-tag">${dayLabel(item.date)}</span></div>${canEdit ? `<button class="delete-btn" type="button" data-delete="anniversary" data-id="${item.id}">删除</button>` : ""}</article>`).join("") : empty("把重要的日子留在这里。")}</div>`;
    }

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

    if (tab === "messages") {
      const me = currentUser();
      return `${roomHead("MESSAGE BOARD", "留言板", `${s.messages.length} MESSAGES`)}
        <div class="message-list">${s.messages.length ? s.messages.map((item) => `<article class="message ${item.authorId === state.current ? "is-me" : ""}"><div class="message-meta"><span>${escapeHtml(item.author)}</span><span>${escapeHtml(item.time)}</span></div><p>${escapeHtml(item.text)}</p>${canEdit ? `<button class="delete-btn" type="button" data-delete="messages" data-id="${item.id}">删除</button>` : ""}</article>`).join("") : empty("给彼此留一句话。")}</div>
        ${canEdit ? `<form class="entry-card" data-form="messages"><label class="field"><span>MESSAGE / 留言</span><textarea name="text" required maxlength="300" placeholder="写点什么…"></textarea></label><div class="form-actions"><button class="primary-btn" type="submit">发送留言 <span>↗</span></button><p class="form-message" data-message></p></div></form>` : ""}`;
    }

    if (tab === "music") {
      return `${roomHead("LISTEN TOGETHER", "一起听", `${s.music.length} TRACKS`)}
        ${canEdit ? `<form class="entry-card" data-form="music"><h3>收藏一首歌</h3><div class="form-grid">
          ${formField("TITLE / 歌曲", "title", "text", "", 'maxlength="80" required')}
          ${formField("ARTIST / 艺人", "artist", "text", "", 'maxlength="60"')}
          ${formField("LINK / 链接", "link", "url", "", 'placeholder="https://…"')}
          <label class="field"><span>NOTE / 备注</span><input name="note" type="text" maxlength="120" placeholder="为什么想一起听？"></label>
        </div><div class="form-actions"><button class="primary-btn" type="submit">加入收藏 <span>↗</span></button><p class="form-message" data-message></p></div></form>` : ""}
        ${s.music.length ? `<div class="collection-grid">${[...s.music].reverse().map((item) => `<article class="collection-card"><span class="micro">TRACK / ${escapeHtml(item.artist || "UNKNOWN")}</span><h3>${item.link ? `<a href="${escapeHtml(item.link)}" target="_blank" rel="noreferrer">${escapeHtml(item.title)} ↗</a>` : escapeHtml(item.title)}</h3><p>${escapeHtml(item.note || "")}</p>${canEdit ? `<button class="delete-btn" type="button" data-delete="music" data-id="${item.id}">删除</button>` : ""}</article>`).join("")}</div>` : empty("把想一起听的歌留在这里。")}`;
    }

    return `${roomHead("WATCH LIST", "观剧收藏", `${s.watch.length} TITLES`)}
      ${canEdit ? `<form class="entry-card" data-form="watch"><h3>收藏一部剧</h3><div class="form-grid">
        ${formField("TITLE / 片名", "title", "text", "", 'maxlength="80" required')}
        ${formField("TYPE / 类型", "type", "text", "", 'maxlength="30" placeholder="电影 / 剧集 / 动画"')}
        <label class="field"><span>STATUS / 状态</span><select name="status"><option>想看</option><option>在看</option><option>看完</option></select></label>
        <label class="field"><span>NOTE / 备注</span><input name="note" type="text" maxlength="120" placeholder="想一起看的原因…"></label>
      </div><div class="form-actions"><button class="primary-btn" type="submit">加入收藏 <span>↗</span></button><p class="form-message" data-message></p></div></form>` : ""}
      ${s.watch.length ? `<div class="collection-grid">${[...s.watch].reverse().map((item) => `<article class="collection-card"><span class="micro">${escapeHtml(item.type || "SCREEN")}</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.note || "")}</p><span class="watch-status">${escapeHtml(item.status)}</span>${canEdit ? `<button class="delete-btn" type="button" data-delete="watch" data-id="${item.id}">删除</button>` : ""}</article>`).join("")}</div>` : empty("下一部一起看的剧，放在这里。")}`;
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

  function bindRoomEvents() {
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

  /* ---------------- boot / clock ---------------- */
  function setupBoot() {
    const boot = $("#boot");
    if (!boot) return;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      boot.classList.add("is-done");
      setTimeout(() => boot.remove(), 750);
    };
    $("#skipBoot")?.addEventListener("click", finish);
    setTimeout(finish, 4200);
    setTimeout(() => setText("bootStatus", "LINKING IDENTITY..."), 1100);
    setTimeout(() => setText("bootStatus", "VERIFYING JOINT ARCHIVE..."), 2300);
    setTimeout(() => setText("bootStatus", "READY."), 3400);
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
  setupLogin();
  setupBind();
  setupLogout();
  setupHistory();
  setupClock();
})();
