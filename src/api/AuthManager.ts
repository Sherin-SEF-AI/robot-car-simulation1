import { AuthToken, APIResponse } from './types';

export class AuthManager {
  private token: AuthToken | null = null;
  private refreshTimer: NodeJS.Timeout | null = null;
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
    this.loadTokenFromStorage();
  }

  async authenticate(username: string, password: string): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ username, password }),
      });

      const result: APIResponse<AuthToken> = await response.json();
      
      if (result.success && result.data) {
        this.setToken(result.data);
        return true;
      }
      
      return false;
    } catch (error) {
      console.error('Authentication failed:', error);
      return false;
    }
  }

  async authenticateWithApiKey(apiKey: string): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/auth/api-key`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ apiKey }),
      });

      const result: APIResponse<AuthToken> = await response.json();
      
      if (result.success && result.data) {
        this.setToken(result.data);
        return true;
      }
      
      return false;
    } catch (error) {
      console.error('API key authentication failed:', error);
      return false;
    }
  }

  private setToken(token: AuthToken): void {
    this.token = token;
    this.saveTokenToStorage();
    this.scheduleTokenRefresh();
  }

  private saveTokenToStorage(): void {
    if (this.token) {
      localStorage.setItem('api_token', JSON.stringify(this.token));
    }
  }

  private loadTokenFromStorage(): void {
    const stored = localStorage.getItem('api_token');
    if (stored) {
      try {
        const token = JSON.parse(stored) as AuthToken;
        if (token.expiresAt > Date.now()) {
          this.token = token;
          this.scheduleTokenRefresh();
        } else {
          this.clearToken();
        }
      } catch (error) {
        console.error('Failed to load token from storage:', error);
        this.clearToken();
      }
    }
  }

  private scheduleTokenRefresh(): void {
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
    }

    if (this.token && this.token.refreshToken) {
      // Refresh 5 minutes before expiry
      const refreshTime = this.token.expiresAt - Date.now() - 5 * 60 * 1000;
      if (refreshTime > 0) {
        this.refreshTimer = setTimeout(() => {
          this.refreshToken();
        }, refreshTime);
      }
    }
  }

  private async refreshToken(): Promise<void> {
    if (!this.token?.refreshToken) return;

    try {
      const response = await fetch(`${this.baseUrl}/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refreshToken: this.token.refreshToken }),
      });

      const result: APIResponse<AuthToken> = await response.json();
      
      if (result.success && result.data) {
        this.setToken(result.data);
      } else {
        this.clearToken();
      }
    } catch (error) {
      console.error('Token refresh failed:', error);
      this.clearToken();
    }
  }

  getAuthHeaders(): Record<string, string> {
    if (this.token) {
      return {
        'Authorization': `Bearer ${this.token.token}`,
      };
    }
    return {};
  }

  isAuthenticated(): boolean {
    return this.token !== null && this.token.expiresAt > Date.now();
  }

  clearToken(): void {
    this.token = null;
    localStorage.removeItem('api_token');
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  async logout(): Promise<void> {
    if (this.token) {
      try {
        await fetch(`${this.baseUrl}/auth/logout`, {
          method: 'POST',
          headers: {
            ...this.getAuthHeaders(),
            'Content-Type': 'application/json',
          },
        });
      } catch (error) {
        console.error('Logout request failed:', error);
      }
    }
    this.clearToken();
  }
}