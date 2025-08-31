import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AccessibilitySettings } from '../AccessibilitySettings';
import { AccessibilityProvider } from '../AccessibilityProvider';

// Mock the useAccessibility hook
const mockUpdateSetting = jest.fn();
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
      audioFeedback: false,
      voiceFeedback: false,
    },
    focusedElement: null,
    announcements: [],
    updateSetting: mockUpdateSetting,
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

describe('AccessibilitySettings', () => {
  const mockOnClose = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should not render when closed', () => {
    renderWithProvider(
      <AccessibilitySettings isOpen={false} onClose={mockOnClose} />
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('should render when open', () => {
    renderWithProvider(
      <AccessibilitySettings isOpen={true} onClose={mockOnClose} />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Accessibility Settings')).toBeInTheDocument();
  });

  it('should have proper ARIA attributes', () => {
    renderWithProvider(
      <AccessibilitySettings isOpen={true} onClose={mockOnClose} />
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAttribute('aria-labelledby', 'accessibility-settings-title');
  });

  it('should close when close button is clicked', () => {
    renderWithProvider(
      <AccessibilitySettings isOpen={true} onClose={mockOnClose} />
    );

    const closeButton = screen.getByLabelText('Close accessibility settings');
    fireEvent.click(closeButton);

    expect(mockOnClose).toHaveBeenCalled();
  });

  it('should toggle high contrast mode', async () => {
    renderWithProvider(
      <AccessibilitySettings isOpen={true} onClose={mockOnClose} />
    );

    const highContrastCheckbox = screen.getByLabelText('High Contrast Mode');
    fireEvent.click(highContrastCheckbox);

    await waitFor(() => {
      expect(mockUpdateSetting).toHaveBeenCalledWith('highContrast', true);
      expect(mockPlayAudioCue).toHaveBeenCalledWith('success');
      expect(mockAnnounce).toHaveBeenCalledWith('high contrast enabled');
    });
  });

  it('should change font size', async () => {
    renderWithProvider(
      <AccessibilitySettings isOpen={true} onClose={mockOnClose} />
    );

    const largeRadio = screen.getByLabelText('Large');
    fireEvent.click(largeRadio);

    await waitFor(() => {
      expect(mockUpdateSetting).toHaveBeenCalledWith('fontSize', 'large');
      expect(mockPlayAudioCue).toHaveBeenCalledWith('success');
      expect(mockAnnounce).toHaveBeenCalledWith('Font size changed to large');
    });
  });

  it('should toggle audio feedback', async () => {
    renderWithProvider(
      <AccessibilitySettings isOpen={true} onClose={mockOnClose} />
    );

    const audioFeedbackCheckbox = screen.getByLabelText('Audio Feedback');
    fireEvent.click(audioFeedbackCheckbox);

    await waitFor(() => {
      expect(mockUpdateSetting).toHaveBeenCalledWith('audioFeedback', true);
      expect(mockPlayAudioCue).toHaveBeenCalledWith('success');
      expect(mockAnnounce).toHaveBeenCalledWith('audio feedback enabled');
    });
  });

  it('should toggle voice feedback', async () => {
    renderWithProvider(
      <AccessibilitySettings isOpen={true} onClose={mockOnClose} />
    );

    const voiceFeedbackCheckbox = screen.getByLabelText('Voice Feedback');
    fireEvent.click(voiceFeedbackCheckbox);

    await waitFor(() => {
      expect(mockUpdateSetting).toHaveBeenCalledWith('voiceFeedback', true);
      expect(mockPlayAudioCue).toHaveBeenCalledWith('success');
      expect(mockAnnounce).toHaveBeenCalledWith('voice feedback enabled');
    });
  });

  it('should have proper descriptions for settings', () => {
    renderWithProvider(
      <AccessibilitySettings isOpen={true} onClose={mockOnClose} />
    );

    expect(screen.getByText('Increases contrast for better visibility')).toBeInTheDocument();
    expect(screen.getByText('Minimizes animations and transitions')).toBeInTheDocument();
    expect(screen.getByText('Plays sounds for important events')).toBeInTheDocument();
    expect(screen.getByText('Announces important information using text-to-speech')).toBeInTheDocument();
  });

  it('should have all font size options', () => {
    renderWithProvider(
      <AccessibilitySettings isOpen={true} onClose={mockOnClose} />
    );

    expect(screen.getByLabelText('Small')).toBeInTheDocument();
    expect(screen.getByLabelText('Medium')).toBeInTheDocument();
    expect(screen.getByLabelText('Large')).toBeInTheDocument();
    expect(screen.getByLabelText('Extra large')).toBeInTheDocument();
  });

  it('should close when save button is clicked', () => {
    renderWithProvider(
      <AccessibilitySettings isOpen={true} onClose={mockOnClose} />
    );

    const saveButton = screen.getByText('Save Settings');
    fireEvent.click(saveButton);

    expect(mockOnClose).toHaveBeenCalled();
  });
});