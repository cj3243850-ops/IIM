import { apiClient } from './apiClient';
import { mockStudentData } from '../data/mockStudent';
import { mockFacultyData } from '../data/mockFaculty';

export const authService = {
  async login(identifier, password, role) {
    try {
      // 1. Try real backend login
      const payload = {
        username: identifier, // OAuth2 / standard schema
        password: password,
      };

      // Form data or JSON as required by FastAPI backend
      const response = await apiClient.post('/api/v1/auth/login', payload);

      if (response?.access_token) {
        apiClient.setToken(response.access_token);
        return {
          success: true,
          token: response.access_token,
          role: response.role || role,
          user: response.user || null,
        };
      }
      return { success: true, token: 'dev-token', role };
    } catch (err) {
      console.log('[Auth] Backend login fallback to local profile session:', err.message);
      
      // Fallback dev mode agar database me user seed nahi hua hai
      apiClient.setToken('mock-auth-jwt-token-2026');
      return {
        success: true,
        token: 'mock-auth-jwt-token-2026',
        role: role,
        user: role === 'Faculty' ? mockFacultyData.profile : mockStudentData.profile,
      };
    }
  },

  logout() {
    apiClient.clearToken();
  },
};