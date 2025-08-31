import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { OfflineIndicator } from '../OfflineIndicator';

// Mock navigator.onLine
Object.defineProperty(navigator, 'onLine', {
  writable: true,
  value: true
});

describe('OfflineIndicator', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset to online state
    Object.defineProperty(navigator, 'onLine', { value: true });
  });

  it('should render online status initially', () => {
    render(<OfflineIndicator />);
    
    expect(screen.getByText('Online')).toBeInTheDocument();
    expect(screen.getByText('Online').closest('.offline-indicator')).toHaveClass('online');
  });

  it('should show offline status when offline', () => {
    render(<OfflineIndicator />);
    
    // Simulate going offline
    act(() => {
      fireEvent(window, new CustomEvent('pwa-offline'));
    });
    
    expect(screen.getByText('Offline')).toBeInTheDocument();
    expect(screen.getByText('Offline').closest('.offline-indicator')).toHaveClass('offline');
  });

  it('should show syncing status during sync', () => {
    render(<OfflineIndicator />);
    
    // Simulate sync start (going online triggers sync)
    act(() => {
      fireEvent(window, new CustomEvent('pwa-online'));
    });
    
    expect(screen.getByText('Syncing...')).toBeInTheDocument();
    expect(screen.getByText('Syncing...').closest('.offline-indicator')).toHaveClass('syncing');
  });

  it('should show offline message when going offline', () => {
    render(<OfflineIndicator />);
    
    act(() => {
      fireEvent(window, new CustomEvent('pwa-offline'));
    });
    
    expect(screen.getByText("You're offline")).toBeInTheDocument();
    expect(screen.getByText('The app will continue to work with cached data. Changes will sync when you\'re back online.')).toBeInTheDocument();
  });

  it('should hide offline message when going back online', () => {
    render(<OfflineIndicator />);
    
    // Go offline first
    act(() => {
      fireEvent(window, new CustomEvent('pwa-offline'));
    });
    
    expect(screen.getByText("You're offline")).toBeInTheDocument();
    
    // Go back online
    act(() => {
      fireEvent(window, new CustomEvent('pwa-online'));
    });
    
    expect(screen.queryByText("You're offline")).not.toBeInTheDocument();
  });

  it('should auto-hide offline message after timeout', async () => {
    jest.useFakeTimers();
    
    render(<OfflineIndicator />);
    
    act(() => {
      fireEvent(window, new CustomEvent('pwa-offline'));
    });
    
    expect(screen.getByText("You're offline")).toBeInTheDocument();
    
    // Fast-forward time
    act(() => {
      jest.advanceTimersByTime(5000);
    });
    
    expect(screen.queryByText("You're offline")).not.toBeInTheDocument();
    
    jest.useRealTimers();
  });

  it('should handle sync completion', () => {
    render(<OfflineIndicator />);
    
    // Start sync
    act(() => {
      fireEvent(window, new CustomEvent('pwa-online'));
    });
    
    expect(screen.getByText('Syncing...')).toBeInTheDocument();
    
    // Complete sync
    act(() => {
      fireEvent(window, new CustomEvent('pwa-sync-complete'));
    });
    
    expect(screen.getByText('Online')).toBeInTheDocument();
  });

  it('should handle sync errors', () => {
    render(<OfflineIndicator />);
    
    act(() => {
      fireEvent(window, new CustomEvent('pwa-sync-error'));
    });
    
    expect(screen.getByText('Sync Error')).toBeInTheDocument();
    expect(screen.getByText('Sync Error').closest('.offline-indicator')).toHaveClass('error');
  });

  it('should apply custom className', () => {
    render(<OfflineIndicator className="custom-class" />);
    
    expect(screen.getByText('Online').closest('.offline-indicator')).toHaveClass('custom-class');
  });

  it('should listen to native online/offline events as fallback', () => {
    render(<OfflineIndicator />);
    
    // Simulate native offline event
    act(() => {
      fireEvent(window, new Event('offline'));
    });
    
    expect(screen.getByText('Offline')).toBeInTheDocument();
    
    // Simulate native online event
    act(() => {
      fireEvent(window, new Event('online'));
    });
    
    expect(screen.getByText('Syncing...')).toBeInTheDocument();
  });

  it('should clean up event listeners on unmount', () => {
    const removeEventListenerSpy = jest.spyOn(window, 'removeEventListener');
    
    const { unmount } = render(<OfflineIndicator />);
    unmount();
    
    expect(removeEventListenerSpy).toHaveBeenCalledWith('pwa-online', expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith('pwa-offline', expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith('pwa-sync-complete', expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith('pwa-sync-error', expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith('online', expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith('offline', expect.any(Function));
  });

  it('should show spinning animation for sync icon', () => {
    render(<OfflineIndicator />);
    
    act(() => {
      fireEvent(window, new CustomEvent('pwa-online'));
    });
    
    const syncIcon = screen.getByText('Syncing...').closest('.offline-indicator')?.querySelector('svg');
    expect(syncIcon).toHaveClass('spinning');
  });
});