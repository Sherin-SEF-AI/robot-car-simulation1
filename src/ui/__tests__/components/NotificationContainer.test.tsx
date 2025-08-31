import React from 'react';
import { render, screen } from '@testing-library/react';
import { NotificationContainer } from '../../components/Notifications/NotificationContainer';

// Mock the hooks
const mockNotifications = [
  {
    id: '1',
    type: 'success' as const,
    title: 'Success',
    message: 'Operation completed',
    timestamp: Date.now(),
  },
  {
    id: '2',
    type: 'error' as const,
    title: 'Error',
    message: 'Something went wrong',
    timestamp: Date.now(),
  },
];

jest.mock('../../hooks', () => ({
  useUIState: jest.fn(),
}));

describe('NotificationContainer', () => {
  const mockUseUIState = require('../../hooks').useUIState as jest.Mock;

  beforeEach(() => {
    mockUseUIState.mockReturnValue({
      notifications: mockNotifications,
    });
  });

  it('should render notification container with notifications', () => {
    render(<NotificationContainer />);
    
    expect(screen.getByTestId('notification-container')).toBeInTheDocument();
    expect(screen.getByTestId('notification-1')).toBeInTheDocument();
    expect(screen.getByTestId('notification-2')).toBeInTheDocument();
  });

  it('should not render when no notifications', () => {
    mockUseUIState.mockReturnValue({
      notifications: [],
    });

    const { container } = render(<NotificationContainer />);
    
    expect(container.firstChild).toBeNull();
  });

  it('should render notification content', () => {
    mockUseUIState.mockReturnValue({
      notifications: mockNotifications,
    });
    
    render(<NotificationContainer />);
    
    expect(screen.getByText('Success')).toBeInTheDocument();
    expect(screen.getByText('Operation completed')).toBeInTheDocument();
    expect(screen.getByText('Error')).toBeInTheDocument();
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();
  });
});