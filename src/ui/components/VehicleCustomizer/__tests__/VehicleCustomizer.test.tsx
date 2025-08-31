import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Vector3 } from 'three';
import { VehicleCustomizer } from '../VehicleCustomizer';
import { VehicleCustomizationConfig } from '../types';

// Mock the CSS import
jest.mock('../VehicleCustomizer.css', () => ({}));

// Mock window.confirm
const mockConfirm = jest.fn();
Object.defineProperty(window, 'confirm', {
  value: mockConfirm,
  writable: true
});

describe('VehicleCustomizer', () => {
  const mockOnConfigChange = jest.fn();
  const mockOnPreview = jest.fn();
  const mockOnSave = jest.fn();
  const mockOnLoad = jest.fn();

  const defaultConfig: VehicleCustomizationConfig = {
    appearance: {
      color: '#FF0000',
      scale: new Vector3(1, 1, 1),
      bodyType: 'sedan'
    },
    performance: {
      maxSpeed: 120,
      acceleration: 2.5,
      brakeForce: 4000,
      steeringAngle: 30,
      mass: 1200
    },
    sensors: []
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockConfirm.mockReturnValue(true);
  });

  it('renders with default configuration', () => {
    render(
      <VehicleCustomizer
        onConfigChange={mockOnConfigChange}
        onPreview={mockOnPreview}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
      />
    );

    expect(screen.getByText('Vehicle Customizer')).toBeInTheDocument();
    expect(screen.getByText('🎨 Appearance')).toBeInTheDocument();
    expect(screen.getByText('⚡ Performance')).toBeInTheDocument();
    expect(screen.getByText('📡 Sensors')).toBeInTheDocument();
    expect(screen.getByText('💾 Presets')).toBeInTheDocument();
  });

  it('switches between tabs correctly', () => {
    render(
      <VehicleCustomizer
        onConfigChange={mockOnConfigChange}
        onPreview={mockOnPreview}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
      />
    );

    // Default tab should be appearance
    expect(screen.getByText('Body Type')).toBeInTheDocument();

    // Switch to performance tab
    fireEvent.click(screen.getByText('⚡ Performance'));
    expect(screen.getByText('Max Speed')).toBeInTheDocument();

    // Switch to sensors tab
    fireEvent.click(screen.getByText('📡 Sensors'));
    expect(screen.getByText('Available Sensors')).toBeInTheDocument();

    // Switch to presets tab
    fireEvent.click(screen.getByText('💾 Presets'));
    expect(screen.getByText('Saved Presets')).toBeInTheDocument();
  });

  it('calls onConfigChange when appearance is modified', async () => {
    render(
      <VehicleCustomizer
        onConfigChange={mockOnConfigChange}
        onPreview={mockOnPreview}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
      />
    );

    // Change body type
    fireEvent.click(screen.getByText('SUV'));

    await waitFor(() => {
      expect(mockOnConfigChange).toHaveBeenCalledWith(
        expect.objectContaining({
          appearance: expect.objectContaining({
            bodyType: 'suv'
          })
        })
      );
    });
  });

  it('toggles preview mode correctly', () => {
    render(
      <VehicleCustomizer
        onConfigChange={mockOnConfigChange}
        onPreview={mockOnPreview}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
      />
    );

    const previewButton = screen.getByText('👁️ Preview Off');
    fireEvent.click(previewButton);

    expect(mockOnPreview).toHaveBeenCalled();
    expect(screen.getByText('👁️ Preview On')).toBeInTheDocument();
  });

  it('shows unsaved changes indicator', async () => {
    render(
      <VehicleCustomizer
        onConfigChange={mockOnConfigChange}
        onPreview={mockOnPreview}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
      />
    );

    // Make a change
    fireEvent.click(screen.getByText('SUV'));

    await waitFor(() => {
      expect(screen.getByText('● Unsaved changes')).toBeInTheDocument();
    });
  });

  it('handles scale adjustments correctly', async () => {
    render(
      <VehicleCustomizer
        onConfigChange={mockOnConfigChange}
        onPreview={mockOnPreview}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
      />
    );

    const lengthSlider = screen.getByDisplayValue('1');
    fireEvent.change(lengthSlider, { target: { value: '1.2' } });

    await waitFor(() => {
      expect(mockOnConfigChange).toHaveBeenCalledWith(
        expect.objectContaining({
          appearance: expect.objectContaining({
            scale: expect.objectContaining({
              z: 1.2
            })
          })
        })
      );
    });
  });

  it('initializes with provided initial config', () => {
    const initialConfig = {
      id: 'test-vehicle',
      name: 'Test Vehicle',
      physics: {
        maxSpeed: 150,
        acceleration: 3.0,
        brakeForce: 5000,
        steeringAngle: 35,
        mass: 1500
      },
      tires: {},
      suspension: {},
      constraints: {},
      sensors: {
        sensors: [],
        fusionEnabled: false,
        fusionUpdateRate: 10
      }
    };

    render(
      <VehicleCustomizer
        initialConfig={initialConfig}
        onConfigChange={mockOnConfigChange}
        onPreview={mockOnPreview}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
      />
    );

    // Switch to performance tab to check values
    fireEvent.click(screen.getByText('⚡ Performance'));
    
    // The component should initialize with the provided config values
    expect(mockOnConfigChange).toHaveBeenCalledWith(
      expect.objectContaining({
        performance: expect.objectContaining({
          maxSpeed: 150,
          acceleration: 3.0,
          mass: 1500
        })
      })
    );
  });

  it('handles preset loading', () => {
    const presets = [
      {
        id: 'preset-1',
        name: 'Sports Car',
        description: 'High performance configuration',
        config: {
          ...defaultConfig,
          appearance: { ...defaultConfig.appearance, bodyType: 'sports' as const }
        }
      }
    ];

    render(
      <VehicleCustomizer
        onConfigChange={mockOnConfigChange}
        onPreview={mockOnPreview}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        presets={presets}
      />
    );

    // Switch to presets tab
    fireEvent.click(screen.getByText('💾 Presets'));
    
    // Click on the preset
    fireEvent.click(screen.getByText('Sports Car'));

    expect(mockOnLoad).toHaveBeenCalledWith('preset-1');
  });

  it('applies custom CSS class', () => {
    const { container } = render(
      <VehicleCustomizer
        onConfigChange={mockOnConfigChange}
        onPreview={mockOnPreview}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        className="custom-class"
      />
    );

    expect(container.firstChild).toHaveClass('vehicle-customizer', 'custom-class');
  });

  it('handles performance parameter changes', async () => {
    render(
      <VehicleCustomizer
        onConfigChange={mockOnConfigChange}
        onPreview={mockOnPreview}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
      />
    );

    // Switch to performance tab
    fireEvent.click(screen.getByText('⚡ Performance'));

    // Find and adjust a performance slider
    const maxSpeedSlider = screen.getByDisplayValue('120');
    fireEvent.change(maxSpeedSlider, { target: { value: '180' } });

    await waitFor(() => {
      expect(mockOnConfigChange).toHaveBeenCalledWith(
        expect.objectContaining({
          performance: expect.objectContaining({
            maxSpeed: 180
          })
        })
      );
    });
  });

  it('shows preview panel when preview mode is active', () => {
    render(
      <VehicleCustomizer
        onConfigChange={mockOnConfigChange}
        onPreview={mockOnPreview}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
      />
    );

    // Toggle preview mode
    fireEvent.click(screen.getByText('👁️ Preview Off'));

    // Preview panel should be visible
    expect(screen.getByText('Real-time Preview')).toBeInTheDocument();
    expect(screen.getByText('Configuration Summary')).toBeInTheDocument();
  });

  it('closes preview panel correctly', () => {
    render(
      <VehicleCustomizer
        onConfigChange={mockOnConfigChange}
        onPreview={mockOnPreview}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
      />
    );

    // Toggle preview mode
    fireEvent.click(screen.getByText('👁️ Preview Off'));
    
    // Close preview panel
    fireEvent.click(screen.getByText('×'));

    // Preview panel should be hidden
    expect(screen.queryByText('Real-time Preview')).not.toBeInTheDocument();
  });
});