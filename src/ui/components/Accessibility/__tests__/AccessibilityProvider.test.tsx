import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { AccessibilityProvider, useAccessibilityContext } from '../AccessibilityProvider';

// Mock the useAccessibility hook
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
    updateSetting: jest.fn(),
    setFocusedElement: jest.fn(),
    announce: jest.fn(),
    playAudioCue: jest.fn(),
  }),
}));

const TestComponent = () => {
  const { settings, updateSetting } = useAccessibilityContext();
  
  return (
    <div>
      <span data-testid="high-contrast">{settings.highContrast.toString()}</span>
      <span data-testid="font-size">{settings.fontSize}</span>
      <button onClick={() => updateSetting('highContrast', true)}>
        Toggle High Contrast
      </button>
    </div>
  );
};

describe('AccessibilityProvider', () => {
  it('should provide accessibility context to children', () => {
    render(
      <AccessibilityProvider>
        <TestComponent />
      </AccessibilityProvider>
    );

    expect(screen.getByTestId('high-contrast')).toHaveTextContent('false');
    expect(screen.getByTestId('font-size')).toHaveTextContent('medium');
  });

  it('should render live regions for screen reader announcements', () => {
    render(
      <AccessibilityProvider>
        <div>Test content</div>
      </AccessibilityProvider>
    );

    expect(screen.getByRole('status', { hidden: true })).toBeInTheDocument();
    expect(screen.getByRole('alert', { hidden: true })).toBeInTheDocument();
  });

  it('should apply CSS classes based on settings', () => {
    const { rerender } = render(
      <AccessibilityProvider>
        <TestComponent />
      </AccessibilityProvider>
    );

    // Initially should not have high-contrast class
    expect(document.documentElement).not.toHaveClass('high-contrast');

    // Mock updated settings
    jest.doMock('../../hooks/useAccessibility', () => ({
      useAccessibility: () => ({
        settings: {
          highContrast: true,
          fontSize: 'large',
          reducedMotion: true,
          screenReaderEnabled: false,
          keyboardNavigation: true,
          audioFeedback: false,
          voiceFeedback: false,
        },
        focusedElement: null,
        announcements: [],
        updateSetting: jest.fn(),
        setFocusedElement: jest.fn(),
        announce: jest.fn(),
        playAudioCue: jest.fn(),
      }),
    }));

    rerender(
      <AccessibilityProvider>
        <TestComponent />
      </AccessibilityProvider>
    );

    // Should apply classes based on settings
    expect(document.documentElement).toHaveClass('high-contrast');
    expect(document.documentElement).toHaveAttribute('data-font-size', 'large');
    expect(document.documentElement).toHaveClass('reduced-motion');
  });

  it('should handle keyboard events', () => {
    const mockUpdateSetting = jest.fn();
    
    jest.doMock('../../hooks/useAccessibility', () => ({
      useAccessibility: () => ({
        settings: {
          highContrast: false,
          fontSize: 'medium',
          reducedMotion: false,
          screenReaderEnabled: false,
          keyboardNavigation: false,
          audioFeedback: false,
          voiceFeedback: false,
        },
        focusedElement: null,
        announcements: [],
        updateSetting: mockUpdateSetting,
        setFocusedElement: jest.fn(),
        announce: jest.fn(),
        playAudioCue: jest.fn(),
      }),
    }));

    render(
      <AccessibilityProvider>
        <TestComponent />
      </AccessibilityProvider>
    );

    // Simulate Tab key press
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(mockUpdateSetting).toHaveBeenCalledWith('keyboardNavigation', true);

    // Simulate mouse down
    fireEvent.mouseDown(document);
    expect(mockUpdateSetting).toHaveBeenCalledWith('keyboardNavigation', false);
  });

  it('should throw error when used outside provider', () => {
    const TestComponentWithoutProvider = () => {
      useAccessibilityContext();
      return <div>Test</div>;
    };

    // Suppress console.error for this test
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

    expect(() => {
      render(<TestComponentWithoutProvider />);
    }).toThrow('useAccessibilityContext must be used within AccessibilityProvider');

    consoleSpy.mockRestore();
  });
});