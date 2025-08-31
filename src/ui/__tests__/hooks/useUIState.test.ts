import { renderHook, act } from '@testing-library/react';
import { useUIState } from '../../hooks/useUIState';

describe('useUIState', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('should initialize with default state', () => {
    const { result } = renderHook(() => useUIState());
    
    expect(result.current.theme).toBe('light');
    expect(result.current.sidebarOpen).toBe(true);
    expect(result.current.activePanel).toBe(null);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.notifications).toEqual([]);
  });

  it('should toggle sidebar correctly', () => {
    const { result } = renderHook(() => useUIState());
    
    act(() => {
      result.current.toggleSidebar();
    });
    
    expect(result.current.sidebarOpen).toBe(false);
    
    act(() => {
      result.current.toggleSidebar();
    });
    
    expect(result.current.sidebarOpen).toBe(true);
  });

  it('should set sidebar open state', () => {
    const { result } = renderHook(() => useUIState());
    
    act(() => {
      result.current.setSidebarOpen(false);
    });
    
    expect(result.current.sidebarOpen).toBe(false);
  });

  it('should set active panel', () => {
    const { result } = renderHook(() => useUIState());
    
    act(() => {
      result.current.setActivePanel('vehicles');
    });
    
    expect(result.current.activePanel).toBe('vehicles');
  });

  it('should set loading state', () => {
    const { result } = renderHook(() => useUIState());
    
    act(() => {
      result.current.setLoading(true);
    });
    
    expect(result.current.isLoading).toBe(true);
  });

  it('should add notification', () => {
    const { result } = renderHook(() => useUIState());
    
    act(() => {
      result.current.addNotification({
        type: 'success',
        title: 'Test',
        message: 'Test message',
      });
    });
    
    expect(result.current.notifications).toHaveLength(1);
    expect(result.current.notifications[0].type).toBe('success');
    expect(result.current.notifications[0].title).toBe('Test');
    expect(result.current.notifications[0].message).toBe('Test message');
    expect(result.current.notifications[0].id).toBeDefined();
    expect(result.current.notifications[0].timestamp).toBeDefined();
  });

  it('should remove notification', () => {
    const { result } = renderHook(() => useUIState());
    
    act(() => {
      result.current.addNotification({
        type: 'info',
        title: 'Test',
        message: 'Test message',
      });
    });
    
    const notificationId = result.current.notifications[0].id;
    
    act(() => {
      result.current.removeNotification(notificationId);
    });
    
    expect(result.current.notifications).toHaveLength(0);
  });

  it('should auto-remove notification after timeout', () => {
    const { result } = renderHook(() => useUIState());
    
    act(() => {
      result.current.addNotification({
        type: 'info',
        title: 'Test',
        message: 'Test message',
        autoClose: true,
      });
    });
    
    expect(result.current.notifications).toHaveLength(1);
    
    act(() => {
      jest.advanceTimersByTime(5000);
    });
    
    expect(result.current.notifications).toHaveLength(0);
  });

  it('should clear all notifications', () => {
    const { result } = renderHook(() => useUIState());
    
    act(() => {
      result.current.addNotification({
        type: 'info',
        title: 'Test 1',
        message: 'Test message 1',
      });
      result.current.addNotification({
        type: 'success',
        title: 'Test 2',
        message: 'Test message 2',
      });
    });
    
    expect(result.current.notifications).toHaveLength(2);
    
    act(() => {
      result.current.clearNotifications();
    });
    
    expect(result.current.notifications).toHaveLength(0);
  });
});