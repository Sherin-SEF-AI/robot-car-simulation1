import React, { useState, useEffect } from 'react';
import { Button } from '../Button';
import './PWAInstallPrompt.css';

interface PWAInstallPromptProps {
  onInstall?: () => void;
  onDismiss?: () => void;
}

export const PWAInstallPrompt: React.FC<PWAInstallPromptProps> = ({
  onInstall,
  onDismiss
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);

  useEffect(() => {
    const handleInstallAvailable = () => {
      setIsVisible(true);
    };

    const handleInstalled = () => {
      setIsVisible(false);
      setIsInstalling(false);
    };

    window.addEventListener('pwa-install-available', handleInstallAvailable);
    window.addEventListener('pwa-installed', handleInstalled);

    return () => {
      window.removeEventListener('pwa-install-available', handleInstallAvailable);
      window.removeEventListener('pwa-installed', handleInstalled);
    };
  }, []);

  const handleInstall = async () => {
    setIsInstalling(true);
    
    try {
      // The PWAManager will handle the actual installation
      const event = new CustomEvent('pwa-install-requested');
      window.dispatchEvent(event);
      onInstall?.();
    } catch (error) {
      console.error('Installation failed:', error);
      setIsInstalling(false);
    }
  };

  const handleDismiss = () => {
    setIsVisible(false);
    onDismiss?.();
  };

  if (!isVisible) {
    return null;
  }

  return (
    <div className="pwa-install-prompt">
      <div className="pwa-install-prompt__content">
        <div className="pwa-install-prompt__icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
            <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/>
          </svg>
        </div>
        
        <div className="pwa-install-prompt__text">
          <h3>Install Robotic Car Simulation</h3>
          <p>Install the app for a better experience with offline access and faster loading.</p>
        </div>
        
        <div className="pwa-install-prompt__actions">
          <Button
            variant="secondary"
            size="small"
            onClick={handleDismiss}
            disabled={isInstalling}
          >
            Not Now
          </Button>
          <Button
            variant="primary"
            size="small"
            onClick={handleInstall}
            disabled={isInstalling}
          >
            {isInstalling ? 'Installing...' : 'Install'}
          </Button>
        </div>
      </div>
    </div>
  );
};