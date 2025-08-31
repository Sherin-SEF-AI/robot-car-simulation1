import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AlternativeInput } from '../AlternativeInput';
import { AccessibilityProvider } from '../AccessibilityProvider';

// Mock speech recognition
const mockSpeechRecognition = {
  start: jest.fn(),
  stop: jest.fn(),
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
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

Object.defineProperty(window, 'webkitSpeechRecognition', {
  writable: true,
  value: jest.fn().mockImplementation(() => mockSpeechRecognition),
});

// Mock the useAccessibility hook
const mockAnnounce = jest.fn();
const mockPlayAudioCue = jest.fn();

jest.mock('../../hooks/useAccessibility', () => ({
  useAccessibility: () => ({
    settings: {
      highContrast: false,
      fontSize: 'medium',
      reducedMotion: false,
      screenReaderEnabled: false,
      keyboardNavigation: true,
      audioFeedback: true,
      voiceFeedback: false,
    },
    focusedElement: null,
    announcements: [],
    updateSetting: jest.fn(),
    setFocusedElement: jest.fn(),
    announce: mockAnnounce,
    playAudioCue: mockPlayAudioCue,
  }),
}));

const renderWithProvider = (component: React.ReactElement) => {
  return render(
    <AccessibilityProvider>
      {component}
    </AccessibilityProvider>
  );
};

describe('AlternativeInput', () => {
  const mockOnCommand = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should not render when inactive', () => {
    renderWithProvider(
      <AlternativeInput isActive={false} onCommand={mockOnCommand} />
    );

    expect(screen.queryByText('Alternative Input Methods')).not.toBeInTheDocument();
  });

  it('should render when active', () => {
    renderWithProvider(
      <AlternativeInput isActive={true} onCommand={mockOnCommand} />
    );

    expect(screen.getByText('Alternative Input Methods')).toBeInTheDocument();
    expect(screen.getByText('Voice Control')).toBeInTheDocument();
    expect(screen.getByText('Switch Control')).toBeInTheDocument();
    expect(screen.getByText('Dwell Selection')).toBeInTheDocument();
  });

  it('should start voice recognition', async () => {
    renderWithProvider(
      <AlternativeInput isActive={true} onCommand={mockOnCommand} />
    );

    const startButton = screen.getByLabelText('Start voice recognition');
    fireEvent.click(startButton);

    await waitFor(() => {
      expect(mockSpeechRecognition.start).toHaveBeenCalled();
      expect(mockAnnounce).toHaveBeenCalledWith('Voice recognition started. Speak your command.');
      expect(mockPlayAudioCue).toHaveBeenCalledWith('info');
    });
  });

  it('should stop voice recognition', async () => {
    renderWithProvider(
      <AlternativeInput isActive={true} onCommand={mockOnCommand} />
    );

    const startButton = screen.getByLabelText('Start voice recognition');
    fireEvent.click(startButton);

    // Wait for state to update
    await waitFor(() => {
      expect(screen.getByLabelText('Stop voice recognition')).toBeInTheDocument();
    });

    const stopButton = screen.getByLabelText('Stop voice recognition');
    fireEvent.click(stopButton);

    await waitFor(() => {
      expect(mockSpeechRecognition.stop).toHaveBeenCalled();
      expect(mockAnnounce).toHaveBeenCalledWith('Voice recognition stopped.');
    });
  });

  it('should show voice commands', () => {
    renderWithProvider(
      <AlternativeInput isActive={true} onCommand={mockOnCommand} />
    );

    const showCommandsButton = screen.getByLabelText('Show available voice commands');
    fireEvent.click(showCommandsButton);

    expect(mockAnnounce).toHaveBeenCalledWith(
      expect.stringContaining('Available voice commands:')
    );
  });

  it('should toggle dwell selection', () => {
    renderWithProvider(
      <AlternativeInput isActive={true} onCommand={mockOnCommand} />
    );

    const dwellCheckbox = screen.getByLabelText('Enable Dwell Selection (2 second hover)');
    fireEvent.click(dwellCheckbox);

    expect(dwellCheckbox).toBeChecked();
  });

  it('should display keyboard shortcuts', () => {
    renderWithProvider(
      <AlternativeInput isActive={true} onCommand={mockOnCommand} />
    );

    expect(screen.getByText('Keyboard Shortcuts')).toBeInTheDocument();
    expect(screen.getByText('Ctrl+Shift+V')).toBeInTheDocument();
    expect(screen.getByText('F1')).toBeInTheDocument();
    expect(screen.getByText('F2')).toBeInTheDocument();
    expect(screen.getByText('F3')).toBeInTheDocument();
    expect(screen.getByText('F4')).toBeInTheDocument();
  });

  it('should handle voice commands', () => {
    renderWithProvider(
      <AlternativeInput isActive={true} onCommand={mockOnCommand} />
    );

    // Simulate voice recognition result
    const mockEvent = {
      results: [
        [{ transcript: 'start simulation' }]
      ]
    };

    // Trigger the onresult callback
    if (mockSpeechRecognition.onresult) {
      mockSpeechRecognition.onresult(mockEvent);
    }

    expect(mockOnCommand).toHaveBeenCalledWith('START_SIMULATION');
    expect(mockAnnounce).toHaveBeenCalledWith('Executing: Start the simulation');
    expect(mockPlayAudioCue).toHaveBeenCalledWith('success');
  });

  it('should handle unrecognized voice commands', () => {
    renderWithProvider(
      <AlternativeInput isActive={true} onCommand={mockOnCommand} />
    );

    // Simulate unrecognized voice command
    const mockEvent = {
      results: [
        [{ transcript: 'unknown command' }]
      ]
    };

    if (mockSpeechRecognition.onresult) {
      mockSpeechRecognition.onresult(mockEvent);
    }

    expect(mockAnnounce).toHaveBeenCalledWith(
      'Command not recognized. Say "help" for available commands.'
    );
    expect(mockPlayAudioCue).toHaveBeenCalledWith('warning');
  });

  it('should handle keyboard shortcuts', () => {
    renderWithProvider(
      <AlternativeInput isActive={true} onCommand={mockOnCommand} />
    );

    // Test voice recognition toggle
    fireEvent.keyDown(document, { 
      key: 'V', 
      ctrlKey: true, 
      shiftKey: true 
    });

    expect(mockSpeechRecognition.start).toHaveBeenCalled();

    // Test help shortcut
    fireEvent.keyDown(document, { key: 'F4' });

    expect(mockAnnounce).toHaveBeenCalledWith(
      expect.stringContaining('Available voice commands:')
    );
  });

  it('should not handle keyboard shortcuts when inactive', () => {
    renderWithProvider(
      <AlternativeInput isActive={false} onCommand={mockOnCommand} />
    );

    fireEvent.keyDown(document, { 
      key: 'V', 
      ctrlKey: true, 
      shiftKey: true 
    });

    expect(mockSpeechRecognition.start).not.toHaveBeenCalled();
  });
});