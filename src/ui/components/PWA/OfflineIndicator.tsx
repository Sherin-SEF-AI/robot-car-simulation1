import React, { useState, useEffect } from 'react';
import './OfflineIndicator.css';

interface OfflineIndicatorProps {
  className?: string;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({
  className = ''
}) => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showOfflineMessage, setShowOfflineMessage] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'error'>('idle');

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setShowOfflineMessage(false);
      setSyncStatus('syncing');
    };

    const handleOffline = () => {
      setIsOnline(false);
      setShowOfflineMessage(true);
      setSyncStatus('idle');
    };

    const handleSyncComplete = () => {
      setSyncStatus('idle');
    };

    const handleSyncError = () => {
      setSyncStatus('error');
    };

    // Listen to PWA events
    window.addEventListener('pwa-online', handleOnline);
    window.addEventListener('pwa-offline', handleOffline);
    window.addEventListener('pwa-sync-complete', handleSyncComplete);
    window.addEventListener('pwa-sync-error', handleSyncError);

    // Listen to native events as fallback
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Auto-hide offline message after 5 seconds
    let hideTimer: NodeJS.Timeout;
    if (showOfflineMessage) {
      hideTimer = setTimeout(() => {
        setShowOfflineMessage(false);
      }, 5000);
    }

    return () => {
      window.removeEventListener('pwa-online', handleOnline);
      window.removeEventListener('pwa-offline', handleOffline);
      window.removeEventListener('pwa-sync-complete', handleSyncComplete);
      window.removeEventListener('pwa-sync-error', handleSyncError);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, [showOfflineMessage]);

  const getStatusIcon = () => {
    if (!isOnline) {
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
          <path d="M23.64 7c-.45-.34-4.93-4-11.64-4-1.5 0-2.89.19-4.15.48L18.18 13.8 23.64 7zm-6.6 8.22L3.27 1.44 2 2.72l2.05 2.06C1.91 5.76.59 6.82.36 7l11.63 14.49.01.01.01-.01 3.9-4.86 3.32 3.32 1.27-1.27-3.46-3.46z"/>
        </svg>
      );
    }

    if (syncStatus === 'syncing') {
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" className="spinning">
          <path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/>
        </svg>
      );
    }

    if (syncStatus === 'error') {
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
        </svg>
      );
    }

    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
        <path d="M1 9l2 2c4.97-4.97 13.03-4.97 18 0l2-2C16.93 2.93 7.07 2.93 1 9zm8 8l3 3 3-3c-1.65-1.66-4.34-1.66-6 0zm-4-4l2 2c2.76-2.76 7.24-2.76 10 0l2-2C15.14 9.14 8.87 9.14 5 13z"/>
      </svg>
    );
  };

  const getStatusText = () => {
    if (!isOnline) return 'Offline';
    if (syncStatus === 'syncing') return 'Syncing...';
    if (syncStatus === 'error') return 'Sync Error';
    return 'Online';
  };

  const getStatusClass = () => {
    if (!isOnline) return 'offline';
    if (syncStatus === 'syncing') return 'syncing';
    if (syncStatus === 'error') return 'error';
    return 'online';
  };

  return (
    <>
      <div className={`offline-indicator ${getStatusClass()} ${className}`}>
        <div className="offline-indicator__icon">
          {getStatusIcon()}
        </div>
        <span className="offline-indicator__text">
          {getStatusText()}
        </span>
      </div>

      {showOfflineMessage && (
        <div className="offline-message">
          <div className="offline-message__content">
            <div className="offline-message__icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
                <path d="M23.64 7c-.45-.34-4.93-4-11.64-4-1.5 0-2.89.19-4.15.48L18.18 13.8 23.64 7zm-6.6 8.22L3.27 1.44 2 2.72l2.05 2.06C1.91 5.76.59 6.82.36 7l11.63 14.49.01.01.01-.01 3.9-4.86 3.32 3.32 1.27-1.27-3.46-3.46z"/>
              </svg>
            </div>
            <div className="offline-message__text">
              <h4>You're offline</h4>
              <p>The app will continue to work with cached data. Changes will sync when you're back online.</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
};