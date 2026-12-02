(function () {
  "use strict";

  const config = window.SITE_CONFIG || {};
  const users = config.users || {};
  const STORAGE_KEY = "gl-joint-archive-v2";
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.from(document.querySelectorAll(selector));

  const defaultSpaces = {
    gh: {
      title: "GH 的私人空间",
      note: "这里将保存我们的时间、照片和未完成的计划。内容模块将在下一阶段接入。",
    },
    ly: {
      title: "LY 的私人空间",
      note: "这是 LY 的档案侧。当前以只读方式展示，后续会加入共同记忆与计划模块。",
    },
  };

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && typeof saved === "object") {
        return {
          current: saved.current || null,
          bound: Boolean(saved.bound),
          spaces: { ...defaultSpaces, ...(saved.spaces || {}) },
        };
      }
    } catch (error) {
      // Ignore invalid local state.
    }
    return { current: null, bound: false, spaces: { ...defaultSpaces } };
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      // Storage may be unavailable in private mode.
    }
  }

  function currentUser() {
    return state.current ? users[state.current] : null;
  }

  function partnerId() {
    if (!state.current || !state.bound) return null;
    return state.current === "gh" ? "ly" : "gh";
  }

  function partnerUser() {
    const id = partnerId();
    return id ? users[id] : null;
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

  function updateUI() {
    const me = currentUser();
    const partner = partnerUser();

    const guestPanel = $("#guestPanel");
    const userPanel = $("#userPanel");
    if (guestPanel) guestPanel.hidden = Boolean(me);
    if (userPanel) userPanel.hidden = !me;

    const loginTrigger = $("#loginTrigger");
    if (loginTrigger) loginTrigger.innerHTML = me ? `${me.name} / 空间 <span>↗</span>` : "登录 <span>↗</span>";

    const logoutBtn = $("#logoutBtn");
    if (logoutBtn) logoutBtn.hidden = !me;

    setText("authStatus", me ? "AUTHORIZED" : "UNAUTHORIZED");
    $("#authStatus")?.classList.toggle("is-auth", Boolean(me));

    if (me) {
      setText("currentAvatar", me.name.slice(0, 1));
      setText("currentName", me.name);
      setText("bindingStatus", partner ? `${partner.name} / LINKED` : "未绑定");
      $("#bindingStatus")?.classList.toggle("is-linked", Boolean(partner));
    }

    setText("leftLabel", me ? me.label : "SUBJECT A");
    setText("leftState", me ? "AUTHORIZED" : "UNAUTHORIZED");
    setText("leftAvatar", me ? me.name.slice(0, 1) : "?");
    setText("leftName", me ? me.name : "未登录");
    setText("leftRole", me ? me.role : "NO IDENTITY SIGNAL");
    setText("leftId", me ? `RL-${me.id.toUpperCase()}-07` : "---");
    setText("leftClearance", me ? me.clearance : "--");
    setText("leftLink", partner ? `LINKED / ${partner.name}` : "UNBOUND");
    setStateLabel($("#leftState"), me ? "AUTHORIZED" : "UNAUTHORIZED", Boolean(me));

    setText("rightLabel", partner ? partner.label : "SUBJECT B");
    setText("rightState", partner ? "LINKED" : "WAITING");
    setText("rightAvatar", partner ? partner.name.slice(0, 1) : "?");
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

    const bindBtn = $("#bindBtn");
    if (bindBtn) bindBtn.hidden = Boolean(partner);
    const bindBtnSide = $("#bindBtnSide");
    if (bindBtnSide) bindBtnSide.hidden = !me || Boolean(partner);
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
      if (currentUser()) openSpace("left");
      else openDialog(loginDialog);
    });
    $("#bindBtn")?.addEventListener("click", () => openDialog(bindDialog));
    $("#bindBtnSide")?.addEventListener("click", () => openDialog(bindDialog));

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
        const account = users[input.value];
        if (account) $("#accessCode").value = account.code;
      });
    });
    $("#accessCode").value = users.gh?.code || "";
  }

  function setupLogin() {
    const form = $("#loginForm");
    form?.addEventListener("submit", (event) => {
      event.preventDefault();
      const profile = new FormData(form).get("profile");
      const code = ($("#accessCode")?.value || "").trim().toUpperCase();
      const account = users[profile];
      const error = $("#loginError");

      if (!account || code !== account.code) {
        if (error) error.textContent = "访问码不匹配。请使用 GH-2049 或 LY-1024。";
        return;
      }

      state.current = account.id;
      saveState();
      if (error) error.textContent = "";
      closeDialog($("#loginDialog"));
      updateUI();
    });
  }

  function setupBind() {
    const form = $("#bindForm");
    form?.addEventListener("submit", (event) => {
      event.preventDefault();
      const me = currentUser();
      const code = ($("#bindCode")?.value || "").trim().toUpperCase();
      const target = Object.values(users).find((user) => user.code === code);
      const error = $("#bindError");

      if (!me) {
        if (error) error.textContent = "请先登录个人档案。";
        return;
      }
      if (!target || target.id === me.id) {
        if (error) error.textContent = "请输入另一位用户的绑定码。";
        return;
      }

      state.bound = true;
      saveState();
      if (error) error.textContent = "";
      closeDialog($("#bindDialog"));
      updateUI();
    });
  }

  function setupLogout() {
    $("#logoutBtn")?.addEventListener("click", () => {
      state.current = null;
      saveState();
      updateUI();
    });
  }

  function spaceData(id) {
    return state.spaces[id] || defaultSpaces[id];
  }

  let activeSpace = null;
  let activeSpaceId = null;

  function openSpace(side) {
    const me = currentUser();
    const partner = partnerUser();
    const isRight = side === "right";

    if (isRight && !partner) {
      openDialog($("#bindDialog"));
      return;
    }
    if (!me) {
      openDialog($("#loginDialog"));
      return;
    }

    activeSpace = isRight ? "right" : "left";
    activeSpaceId = isRight ? partner.id : me.id;
    const user = isRight ? partner : me;
    const data = spaceData(activeSpaceId);
    const space = $("#spaceView");
    if (!space) return;

    setText("spaceCode", `SPACE / ${activeSpaceId.toUpperCase()} · 001`);
    setText("spaceMode", isRight ? "READ ONLY" : "EDIT MODE");
    $("#spaceMode")?.classList.toggle("is-readonly", isRight);
    setText("spaceMonogram", user.name.slice(0, 1));
    setText("spaceName", user.name);
    setText("spaceRole", user.role);
    setText("spaceHeading", data.title);
    setText("spaceNoteState", isRight ? "只读访问：你不能修改对方的空间。" : "内容模块将在后续版本补充。");

    const title = $("#spaceTitle");
    const note = $("#spaceNote");
    const save = $("#saveSpace");
    if (title) {
      title.value = data.title;
      title.disabled = isRight;
    }
    if (note) {
      note.value = data.note;
      note.disabled = isRight;
    }
    if (save) save.hidden = isRight;

    space.hidden = false;
    space.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    $("#closeSpace")?.focus();
  }

  function closeSpace() {
    const space = $("#spaceView");
    if (!space) return;
    space.hidden = true;
    space.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    activeSpace = null;
    activeSpaceId = null;
    $("#enterLeft")?.focus();
  }

  function setupSpace() {
    $("#enterLeft")?.addEventListener("click", () => openSpace("left"));
    $("#enterRight")?.addEventListener("click", () => openSpace("right"));
    $("#closeSpace")?.addEventListener("click", closeSpace);

    $("#saveSpace")?.addEventListener("click", () => {
      if (!currentUser() || !activeSpaceId || activeSpace === "right") return;
      const title = ($("#spaceTitle")?.value || "").trim() || `${currentUser().name} 的私人空间`;
      const note = ($("#spaceNote")?.value || "").trim();
      state.spaces[activeSpaceId] = { title, note };
      saveState();
      setText("spaceHeading", title);
      setText("spaceNoteState", "已保存。返回终端后再次进入仍会保留。");
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !$("#spaceView")?.hidden) closeSpace();
    });
  }

  function setupClock() {
    const formatter = new Intl.DateTimeFormat("zh-CN", {
      timeZone: "Asia/Shanghai",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const tick = () => $$("[data-clock]").forEach((node) => { node.textContent = formatter.format(new Date()); });
    tick();
    setInterval(tick, 30000);
  }

  function setupBoot() {
    const boot = $("#boot");
    if (!boot) return;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      boot.classList.add("is-done");
      window.setTimeout(() => boot.remove(), 750);
    };

    $("#skipBoot")?.addEventListener("click", finish);
    window.setTimeout(finish, 4200);
    window.setTimeout(() => setText("bootStatus", "LINKING IDENTITY..."), 1100);
    window.setTimeout(() => setText("bootStatus", "VERIFYING JOINT ARCHIVE..."), 2300);
    window.setTimeout(() => setText("bootStatus", "READY."), 3400);
  }

  updateUI();
  setupBoot();
  setupDialogs();
  setupLogin();
  setupBind();
  setupLogout();
  setupSpace();
  setupClock();
})();
