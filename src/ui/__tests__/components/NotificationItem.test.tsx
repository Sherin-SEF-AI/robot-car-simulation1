import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { NotificationItem } from '../../components/Notifications/NotificationItem';
import { Notification } from '../../types';

// Mock the hooks
const mockRemoveNotification = jest.fn();

jest.mock('../../hooks', () => ({
  useUIState: () => ({
    removeNotification: mockRemoveNotification,
  }),
}));

const mockNotification: Notification = {
  id: 'test-1',
  type: 'success',
  title: 'Test Success',
  message: 'This is a test message',
  timestamp: Date.now(),
};

describe('NotificationItem', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render notification with correct content', () => {
    render(<NotificationItem notification={mockNotification} />);
    
    expect(screen.getByTestId('notification-test-1')).toBeInTheDocument();
    expect(screen.getByText('Test Success')).toBeInTheDocument();
    expect(screen.getByText('This is a test message')).toBeInTheDocument();
  });

  it('should render correct icon for success type', () => {
    render(<NotificationItem notification={mockNotification} />);
    
    expect(screen.getByText('✅')).toBeInTheDocument();
  });

  it('should render correct icon for error type', () => {
    const errorNotification: Notification = {
      ...mockNotification,
      type: 'error',
    };
    
    render(<NotificationItem notification={errorNotification} />);
    
    expect(screen.getByText('❌')).toBeInTheDocument();
  });

  it('should render correct icon for warning type', () => {
    const warningNotification: Notification = {
      ...mockNotification,
      type: 'warning',
    };
    
    render(<NotificationItem notification={warningNotification} />);
    
    expect(screen.getByText('⚠️')).toBeInTheDocument();
  });

  it('should render correct icon for info type', () => {
    const infoNotification: Notification = {
      ...mockNotification,
      type: 'info',
    };
    
    render(<NotificationItem notification={infoNotification} />);
    
    expect(screen.getByText('ℹ️')).toBeInTheDocument();
  });

  it('should apply correct CSS class for notification type', () => {
    render(<NotificationItem notification={mockNotification} />);
    
    expect(screen.getByTestId('notification-test-1')).toHaveClass('notification--success');
  });

  it('should call removeNotification when close button is clicked', () => {
    render(<NotificationItem notification={mockNotification} />);
    
    fireEvent.click(screen.getByLabelText('Close notification'));
    
    expect(mockRemoveNotification).toHaveBeenCalledWith('test-1');
  });

  it('should render close button', () => {
    render(<NotificationItem notification={mockNotification} />);
    
    expect(screen.getByLabelText('Close notification')).toBeInTheDocument();
    expect(screen.getByText('×')).toBeInTheDocument();
  });
});