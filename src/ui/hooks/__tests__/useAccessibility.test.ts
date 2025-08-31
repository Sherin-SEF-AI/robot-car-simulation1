import { renderHook, act } from '@testing-library/react';
import { useAccessibility } from '../useAccessibility';

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};

Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage,
});

// Mock matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
});

// Mock speechSynthesis
Object.defineProperty(window, 'speechSynthesis', {
  writable: true,
  value: {
    speak: jest.fn(),
    cancel: jest.fn(),
    pause: jest.fn(),
    resume: jest.fn(),
    getVoices: jest.fn(() => []),
  },
});

// Mock SpeechSynthesisUtterance
global.SpeechSynthesisUtterance = jest.fn().mockImplementation((text) => ({
  text,
  rate: 1,
  volume: 1,
  pitch: 1,
}));

// Mock AudioContext
global.AudioContext = jest.fn().mockImplementation(() => ({
  createOscillator: jest.fn(() => ({
    connect: jest.fn(),
    frequency: { setValueAtTime: jest.fn() },
    type: 'sine',
    start: jest.fn(),
    stop: jest.fn(),
  })),
  createGain: jest.fn(() => ({
    connect: jest.fn(),
    gain: { 
      setValueAtTime: jest.fn(),
      exponentialRampToValueAtTime: jest.fn(),
    },
  })),
  destination: {},
  currentTime: 0,
}));

describe('useAccessibility', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLocalStorage.getItem.mockReturnValue(null);
  });

  it('should initialize with default settings', () => {
    const { result } = renderHook(() => useAccessibility());

    expect(result.current.settings).toEqual({
      highContrast: false,
      fontSize: 'medium',
      reducedMotion: false,
      screenReaderEnabled: false,
      keyboardNavigation: true,
      audioFeedback: false,
      voiceFeedback: false,
    });
  });

  it('should load settings from localStorage', () => {
    const savedSettings = {
      highContrast: true,
      fontSize: 'large',
      audioFeedback: true,
    };
    mockLocalStorage.getItem.mockReturnValueOnce(JSON.stringify(savedSettings));

    const { result } = renderHook(() => useAccessibility());

    // Wait for useEffect to run
    expect(result.current.settings.highContrast).toBe(true);
    expect(result.current.settings.fontSize).toBe('large');
    expect(result.current.settings.audioFeedback).toBe(true);
  });

  it('should update settings', () => {
    const { result } = renderHook(() => useAccessibility());

    act(() => {
      result.current.updateSetting('highContrast', true);
    });

    expect(result.current.settings.highContrast).toBe(true);
  });

  it('should save settings to localStorage when updated', () => {
    const { result } = renderHook(() => useAccessibility());

    act(() => {
      result.current.updateSetting('fontSize', 'large');
    });

    expect(mockLocalStorage.setItem).toHaveBeenCalledWith(
      'accessibility-settings',
      expect.stringContaining('"fontSize":"large"')
    );
  });

  it('should set focused element', () => {
    const { result } = renderHook(() => useAccessibility());

    act(() => {
      result.current.setFocusedElement('test-element');
    });

    expect(result.current.focusedElement).toBe('test-element');
  });

  it('should make announcements', () => {
    // Mock DOM element
    const mockElement = { textContent: '' };
    document.getElementById = jest.fn().mockReturnValue(mockElement);

    const { result } = renderHook(() => useAccessibility());

    act(() => {
      result.current.announce('Test announcement');
    });

    expect(result.current.announcements).toContain('Test announcement');
    expect(mockElement.textContent).toBe('Test announcement');
  });

  it('should play audio cues when enabled', () => {
    const { result } = renderHook(() => useAccessibility());

    // Enable audio feedback
    act(() => {
      result.current.updateSetting('audioFeedback', true);
    });

    act(() => {
      result.current.playAudioCue('success');
    });

    expect(global.AudioContext).toHaveBeenCalled();
  });

  it('should not play audio cues when disabled', () => {
    const { result } = renderHook(() => useAccessibility());

    act(() => {
      result.current.playAudioCue('success');
    });

    expect(global.AudioContext).not.toHaveBeenCalled();
  });

  it('should use voice feedback when enabled', () => {
    const { result } = renderHook(() => useAccessibility());

    // Enable voice feedback
    act(() => {
      result.current.updateSetting('voiceFeedback', true);
    });

    act(() => {
      result.current.announce('Test voice announcement');
    });

    expect(window.speechSynthesis.speak).toHaveBeenCalled();
  });

  it('should handle localStorage errors gracefully', () => {
    mockLocalStorage.getItem.mockReturnValue('invalid json');
    const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();

    const { result } = renderHook(() => useAccessibility());

    expect(consoleSpy).toHaveBeenCalledWith(
      'Failed to parse accessibility settings:',
      expect.any(Error)
    );
    expect(result.current.settings.highContrast).toBe(false);

    consoleSpy.mockRestore();
  });
});