import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AccessibilityProvider } from '../AccessibilityProvider';
import { AccessibilitySettings } from '../AccessibilitySettings';
import { AlternativeInput } from '../AlternativeInput';
import { SkipLinks } from '../SkipLinks';
import { Button } from '../../Button';

// Mock speech recognition and audio APIs
const mockSpeechRecognition = {
  start: jest.fn(),
  stop: jest.fn(),
  continuous: false,
  interimResults: false,
  lang: '',
  onresult: null,
  onerror: null,
  onend: null,
};

Object.defineProperty(window, 'SpeechRecognition', {
  writable: true,
  value: jest.fn().mockImplementation(() => mockSpeechRecognition),
});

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

Object.defineProperty(window, 'speechSynthesis', {
  writable: true,
  value: {
    speak: jest.fn(),
    cancel: jest.fn(),
  },
});

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(() => null),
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

const TestApp = () => {
  const [showSettings, setShowSettings] = React.useState(false);
  const [showAlternativeInput, setShowAlternativeInput] = React.useState(false);

  const handleCommand = (command: string) => {
    console.log('Command received:', command);
  };

  return (
    <AccessibilityProvider>
      <SkipLinks />
      
      <div id="main-content">
        <h1>Test Application</h1>
        
        <Button
          onClick={() => setShowSettings(true)}
          ariaLabel="Open accessibility settings"
        >
          Accessibility Settings
        </Button>
        
        <Button
          onClick={() => setShowAlternativeInput(!showAlternativeInput)}
          ariaLabel="Toggle alternative input"
        >
          Alternative Input
        </Button>
        
        <div id="navigation">
          <nav>Navigation content</nav>
        </div>
        
        <div id="simulation-controls">
          <Button>Start Simulation</Button>
          <Button>Stop Simulation</Button>
        </div>
        
        <div id="telemetry">
          <p>Telemetry data</p>
        </div>
      </div>
      
      <AccessibilitySettings
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
      />
      
      <AlternativeInput
        isActive={showAlternativeInput}
        onCommand={handleCommand}
      />
    </AccessibilityProvider>
  );
};

describe('Accessibility Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset document classes
    document.documentElement.className = '';
    document.documentElement.removeAttribute('data-font-size');
  });

  it('should provide complete accessibility workflow', async () => {
    render(<TestApp />);

    // 1. Skip links should be present
    expect(screen.getByText('Skip to main content')).toBeInTheDocument();
    expect(screen.getByText('Skip to navigation')).toBeInTheDocument();

    // 2. Open accessibility settings
    const settingsButton = screen.getByLabelText('Open accessibility settings');
    fireEvent.click(settingsButton);

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    // 3. Enable high contrast mode
    const highContrastCheckbox = screen.getByLabelText('High Contrast Mode');
    fireEvent.click(highContrastCheckbox);

    // 4. Change font size
    const largeRadio = screen.getByLabelText('Large');
    fireEvent.click(largeRadio);

    // 5. Enable audio feedback
    const audioFeedbackCheckbox = screen.getByLabelText('Audio Feedback');
    fireEvent.click(audioFeedbackCheckbox);

    // 6. Close settings
    const closeButton = screen.getByLabelText('Close accessibility settings');
    fireEvent.click(closeButton);

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // 7. Verify settings were applied
    expect(document.documentElement).toHaveClass('high-contrast');
    expect(document.documentElement).toHaveAttribute('data-font-size', 'large');

    // 8. Open alternative input
    const alternativeInputButton = screen.getByLabelText('Toggle alternative input');
    fireEvent.click(alternativeInputButton);

    await waitFor(() => {
      expect(screen.getByText('Alternative Input Methods')).toBeInTheDocument();
    });

    // 9. Test voice recognition
    const startVoiceButton = screen.getByLabelText('Start voice recognition');
    fireEvent.click(startVoiceButton);

    expect(mockSpeechRecognition.start).toHaveBeenCalled();
  });

  it('should handle keyboard navigation', async () => {
    render(<TestApp />);

    // Test Tab key for keyboard navigation
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.documentElement).toHaveClass('keyboard-navigation');

    // Test mouse interaction
    fireEvent.mouseDown(document);
    expect(document.documentElement).not.toHaveClass('keyboard-navigation');
  });

  it('should handle skip links navigation', () => {
    render(<TestApp />);

    const skipToMain = screen.getByText('Skip to main content');
    
    // Mock querySelector to return the target element
    const mockMainContent = document.createElement('div');
    mockMainContent.id = 'main-content';
    mockMainContent.focus = jest.fn();
    mockMainContent.scrollIntoView = jest.fn();
    
    document.querySelector = jest.fn().mockReturnValue(mockMainContent);

    fireEvent.click(skipToMain);

    expect(mockMainContent.focus).toHaveBeenCalled();
    expect(mockMainContent.scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'start'
    });
  });

  it('should persist accessibility settings', async () => {
    render(<TestApp />);

    // Open settings and change a setting
    const settingsButton = screen.getByLabelText('Open accessibility settings');
    fireEvent.click(settingsButton);

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    const highContrastCheckbox = screen.getByLabelText('High Contrast Mode');
    fireEvent.click(highContrastCheckbox);

    // Verify localStorage was called
    await waitFor(() => {
      expect(mockLocalStorage.setItem).toHaveBeenCalledWith(
        'accessibility-settings',
        expect.stringContaining('"highContrast":true')
      );
    });
  });

  it('should handle voice commands', async () => {
    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
    
    render(<TestApp />);

    // Open alternative input
    const alternativeInputButton = screen.getByLabelText('Toggle alternative input');
    fireEvent.click(alternativeInputButton);

    await waitFor(() => {
      expect(screen.getByText('Alternative Input Methods')).toBeInTheDocument();
    });

    // Start voice recognition
    const startVoiceButton = screen.getByLabelText('Start voice recognition');
    fireEvent.click(startVoiceButton);

    // Simulate voice command
    const mockEvent = {
      results: [
        [{ transcript: 'start simulation' }]
      ]
    };

    if (mockSpeechRecognition.onresult) {
      mockSpeechRecognition.onresult(mockEvent);
    }

    expect(consoleSpy).toHaveBeenCalledWith('Command received:', 'START_SIMULATION');
    
    consoleSpy.mockRestore();
  });

  it('should handle reduced motion preference', () => {
    // Mock prefers-reduced-motion
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: jest.fn().mockImplementation(query => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      })),
    });

    render(<TestApp />);

    expect(document.documentElement).toHaveClass('reduced-motion');
  });

  it('should provide proper ARIA live regions', () => {
    render(<TestApp />);

    // Check for live regions
    const politeRegion = document.getElementById('live-region-polite');
    const assertiveRegion = document.getElementById('live-region-assertive');

    expect(politeRegion).toBeInTheDocument();
    expect(politeRegion).toHaveAttribute('aria-live', 'polite');
    expect(politeRegion).toHaveAttribute('aria-atomic', 'true');

    expect(assertiveRegion).toBeInTheDocument();
    expect(assertiveRegion).toHaveAttribute('aria-live', 'assertive');
    expect(assertiveRegion).toHaveAttribute('aria-atomic', 'true');
  });

  it('should handle keyboard shortcuts for alternative input', async () => {
    render(<TestApp />);

    // Open alternative input
    const alternativeInputButton = screen.getByLabelText('Toggle alternative input');
    fireEvent.click(alternativeInputButton);

    await waitFor(() => {
      expect(screen.getByText('Alternative Input Methods')).toBeInTheDocument();
    });

    // Test voice recognition shortcut
    fireEvent.keyDown(document, { 
      key: 'V', 
      ctrlKey: true, 
      shiftKey: true 
    });

    expect(mockSpeechRecognition.start).toHaveBeenCalled();
  });
});