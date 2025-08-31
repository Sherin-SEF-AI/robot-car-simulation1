import { useState, useEffect, useCallback } from 'react';
import { PWAManager } from '../../core/PWAManager';
import { OfflineStorage } from '../../core/OfflineStorage';

interface PWAState {
  isOnline: boolean;
  canInstall: boolean;
  isStandalone: boolean;
  isUpdateAvailable: boolean;
  notificationPermission: NotificationPermission;
  storageInfo: {
    used: number;
    available: number;
    quota: number;
  };
}

interface PWAActions {
  promptInstall: () => Promise<boolean>;
  requestNotificationPermission: () => Promise<NotificationPermission>;
  showNotification: (options: {
    title: string;
    body: string;
    icon?: string;
    tag?: string;
  }) => Promise<void>;
  queueForSync: (data: any, type: 'telemetry' | 'challenge' | 'config') => void;
  cacheAssets: (assets: string[]) => Promise<void>;
  applyUpdate: () => Promise<void>;
  exportData: (storeName: string) => Promise<Blob>;
  importData: (storeName: string, file: File) => Promise<void>;
  clearOfflineData: () => Promise<void>;
}

let pwaManager: PWAManager | null = null;
let offlineStorage: OfflineStorage | null = null;

export const usePWA = (): PWAState & PWAActions => {
  const [state, setState] = useState<PWAState>({
    isOnline: navigator.onLine,
    canInstall: false,
    isStandalone: false,
    isUpdateAvailable: false,
    notificationPermission: 'default',
    storageInfo: { used: 0, available: 0, quota: 0 }
  });

  // Initialize PWA manager and offline storage
  useEffect(() => {
    const initializePWA = async () => {
      try {
        if (!pwaManager) {
          pwaManager = new PWAManager();
          await pwaManager.initialize();
        }

        if (!offlineStorage) {
          offlineStorage = new OfflineStorage();
          await offlineStorage.initialize();
        }

        // Update initial state
        setState(prevState => ({
          ...prevState,
          canInstall: pwaManager?.canInstall() || false,
          isStandalone: pwaManager?.isStandalone() || false,
          notificationPermission: Notification.permission
        }));

        // Update storage info
        if (offlineStorage) {
          const storageInfo = await offlineStorage.getStorageInfo();
          setState(prevState => ({
            ...prevState,
            storageInfo
          }));
        }
      } catch (error) {
        console.error('Failed to initialize PWA:', error);
      }
    };

    initializePWA();
  }, []);

  // Listen to PWA events
  useEffect(() => {
    const handleInstallAvailable = () => {
      setState(prevState => ({ ...prevState, canInstall: true }));
    };

    const handleInstalled = () => {
      setState(prevState => ({ 
        ...prevState, 
        canInstall: false, 
        isStandalone: true 
      }));
    };

    const handleOnline = () => {
      setState(prevState => ({ ...prevState, isOnline: true }));
    };

    const handleOffline = () => {
      setState(prevState => ({ ...prevState, isOnline: false }));
    };

    const handleUpdateAvailable = () => {
      setState(prevState => ({ ...prevState, isUpdateAvailable: true }));
    };

    const handleInstallRequested = async () => {
      if (pwaManager) {
        await pwaManager.promptInstall();
      }
    };

    const handleUpdateRequested = async () => {
      if (pwaManager) {
        await pwaManager.applyUpdate();
      }
    };

    // Add event listeners
    window.addEventListener('pwa-install-available', handleInstallAvailable);
    window.addEventListener('pwa-installed', handleInstalled);
    window.addEventListener('pwa-online', handleOnline);
    window.addEventListener('pwa-offline', handleOffline);
    window.addEventListener('pwa-update-available', handleUpdateAvailable);
    window.addEventListener('pwa-install-requested', handleInstallRequested);
    window.addEventListener('pwa-update-requested', handleUpdateRequested);

    // Native events as fallback
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('pwa-install-available', handleInstallAvailable);
      window.removeEventListener('pwa-installed', handleInstalled);
      window.removeEventListener('pwa-online', handleOnline);
      window.removeEventListener('pwa-offline', handleOffline);
      window.removeEventListener('pwa-update-available', handleUpdateAvailable);
      window.removeEventListener('pwa-install-requested', handleInstallRequested);
      window.removeEventListener('pwa-update-requested', handleUpdateRequested);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Actions
  const promptInstall = useCallback(async (): Promise<boolean> => {
    if (pwaManager) {
      return await pwaManager.promptInstall();
    }
    return false;
  }, []);

  const requestNotificationPermission = useCallback(async (): Promise<NotificationPermission> => {
    if (pwaManager) {
      const permission = await pwaManager.requestNotificationPermission();
      setState(prevState => ({ ...prevState, notificationPermission: permission }));
      return permission;
    }
    return 'denied';
  }, []);

  const showNotification = useCallback(async (options: {
    title: string;
    body: string;
    icon?: string;
    tag?: string;
  }): Promise<void> => {
    if (pwaManager) {
      await pwaManager.showNotification(options);
    }
  }, []);

  const queueForSync = useCallback((data: any, type: 'telemetry' | 'challenge' | 'config'): void => {
    if (pwaManager) {
      pwaManager.queueForSync({
        type,
        data,
        timestamp: Date.now()
      });
    }
  }, []);

  const cacheAssets = useCallback(async (assets: string[]): Promise<void> => {
    if (pwaManager) {
      await pwaManager.cacheAssets(assets);
    }
  }, []);

  const applyUpdate = useCallback(async (): Promise<void> => {
    if (pwaManager) {
      await pwaManager.applyUpdate();
    }
  }, []);

  const exportData = useCallback(async (storeName: string): Promise<Blob> => {
    if (offlineStorage) {
      return await offlineStorage.exportData(storeName);
    }
    throw new Error('Offline storage not available');
  }, []);

  const importData = useCallback(async (storeName: string, file: File): Promise<void> => {
    if (offlineStorage) {
      await offlineStorage.importData(storeName, file);
    } else {
      throw new Error('Offline storage not available');
    }
  }, []);

  const clearOfflineData = useCallback(async (): Promise<void> => {
    if (offlineStorage) {
      const stores = ['telemetry', 'challenges', 'configurations', 'sessions'];
      for (const store of stores) {
        await offlineStorage.clearStore(store);
      }
      
      // Update storage info
      const storageInfo = await offlineStorage.getStorageInfo();
      setState(prevState => ({ ...prevState, storageInfo }));
    }
  }, []);

  return {
    ...state,
    promptInstall,
    requestNotificationPermission,
    showNotification,
    queueForSync,
    cacheAssets,
    applyUpdate,
    exportData,
    importData,
    clearOfflineData
  };
};