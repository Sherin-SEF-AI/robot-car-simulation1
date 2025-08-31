import React from 'react';
import { useUIState } from '../../hooks';
import { Notification } from '../../types';
import { Button } from '../Button/Button';
import './NotificationItem.css';

interface NotificationItemProps {
  notification: Notification;
}

const getNotificationIcon = (type: Notification['type']) => {
  switch (type) {
    case 'success': return '✅';
    case 'warning': return '⚠️';
    case 'error': return '❌';
    default: return 'ℹ️';
  }
};

export const NotificationItem: React.FC<NotificationItemProps> = ({ notification }) => {
  const { removeNotification } = useUIState();

  const handleClose = () => {
    removeNotification(notification.id);
  };

  return (
    <div 
      className={`notification notification--${notification.type}`}
      data-testid={`notification-${notification.id}`}
    >
      <div className="notification__icon">
        {getNotificationIcon(notification.type)}
      </div>
      <div className="notification__content">
        <div className="notification__title">{notification.title}</div>
        <div className="notification__message">{notification.message}</div>
      </div>
      <Button
        variant="ghost"
        size="sm"
        onClick={handleClose}
        className="notification__close"
        aria-label="Close notification"
      >
        ×
      </Button>
    </div>
  );
};