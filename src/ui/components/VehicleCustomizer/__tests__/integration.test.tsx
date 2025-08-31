import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Vector3 } from 'three';
import { VehicleCustomizer } from '../VehicleCustomizer';
import { VehicleCustomizationConfig, CustomizationPreset } from '../types';

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn()
};
Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage
});

// Mock window.confirm
const mockConfirm = jest.fn();
Object.defineProperty(window, 'confirm', {
  value: mockConfirm,
  writable: true
});

// Mock CSS import
jest.mock('../VehicleCustomizer.css', () => ({}));

describe('VehicleCustomizer Integration Tests', () => {
  const mockOnConfigChange = jest.fn();
  const mockOnPreview = jest.fn();
  const mockOnSave = jest.fn();
  const mockOnLoad = jest.fn();

  const samplePresets: CustomizationPreset[] = [
    {
      id: 'sports-preset',
      name: 'Sports Configuration',
      description: 'High performance sports car setup',
      config: {
        appearance: {
          color: '#FF0000',
          scale: new Vector3(1, 1, 1),
          bodyType: 'sports'
        },
        performance: {
          maxSpeed: 250,
          acceleration: 4.5,
          brakeForce: 6000,
          steeringAngle: 40,
          mass: 1000
        },
        sensors: []
      }
    }
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    mockLocalStorage.getItem.mockReturnValue(null);
    mockConfirm.mockReturnValue(true);
  });

  it('integrates all customization panels correctly', async () => {
    render(
      <VehicleCustomizer
        onConfigChange={mockOnConfigChange}
        onPreview={mockOnPreview}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        presets={samplePresets}
      />
    );

    // Test appearance customization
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

    // Switch to performance tab and test
    fireEvent.click(screen.getByText('⚡ Performance'));
    const maxSpeedSlider = screen.getByDisplayValue('120');
    fireEvent.change(maxSpeedSlider, { target: { value: '200' } });

    await waitFor(() => {
      expect(mockOnConfigChange).toHaveBeenCalledWith(
        expect.objectContaining({
          performance: expect.objectContaining({
            maxSpeed: 200
          })
        })
      );
    });

    // Switch to sensors tab and test
    fireEvent.click(screen.getByText('📡 Sensors'));
    expect(screen.getByText('Available Sensors')).toBeInTheDocument();
    expect(screen.getByText('Vehicle Layout')).toBeInTheDocument();

    // Switch to presets tab and test
    fireEvent.click(screen.getByText('💾 Presets'));
    expect(screen.getByText('Sports Configuration')).toBeInTheDocument();
  });

  it('maintains state consistency across tab switches', async () => {
    render(
      <VehicleCustomizer
        onConfigChange={mockOnConfigChange}
        onPreview={mockOnPreview}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
      />
    );

    // Make changes in appearance tab
    fireEvent.click(screen.getByText('Sports Car'));
    const colorOption = screen.getByTitle('Electric Blue');
    fireEvent.click(colorOption);

    // Switch to performance tab and make changes
    fireEvent.click(screen.getByText('⚡ Performance'));
    const accelerationSlider = screen.getByDisplayValue('2.5');
    fireEvent.change(accelerationSlider, { target: { value: '3.5' } });

    // Switch back to appearance tab
    fireEvent.click(screen.getByText('🎨 Appearance'));

    // Verify appearance changes are preserved
    expect(screen.getByTitle('Electric Blue')).toHaveClass('selected');
    const sportsOption = screen.getByText('Sports Car').parentElement;
    expect(sportsOption).toHaveClass('selected');

    // Switch back to performance tab
    fireEvent.click(screen.getByText('⚡ Performance'));

    // Verify performance changes are preserved
    expect(screen.getByDisplayValue('3.5')).toBeInTheDocument();
  });

  it('handles preview mode integration', async () => {
    render(
      <VehicleCustomizer
        onConfigChange={mockOnConfigChange}
        onPreview={mockOnPreview}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
      />
    );

    // Make some customizations
    fireEvent.click(screen.getByText('SUV'));
    const colorOption = screen.getByTitle('Forest Green');
    fireEvent.click(colorOption);

    // Enable preview mode
    fireEvent.click(screen.getByText('👁️ Preview Off'));

    // Verify preview panel shows current configuration
    expect(screen.getByText('Real-time Preview')).toBeInTheDocument();
    const suvElements = screen.getAllByText('SUV');
    expect(suvElements.length).toBeGreaterThan(0);
    expect(screen.getByText('#228B22')).toBeInTheDocument();

    // Make additional changes while preview is active
    fireEvent.click(screen.getByText('⚡ Performance'));
    const maxSpeedSlider = screen.getByDisplayValue('120');
    fireEvent.change(maxSpeedSlider, { target: { value: '180' } });

    // Verify preview updates
    await waitFor(() => {
      expect(screen.getByText('180 km/h')).toBeInTheDocument();
    });
  });

  it('handles sensor drag and drop with real-time updates', async () => {
    render(
      <VehicleCustomizer
        onConfigChange={mockOnConfigChange}
        onPreview={mockOnPreview}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
      />
    );

    // Switch to sensors tab
    fireEvent.click(screen.getByText('📡 Sensors'));

    // Add sensor using quick placement
    const frontButton = screen.getAllByText('front')[0];
    fireEvent.click(frontButton);

    // Verify sensor was added
    await waitFor(() => {
      expect(mockOnConfigChange).toHaveBeenCalledWith(
        expect.objectContaining({
          sensors: expect.arrayContaining([
            expect.objectContaining({
              type: 'ultrasonic'
            })
          ])
        })
      );
    });

    // Enable preview to see sensor
    fireEvent.click(screen.getByText('👁️ Preview Off'));
    
    // Verify sensor appears in preview (there might be multiple, so use getAllByTitle)
    const sensorElements = screen.getAllByTitle('ultrasonic sensor');
    expect(sensorElements.length).toBeGreaterThan(0);
  });

  it('handles preset loading and configuration updates', async () => {
    render(
      <VehicleCustomizer
        onConfigChange={mockOnConfigChange}
        onPreview={mockOnPreview}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        presets={samplePresets}
      />
    );

    // Make a change to trigger unsaved state, then switch to presets tab
    fireEvent.click(screen.getByText('SUV'));
    fireEvent.click(screen.getByText('💾 Presets'));

    // Load a preset (this should trigger confirmation dialog)
    fireEvent.click(screen.getByText('Sports Configuration'));

    expect(mockOnLoad).toHaveBeenCalledWith('sports-preset');

    // Verify configuration updates are reflected in other tabs
    fireEvent.click(screen.getByText('🎨 Appearance'));
    const sportsOption = screen.getByText('Sports Car').parentElement;
    expect(sportsOption).toHaveClass('selected');

    fireEvent.click(screen.getByText('⚡ Performance'));
    expect(screen.getByText('250 km/h')).toBeInTheDocument();
    expect(screen.getByText('4.5 m/s²')).toBeInTheDocument();
  });

  it('handles save workflow with validation', async () => {
    render(
      <VehicleCustomizer
        onConfigChange={mockOnConfigChange}
        onPreview={mockOnPreview}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
      />
    );

    // Make some changes to trigger unsaved state
    fireEvent.click(screen.getByText('SUV'));

    // Switch to presets tab
    fireEvent.click(screen.getByText('💾 Presets'));

    // Verify unsaved changes indicator
    expect(screen.getByText('⚠️ You have unsaved changes')).toBeInTheDocument();

    // Try to save
    fireEvent.click(screen.getByText('💾 Save Current Configuration'));

    // Enter preset name
    const nameInput = screen.getByPlaceholderText('Enter preset name...');
    fireEvent.change(nameInput, { target: { value: 'My Custom Setup' } });

    // Save
    fireEvent.click(screen.getByText('Save'));

    expect(mockOnSave).toHaveBeenCalledWith(expect.any(Object), 'My Custom Setup');
  });

  it('handles complex sensor configuration workflow', async () => {
    render(
      <VehicleCustomizer
        onConfigChange={mockOnConfigChange}
        onPreview={mockOnPreview}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
      />
    );

    // Switch to sensors tab
    fireEvent.click(screen.getByText('📡 Sensors'));

    // Add multiple sensors
    const ultrasonicFrontButton = screen.getAllByText('front')[0];
    fireEvent.click(ultrasonicFrontButton);

    const cameraFrontButton = screen.getAllByText('front')[1];
    fireEvent.click(cameraFrontButton);

    const gpsRoofButton = screen.getAllByText('roof')[0];
    fireEvent.click(gpsRoofButton);

    // Verify sensors were added
    await waitFor(() => {
      expect(mockOnConfigChange).toHaveBeenCalledWith(
        expect.objectContaining({
          sensors: expect.arrayContaining([
            expect.objectContaining({ type: 'ultrasonic' }),
            expect.objectContaining({ type: 'camera' }),
            expect.objectContaining({ type: 'gps' })
          ])
        })
      );
    });

    // Select and configure a sensor
    const sensorElements = screen.getAllByTitle(/sensor/);
    fireEvent.click(sensorElements[0]);

    // Update sensor properties
    const updateRateInput = screen.getByDisplayValue('20');
    fireEvent.change(updateRateInput, { target: { value: '30' } });

    await waitFor(() => {
      expect(mockOnConfigChange).toHaveBeenCalledWith(
        expect.objectContaining({
          sensors: expect.arrayContaining([
            expect.objectContaining({
              updateRate: 30
            })
          ])
        })
      );
    });

    // Verify sensor summary updates (use getAllByText since there might be multiple "3"s)
    const threeElements = screen.getAllByText('3');
    expect(threeElements.length).toBeGreaterThan(0); // Total sensors
  });

  it('handles performance warnings and real-time calculations', async () => {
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

    // Set extreme values to trigger warnings
    const maxSpeedSlider = screen.getByDisplayValue('120');
    fireEvent.change(maxSpeedSlider, { target: { value: '280' } });

    const accelerationSlider = screen.getByDisplayValue('2.5');
    fireEvent.change(accelerationSlider, { target: { value: '4.8' } });

    const massSlider = screen.getByDisplayValue('1200');
    fireEvent.change(massSlider, { target: { value: '900' } });

    // Verify warnings appear
    await waitFor(() => {
      expect(screen.getByText('⚠️ High speed may affect vehicle stability')).toBeInTheDocument();
      expect(screen.getByText('⚠️ High acceleration may cause wheel spin')).toBeInTheDocument();
      expect(screen.getByText('⚠️ Low mass may reduce stability in turns')).toBeInTheDocument();
    });

    // Verify performance rating updates
    const ratingElement = screen.getByText('Rating').parentElement?.querySelector('.rating-value');
    expect(ratingElement).toBeInTheDocument();
  });

  it('handles error states gracefully', async () => {
    // Mock a configuration that might cause issues
    const problematicConfig = {
      appearance: {
        color: 'invalid-color',
        scale: new Vector3(0, 0, 0), // Invalid scale
        bodyType: 'unknown' as any
      },
      performance: {
        maxSpeed: -100, // Invalid value
        acceleration: 0,
        brakeForce: 0,
        steeringAngle: 0,
        mass: 0
      },
      sensors: []
    };

    render(
      <VehicleCustomizer
        initialConfig={{
          id: 'test',
          name: 'test',
          physics: problematicConfig.performance,
          tires: {},
          suspension: {},
          constraints: {}
        }}
        onConfigChange={mockOnConfigChange}
        onPreview={mockOnPreview}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
      />
    );

    // Component should still render without crashing
    expect(screen.getByText('Vehicle Customizer')).toBeInTheDocument();

    // Should handle invalid values gracefully
    fireEvent.click(screen.getByText('⚡ Performance'));
    
    // Performance panel should render even with invalid initial values
    expect(screen.getByText('Max Speed')).toBeInTheDocument();
  });
});