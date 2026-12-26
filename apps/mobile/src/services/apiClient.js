import { BASE_URL } from '../config/apiConfig';
import { tokenManager } from './tokenManager';

class ApiClient {
  constructor() {
    this.baseUrl = BASE_URL;
    this._refreshPromise = null;
    this._onSessionExpired = null;
  }

  setOnSessionExpired(callback) {
    this._onSessionExpired = typeof callback === 'function' ? callback : null;
  }

  setToken(token) {
    tokenManager.setTokens({ accessToken: token });
  }

  getToken() {
    return tokenManager.getAccessToken();
  }

  clearToken() {
    tokenManager.clearSession();
  }

  _resolveUrl(endpointOrUrl) {
    const raw = String(endpointOrUrl || '');
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      return raw;
    }
    if (!this.baseUrl) {
      throw new Error('Backend API URL is not configured (set EXPO_PUBLIC_API_URL).');
    }
    return `${this.baseUrl}${raw}`;
  }

  _isAuthBypassPath(url) {
    return (
      url.includes('/api/v1/auth/login') ||
      url.includes('/api/v1/auth/refresh') ||
      url.includes('/api/v1/auth/token')
    );
  }

  async _performSingleFlightRefresh() {
    if (this._refreshPromise) {
      return this._refreshPromise;
    }

    this._refreshPromise = (async () => {
      const refreshToken = tokenManager.getRefreshToken();
      if (!refreshToken) {
        await tokenManager.clearSession();
        if (this._onSessionExpired) this._onSessionExpired();
        return null;
      }

      try {
        if (!this.baseUrl) {
          throw new Error('Backend API URL is not configured.');
        }
        const refreshAbort = new AbortController();
        const refreshTimer = setTimeout(() => refreshAbort.abort(), 15000);
        let res;
        try {
          res = await fetch(`${this.baseUrl}/api/v1/auth/refresh`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            body: JSON.stringify({ refresh_token: refreshToken }),
            signal: refreshAbort.signal,
          });
        } finally {
          clearTimeout(refreshTimer);
        }

        if (!res.ok) {
          await tokenManager.clearSession();
          if (this._onSessionExpired) this._onSessionExpired();
          return null;
        }

        const data = await res.json().catch(() => null);
        if (!data?.access_token || !data?.refresh_token) {
          await tokenManager.clearSession();
          if (this._onSessionExpired) this._onSessionExpired();
          return null;
        }

        await tokenManager.setTokens({
          accessToken: data.access_token,
          refreshToken: data.refresh_token,
          role: data.role || data.user?.role,
          user: data.user,
        });

        return data.access_token;
      } catch {
        return null;
      } finally {
        this._refreshPromise = null;
      }
    })();

    return this._refreshPromise;
  }

  async fetchRaw(endpointOrUrl, options = {}, _retried = false) {
    const url = this._resolveUrl(endpointOrUrl);
    const accessToken = tokenManager.getAccessToken();

    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(options.headers || {}),
    };

    if (accessToken && !this._isAuthBypassPath(url)) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    } else if (!headers['Authorization'] && accessToken && url.includes('/api/v1/auth/logout')) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    const { timeoutMs = 25000, signal: externalSignal, ...fetchRest } = options;
    const timeoutController = new AbortController();
    let timedOut = false;
    const onExternalAbort = () => timeoutController.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        timeoutController.abort();
      } else {
        externalSignal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }
    const timerId =
      timeoutMs > 0
        ? setTimeout(() => {
            timedOut = true;
            timeoutController.abort();
          }, timeoutMs)
        : null;

    let response;
    try {
      response = await fetch(url, {
        ...fetchRest,
        headers,
        signal: timeoutController.signal,
      });
    } catch (err) {
      if (timedOut) {
        throw new Error('Server request timed out. Please check your connection and try again.');
      }
      throw err;
    } finally {
      if (timerId) clearTimeout(timerId);
      if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
    }

    if (
      response.status === 401 &&
      !_retried &&
      !this._isAuthBypassPath(url) &&
      !options.signal?.aborted
    ) {
      const nextToken = await this._performSingleFlightRefresh();
      if (nextToken && !options.signal?.aborted) {
        return this.fetchRaw(
          endpointOrUrl,
          {
            ...options,
            headers: {
              ...(options.headers || {}),
              Authorization: `Bearer ${nextToken}`,
            },
          },
          true
        );
      }
    }

    return response;
  }

  async request(endpoint, options = {}) {
    const response = await this.fetchRaw(endpoint, options);
    const data = await response.json().catch(() => null);

    if (response.status === 401) {
      throw new Error(data?.detail || 'Session expired. Please log in again.');
    }

    if (!response.ok) {
      throw new Error(data?.detail || data?.message || `HTTP Error ${response.status}`);
    }

    return data;
  }

  get(endpoint, options = {}) {
    return this.request(endpoint, { ...options, method: 'GET' });
  }

  post(endpoint, body, options = {}) {
    return this.request(endpoint, {
      ...options,
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  put(endpoint, body, options = {}) {
    return this.request(endpoint, {
      ...options,
      method: 'PUT',
      body: JSON.stringify(body),
    });
  }
}

export const apiClient = new ApiClient();
