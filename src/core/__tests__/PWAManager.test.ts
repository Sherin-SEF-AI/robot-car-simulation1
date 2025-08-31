import { PWAManager } from '../PWAManager';

// Mock service worker and related APIs
const mockServiceWorker = {
  postMessage: jest.fn(),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn()
};

const mockRegistration = {
  installing: null,
  waiting: null,
  active: mockServiceWorker,
  addEventListener: jest.fn(),
  pushManager: {
    getSubscription: jest.fn().mockResolvedValue(null),
    subscribe: jest.fn().mockResolvedValue({
      endpoint: 'https://example.com/push',
      keys: {
        p256dh: 'test-key',
        auth: 'test-auth'
      }
    })
  }
};

// Mock global APIs
Object.defineProperty(global, 'navigator', {
  value: {
    onLine: true,
    serviceWorker: {
      register: jest.fn().mockResolvedValue(mockRegistration),
      ready: Promise.resolve(mockRegistration),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      controller: mockServiceWorker
    }
  },
  writable: true
});

Object.defineProperty(global, 'window', {
  value: {
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
    matchMedia: jest.fn().mockReturnValue({
      matches: false,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn()
    })
  },
  writable: true
});

Object.defineProperty(global, 'document', {
  value: {
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    hidden: false
  },
  writable: true
});

Object.defineProperty(global, 'Notification', {
  value: {
    permission: 'default',
    requestPermission: jest.fn().mockResolvedValue('granted')
  },
  writable: true
});

// Mock fetch
global.fetch = jest.fn().mockResolvedValue({
  ok: true,
  status: 200,
  statusText: 'OK'
});

describe('PWAManager', () => {
  let pwaManager: PWAManager;

  beforeEach(() => {
    jest.clearAllMocks();
    pwaManager = new PWAManager();
  });

  afterEach(() => {
    pwaManager.destroy();
  });

  describe('initialization', () => {
    it('should initialize successfully', async () => {
      await expect(pwaManager.initialize()).resolves.not.toThrow();
    });

    it('should register service worker', async () => {
      await pwaManager.initialize();
      expect(navigator.serviceWorker.register).toHaveBeenCalledWith('/sw.js', {
        scope: '/'
      });
    });

    it('should setup event listeners', async () => {
      await pwaManager.initialize();
      expect(window.addEventListener).toHaveBeenCalledWith('beforeinstallprompt', expect.any(Function));
      expect(window.addEventListener).toHaveBeenCalledWith('appinstalled', expect.any(Function));
      expect(window.addEventListener).toHaveBeenCalledWith('online', expect.any(Function));
      expect(window.addEventListener).toHaveBeenCalledWith('offline', expect.any(Function));
    });
  });

  describe('installation', () => {
    it('should detect when app can be installed', () => {
      // Simulate install prompt available
      const mockPrompt = {
        prompt: jest.fn().mockResolvedValue(undefined),
        userChoice: Promise.resolve({ outcome: 'accepted' })
      };
      
      // Trigger beforeinstallprompt event
      const event = new Event('beforeinstallprompt');
      Object.defineProperty(event, 'preventDefault', { value: jest.fn() });
      (pwaManager as any).installPrompt = mockPrompt;

      expect(pwaManager.canInstall()).toBe(true);
    });

    it('should prompt for installation', async () => {
      const mockPrompt = {
        prompt: jest.fn().mockResolvedValue(undefined),
        userChoice: Promise.resolve({ outcome: 'accepted' })
      };
      
      (pwaManager as any).installPrompt = mockPrompt;
      
      const result = await pwaManager.promptInstall();
      expect(mockPrompt.prompt).toHaveBeenCalled();
      expect(result).toBe(true);
    });

    it('should handle installation dismissal', async () => {
      const mockPrompt = {
        prompt: jest.fn().mockResolvedValue(undefined),
        userChoice: Promise.resolve({ outcome: 'dismissed' })
      };
      
      (pwaManager as any).installPrompt = mockPrompt;
      
      const result = await pwaManager.promptInstall();
      expect(result).toBe(false);
    });

    it('should detect standalone mode', () => {
      (window.matchMedia as jest.Mock).mockReturnValue({ matches: true });
      expect(pwaManager.isStandalone()).toBe(true);
    });
  });

  describe('notifications', () => {
    it('should request notification permission', async () => {
      // Mock Notification in window
      const mockRequestPermission = jest.fn().mockResolvedValue('granted');
      Object.defineProperty(global, 'window', {
        value: {
          ...global.window,
          Notification: {
            permission: 'default',
            requestPermission: mockRequestPermission
          }
        },
        writable: true
      });
      
      // Also update the global Notification mock
      Object.defineProperty(global, 'Notification', {
        value: {
          permission: 'default',
          requestPermission: mockRequestPermission
        },
        writable: true
      });
      
      const permission = await pwaManager.requestNotificationPermission();
      expect(mockRequestPermission).toHaveBeenCalled();
      expect(permission).toBe('granted');
    });

    it('should show notification when permission granted', async () => {
      (Notification as any).permission = 'granted';
      (pwaManager as any).notificationPermission = 'granted';
      (pwaManager as any).serviceWorker = mockServiceWorker;

      await pwaManager.showNotification({
        title: 'Test',
        body: 'Test notification'
      });

      expect(mockServiceWorker.postMessage).toHaveBeenCalledWith({
        type: 'SHOW_NOTIFICATION',
        options: {
          title: 'Test',
          body: 'Test notification'
        }
      });
    });

    it('should not show notification when permission denied', async () => {
      (pwaManager as any).notificationPermission = 'denied';
      
      await pwaManager.showNotification({
        title: 'Test',
        body: 'Test notification'
      });

      expect(mockServiceWorker.postMessage).not.toHaveBeenCalled();
    });
  });

  describe('push notifications', () => {
    it('should subscribe to push notifications', async () => {
      // Mock PushManager in window
      Object.defineProperty(global, 'window', {
        value: {
          ...global.window,
          PushManager: {}
        },
        writable: true
      });
      
      await pwaManager.initialize();
      
      const subscription = await pwaManager.subscribeToPushNotifications();
      
      expect(mockRegistration.pushManager.subscribe).toHaveBeenCalledWith({
        userVisibleOnly: true,
        applicationServerKey: expect.any(String)
      });
      expect(subscription).toBeDefined();
    });

    it('should return existing subscription if available', async () => {
      const existingSubscription = { endpoint: 'existing' };
      mockRegistration.pushManager.getSubscription.mockResolvedValue(existingSubscription);
      
      // Mock PushManager in window
      Object.defineProperty(global, 'window', {
        value: {
          ...global.window,
          PushManager: {}
        },
        writable: true
      });
      
      await pwaManager.initialize();
      const subscription = await pwaManager.subscribeToPushNotifications();
      
      expect(subscription).toBe(existingSubscription);
      expect(mockRegistration.pushManager.subscribe).not.toHaveBeenCalled();
    });
  });

  describe('background sync', () => {
    it('should queue data for sync', () => {
      (pwaManager as any).serviceWorker = mockServiceWorker;
      
      const testData = { test: 'data' };
      pwaManager.queueForSync({
        type: 'telemetry',
        data: testData,
        timestamp: Date.now()
      });

      expect(mockServiceWorker.postMessage).toHaveBeenCalledWith({
        type: 'QUEUE_SYNC',
        data: testData,
        syncType: 'telemetry'
      });
    });

    it('should process sync queue when online', async () => {
      const mockFetch = jest.fn().mockResolvedValue({
        ok: true,
        status: 200,
        statusText: 'OK'
      });
      global.fetch = mockFetch;

      (pwaManager as any).isOnline = true;
      (pwaManager as any).syncQueue = [{
        type: 'telemetry',
        data: { test: 'data' },
        timestamp: Date.now()
      }];

      await (pwaManager as any).processSyncQueue();

      expect(mockFetch).toHaveBeenCalledWith('/api/telemetry/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: expect.any(String)
      });
    });
  });

  describe('network status', () => {
    it('should track online status', () => {
      expect(pwaManager.isNetworkOnline()).toBe(true);
    });

    it('should handle online/offline events', async () => {
      await pwaManager.initialize();
      
      const onlineHandler = (window.addEventListener as jest.Mock).mock.calls
        .find(call => call[0] === 'online')?.[1];
      const offlineHandler = (window.addEventListener as jest.Mock).mock.calls
        .find(call => call[0] === 'offline')?.[1];

      expect(onlineHandler).toBeDefined();
      expect(offlineHandler).toBeDefined();

      // Simulate going offline
      (pwaManager as any).isOnline = false;
      offlineHandler?.();
      expect(pwaManager.isNetworkOnline()).toBe(false);

      // Simulate going online
      (pwaManager as any).isOnline = true;
      onlineHandler?.();
      expect(pwaManager.isNetworkOnline()).toBe(true);
    });
  });

  describe('asset caching', () => {
    it('should cache assets through service worker', async () => {
      (pwaManager as any).serviceWorker = mockServiceWorker;
      
      const assets = ['/asset1.js', '/asset2.css'];
      await pwaManager.cacheAssets(assets);

      expect(mockServiceWorker.postMessage).toHaveBeenCalledWith({
        type: 'CACHE_ASSETS',
        assets
      });
    });
  });

  describe('updates', () => {
    it('should apply service worker update', async () => {
      (pwaManager as any).serviceWorker = mockServiceWorker;
      
      // Mock window.location.reload
      Object.defineProperty(window, 'location', {
        value: { reload: jest.fn() },
        writable: true
      });

      await pwaManager.applyUpdate();

      expect(mockServiceWorker.postMessage).toHaveBeenCalledWith({
        type: 'SKIP_WAITING'
      });
      expect(window.location.reload).toHaveBeenCalled();
    });
  });

  describe('cleanup', () => {
    it('should clean up resources on destroy', () => {
      pwaManager.destroy();
      
      expect((pwaManager as any).syncQueue).toEqual([]);
      expect((pwaManager as any).serviceWorker).toBeNull();
      expect((pwaManager as any).installPrompt).toBeNull();
    });
  });
});