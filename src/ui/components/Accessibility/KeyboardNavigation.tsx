import React, { useEffect, useRef, useCallback } from 'react';
import { useAccessibilityContext } from './AccessibilityProvider';

interface KeyboardNavigationProps {
  children: React.ReactNode;
  onEscape?: () => void;
  trapFocus?: boolean;
  autoFocus?: boolean;
}

export const KeyboardNavigation: React.FC<KeyboardNavigationProps> = ({
  children,
  onEscape,
  trapFocus = false,
  autoFocus = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { announce, playAudioCue } = useAccessibilityContext();

  const getFocusableElements = useCallback(() => {
    if (!containerRef.current) return [];
    
    const focusableSelectors = [
      'button:not([disabled])',
      'input:not([disabled])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      'a[href]',
      '[tabindex]:not([tabindex="-1"])',
      '[contenteditable="true"]',
    ].join(', ');

    return Array.from(containerRef.current.querySelectorAll(focusableSelectors)) as HTMLElement[];
  }, []);

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    const { key, shiftKey } = event;

    // Handle Escape key
    if (key === 'Escape' && onEscape) {
      event.preventDefault();
      onEscape();
      playAudioCue('info');
      return;
    }

    // Handle Tab key for focus trapping
    if (key === 'Tab' && trapFocus) {
      const focusableElements = getFocusableElements();
      if (focusableElements.length === 0) return;

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      const activeElement = document.activeElement as HTMLElement;

      if (shiftKey) {
        // Shift + Tab (backward)
        if (activeElement === firstElement || !focusableElements.includes(activeElement)) {
          event.preventDefault();
          lastElement.focus();
        }
      } else {
        // Tab (forward)
        if (activeElement === lastElement || !focusableElements.includes(activeElement)) {
          event.preventDefault();
          firstElement.focus();
        }
      }
    }

    // Handle arrow keys for custom navigation
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key)) {
      const focusableElements = getFocusableElements();
      const currentIndex = focusableElements.findIndex(el => el === document.activeElement);
      
      if (currentIndex === -1) return;

      let nextIndex = currentIndex;
      
      switch (key) {
        case 'ArrowDown':
        case 'ArrowRight':
          nextIndex = (currentIndex + 1) % focusableElements.length;
          break;
        case 'ArrowUp':
        case 'ArrowLeft':
          nextIndex = currentIndex === 0 ? focusableElements.length - 1 : currentIndex - 1;
          break;
      }

      if (nextIndex !== currentIndex) {
        event.preventDefault();
        focusableElements[nextIndex].focus();
        playAudioCue('info');
      }
    }

    // Handle Enter and Space for activation
    if ((key === 'Enter' || key === ' ') && document.activeElement) {
      const activeElement = document.activeElement as HTMLElement;
      
      // Don't interfere with native button/input behavior
      if (['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'].includes(activeElement.tagName)) {
        return;
      }

      // Handle custom clickable elements
      if (activeElement.getAttribute('role') === 'button' || 
          activeElement.hasAttribute('data-clickable')) {
        event.preventDefault();
        activeElement.click();
        playAudioCue('success');
      }
    }
  }, [onEscape, trapFocus, getFocusableElements, playAudioCue]);

  // Set up keyboard event listeners
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.addEventListener('keydown', handleKeyDown);
    
    return () => {
      container.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleKeyDown]);

  // Auto-focus first element if requested
  useEffect(() => {
    if (autoFocus && containerRef.current) {
      const focusableElements = getFocusableElements();
      if (focusableElements.length > 0) {
        focusableElements[0].focus();
        announce('Dialog opened. Use Tab to navigate, Escape to close.');
      }
    }
  }, [autoFocus, getFocusableElements, announce]);

  return (
    <div ref={containerRef} className="keyboard-navigation-container">
      {children}
    </div>
  );
};