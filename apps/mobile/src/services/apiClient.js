import { Platform } from 'react-native';
import Constants from 'expo-constants';

// Auto-detect laptop IP from Expo bundler
const getBaseUrl = () => {
  if (Platform.OS === 'web') {
    return 'http://localhost:8000';
  }

  // Agar phone Expo Go se connected hai toh yeh automatically laptop ka Wi-Fi/Hotspot IP nikaal lega
  const hostUri = Constants.expoConfig?.hostUri || Constants.manifest2?.extra?.expoGo?.debuggerHost;
  if (hostUri) {
    const ip = hostUri.split(':')[0];
    return `http://${ip}:8000`;
  }

  // Fallback direct IP (hotspot wala)
  return 'http://10.132.19.164:8000';
};

const BASE_URL = getBaseUrl();

class ApiClient {
  constructor() {
    this.token = null;
    this.baseUrl = BASE_URL;
  }

  setToken(token) {
    this.token = token;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.localStorage.setItem('auth_token', token);
    }
  }

  getToken() {
    if (!this.token && Platform.OS === 'web' && typeof window !== 'undefined') {
      this.token = window.localStorage.getItem('auth_token');
    }
    return this.token;
  }

  clearToken() {
    this.token = null;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.localStorage.removeItem('auth_token');
    }
  }

  async request(endpoint, options = {}) {
    const token = this.getToken();
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(options.headers || {}),
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const config = {
      ...options,
      headers,
    };

    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, config);

      if (response.status === 401) {
        this.clearToken();
        throw new Error('Session expired. Please log in again.');
      }

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.detail || data?.message || `HTTP Error ${response.status}`);
      }

      return data;
    } catch (error) {
      console.warn(`[API] Error on ${endpoint}:`, error.message);
      throw error;
    }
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