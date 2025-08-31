const CACHE_NAME = 'robotic-car-sim-v1';
const STATIC_CACHE_NAME = 'robotic-car-sim-static-v1';
const DYNAMIC_CACHE_NAME = 'robotic-car-sim-dynamic-v1';

// Assets to cache immediately
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  // Core JS and CSS files will be added dynamically
];

// Assets that should be cached on first access
const DYNAMIC_CACHE_PATTERNS = [
  /\.js$/,
  /\.css$/,
  /\.woff2?$/,
  /\.png$/,
  /\.jpg$/,
  /\.jpeg$/,
  /\.svg$/,
  /\.gltf$/,
  /\.bin$/
];

// Background sync queue for offline data
let syncQueue = [];

self.addEventListener('install', (event) => {
  console.log('Service Worker: Installing...');
  
  event.waitUntil(
    caches.open(STATIC_CACHE_NAME)
      .then((cache) => {
        console.log('Service Worker: Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => {
        console.log('Service Worker: Static assets cached');
        return self.skipWaiting();
      })
  );
});

self.addEventListener('activate', (event) => {
  console.log('Service Worker: Activating...');
  
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== STATIC_CACHE_NAME && 
                cacheName !== DYNAMIC_CACHE_NAME &&
                cacheName.startsWith('robotic-car-sim-')) {
              console.log('Service Worker: Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => {
        console.log('Service Worker: Claiming clients');
        return self.clients.claim();
      })
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  
  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }
  
  // Skip chrome-extension and other non-http requests
  if (!url.protocol.startsWith('http')) {
    return;
  }
  
  event.respondWith(
    caches.match(request)
      .then((cachedResponse) => {
        if (cachedResponse) {
          // Return cached version and update cache in background
          updateCacheInBackground(request);
          return cachedResponse;
        }
        
        // Not in cache, fetch from network
        return fetch(request)
          .then((response) => {
            // Don't cache non-successful responses
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }
            
            // Check if we should cache this resource
            if (shouldCache(request.url)) {
              const responseToCache = response.clone();
              caches.open(DYNAMIC_CACHE_NAME)
                .then((cache) => {
                  cache.put(request, responseToCache);
                });
            }
            
            return response;
          })
          .catch(() => {
            // Network failed, try to return offline fallback
            return getOfflineFallback(request);
          });
      })
  );
});

// Background sync for offline data
self.addEventListener('sync', (event) => {
  console.log('Service Worker: Background sync triggered:', event.tag);
  
  if (event.tag === 'telemetry-sync') {
    event.waitUntil(syncTelemetryData());
  } else if (event.tag === 'challenge-sync') {
    event.waitUntil(syncChallengeData());
  } else if (event.tag === 'config-sync') {
    event.waitUntil(syncConfigurationData());
  }
});

// Push notifications for challenge updates
self.addEventListener('push', (event) => {
  console.log('Service Worker: Push notification received');
  
  let notificationData = {
    title: 'Robotic Car Simulation',
    body: 'New update available!',
    icon: '/icons/icon-192x192.png',
    badge: '/icons/icon-72x72.png',
    tag: 'general',
    requireInteraction: false
  };
  
  if (event.data) {
    try {
      const data = event.data.json();
      notificationData = { ...notificationData, ...data };
    } catch (e) {
      console.error('Service Worker: Error parsing push data:', e);
    }
  }
  
  event.waitUntil(
    self.registration.showNotification(notificationData.title, {
      body: notificationData.body,
      icon: notificationData.icon,
      badge: notificationData.badge,
      tag: notificationData.tag,
      requireInteraction: notificationData.requireInteraction,
      actions: [
        {
          action: 'open',
          title: 'Open App'
        },
        {
          action: 'dismiss',
          title: 'Dismiss'
        }
      ]
    })
  );
});

// Handle notification clicks
self.addEventListener('notificationclick', (event) => {
  console.log('Service Worker: Notification clicked:', event.action);
  
  event.notification.close();
  
  if (event.action === 'open' || !event.action) {
    event.waitUntil(
      clients.matchAll({ type: 'window' })
        .then((clientList) => {
          // Check if app is already open
          for (const client of clientList) {
            if (client.url.includes(self.location.origin) && 'focus' in client) {
              return client.focus();
            }
          }
          
          // Open new window if app is not open
          if (clients.openWindow) {
            return clients.openWindow('/');
          }
        })
    );
  }
});

// Message handling for communication with main thread
self.addEventListener('message', (event) => {
  console.log('Service Worker: Message received:', event.data);
  
  if (event.data && event.data.type) {
    switch (event.data.type) {
      case 'SKIP_WAITING':
        self.skipWaiting();
        break;
      case 'CACHE_ASSETS':
        cacheAssets(event.data.assets);
        break;
      case 'QUEUE_SYNC':
        queueSyncData(event.data.data, event.data.syncType);
        break;
      default:
        console.log('Service Worker: Unknown message type:', event.data.type);
    }
  }
});

// Helper functions
function shouldCache(url) {
  return DYNAMIC_CACHE_PATTERNS.some(pattern => pattern.test(url));
}

function updateCacheInBackground(request) {
  fetch(request)
    .then((response) => {
      if (response && response.status === 200 && response.type === 'basic') {
        const responseToCache = response.clone();
        caches.open(DYNAMIC_CACHE_NAME)
          .then((cache) => {
            cache.put(request, responseToCache);
          });
      }
    })
    .catch(() => {
      // Ignore network errors for background updates
    });
}

function getOfflineFallback(request) {
  const url = new URL(request.url);
  
  // Return offline page for navigation requests
  if (request.mode === 'navigate') {
    return caches.match('/offline.html') || caches.match('/');
  }
  
  // Return placeholder for images
  if (request.destination === 'image') {
    return caches.match('/icons/offline-placeholder.png');
  }
  
  // Return empty response for other requests
  return new Response('', { status: 408, statusText: 'Offline' });
}

async function syncTelemetryData() {
  try {
    const data = await getStoredData('telemetry-queue');
    if (data && data.length > 0) {
      // Send telemetry data to server
      const response = await fetch('/api/telemetry/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      
      if (response.ok) {
        await clearStoredData('telemetry-queue');
        console.log('Service Worker: Telemetry data synced successfully');
      }
    }
  } catch (error) {
    console.error('Service Worker: Error syncing telemetry data:', error);
  }
}

async function syncChallengeData() {
  try {
    const data = await getStoredData('challenge-queue');
    if (data && data.length > 0) {
      // Send challenge data to server
      const response = await fetch('/api/challenges/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      
      if (response.ok) {
        await clearStoredData('challenge-queue');
        console.log('Service Worker: Challenge data synced successfully');
      }
    }
  } catch (error) {
    console.error('Service Worker: Error syncing challenge data:', error);
  }
}

async function syncConfigurationData() {
  try {
    const data = await getStoredData('config-queue');
    if (data && data.length > 0) {
      // Send configuration data to server
      const response = await fetch('/api/config/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      
      if (response.ok) {
        await clearStoredData('config-queue');
        console.log('Service Worker: Configuration data synced successfully');
      }
    }
  } catch (error) {
    console.error('Service Worker: Error syncing configuration data:', error);
  }
}

function cacheAssets(assets) {
  caches.open(DYNAMIC_CACHE_NAME)
    .then((cache) => {
      return cache.addAll(assets);
    })
    .catch((error) => {
      console.error('Service Worker: Error caching assets:', error);
    });
}

function queueSyncData(data, syncType) {
  // Store data for background sync
  getStoredData(`${syncType}-queue`)
    .then((existingData) => {
      const queue = existingData || [];
      queue.push({
        ...data,
        timestamp: Date.now()
      });
      return storeData(`${syncType}-queue`, queue);
    })
    .then(() => {
      // Register background sync
      return self.registration.sync.register(`${syncType}-sync`);
    })
    .catch((error) => {
      console.error('Service Worker: Error queuing sync data:', error);
    });
}

// IndexedDB helpers for storing sync data
function getStoredData(key) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('CarSimDB', 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(['syncData'], 'readonly');
      const store = transaction.objectStore('syncData');
      const getRequest = store.get(key);
      
      getRequest.onsuccess = () => resolve(getRequest.result?.data);
      getRequest.onerror = () => reject(getRequest.error);
    };
    
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('syncData')) {
        db.createObjectStore('syncData', { keyPath: 'key' });
      }
    };
  });
}

function storeData(key, data) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('CarSimDB', 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(['syncData'], 'readwrite');
      const store = transaction.objectStore('syncData');
      const putRequest = store.put({ key, data });
      
      putRequest.onsuccess = () => resolve();
      putRequest.onerror = () => reject(putRequest.error);
    };
    
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('syncData')) {
        db.createObjectStore('syncData', { keyPath: 'key' });
      }
    };
  });
}

function clearStoredData(key) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('CarSimDB', 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(['syncData'], 'readwrite');
      const store = transaction.objectStore('syncData');
      const deleteRequest = store.delete(key);
      
      deleteRequest.onsuccess = () => resolve();
      deleteRequest.onerror = () => reject(deleteRequest.error);
    };
  });
}