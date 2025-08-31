import React, { createContext, useContext, useEffect } from 'react';
import { useAccessibility, AccessibilityState } from '../../hooks/useAccessibility';

interface AccessibilityContextType extends AccessibilityState {
  updateSetting: <K extends keyof AccessibilityState['settings']>(
    key: K,
    value: AccessibilityState['settings'][K]
  ) => void;
  setFocusedElement: (elementId: string | null) => void;
  announce: (message: string, priority?: 'polite' | 'assertive') => void;
  playAudioCue: (type: 'success' | 'error' | 'warning' | 'info') => void;
}

const AccessibilityContext = createContext<AccessibilityContextType | null>(null);

export const useAccessibilityContext = () => {
  const context = useContext(AccessibilityContext);
  if (!context) {
    throw new Error('useAccessibilityContext must be used within AccessibilityProvider');
  }
  return context;
};

interface AccessibilityProviderProps {
  children: React.ReactNode;
}

export const AccessibilityProvider: React.FC<AccessibilityProviderProps> = ({ children }) => {
  const accessibility = useAccessibility();

  // Apply accessibility settings to document
  useEffect(() => {
    const { settings } = accessibility;
    
    // Apply high contrast mode
    document.documentElement.classList.toggle('high-contrast', settings.highContrast);
    
    // Apply font size
    document.documentElement.setAttribute('data-font-size', settings.fontSize);
    
    // Apply reduced motion
    document.documentElement.classList.toggle('reduced-motion', settings.reducedMotion);
    
    // Apply keyboard navigation styles
    document.documentElement.classList.toggle('keyboard-navigation', settings.keyboardNavigation);
  }, [accessibility.settings]);

  // Set up keyboard event listeners
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Enable keyboard navigation when Tab is pressed
      if (event.key === 'Tab') {
        accessibility.updateSetting('keyboardNavigation', true);
      }
      
      // Handle escape key for modal dismissal
      if (event.key === 'Escape') {
        accessibility.announce('Dialog closed', 'polite');
      }
    };

    const handleMouseDown = () => {
      // Disable keyboard navigation styles when mouse is used
      accessibility.updateSetting('keyboardNavigation', false);
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleMouseDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleMouseDown);
    };
  }, [accessibility]);

  return (
    <AccessibilityContext.Provider value={accessibility}>
      {children}
      {/* Live regions for screen reader announcements */}
      <div
        id="live-region-polite"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      />
      <div
        id="live-region-assertive"
        aria-live="assertive"
        aria-atomic="true"
        className="sr-only"
      />
    </AccessibilityContext.Provider>
  );
};