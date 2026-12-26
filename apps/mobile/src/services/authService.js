import { apiClient } from './apiClient';
import { tokenManager } from './tokenManager';

export const authService = {
  async login({ role, identifier, email, password }) {
    const cleanRole = role ? String(role).trim().toUpperCase() : undefined;
    const payload = {
      ...(cleanRole ? { role: cleanRole } : {}),
      ...(identifier ? { identifier: String(identifier).trim() } : {}),
      ...(email ? { email: String(email).trim().toLowerCase() } : {}),
      password: String(password || '').trim(),
    };

    const response = await apiClient.post('/api/v1/auth/login', payload);

    if (!response?.access_token || !response?.refresh_token) {
      throw new Error('Invalid authentication response from server.');
    }

    const resolvedRole = response.role || response.user?.role || cleanRole || 'STUDENT';
    await tokenManager.setTokens({
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
      role: resolvedRole,
      user: response.user || null,
    });

    return {
      success: true,
      access_token: response.access_token,
      refresh_token: response.refresh_token,
      token: response.access_token,
      role: resolvedRole,
      user: response.user || null,
    };
  },

  async restoreSession() {
    try {
      const { accessToken, refreshToken } = await tokenManager.hydrate();
      if (!accessToken && !refreshToken) {
        return null;
      }

      const me = await apiClient.get('/api/v1/auth/me', { timeoutMs: 6000 });
      const updatedToken = tokenManager.getAccessToken();
      await tokenManager.setTokens({ role: me?.role, user: me });
      return {
        access_token: updatedToken,
        token: updatedToken,
        role: me?.role,
        user: me,
      };
    } catch {
      await tokenManager.clearSession().catch(() => {});
      return null;
    }
  },

  async getMe() {
    return apiClient.get('/api/v1/auth/me');
  },

  async logout() {
    const refreshToken = tokenManager.getRefreshToken();
    const accessToken = tokenManager.getAccessToken();
    if (accessToken || refreshToken) {
      try {
        await apiClient.fetchRaw('/api/v1/auth/logout', {
          method: 'POST',
          body: JSON.stringify({ refresh_token: refreshToken || null, revoke_all: false }),
        });
      } catch {
        // Ignore network errors during logout; always clear local secure storage
      }
    }
    await tokenManager.clearSession();
  },
};
