import { useState, useEffect, useCallback } from 'react';

export interface AccessibilitySettings {
  highContrast: boolean;
  fontSize: 'small' | 'medium' | 'large' | 'extra-large';
  reducedMotion: boolean;
  screenReaderEnabled: boolean;
  keyboardNavigation: boolean;
  audioFeedback: boolean;
  voiceFeedback: boolean;
}

export interface AccessibilityState {
  settings: AccessibilitySettings;
  focusedElement: string | null;
  announcements: string[];
}

const DEFAULT_SETTINGS: AccessibilitySettings = {
  highContrast: false,
  fontSize: 'medium',
  reducedMotion: false,
  screenReaderEnabled: false,
  keyboardNavigation: true,
  audioFeedback: false,
  voiceFeedback: false,
};

export const useAccessibility = () => {
  const [state, setState] = useState<AccessibilityState>({
    settings: DEFAULT_SETTINGS,
    focusedElement: null,
    announcements: [],
  });

  // Load settings from localStorage on mount
  useEffect(() => {
    const savedSettings = localStorage.getItem('accessibility-settings');
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
        setState(prev => ({
          ...prev,
          settings: { ...DEFAULT_SETTINGS, ...parsed }
        }));
      } catch (error) {
        console.warn('Failed to parse accessibility settings:', error);
      }
    }

    // Detect system preferences
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const prefersHighContrast = window.matchMedia('(prefers-contrast: high)').matches;
    
    setState(prev => ({
      ...prev,
      settings: {
        ...prev.settings,
        reducedMotion: prefersReducedMotion,
        highContrast: prefersHighContrast,
      }
    }));
  }, []);

  // Save settings to localStorage when they change
  useEffect(() => {
    localStorage.setItem('accessibility-settings', JSON.stringify(state.settings));
  }, [state.settings]);

  const updateSetting = useCallback(<K extends keyof AccessibilitySettings>(
    key: K,
    value: AccessibilitySettings[K]
  ) => {
    setState(prev => ({
      ...prev,
      settings: {
        ...prev.settings,
        [key]: value
      }
    }));
  }, []);

  const setFocusedElement = useCallback((elementId: string | null) => {
    setState(prev => ({
      ...prev,
      focusedElement: elementId
    }));
  }, []);

  const announce = useCallback((message: string, priority: 'polite' | 'assertive' = 'polite') => {
    setState(prev => ({
      ...prev,
      announcements: [...prev.announcements, message]
    }));

    // Create live region announcement
    const liveRegion = document.getElementById(`live-region-${priority}`);
    if (liveRegion) {
      liveRegion.textContent = message;
      // Clear after announcement
      setTimeout(() => {
        liveRegion.textContent = '';
      }, 1000);
    }

    // Voice feedback if enabled
    if (state.settings.voiceFeedback && 'speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(message);
      utterance.rate = 0.8;
      utterance.volume = 0.7;
      speechSynthesis.speak(utterance);
    }
  }, [state.settings.voiceFeedback]);

  const playAudioCue = useCallback((type: 'success' | 'error' | 'warning' | 'info') => {
    if (!state.settings.audioFeedback) return;

    // Create audio context for sound generation
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    // Different frequencies for different cue types
    const frequencies = {
      success: 800,
      error: 300,
      warning: 600,
      info: 500
    };

    oscillator.frequency.setValueAtTime(frequencies[type], audioContext.currentTime);
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);

    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.2);
  }, [state.settings.audioFeedback]);

  return {
    ...state,
    updateSetting,
    setFocusedElement,
    announce,
    playAudioCue,
  };
};