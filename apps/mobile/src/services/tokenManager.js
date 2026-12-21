import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const ACCESS_KEY = 'icms_access_jwt';
const REFRESH_KEY = 'icms_refresh_jwt';
const SESSION_KEY = 'icms_session_meta';

const isWeb = Platform.OS === 'web';

const readStorage = async (key) => {
  try {
    if (isWeb) {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        return window.sessionStorage.getItem(key);
      }
      return null;
    }
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
};

const writeStorage = async (key, value) => {
  try {
    if (isWeb) {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.setItem(key, value);
      }
      return;
    }
    await SecureStore.setItemAsync(key, value, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  } catch {
    // Fallback to in-memory only if platform keystore unavailable
  }
};

const deleteStorage = async (key) => {
  try {
    if (isWeb) {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.removeItem(key);
      }
      return;
    }
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Ignore storage cleanup errors
  }
};

class TokenManager {
  constructor() {
    this._accessToken = null;
    this._refreshToken = null;
    this._sessionMeta = null;
    this._hydrated = false;
  }

  async hydrate() {
    if (this._hydrated) {
      return {
        accessToken: this._accessToken,
        refreshToken: this._refreshToken,
        sessionMeta: this._sessionMeta,
      };
    }
    const [acc, ref, metaRaw] = await Promise.all([
      readStorage(ACCESS_KEY),
      readStorage(REFRESH_KEY),
      readStorage(SESSION_KEY),
    ]);
    this._accessToken = acc || null;
    this._refreshToken = ref || null;
    if (metaRaw) {
      try {
        this._sessionMeta = JSON.parse(metaRaw);
      } catch {
        this._sessionMeta = null;
      }
    }
    this._hydrated = true;
    return {
      accessToken: this._accessToken,
      refreshToken: this._refreshToken,
      sessionMeta: this._sessionMeta,
    };
  }

  getAccessToken() {
    if (!this._accessToken && isWeb && typeof window !== 'undefined' && window.sessionStorage) {
      this._accessToken = window.sessionStorage.getItem(ACCESS_KEY);
    }
    return this._accessToken;
  }

  getRefreshToken() {
    if (!this._refreshToken && isWeb && typeof window !== 'undefined' && window.sessionStorage) {
      this._refreshToken = window.sessionStorage.getItem(REFRESH_KEY);
    }
    return this._refreshToken;
  }

  getSessionMeta() {
    return this._sessionMeta;
  }

  async setTokens({ accessToken, refreshToken, role, user }) {
    if (accessToken !== undefined) {
      this._accessToken = accessToken || null;
      if (accessToken) {
        await writeStorage(ACCESS_KEY, accessToken);
      } else {
        await deleteStorage(ACCESS_KEY);
      }
    }
    if (refreshToken !== undefined) {
      this._refreshToken = refreshToken || null;
      if (refreshToken) {
        await writeStorage(REFRESH_KEY, refreshToken);
      } else {
        await deleteStorage(REFRESH_KEY);
      }
    }
    if (role !== undefined || user !== undefined) {
      this._sessionMeta = {
        role: role || this._sessionMeta?.role || user?.role || null,
        user: user || this._sessionMeta?.user || null,
      };
      await writeStorage(SESSION_KEY, JSON.stringify(this._sessionMeta));
    }
    this._hydrated = true;
  }

  async clearSession() {
    this._accessToken = null;
    this._refreshToken = null;
    this._sessionMeta = null;
    this._hydrated = true;
    await Promise.all([
      deleteStorage(ACCESS_KEY),
      deleteStorage(REFRESH_KEY),
      deleteStorage(SESSION_KEY),
    ]);
  }
}

export const tokenManager = new TokenManager();
