(function () {
  "use strict";

  const cfg = (window.SITE_CONFIG && window.SITE_CONFIG.supabase) || {};
  const enabled = Boolean(cfg.url && cfg.anonKey && window.supabase && window.supabase.createClient);
  const client = enabled ? window.supabase.createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true },
  }) : null;

  const defaultMoods = ["开心", "伤心", "焦虑", "愤怒", "烦躁", "平静", "期待", "寂寞", "思念"];
  const emptyShared = { album: [], anniversary: [], events: [], messages: [], music: [], watch: [] };
  const emptySpace = () => ({ diary: [], timeline: [] });
  let currentUser = null;

  function randomCode() {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let out = "";
    for (let i = 0; i < 6; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
    return "GL-" + out;
  }

  async function getSessionUser() {
    if (!client) return null;
    const { data } = await client.auth.getUser();
    currentUser = data?.user || null;
    return currentUser;
  }

  async function ensureProfile(user) {
    if (!user) throw new Error("未登录云端账户。");
    let { data, error } = await client.from("profiles").select("*").eq("id", user.id).maybeSingle();
    if (error) throw error;
    if (data) return data;

    const fallbackName = user.user_metadata?.display_name || user.email?.split("@")[0] || "USER";
    const insert = await client.from("profiles").insert({
      id: user.id,
      display_name: fallbackName,
      bind_code: randomCode(),
      info: {},
    }).select("*").single();
    if (insert.error) {
      const retry = await client.from("profiles").select("*").eq("id", user.id).maybeSingle();
      if (retry.data) return retry.data;
      throw insert.error;
    }
    return insert.data;
  }

  async function signIn(email, password) {
    if (!enabled) throw new Error("Supabase 尚未配置。");
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    currentUser = await getSessionUser();
    return currentUser;
  }

  async function signUp(email, password, displayName) {
    if (!enabled) throw new Error("Supabase 尚未配置。");
    const { data, error } = await client.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName || email.split("@")[0] } },
    });
    if (error) throw error;
    if (data.session) currentUser = data.user;
    return data;
  }

  async function signOut() {
    if (!client) return;
    await client.auth.signOut();
    currentUser = null;
  }

  function mapProfile(profile) {
    return {
      name: profile.display_name || "USER",
      avatar: profile.avatar || "",
      signature: profile.signature || "",
      wallpaper: profile.wallpaper || "",
      info: profile.info || {},
      code: profile.bind_code || "",
      bindCode: profile.bind_code || "",
    };
  }

  async function loadState() {
    if (!enabled) throw new Error("Supabase 尚未配置。");
    const user = await getSessionUser();
    if (!user) throw new Error("没有云端登录会话。");
    const own = await ensureProfile(user);
    const privateResult = await client.from("private_profiles").select("address").eq("user_id", user.id).maybeSingle();
    const ownAddress = privateResult.data?.address || "";
    let partner = null;
    if (own.partner_id) {
      const result = await client.from("profiles").select("*").eq("id", own.partner_id).maybeSingle();
      if (result.error) throw result.error;
      partner = result.data;
    }

    const spaceResult = await client.from("spaces").select("*").eq("user_id", user.id).maybeSingle();
    if (spaceResult.error) throw spaceResult.error;
    let ownSpace = spaceResult.data?.data;

    if (!ownSpace) {
      ownSpace = emptySpace();
      await client.from("spaces").upsert({ user_id: user.id, data: ownSpace });
    }

    let partnerSpace = emptySpace();
    if (partner) {
      const result = await client.from("spaces").select("*").eq("user_id", partner.id).maybeSingle();
      if (result.error) throw result.error;
      partnerSpace = result.data?.data || emptySpace();
    }

    let couple = null;
    if (partner) {
      const result = await client.from("couples").select("*").or(`user_a.eq.${user.id},user_b.eq.${user.id}`).maybeSingle();
      if (result.error) throw result.error;
      couple = result.data;
    }

    const shared = { ...emptyShared, ...(couple?.data || {}) };
    const state = {
      current: "gh",
      bound: Boolean(partner),
      moods: Array.isArray(ownSpace?.moods) && ownSpace.moods.length ? ownSpace.moods : [...defaultMoods],
      profiles: {
        gh: { ...mapProfile(own), name: own.display_name || user.email.split("@")[0], info: { ...(own.info || {}), address: ownAddress } },
        ly: partner ? mapProfile(partner) : { name: "未绑定", avatar: "", signature: "", wallpaper: "", info: {}, code: "" },
      },
      spaces: { gh: ownSpace, ly: partnerSpace },
      shared,
      cloud: {
        userId: user.id,
        email: user.email,
        coupleId: couple?.id || null,
        bindCode: own.bind_code,
        partnerId: partner?.id || null,
      },
    };
    return { state, cloud: state.cloud };
  }

  async function saveState(state) {
    if (!enabled || !state?.cloud?.userId) return;
    const uid = state.cloud.userId;
    const me = state.profiles.gh;
    const publicInfo = { ...(me.info || {}) };
    delete publicInfo.address;
    const profile = await client.from("profiles").update({
      display_name: me.name,
      avatar: me.avatar || "",
      signature: me.signature || "",
      wallpaper: me.wallpaper || "",
      info: publicInfo,
    }).eq("id", uid);
    if (profile.error) throw profile.error;

    const privateProfile = await client.from("private_profiles").upsert({
      user_id: uid,
      address: me.info?.address || "",
    });
    if (privateProfile.error) throw privateProfile.error;

    const space = await client.from("spaces").upsert({
      user_id: uid,
      data: { diary: state.spaces.gh.diary || [], timeline: state.spaces.gh.timeline || [], moods: state.moods || [] },
    });
    if (space.error) throw space.error;

    if (state.cloud.coupleId) {
      const couple = await client.from("couples").update({ data: state.shared }).eq("id", state.cloud.coupleId);
      if (couple.error) throw couple.error;
    }
  }

  async function bind(code) {
    if (!enabled) throw new Error("Supabase 尚未配置。");
    const { data, error } = await client.rpc("bind_partner", { p_code: String(code || "").trim().toUpperCase() });
    if (error) throw error;
    return data;
  }

  async function revealAddress(code) {
    if (!enabled) throw new Error("Supabase 尚未配置。");
    const { data, error } = await client.rpc("reveal_partner_address", {
      p_code: String(code || "").trim().toUpperCase(),
    });
    if (error) throw error;
    return data || "";
  }

  async function restore() {
    if (!enabled) return null;
    try {
      const user = await getSessionUser();
      if (!user) return null;
      return await loadState();
    } catch (error) {
      console.warn("[GhLyCloud] restore failed", error.message);
      return null;
    }
  }

  window.GhLyCloud = {
    enabled,
    client,
    signIn,
    signUp,
    signOut,
    loadState,
    saveState,
    bind,
    revealAddress,
    restore,
    getSessionUser,
  };
})();
