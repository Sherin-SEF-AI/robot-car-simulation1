import { OfflineStorage } from '../OfflineStorage';

// Mock IndexedDB
const mockDB = {
  transaction: jest.fn(),
  close: jest.fn(),
  objectStoreNames: {
    contains: jest.fn().mockReturnValue(false)
  },
  createObjectStore: jest.fn().mockReturnValue({
    createIndex: jest.fn()
  })
};

const mockTransaction = {
  objectStore: jest.fn(),
  oncomplete: null,
  onerror: null
};

const mockStore = {
  put: jest.fn(),
  get: jest.fn(),
  delete: jest.fn(),
  clear: jest.fn(),
  openCursor: jest.fn(),
  index: jest.fn().mockReturnValue({
    openCursor: jest.fn()
  })
};

const mockRequest = {
  result: mockDB,
  error: null,
  onsuccess: null,
  onerror: null,
  onupgradeneeded: null
};

const mockCursor = {
  value: { id: 'test', data: 'test-data', timestamp: Date.now() },
  continue: jest.fn()
};

// Mock global IndexedDB
Object.defineProperty(global, 'indexedDB', {
  value: {
    open: jest.fn().mockReturnValue(mockRequest)
  },
  writable: true
});

// Mock Cache API
const mockCache = {
  put: jest.fn().mockResolvedValue(undefined),
  match: jest.fn().mockResolvedValue(null),
  delete: jest.fn().mockResolvedValue(true),
  addAll: jest.fn().mockResolvedValue(undefined)
};

Object.defineProperty(global, 'caches', {
  value: {
    open: jest.fn().mockResolvedValue(mockCache)
  },
  writable: true
});

// Mock navigator.storage
Object.defineProperty(global, 'navigator', {
  value: {
    storage: {
      estimate: jest.fn().mockResolvedValue({
        usage: 1000000,
        quota: 10000000
      })
    }
  },
  writable: true
});

describe('OfflineStorage', () => {
  let offlineStorage: OfflineStorage;

  beforeEach(() => {
    jest.clearAllMocks();
    offlineStorage = new OfflineStorage();
    
    // Setup mock implementations
    mockTransaction.objectStore.mockReturnValue(mockStore);
    mockDB.transaction.mockReturnValue(mockTransaction);
    
    // Setup successful request responses
    mockStore.put.mockReturnValue({ onsuccess: null, onerror: null });
    mockStore.get.mockReturnValue({ onsuccess: null, onerror: null, result: null });
    mockStore.delete.mockReturnValue({ onsuccess: null, onerror: null });
    mockStore.clear.mockReturnValue({ onsuccess: null, onerror: null });
    mockStore.openCursor.mockReturnValue({ onsuccess: null, onerror: null, result: null });
  });

  afterEach(() => {
    offlineStorage.destroy();
  });

  describe('initialization', () => {
    it('should initialize successfully', async () => {
      // Simulate successful database opening
      setTimeout(() => {
        if (mockRequest.onsuccess) {
          mockRequest.onsuccess();
        }
      }, 0);

      await expect(offlineStorage.initialize()).resolves.not.toThrow();
      expect(indexedDB.open).toHaveBeenCalledWith('RoboticCarSimDB', 1);
    });

    it('should handle database opening errors', async () => {
      // Simulate database error
      setTimeout(() => {
        mockRequest.error = new Error('Database error');
        if (mockRequest.onerror) {
          mockRequest.onerror();
        }
      }, 0);

      await expect(offlineStorage.initialize()).rejects.toThrow();
    });

    it('should create object stores on upgrade', async () => {
      // Simulate database upgrade
      setTimeout(() => {
        if (mockRequest.onupgradeneeded) {
          mockRequest.onupgradeneeded({ target: mockRequest } as any);
        }
        if (mockRequest.onsuccess) {
          mockRequest.onsuccess();
        }
      }, 0);

      await offlineStorage.initialize();
      
      expect(mockDB.createObjectStore).toHaveBeenCalledTimes(5); // Default stores
      expect(mockDB.createObjectStore).toHaveBeenCalledWith('telemetry', { keyPath: 'id' });
    });
  });

  describe('data operations', () => {
    beforeEach(async () => {
      // Initialize storage
      setTimeout(() => {
        if (mockRequest.onsuccess) {
          mockRequest.onsuccess();
        }
      }, 0);
      await offlineStorage.initialize();
    });

    it('should store data successfully', async () => {
      const testData = { test: 'value' };
      
      // Mock successful put operation
      const putRequest = { onsuccess: null, onerror: null };
      mockStore.put.mockReturnValue(putRequest);
      
      const storePromise = offlineStorage.storeData('telemetry', testData);
      
      // Simulate successful storage
      setTimeout(() => {
        if (putRequest.onsuccess) {
          putRequest.onsuccess();
        }
      }, 0);
      
      const id = await storePromise;
      expect(id).toBeDefined();
      expect(mockStore.put).toHaveBeenCalled();
    });

    it('should retrieve data successfully', async () => {
      const testData = { test: 'value' };
      
      // Mock successful get operation
      const getRequest = { onsuccess: null, onerror: null, result: { data: testData } };
      mockStore.get.mockReturnValue(getRequest);
      
      const getPromise = offlineStorage.getData('telemetry', 'test-id');
      
      // Simulate successful retrieval
      setTimeout(() => {
        if (getRequest.onsuccess) {
          getRequest.onsuccess();
        }
      }, 0);
      
      const result = await getPromise;
      expect(result).toEqual(testData);
      expect(mockStore.get).toHaveBeenCalledWith('test-id');
    });

    it('should return null for non-existent data', async () => {
      // Mock get operation with no result
      const getRequest = { onsuccess: null, onerror: null, result: null };
      mockStore.get.mockReturnValue(getRequest);
      
      const getPromise = offlineStorage.getData('telemetry', 'non-existent');
      
      // Simulate successful retrieval with no result
      setTimeout(() => {
        if (getRequest.onsuccess) {
          getRequest.onsuccess();
        }
      }, 0);
      
      const result = await getPromise;
      expect(result).toBeNull();
    });

    it('should delete data successfully', async () => {
      // Mock successful delete operation
      const deleteRequest = { onsuccess: null, onerror: null };
      mockStore.delete.mockReturnValue(deleteRequest);
      
      const deletePromise = offlineStorage.deleteData('telemetry', 'test-id');
      
      // Simulate successful deletion
      setTimeout(() => {
        if (deleteRequest.onsuccess) {
          deleteRequest.onsuccess();
        }
      }, 0);
      
      await deletePromise;
      expect(mockStore.delete).toHaveBeenCalledWith('test-id');
    });

    it('should get all data from store', async () => {
      const testData = [
        { id: '1', data: 'test1', timestamp: Date.now() },
        { id: '2', data: 'test2', timestamp: Date.now() }
      ];
      
      // Mock cursor iteration
      const cursorRequest = { onsuccess: null, onerror: null, result: null };
      mockStore.index().openCursor.mockReturnValue(cursorRequest);
      
      const getAllPromise = offlineStorage.getAllData('telemetry');
      
      // Simulate cursor iteration
      setTimeout(() => {
        let callCount = 0;
        cursorRequest.onsuccess = () => {
          if (callCount < testData.length) {
            cursorRequest.result = {
              value: testData[callCount],
              continue: () => {
                callCount++;
                setTimeout(() => cursorRequest.onsuccess?.(), 0);
              }
            };
          } else {
            cursorRequest.result = null;
          }
        };
        cursorRequest.onsuccess();
      }, 0);
      
      const result = await getAllPromise;
      expect(result).toHaveLength(testData.length);
    });

    it('should clear store successfully', async () => {
      // Mock successful clear operation
      const clearRequest = { onsuccess: null, onerror: null };
      mockStore.clear.mockReturnValue(clearRequest);
      
      const clearPromise = offlineStorage.clearStore('telemetry');
      
      // Simulate successful clear
      setTimeout(() => {
        if (clearRequest.onsuccess) {
          clearRequest.onsuccess();
        }
      }, 0);
      
      await clearPromise;
      expect(mockStore.clear).toHaveBeenCalled();
    });
  });

  describe('asset caching', () => {
    beforeEach(async () => {
      setTimeout(() => {
        if (mockRequest.onsuccess) {
          mockRequest.onsuccess();
        }
      }, 0);
      await offlineStorage.initialize();
    });

    it('should store assets in cache', async () => {
      const mockResponse = new Response('test content', {
        headers: { 'content-length': '12' }
      });
      
      await offlineStorage.storeAsset('/test.js', mockResponse, 'config');
      
      expect(mockCache.put).toHaveBeenCalledWith('/test.js', expect.any(Response));
    });

    it('should retrieve assets from cache', async () => {
      const mockResponse = new Response('cached content');
      mockCache.match.mockResolvedValue(mockResponse);
      
      const result = await offlineStorage.getAsset('/test.js');
      
      expect(result).toBe(mockResponse);
      expect(mockCache.match).toHaveBeenCalledWith('/test.js');
    });

    it('should preload multiple assets', async () => {
      const mockFetch = jest.fn().mockResolvedValue(
        new Response('content', { status: 200 })
      );
      global.fetch = mockFetch;
      
      const assets = ['/asset1.js', '/asset2.css'];
      await offlineStorage.preloadAssets(assets);
      
      expect(mockFetch).toHaveBeenCalledTimes(assets.length);
      expect(mockCache.put).toHaveBeenCalledTimes(assets.length);
    });
  });

  describe('storage management', () => {
    beforeEach(async () => {
      setTimeout(() => {
        if (mockRequest.onsuccess) {
          mockRequest.onsuccess();
        }
      }, 0);
      await offlineStorage.initialize();
    });

    it('should get storage information', async () => {
      const info = await offlineStorage.getStorageInfo();
      
      expect(info).toEqual({
        used: 1000000,
        available: 9000000,
        quota: 10000000
      });
    });

    it('should export data as blob', async () => {
      const testData = [{ id: '1', data: 'test', timestamp: Date.now() }];
      
      // Mock getAllData
      jest.spyOn(offlineStorage, 'getAllData').mockResolvedValue(testData);
      
      const blob = await offlineStorage.exportData('telemetry');
      
      expect(blob).toBeInstanceOf(Blob);
      expect(blob.type).toBe('application/json');
    });

    it('should import data from file', async () => {
      const testData = [{ id: '1', data: 'test', timestamp: Date.now() }];
      const file = new File([JSON.stringify(testData)], 'data.json', {
        type: 'application/json'
      });
      
      // Mock clearStore and storeData
      jest.spyOn(offlineStorage, 'clearStore').mockResolvedValue();
      jest.spyOn(offlineStorage, 'storeData').mockResolvedValue('1');
      
      await offlineStorage.importData('telemetry', file);
      
      expect(offlineStorage.clearStore).toHaveBeenCalledWith('telemetry');
      expect(offlineStorage.storeData).toHaveBeenCalledTimes(testData.length);
    });
  });

  describe('availability', () => {
    it('should report availability correctly', async () => {
      expect(offlineStorage.isAvailable()).toBe(false);
      
      setTimeout(() => {
        if (mockRequest.onsuccess) {
          mockRequest.onsuccess();
        }
      }, 0);
      await offlineStorage.initialize();
      
      expect(offlineStorage.isAvailable()).toBe(true);
    });
  });

  describe('cleanup', () => {
    it('should close database on destroy', () => {
      (offlineStorage as any).db = mockDB;
      offlineStorage.destroy();
      
      expect(mockDB.close).toHaveBeenCalled();
      expect((offlineStorage as any).db).toBeNull();
    });
  });
});