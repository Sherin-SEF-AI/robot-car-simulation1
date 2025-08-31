import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ColorPicker } from '../ColorPicker';

describe('ColorPicker', () => {
  const mockOnColorChange = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders with preset colors', () => {
    render(
      <ColorPicker
        selectedColor="#FF0000"
        onColorChange={mockOnColorChange}
      />
    );

    // Should show preset color options
    expect(screen.getByTitle('Racing Red')).toBeInTheDocument();
    expect(screen.getByTitle('Electric Blue')).toBeInTheDocument();
    expect(screen.getByTitle('Forest Green')).toBeInTheDocument();
  });

  it('shows selected color correctly', () => {
    render(
      <ColorPicker
        selectedColor="#FF0000"
        onColorChange={mockOnColorChange}
      />
    );

    const selectedColor = screen.getByTitle('Racing Red');
    expect(selectedColor).toHaveClass('selected');
    expect(screen.getByText('✓')).toBeInTheDocument();
  });

  it('calls onColorChange when preset color is clicked', () => {
    render(
      <ColorPicker
        selectedColor="#FF0000"
        onColorChange={mockOnColorChange}
      />
    );

    fireEvent.click(screen.getByTitle('Electric Blue'));
    expect(mockOnColorChange).toHaveBeenCalledWith('#0066FF');
  });

  it('shows custom color picker when toggle is clicked', () => {
    render(
      <ColorPicker
        selectedColor="#FF0000"
        onColorChange={mockOnColorChange}
      />
    );

    fireEvent.click(screen.getByText('🎨 Custom Color'));
    
    expect(screen.getByDisplayValue('#FF0000')).toBeInTheDocument();
  });

  it('handles custom color input changes', () => {
    render(
      <ColorPicker
        selectedColor="#FF0000"
        onColorChange={mockOnColorChange}
      />
    );

    // Open custom color picker
    fireEvent.click(screen.getByText('🎨 Custom Color'));
    
    // Change color via text input
    const textInput = screen.getByPlaceholderText('#FF0000');
    fireEvent.change(textInput, { target: { value: '#00FF00' } });
    
    expect(mockOnColorChange).toHaveBeenCalledWith('#00FF00');
  });

  it('handles color picker input changes', () => {
    render(
      <ColorPicker
        selectedColor="#FF0000"
        onColorChange={mockOnColorChange}
      />
    );

    // Open custom color picker
    fireEvent.click(screen.getByText('🎨 Custom Color'));
    
    // Change color via color input
    const colorInput = screen.getByDisplayValue('#FF0000');
    fireEvent.change(colorInput, { target: { value: '#00FF00' } });
    
    expect(mockOnColorChange).toHaveBeenCalledWith('#00FF00');
  });

  it('displays current color preview', () => {
    render(
      <ColorPicker
        selectedColor="#FF0000"
        onColorChange={mockOnColorChange}
      />
    );

    expect(screen.getByText('Current Color:')).toBeInTheDocument();
    expect(screen.getByText('#FF0000')).toBeInTheDocument();
    
    const previewSwatch = screen.getByText('#FF0000').parentElement;
    expect(previewSwatch).toHaveStyle('background-color: #FF0000');
  });

  it('toggles custom color picker visibility', () => {
    render(
      <ColorPicker
        selectedColor="#FF0000"
        onColorChange={mockOnColorChange}
      />
    );

    const toggleButton = screen.getByText('🎨 Custom Color');
    
    // Initially hidden
    expect(screen.queryByPlaceholderText('#FF0000')).not.toBeInTheDocument();
    
    // Show custom picker
    fireEvent.click(toggleButton);
    expect(screen.getByPlaceholderText('#FF0000')).toBeInTheDocument();
    expect(toggleButton).toHaveClass('active');
    
    // Hide custom picker
    fireEvent.click(toggleButton);
    expect(screen.queryByPlaceholderText('#FF0000')).not.toBeInTheDocument();
    expect(toggleButton).not.toHaveClass('active');
  });

  it('updates custom color state when preset is selected', () => {
    render(
      <ColorPicker
        selectedColor="#FF0000"
        onColorChange={mockOnColorChange}
      />
    );

    // Open custom color picker
    fireEvent.click(screen.getByText('🎨 Custom Color'));
    
    // Select a preset color
    fireEvent.click(screen.getByTitle('Electric Blue'));
    
    // Custom color input should update
    expect(screen.getByDisplayValue('#0066FF')).toBeInTheDocument();
  });

  it('handles invalid color input gracefully', () => {
    render(
      <ColorPicker
        selectedColor="#FF0000"
        onColorChange={mockOnColorChange}
      />
    );

    // Open custom color picker
    fireEvent.click(screen.getByText('🎨 Custom Color'));
    
    // Enter invalid color
    const textInput = screen.getByPlaceholderText('#FF0000');
    fireEvent.change(textInput, { target: { value: 'invalid-color' } });
    
    // Should still call onColorChange (validation is handled by parent)
    expect(mockOnColorChange).toHaveBeenCalledWith('invalid-color');
  });
});