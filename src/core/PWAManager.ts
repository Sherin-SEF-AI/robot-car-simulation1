/**
 * PWA Manager - Handles Progressive Web App functionality
 * Manages service worker registration, offline capabilities, and push notifications
 */

export interface PWAInstallPrompt {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface NotificationOptions {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  requireInteraction?: boolean;
  actions?: Array<{
    action: string;
    title: string;
    icon?: string;
  }>;
}

export interface SyncData {
  type: 'telemetry' | 'challenge' | 'config';
  data: any;
  timestamp: number;
}

export class PWAManager {
  private serviceWorker: ServiceWorker | null = null;
  private installPrompt: PWAInstallPrompt | null = null;
  private isOnline: boolean = navigator.onLine;
  private syncQueue: SyncData[] = [];
  private notificationPermission: NotificationPermission = 'default';

  constructor() {
    this.initializeEventListeners();
    this.checkNotificationPermission();
  }

  /**
   * Initialize PWA manager and register service worker
   */
  async initialize(): Promise<void> {
    try {
      if ('serviceWorker' in navigator) {
        await this.registerServiceWorker();
      }

      // Listen for install prompt
      this.setupInstallPrompt();
      
      // Setup online/offline detection
      this.setupNetworkDetection();
      
      console.log('PWA Manager initialized successfully');
    } catch (error) {
      console.error('Failed to initialize PWA Manager:', error);
      throw error;
    }
  }

  /**
   * Register service worker
   */
  private async registerServiceWorker(): Promise<void> {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js', {
        scope: '/'
      });

      console.log('Service Worker registered successfully:', registration);

      // Handle service worker updates
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (newWorker) {
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              // New service worker is available
              this.notifyUpdate();
            }
          });
        }
      });

      // Get active service worker
      this.serviceWorker = registration.active;

      // Setup message communication
      navigator.serviceWorker.addEventListener('message', this.handleServiceWorkerMessage.bind(this));

    } catch (error) {
      console.error('Service Worker registration failed:', error);
      throw error;
    }
  }

  /**
   * Setup install prompt handling
   */
  private setupInstallPrompt(): void {
    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.installPrompt = event as any;
      console.log('PWA install prompt available');
      
      // Dispatch custom event for UI components
      window.dispatchEvent(new CustomEvent('pwa-install-available'));
    });

    // Handle successful installation
    window.addEventListener('appinstalled', () => {
      console.log('PWA installed successfully');
      this.installPrompt = null;
      window.dispatchEvent(new CustomEvent('pwa-installed'));
    });
  }

  /**
   * Setup network detection
   */
  private setupNetworkDetection(): void {
    window.addEventListener('online', () => {
      this.isOnline = true;
      console.log('Network connection restored');
      this.processSyncQueue();
      window.dispatchEvent(new CustomEvent('pwa-online'));
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
      console.log('Network connection lost');
      window.dispatchEvent(new CustomEvent('pwa-offline'));
    });
  }

  /**
   * Initialize event listeners
   */
  private initializeEventListeners(): void {
    // Listen for visibility changes to handle background sync
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.isOnline) {
        this.processSyncQueue();
      }
    });
  }

  /**
   * Check notification permission status
   */
  private checkNotificationPermission(): void {
    if ('Notification' in window) {
      this.notificationPermission = Notification.permission;
    }
  }

  /**
   * Prompt user to install PWA
   */
  async promptInstall(): Promise<boolean> {
    if (!this.installPrompt) {
      console.warn('PWA install prompt not available');
      return false;
    }

    try {
      await this.installPrompt.prompt();
      const choice = await this.installPrompt.userChoice;
      
      if (choice.outcome === 'accepted') {
        console.log('User accepted PWA installation');
        return true;
      } else {
        console.log('User dismissed PWA installation');
        return false;
      }
    } catch (error) {
      console.error('Error prompting PWA installation:', error);
      return false;
    }
  }

  /**
   * Check if PWA can be installed
   */
  canInstall(): boolean {
    return this.installPrompt !== null;
  }

  /**
   * Check if app is running in standalone mode
   */
  isStandalone(): boolean {
    return window.matchMedia('(display-mode: standalone)').matches ||
           (window.navigator as any).standalone === true;
  }

  /**
   * Request notification permission
   */
  async requestNotificationPermission(): Promise<NotificationPermission> {
    if (!('Notification' in window)) {
      console.warn('Notifications not supported');
      return 'denied';
    }

    if (this.notificationPermission === 'default') {
      this.notificationPermission = await Notification.requestPermission();
    }

    return this.notificationPermission;
  }

  /**
   * Show local notification
   */
  async showNotification(options: NotificationOptions): Promise<void> {
    if (this.notificationPermission !== 'granted') {
      console.warn('Notification permission not granted');
      return;
    }

    try {
      if (this.serviceWorker) {
        // Use service worker for better notification handling
        this.serviceWorker.postMessage({
          type: 'SHOW_NOTIFICATION',
          options
        });
      } else {
        // Fallback to direct notification
        new Notification(options.title, {
          body: options.body,
          icon: options.icon || '/icons/icon-192x192.png',
          badge: options.badge || '/icons/icon-72x72.png',
          tag: options.tag,
          requireInteraction: options.requireInteraction
        });
      }
    } catch (error) {
      console.error('Error showing notification:', error);
    }
  }

  /**
   * Subscribe to push notifications
   */
  async subscribeToPushNotifications(): Promise<PushSubscription | null> {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      console.warn('Push notifications not supported');
      return null;
    }

    try {
      const registration = await navigator.serviceWorker.ready;
      
      // Check if already subscribed
      let subscription = await registration.pushManager.getSubscription();
      
      if (!subscription) {
        // Create new subscription
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: this.getVapidPublicKey()
        });
      }

      console.log('Push notification subscription:', subscription);
      return subscription;
    } catch (error) {
      console.error('Error subscribing to push notifications:', error);
      return null;
    }
  }

  /**
   * Queue data for background sync
   */
  queueForSync(data: SyncData): void {
    this.syncQueue.push(data);
    
    if (this.serviceWorker) {
      this.serviceWorker.postMessage({
        type: 'QUEUE_SYNC',
        data: data.data,
        syncType: data.type
      });
    }

    // Try to sync immediately if online
    if (this.isOnline) {
      this.processSyncQueue();
    }
  }

  /**
   * Process sync queue
   */
  private async processSyncQueue(): Promise<void> {
    if (this.syncQueue.length === 0 || !this.isOnline) {
      return;
    }

    const itemsToSync = [...this.syncQueue];
    this.syncQueue = [];

    for (const item of itemsToSync) {
      try {
        await this.syncData(item);
      } catch (error) {
        console.error('Error syncing data:', error);
        // Re-queue failed items
        this.syncQueue.push(item);
      }
    }
  }

  /**
   * Sync individual data item
   */
  private async syncData(item: SyncData): Promise<void> {
    const endpoint = this.getSyncEndpoint(item.type);
    
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(item.data)
    });

    if (!response.ok) {
      throw new Error(`Sync failed: ${response.status} ${response.statusText}`);
    }

    console.log(`Successfully synced ${item.type} data`);
  }

  /**
   * Get sync endpoint for data type
   */
  private getSyncEndpoint(type: string): string {
    const endpoints = {
      telemetry: '/api/telemetry/sync',
      challenge: '/api/challenges/sync',
      config: '/api/config/sync'
    };

    return endpoints[type as keyof typeof endpoints] || '/api/sync';
  }

  /**
   * Cache important assets for offline use
   */
  async cacheAssets(assets: string[]): Promise<void> {
    if (this.serviceWorker) {
      this.serviceWorker.postMessage({
        type: 'CACHE_ASSETS',
        assets
      });
    }
  }

  /**
   * Get network status
   */
  isNetworkOnline(): boolean {
    return this.isOnline;
  }

  /**
   * Handle service worker messages
   */
  private handleServiceWorkerMessage(event: MessageEvent): void {
    const { data } = event;
    
    switch (data.type) {
      case 'SYNC_COMPLETE':
        console.log('Background sync completed:', data.syncType);
        window.dispatchEvent(new CustomEvent('pwa-sync-complete', {
          detail: { syncType: data.syncType }
        }));
        break;
      case 'CACHE_UPDATED':
        console.log('Cache updated');
        window.dispatchEvent(new CustomEvent('pwa-cache-updated'));
        break;
      default:
        console.log('Unknown service worker message:', data);
    }
  }

  /**
   * Notify about service worker update
   */
  private notifyUpdate(): void {
    window.dispatchEvent(new CustomEvent('pwa-update-available'));
    
    // Show notification about update
    this.showNotification({
      title: 'Update Available',
      body: 'A new version of the app is available. Refresh to update.',
      tag: 'update',
      requireInteraction: true,
      actions: [
        { action: 'refresh', title: 'Refresh Now' },
        { action: 'dismiss', title: 'Later' }
      ]
    });
  }

  /**
   * Apply service worker update
   */
  async applyUpdate(): Promise<void> {
    if (this.serviceWorker) {
      this.serviceWorker.postMessage({ type: 'SKIP_WAITING' });
      window.location.reload();
    }
  }

  /**
   * Get VAPID public key for push notifications
   */
  private getVapidPublicKey(): string {
    // In a real implementation, this would be your VAPID public key
    return 'BEl62iUYgUivxIkv69yViEuiBIa40HI80NM9f8HnKJuLFiQHjSWHHBXHNOFHn0KCHLdJDqmLOCFhBjNjc8VkSAE';
  }

  /**
   * Clean up resources
   */
  destroy(): void {
    // Remove event listeners and clean up
    this.syncQueue = [];
    this.serviceWorker = null;
    this.installPrompt = null;
  }
}