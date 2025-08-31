import React from 'react';
import { useUIState } from '../../hooks';
import { NotificationItem } from './NotificationItem';
import './NotificationContainer.css';

export const NotificationContainer: React.FC = () => {
  const { notifications } = useUIState();

  if (notifications.length === 0) {
    return null;
  }

  return (
    <div className="notification-container" data-testid="notification-container">
      {notifications.map((notification) => (
        <NotificationItem key={notification.id} notification={notification} />
      ))}
    </div>
  );
};