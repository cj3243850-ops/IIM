import AsyncStorage from "@react-native-async-storage/async-storage";

const SESSION_STORAGE_KEY = "@iims_session_v1";

const DEFAULT_SESSION_STATE = {
  activeUserId: null,
  activeUser: null,
  loginCountTotal: 0,
  savedAccounts: [], // [{ id, name, role, email, password, rollNo, loginCount, lastLoginAt }]
  loginHistory: [], // [{ id, userId, email, name, role, at, status }]
};

let memorySessionState = { ...DEFAULT_SESSION_STATE };

export async function loadSessionState() {
  try {
    if (AsyncStorage && typeof AsyncStorage.getItem === "function") {
      const raw = await AsyncStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        memorySessionState = {
          ...DEFAULT_SESSION_STATE,
          ...parsed,
          savedAccounts: Array.isArray(parsed.savedAccounts) ? parsed.savedAccounts : [],
          loginHistory: Array.isArray(parsed.loginHistory) ? parsed.loginHistory : [],
        };
        return { ...memorySessionState };
      }
    }
  } catch (_) {
    // Fallback to in-memory state if AsyncStorage is unavailable in current runtime
  }
  return { ...memorySessionState };
}

export async function persistSessionState(nextState) {
  memorySessionState = {
    ...DEFAULT_SESSION_STATE,
    ...nextState,
  };
  try {
    if (AsyncStorage && typeof AsyncStorage.setItem === "function") {
      await AsyncStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(memorySessionState));
    }
  } catch (_) {
    // Ignore storage errors in sandboxed/web preview
  }
  return { ...memorySessionState };
}

export function recordUserLogin(prevState, user, options = {}) {
  const base = { ...DEFAULT_SESSION_STATE, ...prevState };
  const nowIso = new Date().toISOString();
  const existingAccounts = Array.isArray(base.savedAccounts) ? base.savedAccounts : [];

  const matchedIndex = existingAccounts.findIndex(
    (acc) => acc.email.toLowerCase() === (user.email || "").toLowerCase() || acc.id === user.id
  );

  let nextSavedAccounts;
  let updatedAccountCount = 1;

  if (matchedIndex >= 0) {
    const prevAcc = existingAccounts[matchedIndex];
    updatedAccountCount = (prevAcc.loginCount || 0) + 1;
    const updatedAcc = {
      ...prevAcc,
      id: user.id || prevAcc.id,
      name: user.name || prevAcc.name,
      role: user.role || prevAcc.role,
      email: user.email,
      password: options.savePassword !== false ? user.password : prevAcc.password || "",
      rollNo: user.rollNo || prevAcc.rollNo || "",
      loginCount: updatedAccountCount,
      lastLoginAt: nowIso,
    };
    nextSavedAccounts = [
      updatedAcc,
      ...existingAccounts.filter((_, idx) => idx !== matchedIndex),
    ];
  } else {
    const newAcc = {
      id: user.id || `USR_${Date.now()}`,
      name: user.name || "IIMS User",
      role: user.role || "student",
      email: user.email,
      password: options.savePassword !== false ? user.password : "",
      rollNo: user.rollNo || "",
      loginCount: 1,
      lastLoginAt: nowIso,
    };
    nextSavedAccounts = [newAcc, ...existingAccounts];
  }

  const logEntry = {
    id: `LOG_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    userId: user.id,
    name: user.name,
    role: user.role,
    email: user.email,
    at: nowIso,
    accountLoginCount: updatedAccountCount,
  };

  return {
    ...base,
    activeUserId: user.id,
    activeUser: user,
    loginCountTotal: (base.loginCountTotal || 0) + 1,
    savedAccounts: nextSavedAccounts.slice(0, 10),
    loginHistory: [logEntry, ...(base.loginHistory || [])].slice(0, 30),
  };
}

export function clearActiveSession(prevState) {
  const base = { ...DEFAULT_SESSION_STATE, ...prevState };
  return {
    ...base,
    activeUserId: null,
    activeUser: null,
  };
}

export function removeSavedAccount(prevState, emailOrId) {
  const base = { ...DEFAULT_SESSION_STATE, ...prevState };
  const target = (emailOrId || "").toLowerCase();
  return {
    ...base,
    savedAccounts: (base.savedAccounts || []).filter(
      (acc) =>
        acc.email.toLowerCase() !== target &&
        String(acc.id || "").toLowerCase() !== target
    ),
  };
}

export function formatLoginTime(isoString) {
  if (!isoString) return "";
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return isoString;
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch (_) {
    return "";
  }
}