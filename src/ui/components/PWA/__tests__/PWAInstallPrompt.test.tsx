import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { PWAInstallPrompt } from '../PWAInstallPrompt';

// Mock the Button component
jest.mock('../../Button', () => ({
  Button: ({ children, onClick, disabled, variant, size }: any) => (
    <button 
      onClick={onClick} 
      disabled={disabled}
      data-variant={variant}
      data-size={size}
    >
      {children}
    </button>
  )
}));

describe('PWAInstallPrompt', () => {
  const mockOnInstall = jest.fn();
  const mockOnDismiss = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should not render initially', () => {
    render(<PWAInstallPrompt />);
    expect(screen.queryByText('Install Robotic Car Simulation')).not.toBeInTheDocument();
  });

  it('should render when install is available', () => {
    render(<PWAInstallPrompt />);
    
    // Simulate install available event
    fireEvent(window, new CustomEvent('pwa-install-available'));
    
    expect(screen.getByText('Install Robotic Car Simulation')).toBeInTheDocument();
    expect(screen.getByText('Install the app for a better experience with offline access and faster loading.')).toBeInTheDocument();
  });

  it('should call onInstall when install button is clicked', () => {
    render(<PWAInstallPrompt onInstall={mockOnInstall} />);
    
    // Make prompt visible
    fireEvent(window, new CustomEvent('pwa-install-available'));
    
    const installButton = screen.getByText('Install');
    fireEvent.click(installButton);
    
    expect(mockOnInstall).toHaveBeenCalled();
  });

  it('should call onDismiss when dismiss button is clicked', () => {
    render(<PWAInstallPrompt onDismiss={mockOnDismiss} />);
    
    // Make prompt visible
    fireEvent(window, new CustomEvent('pwa-install-available'));
    
    const dismissButton = screen.getByText('Not Now');
    fireEvent.click(dismissButton);
    
    expect(mockOnDismiss).toHaveBeenCalled();
  });

  it('should dispatch install requested event when install is clicked', () => {
    const dispatchEventSpy = jest.spyOn(window, 'dispatchEvent');
    
    render(<PWAInstallPrompt />);
    
    // Make prompt visible
    fireEvent(window, new CustomEvent('pwa-install-available'));
    
    const installButton = screen.getByText('Install');
    fireEvent.click(installButton);
    
    expect(dispatchEventSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'pwa-install-requested'
      })
    );
  });

  it('should show installing state when installation is in progress', async () => {
    render(<PWAInstallPrompt />);
    
    // Make prompt visible
    fireEvent(window, new CustomEvent('pwa-install-available'));
    
    const installButton = screen.getByText('Install');
    fireEvent.click(installButton);
    
    expect(screen.getByText('Installing...')).toBeInTheDocument();
    expect(installButton).toBeDisabled();
  });

  it('should hide when app is installed', () => {
    render(<PWAInstallPrompt />);
    
    // Make prompt visible
    fireEvent(window, new CustomEvent('pwa-install-available'));
    expect(screen.getByText('Install Robotic Car Simulation')).toBeInTheDocument();
    
    // Simulate installation complete
    fireEvent(window, new CustomEvent('pwa-installed'));
    
    expect(screen.queryByText('Install Robotic Car Simulation')).not.toBeInTheDocument();
  });

  it('should disable buttons during installation', () => {
    render(<PWAInstallPrompt />);
    
    // Make prompt visible
    fireEvent(window, new CustomEvent('pwa-install-available'));
    
    const installButton = screen.getByText('Install');
    const dismissButton = screen.getByText('Not Now');
    
    fireEvent.click(installButton);
    
    expect(installButton).toBeDisabled();
    expect(dismissButton).toBeDisabled();
  });

  it('should clean up event listeners on unmount', () => {
    const removeEventListenerSpy = jest.spyOn(window, 'removeEventListener');
    
    const { unmount } = render(<PWAInstallPrompt />);
    unmount();
    
    expect(removeEventListenerSpy).toHaveBeenCalledWith('pwa-install-available', expect.any(Function));
    expect(removeEventListenerSpy).toHaveBeenCalledWith('pwa-installed', expect.any(Function));
  });

  it('should have proper accessibility attributes', () => {
    render(<PWAInstallPrompt />);
    
    // Make prompt visible
    fireEvent(window, new CustomEvent('pwa-install-available'));
    
    const installButton = screen.getByText('Install');
    const dismissButton = screen.getByText('Not Now');
    
    expect(installButton).toHaveAttribute('data-variant', 'primary');
    expect(installButton).toHaveAttribute('data-size', 'small');
    expect(dismissButton).toHaveAttribute('data-variant', 'secondary');
    expect(dismissButton).toHaveAttribute('data-size', 'small');
  });
});