import {
  acceptInvite,
  getSettings,
  getUser,
  handleAuthCallback,
  login,
  logout,
  oauthLogin,
  recoverPassword,
  signup,
} from "@netlify/identity";

async function safe(fn, fallback = null) {
  try {
    return await fn();
  } catch (err) {
    return fallback;
  }
}

window.DSA_AUTH = {
  async init() {
    let callbackResult = null;
    let callbackError = null;
    try {
      callbackResult = await handleAuthCallback();
    } catch (err) {
      callbackError = err?.message || "Could not complete auth callback.";
    }

    const [user, settings] = await Promise.all([
      safe(() => getUser(), null),
      safe(() => getSettings(), null),
    ]);

    return { user, settings, callbackResult, callbackError };
  },

  async signup(email, password, fullName) {
    return signup(email, password, fullName ? { full_name: fullName } : undefined);
  },

  async login(email, password) {
    return login(email, password);
  },

  async logout() {
    return logout();
  },

  oauthLogin(provider) {
    return oauthLogin(provider);
  },

  async acceptInvite(token, password) {
    return acceptInvite(token, password);
  },

  async recoverPassword(email) {
    return recoverPassword(email);
  },

  async fetchProgress() {
    const res = await fetch("/api/progress", {
      method: "GET",
      credentials: "include",
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(text || `Failed to load progress (${res.status})`);
    }
    return res.json();
  },

  async saveProgress(progress) {
    const res = await fetch("/api/progress", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ progress }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(text || `Failed to save progress (${res.status})`);
    }
    return res.json();
  },
};
