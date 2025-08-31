import { AuthManager } from '../AuthManager';

// Mock fetch
global.fetch = jest.fn();
const mockFetch = fetch as jest.MockedFunction<typeof fetch>;

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage,
});

describe('AuthManager', () => {
  let authManager: AuthManager;
  const baseUrl = 'http://localhost:8080/api/v1';

  beforeEach(() => {
    authManager = new AuthManager(baseUrl);
    jest.clearAllMocks();
    jest.clearAllTimers();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('authenticate', () => {
    it('should authenticate successfully with valid credentials', async () => {
      const mockToken = {
        token: 'test-token',
        expiresAt: Date.now() + 3600000,
        refreshToken: 'refresh-token',
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: mockToken,
        }),
      } as Response);

      const result = await authManager.authenticate('testuser', 'testpass');

      expect(result).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        `${baseUrl}/auth/login`,
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: 'testuser', password: 'testpass' }),
        })
      );
      expect(mockLocalStorage.setItem).toHaveBeenCalledWith(
        'api_token',
        JSON.stringify(mockToken)
      );
    });

    it('should fail authentication with invalid credentials', async () => {
      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: false,
          error: 'Invalid credentials',
        }),
      } as Response);

      const result = await authManager.authenticate('invalid', 'invalid');

      expect(result).toBe(false);
      expect(mockLocalStorage.setItem).not.toHaveBeenCalled();
    });

    it('should handle network errors', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const result = await authManager.authenticate('testuser', 'testpass');

      expect(result).toBe(false);
    });
  });

  describe('authenticateWithApiKey', () => {
    it('should authenticate successfully with valid API key', async () => {
      const mockToken = {
        token: 'api-token',
        expiresAt: Date.now() + 3600000,
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: mockToken,
        }),
      } as Response);

      const result = await authManager.authenticateWithApiKey('test-api-key');

      expect(result).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        `${baseUrl}/auth/api-key`,
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ apiKey: 'test-api-key' }),
        })
      );
    });
  });

  describe('token management', () => {
    it('should load valid token from storage', () => {
      const validToken = {
        token: 'stored-token',
        expiresAt: Date.now() + 3600000,
      };

      mockLocalStorage.getItem.mockReturnValueOnce(JSON.stringify(validToken));

      const newAuthManager = new AuthManager(baseUrl);

      expect(newAuthManager.isAuthenticated()).toBe(true);
      expect(newAuthManager.getAuthHeaders()).toEqual({
        Authorization: 'Bearer stored-token',
      });
    });

    it('should clear expired token from storage', () => {
      const expiredToken = {
        token: 'expired-token',
        expiresAt: Date.now() - 1000,
      };

      mockLocalStorage.getItem.mockReturnValueOnce(JSON.stringify(expiredToken));

      const newAuthManager = new AuthManager(baseUrl);

      expect(newAuthManager.isAuthenticated()).toBe(false);
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('api_token');
    });

    it('should handle malformed token in storage', () => {
      mockLocalStorage.getItem.mockReturnValueOnce('invalid-json');

      const newAuthManager = new AuthManager(baseUrl);

      expect(newAuthManager.isAuthenticated()).toBe(false);
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('api_token');
    });
  });

  describe('token refresh', () => {
    it('should schedule token refresh', async () => {
      const mockToken = {
        token: 'test-token',
        expiresAt: Date.now() + 600000, // 10 minutes
        refreshToken: 'refresh-token',
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: mockToken,
        }),
      } as Response);

      await authManager.authenticate('testuser', 'testpass');

      // Fast-forward to just before refresh time (5 minutes before expiry)
      jest.advanceTimersByTime(300000); // 5 minutes

      // Mock refresh response
      const newToken = {
        token: 'new-token',
        expiresAt: Date.now() + 3600000,
        refreshToken: 'new-refresh-token',
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: newToken,
        }),
      } as Response);

      // Advance to trigger refresh
      jest.advanceTimersByTime(1000);

      expect(mockFetch).toHaveBeenCalledWith(
        `${baseUrl}/auth/refresh`,
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ refreshToken: 'refresh-token' }),
        })
      );
    });

    it('should clear token on failed refresh', async () => {
      const mockToken = {
        token: 'test-token',
        expiresAt: Date.now() + 600000,
        refreshToken: 'refresh-token',
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: mockToken,
        }),
      } as Response);

      await authManager.authenticate('testuser', 'testpass');

      // Mock failed refresh
      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: false,
          error: 'Invalid refresh token',
        }),
      } as Response);

      jest.advanceTimersByTime(300000);

      expect(authManager.isAuthenticated()).toBe(false);
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('api_token');
    });
  });

  describe('logout', () => {
    it('should logout and clear token', async () => {
      const mockToken = {
        token: 'test-token',
        expiresAt: Date.now() + 3600000,
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: mockToken,
        }),
      } as Response);

      await authManager.authenticate('testuser', 'testpass');

      mockFetch.mockResolvedValueOnce({
        json: async () => ({ success: true }),
      } as Response);

      await authManager.logout();

      expect(mockFetch).toHaveBeenCalledWith(
        `${baseUrl}/auth/logout`,
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer test-token',
          }),
        })
      );
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('api_token');
      expect(authManager.isAuthenticated()).toBe(false);
    });
  });

  describe('getAuthHeaders', () => {
    it('should return empty headers when not authenticated', () => {
      expect(authManager.getAuthHeaders()).toEqual({});
    });

    it('should return authorization header when authenticated', async () => {
      const mockToken = {
        token: 'test-token',
        expiresAt: Date.now() + 3600000,
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: mockToken,
        }),
      } as Response);

      await authManager.authenticate('testuser', 'testpass');

      expect(authManager.getAuthHeaders()).toEqual({
        Authorization: 'Bearer test-token',
      });
    });
  });
});