/**
 * Offline Storage Manager - Handles local data storage for offline functionality
 * Uses IndexedDB for structured data and Cache API for assets
 */

export interface StorageConfig {
  dbName: string;
  version: number;
  stores: string[];
}

export interface StoredData {
  id: string;
  data: any;
  timestamp: number;
  type: string;
}

export interface AssetInfo {
  url: string;
  type: 'texture' | 'model' | 'audio' | 'config';
  size?: number;
  lastAccessed?: number;
}

export class OfflineStorage {
  private db: IDBDatabase | null = null;
  private config: StorageConfig;
  private isInitialized: boolean = false;

  constructor(config?: Partial<StorageConfig>) {
    this.config = {
      dbName: 'RoboticCarSimDB',
      version: 1,
      stores: ['telemetry', 'challenges', 'configurations', 'assets', 'sessions'],
      ...config
    };
  }

  /**
   * Initialize the offline storage system
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    try {
      await this.openDatabase();
      await this.setupCacheStorage();
      this.isInitialized = true;
      console.log('Offline storage initialized successfully');
    } catch (error) {
      console.error('Failed to initialize offline storage:', error);
      throw error;
    }
  }

  /**
   * Open IndexedDB database
   */
  private openDatabase(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.config.dbName, this.config.version);

      request.onerror = () => {
        reject(new Error(`Failed to open database: ${request.error}`));
      };

      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        
        // Create object stores
        this.config.stores.forEach(storeName => {
          if (!db.objectStoreNames.contains(storeName)) {
            const store = db.createObjectStore(storeName, { keyPath: 'id' });
            store.createIndex('timestamp', 'timestamp', { unique: false });
            store.createIndex('type', 'type', { unique: false });
          }
        });
      };
    });
  }

  /**
   * Setup cache storage for assets
   */
  private async setupCacheStorage(): Promise<void> {
    if ('caches' in window) {
      try {
        await caches.open('robotic-car-sim-assets');
        console.log('Cache storage initialized');
      } catch (error) {
        console.warn('Cache storage not available:', error);
      }
    }
  }

  /**
   * Store data in IndexedDB
   */
  async storeData(storeName: string, data: any, id?: string): Promise<string> {
    if (!this.isInitialized || !this.db) {
      throw new Error('Storage not initialized');
    }

    const dataId = id || this.generateId();
    const storedData: StoredData = {
      id: dataId,
      data,
      timestamp: Date.now(),
      type: storeName
    };

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([storeName], 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.put(storedData);

      request.onsuccess = () => resolve(dataId);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Retrieve data from IndexedDB
   */
  async getData(storeName: string, id: string): Promise<any | null> {
    if (!this.isInitialized || !this.db) {
      throw new Error('Storage not initialized');
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([storeName], 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.get(id);

      request.onsuccess = () => {
        const result = request.result;
        resolve(result ? result.data : null);
      };
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Get all data from a store
   */
  async getAllData(storeName: string, limit?: number): Promise<StoredData[]> {
    if (!this.isInitialized || !this.db) {
      throw new Error('Storage not initialized');
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([storeName], 'readonly');
      const store = transaction.objectStore(storeName);
      const index = store.index('timestamp');
      const request = index.openCursor(null, 'prev'); // Most recent first
      
      const results: StoredData[] = [];
      let count = 0;

      request.onsuccess = () => {
        const cursor = request.result;
        if (cursor && (!limit || count < limit)) {
          results.push(cursor.value);
          count++;
          cursor.continue();
        } else {
          resolve(results);
        }
      };
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Delete data from IndexedDB
   */
  async deleteData(storeName: string, id: string): Promise<void> {
    if (!this.isInitialized || !this.db) {
      throw new Error('Storage not initialized');
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([storeName], 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Clear all data from a store
   */
  async clearStore(storeName: string): Promise<void> {
    if (!this.isInitialized || !this.db) {
      throw new Error('Storage not initialized');
    }

    return new Promise((resolve, reject) => {
      const transaction = this.db!.transaction([storeName], 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.clear();

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * Store asset in cache
   */
  async storeAsset(url: string, response: Response, type: AssetInfo['type']): Promise<void> {
    if (!('caches' in window)) {
      console.warn('Cache API not available');
      return;
    }

    try {
      const cache = await caches.open('robotic-car-sim-assets');
      await cache.put(url, response.clone());
      
      // Store asset metadata
      const assetInfo: AssetInfo = {
        url,
        type,
        size: parseInt(response.headers.get('content-length') || '0'),
        lastAccessed: Date.now()
      };
      
      await this.storeData('assets', assetInfo, url);
      console.log(`Asset cached: ${url}`);
    } catch (error) {
      console.error('Error storing asset:', error);
    }
  }

  /**
   * Retrieve asset from cache
   */
  async getAsset(url: string): Promise<Response | null> {
    if (!('caches' in window)) {
      return null;
    }

    try {
      const cache = await caches.open('robotic-car-sim-assets');
      const response = await cache.match(url);
      
      if (response) {
        // Update last accessed time
        const assetInfo = await this.getData('assets', url);
        if (assetInfo) {
          assetInfo.lastAccessed = Date.now();
          await this.storeData('assets', assetInfo, url);
        }
      }
      
      return response;
    } catch (error) {
      console.error('Error retrieving asset:', error);
      return null;
    }
  }

  /**
   * Preload critical assets for offline use
   */
  async preloadAssets(assetUrls: string[]): Promise<void> {
    const promises = assetUrls.map(async (url) => {
      try {
        const response = await fetch(url);
        if (response.ok) {
          const type = this.getAssetType(url);
          await this.storeAsset(url, response, type);
        }
      } catch (error) {
        console.warn(`Failed to preload asset: ${url}`, error);
      }
    });

    await Promise.allSettled(promises);
    console.log(`Preloaded ${assetUrls.length} assets`);
  }

  /**
   * Get storage usage information
   */
  async getStorageInfo(): Promise<{
    used: number;
    available: number;
    quota: number;
  }> {
    if ('storage' in navigator && 'estimate' in navigator.storage) {
      try {
        const estimate = await navigator.storage.estimate();
        return {
          used: estimate.usage || 0,
          available: (estimate.quota || 0) - (estimate.usage || 0),
          quota: estimate.quota || 0
        };
      } catch (error) {
        console.warn('Storage estimate not available:', error);
      }
    }

    return { used: 0, available: 0, quota: 0 };
  }

  /**
   * Clean up old data to free space
   */
  async cleanup(maxAge: number = 7 * 24 * 60 * 60 * 1000): Promise<void> {
    const cutoffTime = Date.now() - maxAge;

    for (const storeName of this.config.stores) {
      try {
        const allData = await this.getAllData(storeName);
        const oldData = allData.filter(item => item.timestamp < cutoffTime);
        
        for (const item of oldData) {
          await this.deleteData(storeName, item.id);
        }
        
        if (oldData.length > 0) {
          console.log(`Cleaned up ${oldData.length} old items from ${storeName}`);
        }
      } catch (error) {
        console.error(`Error cleaning up ${storeName}:`, error);
      }
    }

    // Clean up old cached assets
    await this.cleanupAssets(maxAge);
  }

  /**
   * Clean up old cached assets
   */
  private async cleanupAssets(maxAge: number): Promise<void> {
    if (!('caches' in window)) {
      return;
    }

    try {
      const assets = await this.getAllData('assets');
      const cutoffTime = Date.now() - maxAge;
      const cache = await caches.open('robotic-car-sim-assets');
      
      let cleanedCount = 0;
      
      for (const asset of assets) {
        const assetInfo = asset.data as AssetInfo;
        if ((assetInfo.lastAccessed || 0) < cutoffTime) {
          await cache.delete(assetInfo.url);
          await this.deleteData('assets', asset.id);
          cleanedCount++;
        }
      }
      
      if (cleanedCount > 0) {
        console.log(`Cleaned up ${cleanedCount} old cached assets`);
      }
    } catch (error) {
      console.error('Error cleaning up cached assets:', error);
    }
  }

  /**
   * Export data for backup
   */
  async exportData(storeName: string): Promise<Blob> {
    const data = await this.getAllData(storeName);
    const jsonData = JSON.stringify(data, null, 2);
    return new Blob([jsonData], { type: 'application/json' });
  }

  /**
   * Import data from backup
   */
  async importData(storeName: string, file: File): Promise<void> {
    const text = await file.text();
    const data = JSON.parse(text);
    
    if (!Array.isArray(data)) {
      throw new Error('Invalid data format');
    }

    // Clear existing data
    await this.clearStore(storeName);
    
    // Import new data
    for (const item of data) {
      await this.storeData(storeName, item.data, item.id);
    }
    
    console.log(`Imported ${data.length} items to ${storeName}`);
  }

  /**
   * Check if storage is available
   */
  isAvailable(): boolean {
    return this.isInitialized && this.db !== null;
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Determine asset type from URL
   */
  private getAssetType(url: string): AssetInfo['type'] {
    const extension = url.split('.').pop()?.toLowerCase();
    
    switch (extension) {
      case 'jpg':
      case 'jpeg':
      case 'png':
      case 'webp':
        return 'texture';
      case 'gltf':
      case 'glb':
      case 'obj':
        return 'model';
      case 'mp3':
      case 'wav':
      case 'ogg':
        return 'audio';
      case 'json':
        return 'config';
      default:
        return 'config';
    }
  }

  /**
   * Close database connection
   */
  destroy(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
    this.isInitialized = false;
  }
}