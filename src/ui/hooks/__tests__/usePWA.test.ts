import { renderHook, act } from '@testing-library/react';
import { usePWA } from '../usePWA';

// Mock PWAManager and OfflineStorage
jest.mock('../../../core/PWAManager');
jest.mock('../../../core/OfflineStorage');

const mockPWAManager = {
  initialize: jest.fn().mockResolvedValue(undefined),
  canInstall: jest.fn().mockReturnValue(false),
  isStandalone: jest.fn().mockReturnValue(false),
  promptInstall: jest.fn().mockResolvedValue(true),
  requestNotificationPermission: jest.fn().mockResolvedValue('granted'),
  showNotification: jest.fn().mockResolvedValue(undefined),
  queueForSync: jest.fn(),
  cacheAssets: jest.fn().mockResolvedValue(undefined),
  applyUpdate: jest.fn().mockResolvedValue(undefined)
};

const mockOfflineStorage = {
  initialize: jest.fn().mockResolvedValue(undefined),
  getStorageInfo: jest.fn().mockResolvedValue({
    used: 1000000,
    available: 9000000,
    quota: 10000000
  }),
  exportData: jest.fn().mockResolvedValue(new Blob()),
  importData: jest.fn().mockResolvedValue(undefined),
  clearStore: jest.fn().mockResolvedValue(undefined)
};

// Mock navigator.onLine
Object.defineProperty(navigator, 'onLine', {
  writable: true,
  value: true
});

// Mock Notification API
Object.defineProperty(global, 'Notification', {
  value: {
    permission: 'default'
  },
  writable: true
});

describe('usePWA', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Reset mocks
    const { PWAManager } = require('../../../core/PWAManager');
    const { OfflineStorage } = require('../../../core/OfflineStorage');
    
    PWAManager.mockImplementation(() => mockPWAManager);
    OfflineStorage.mockImplementation(() => mockOfflineStorage);
  });

  it('should initialize with default state', () => {
    const { result } = renderHook(() => usePWA());
    
    expect(result.current.isOnline).toBe(true);
    expect(result.current.canInstall).toBe(false);
    expect(result.current.isStandalone).toBe(false);
    expect(result.current.isUpdateAvailable).toBe(false);
    expect(result.current.notificationPermission).toBe('default');
  });

  it('should initialize PWA manager and offline storage', async () => {
    renderHook(() => usePWA());
    
    // Wait for initialization
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    
    expect(mockPWAManager.initialize).toHaveBeenCalled();
    expect(mockOfflineStorage.initialize).toHaveBeenCalled();
  });

  it('should update state when install becomes available', () => {
    const { result } = renderHook(() => usePWA());
    
    act(() => {
      window.dispatchEvent(new CustomEvent('pwa-install-available'));
    });
    
    expect(result.current.canInstall).toBe(true);
  });

  it('should update state when app is installed', () => {
    const { result } = renderHook(() => usePWA());
    
    // First make install available
    act(() => {
      window.dispatchEvent(new CustomEvent('pwa-install-available'));
    });
    
    expect(result.current.canInstall).toBe(true);
    
    // Then simulate installation
    act(() => {
      window.dispatchEvent(new CustomEvent('pwa-installed'));
    });
    
    expect(result.current.canInstall).toBe(false);
    expect(result.current.isStandalone).toBe(true);
  });

  it('should handle online/offline state changes', () => {
    const { result } = renderHook(() => usePWA());
    
    act(() => {
      window.dispatchEvent(new CustomEvent('pwa-offline'));
    });
    
    expect(result.current.isOnline).toBe(false);
    
    act(() => {
      window.dispatchEvent(new CustomEvent('pwa-online'));
    });
    
    expect(result.current.isOnline).toBe(true);
  });

  it('should handle update availability', () => {
    const { result } = renderHook(() => usePWA());
    
    act(() => {
      window.dispatchEvent(new CustomEvent('pwa-update-available'));
    });
    
    expect(result.current.isUpdateAvailable).toBe(true);
  });

  it('should prompt for installation', async () => {
    const { result } = renderHook(() => usePWA());
    
    await act(async () => {
      const success = await result.current.promptInstall();
      expect(success).toBe(true);
    });
    
    expect(mockPWAManager.promptInstall).toHaveBeenCalled();
  });

  it('should request notification permission', async () => {
    const { result } = renderHook(() => usePWA());
    
    await act(async () => {
      const permission = await result.current.requestNotificationPermission();
      expect(permission).toBe('granted');
    });
    
    expect(mockPWAManager.requestNotificationPermission).toHaveBeenCalled();
    expect(result.current.notificationPermission).toBe('granted');
  });

  it('should show notifications', async () => {
    const { result } = renderHook(() => usePWA());
    
    const notificationOptions = {
      title: 'Test',
      body: 'Test notification'
    };
    
    await act(async () => {
      await result.current.showNotification(notificationOptions);
    });
    
    expect(mockPWAManager.showNotification).toHaveBeenCalledWith(notificationOptions);
  });

  it('should queue data for sync', () => {
    const { result } = renderHook(() => usePWA());
    
    const testData = { test: 'data' };
    
    act(() => {
      result.current.queueForSync(testData, 'telemetry');
    });
    
    expect(mockPWAManager.queueForSync).toHaveBeenCalledWith({
      type: 'telemetry',
      data: testData,
      timestamp: expect.any(Number)
    });
  });

  it('should cache assets', async () => {
    const { result } = renderHook(() => usePWA());
    
    const assets = ['/asset1.js', '/asset2.css'];
    
    await act(async () => {
      await result.current.cacheAssets(assets);
    });
    
    expect(mockPWAManager.cacheAssets).toHaveBeenCalledWith(assets);
  });

  it('should apply updates', async () => {
    const { result } = renderHook(() => usePWA());
    
    await act(async () => {
      await result.current.applyUpdate();
    });
    
    expect(mockPWAManager.applyUpdate).toHaveBeenCalled();
  });

  it('should export data', async () => {
    const { result } = renderHook(() => usePWA());
    
    await act(async () => {
      const blob = await result.current.exportData('telemetry');
      expect(blob).toBeInstanceOf(Blob);
    });
    
    expect(mockOfflineStorage.exportData).toHaveBeenCalledWith('telemetry');
  });

  it('should import data', async () => {
    const { result } = renderHook(() => usePWA());
    
    const file = new File(['test'], 'test.json', { type: 'application/json' });
    
    await act(async () => {
      await result.current.importData('telemetry', file);
    });
    
    expect(mockOfflineStorage.importData).toHaveBeenCalledWith('telemetry', file);
  });

  it('should clear offline data', async () => {
    const { result } = renderHook(() => usePWA());
    
    await act(async () => {
      await result.current.clearOfflineData();
    });
    
    expect(mockOfflineStorage.clearStore).toHaveBeenCalledTimes(4); // 4 default stores
  });

  it('should handle install request events', async () => {
    renderHook(() => usePWA());
    
    await act(async () => {
      window.dispatchEvent(new CustomEvent('pwa-install-requested'));
      // Wait for async handler
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    
    expect(mockPWAManager.promptInstall).toHaveBeenCalled();
  });

  it('should handle update request events', async () => {
    renderHook(() => usePWA());
    
    await act(async () => {
      window.dispatchEvent(new CustomEvent('pwa-update-requested'));
      // Wait for async handler
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    
    expect(mockPWAManager.applyUpdate).toHaveBeenCalled();
  });

  it('should clean up event listeners on unmount', () => {
    const removeEventListenerSpy = jest.spyOn(window, 'removeEventListener');
    
    const { unmount } = renderHook(() => usePWA());
    unmount();
    
    expect(removeEventListenerSpy).toHaveBeenCalledWith('pwa-install-available', expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith('pwa-installed', expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith('pwa-online', expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith('pwa-offline', expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith('pwa-update-available', expect.any(Function));
  });

  it('should handle errors gracefully', async () => {
    mockPWAManager.initialize.mockRejectedValue(new Error('Init failed'));
    
    const { result } = renderHook(() => usePWA());
    
    // Should not throw and should maintain default state
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });
    
    expect(result.current.isOnline).toBe(true);
    expect(result.current.canInstall).toBe(false);
  });
});