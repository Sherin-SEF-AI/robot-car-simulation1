import { useState, useCallback } from 'react';
import { UIState, Notification } from '../types';

const initialState: UIState = {
  theme: 'light',
  sidebarOpen: true,
  activePanel: null,
  isLoading: false,
  notifications: [],
};

export const useUIState = () => {
  const [state, setState] = useState<UIState>(initialState);

  const setSidebarOpen = useCallback((open: boolean) => {
    setState(prev => ({ ...prev, sidebarOpen: open }));
  }, []);

  const toggleSidebar = useCallback(() => {
    setState(prev => ({ ...prev, sidebarOpen: !prev.sidebarOpen }));
  }, []);

  const setActivePanel = useCallback((panel: string | null) => {
    setState(prev => ({ ...prev, activePanel: panel }));
  }, []);

  const setLoading = useCallback((loading: boolean) => {
    setState(prev => ({ ...prev, isLoading: loading }));
  }, []);

  const addNotification = useCallback((notification: Omit<Notification, 'id' | 'timestamp'>) => {
    const newNotification: Notification = {
      ...notification,
      id: Date.now().toString(),
      timestamp: Date.now(),
    };
    
    setState(prev => ({
      ...prev,
      notifications: [...prev.notifications, newNotification],
    }));

    // Auto-remove notification after 5 seconds if autoClose is true
    if (notification.autoClose !== false) {
      setTimeout(() => {
        removeNotification(newNotification.id);
      }, 5000);
    }
  }, []);

  const removeNotification = useCallback((id: string) => {
    setState(prev => ({
      ...prev,
      notifications: prev.notifications.filter(n => n.id !== id),
    }));
  }, []);

  const clearNotifications = useCallback(() => {
    setState(prev => ({ ...prev, notifications: [] }));
  }, []);

  return {
    ...state,
    setSidebarOpen,
    toggleSidebar,
    setActivePanel,
    setLoading,
    addNotification,
    removeNotification,
    clearNotifications,
  };
};