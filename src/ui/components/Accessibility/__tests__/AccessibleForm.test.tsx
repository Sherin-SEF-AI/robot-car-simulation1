import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { FormField, SelectField, CheckboxField } from '../AccessibleForm';
import { AccessibilityProvider } from '../AccessibilityProvider';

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

describe('FormField', () => {
  const mockOnChange = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render with proper labels and attributes', () => {
    renderWithProvider(
      <FormField
        id="test-field"
        label="Test Field"
        value=""
        onChange={mockOnChange}
      />
    );

    const input = screen.getByLabelText('Test Field');
    expect(input).toBeInTheDocument();
    expect(input).toHaveAttribute('id', 'test-field');
  });

  it('should show required indicator', () => {
    renderWithProvider(
      <FormField
        id="test-field"
        label="Test Field"
        value=""
        onChange={mockOnChange}
        required
      />
    );

    expect(screen.getByLabelText('required')).toBeInTheDocument();
  });

  it('should display help text', () => {
    renderWithProvider(
      <FormField
        id="test-field"
        label="Test Field"
        value=""
        onChange={mockOnChange}
        helpText="This is help text"
      />
    );

    expect(screen.getByText('This is help text')).toBeInTheDocument();
    
    const input = screen.getByLabelText('Test Field');
    expect(input).toHaveAttribute('aria-describedby', 'test-field-help');
  });

  it('should display error message', () => {
    renderWithProvider(
      <FormField
        id="test-field"
        label="Test Field"
        value=""
        onChange={mockOnChange}
        error="This field is required"
      />
    );

    const errorElement = screen.getByText('This field is required');
    expect(errorElement).toBeInTheDocument();
    expect(errorElement).toHaveAttribute('role', 'alert');
    
    const input = screen.getByLabelText('Test Field');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'test-field-error');
  });

  it('should handle value changes', () => {
    renderWithProvider(
      <FormField
        id="test-field"
        label="Test Field"
        value=""
        onChange={mockOnChange}
      />
    );

    const input = screen.getByLabelText('Test Field');
    fireEvent.change(input, { target: { value: 'new value' } });

    expect(mockOnChange).toHaveBeenCalledWith('new value');
  });

  it('should handle number inputs', () => {
    renderWithProvider(
      <FormField
        id="test-field"
        label="Test Field"
        type="number"
        value={0}
        onChange={mockOnChange}
      />
    );

    const input = screen.getByLabelText('Test Field');
    fireEvent.change(input, { target: { value: '42' } });

    expect(mockOnChange).toHaveBeenCalledWith(42);
  });

  it('should announce errors on blur', async () => {
    renderWithProvider(
      <FormField
        id="test-field"
        label="Test Field"
        value=""
        onChange={mockOnChange}
        error="This field is required"
      />
    );

    const input = screen.getByLabelText('Test Field');
    fireEvent.blur(input);

    await waitFor(() => {
      expect(mockPlayAudioCue).toHaveBeenCalledWith('error');
      expect(mockAnnounce).toHaveBeenCalledWith(
        'Error in Test Field: This field is required',
        'assertive'
      );
    });
  });
});

describe('SelectField', () => {
  const mockOnChange = jest.fn();
  const options = [
    { value: 'option1', label: 'Option 1' },
    { value: 'option2', label: 'Option 2' },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render with options', () => {
    renderWithProvider(
      <SelectField
        id="test-select"
        label="Test Select"
        value=""
        onChange={mockOnChange}
        options={options}
      />
    );

    const select = screen.getByLabelText('Test Select');
    expect(select).toBeInTheDocument();
    expect(screen.getByText('Option 1')).toBeInTheDocument();
    expect(screen.getByText('Option 2')).toBeInTheDocument();
  });

  it('should handle selection changes', async () => {
    renderWithProvider(
      <SelectField
        id="test-select"
        label="Test Select"
        value=""
        onChange={mockOnChange}
        options={options}
      />
    );

    const select = screen.getByLabelText('Test Select');
    fireEvent.change(select, { target: { value: 'option1' } });

    expect(mockOnChange).toHaveBeenCalledWith('option1');
    
    await waitFor(() => {
      expect(mockAnnounce).toHaveBeenCalledWith('Selected Option 1');
      expect(mockPlayAudioCue).toHaveBeenCalledWith('success');
    });
  });
});

describe('CheckboxField', () => {
  const mockOnChange = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render checkbox with label', () => {
    renderWithProvider(
      <CheckboxField
        id="test-checkbox"
        label="Test Checkbox"
        checked={false}
        onChange={mockOnChange}
      />
    );

    const checkbox = screen.getByLabelText('Test Checkbox');
    expect(checkbox).toBeInTheDocument();
    expect(checkbox).toHaveAttribute('type', 'checkbox');
  });

  it('should handle checkbox changes', async () => {
    renderWithProvider(
      <CheckboxField
        id="test-checkbox"
        label="Test Checkbox"
        checked={false}
        onChange={mockOnChange}
      />
    );

    const checkbox = screen.getByLabelText('Test Checkbox');
    fireEvent.click(checkbox);

    expect(mockOnChange).toHaveBeenCalledWith(true);
    
    await waitFor(() => {
      expect(mockAnnounce).toHaveBeenCalledWith('Test Checkbox checked');
      expect(mockPlayAudioCue).toHaveBeenCalledWith('success');
    });
  });

  it('should announce unchecked state', async () => {
    renderWithProvider(
      <CheckboxField
        id="test-checkbox"
        label="Test Checkbox"
        checked={true}
        onChange={mockOnChange}
      />
    );

    const checkbox = screen.getByLabelText('Test Checkbox');
    fireEvent.click(checkbox);

    expect(mockOnChange).toHaveBeenCalledWith(false);
    
    await waitFor(() => {
      expect(mockAnnounce).toHaveBeenCalledWith('Test Checkbox unchecked');
      expect(mockPlayAudioCue).toHaveBeenCalledWith('info');
    });
  });
});