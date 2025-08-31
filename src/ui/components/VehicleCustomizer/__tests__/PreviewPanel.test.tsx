import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Vector3 } from 'three';
import { PreviewPanel } from '../PreviewPanel';
import { VehicleCustomizationConfig } from '../types';

describe('PreviewPanel', () => {
  const mockOnClose = jest.fn();

  const sampleConfig: VehicleCustomizationConfig = {
    appearance: {
      color: '#FF0000',
      scale: new Vector3(1.2, 1.1, 1.3),
      bodyType: 'sports'
    },
    performance: {
      maxSpeed: 180,
      acceleration: 3.5,
      brakeForce: 5000,
      steeringAngle: 35,
      mass: 1100
    },
    sensors: [
      {
        id: 'ultrasonic_1',
        type: 'ultrasonic',
        enabled: true,
        updateRate: 20,
        position: new Vector3(0, 0.5, 2),
        rotation: (window as any).THREE?.Quaternion ? new (window as any).THREE.Quaternion(0, 0, 0, 1) : { x: 0, y: 0, z: 0, w: 1 }
      },
      {
        id: 'camera_1',
        type: 'camera',
        enabled: false,
        updateRate: 30,
        position: new Vector3(0, 1.2, 1.8),
        rotation: (window as any).THREE?.Quaternion ? new (window as any).THREE.Quaternion(0, 0, 0, 1) : { x: 0, y: 0, z: 0, w: 1 }
      }
    ]
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders preview panel with header', () => {
    render(
      <PreviewPanel
        config={sampleConfig}
        onClose={mockOnClose}
      />
    );

    expect(screen.getByText('Real-time Preview')).toBeInTheDocument();
    expect(screen.getByText('×')).toBeInTheDocument();
  });

  it('handles close button click', () => {
    render(
      <PreviewPanel
        config={sampleConfig}
        onClose={mockOnClose}
      />
    );

    fireEvent.click(screen.getByText('×'));
    expect(mockOnClose).toHaveBeenCalled();
  });

  it('displays vehicle preview with correct styling', () => {
    render(
      <PreviewPanel
        config={sampleConfig}
        onClose={mockOnClose}
      />
    );

    const vehiclePreview = screen.getByText('SPORTS');
    expect(vehiclePreview.parentElement).toHaveStyle({
      backgroundColor: '#FF0000'
    });
  });

  it('shows sensor indicators on vehicle preview', () => {
    render(
      <PreviewPanel
        config={sampleConfig}
        onClose={mockOnClose}
      />
    );

    // Should show sensor indicators
    const sensorIndicators = screen.getAllByText('📡');
    expect(sensorIndicators.length).toBe(2); // Both sensors should be shown
  });

  it('applies correct opacity for disabled sensors', () => {
    render(
      <PreviewPanel
        config={sampleConfig}
        onClose={mockOnClose}
      />
    );

    const sensorIndicators = screen.getAllByText('📡');
    
    // First sensor (enabled) should have opacity 1
    expect(sensorIndicators[0]).toHaveStyle({ opacity: '1' });
    
    // Second sensor (disabled) should have opacity 0.3
    expect(sensorIndicators[1]).toHaveStyle({ opacity: '0.3' });
  });

  it('displays configuration summary', () => {
    render(
      <PreviewPanel
        config={sampleConfig}
        onClose={mockOnClose}
      />
    );

    expect(screen.getByText('Configuration Summary')).toBeInTheDocument();
    expect(screen.getByText('Appearance')).toBeInTheDocument();
    expect(screen.getByText('Performance')).toBeInTheDocument();
    expect(screen.getByText('Sensors')).toBeInTheDocument();
  });

  it('shows appearance details correctly', () => {
    render(
      <PreviewPanel
        config={sampleConfig}
        onClose={mockOnClose}
      />
    );

    expect(screen.getByText('Body Type:')).toBeInTheDocument();
    expect(screen.getByText('sports')).toBeInTheDocument();
    expect(screen.getByText('Color:')).toBeInTheDocument();
    expect(screen.getByText('#FF0000')).toBeInTheDocument();
    expect(screen.getByText('Scale:')).toBeInTheDocument();
    expect(screen.getByText('1.2 × 1.1 × 1.3')).toBeInTheDocument();
  });

  it('shows performance details correctly', () => {
    render(
      <PreviewPanel
        config={sampleConfig}
        onClose={mockOnClose}
      />
    );

    expect(screen.getByText('Max Speed:')).toBeInTheDocument();
    expect(screen.getByText('180 km/h')).toBeInTheDocument();
    expect(screen.getByText('Acceleration:')).toBeInTheDocument();
    expect(screen.getByText('3.5 m/s²')).toBeInTheDocument();
    expect(screen.getByText('Mass:')).toBeInTheDocument();
    expect(screen.getByText('1100 kg')).toBeInTheDocument();
  });

  it('shows sensor summary correctly', () => {
    render(
      <PreviewPanel
        config={sampleConfig}
        onClose={mockOnClose}
      />
    );

    expect(screen.getByText('Total:')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('Active:')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('shows sensor breakdown by type', () => {
    render(
      <PreviewPanel
        config={sampleConfig}
        onClose={mockOnClose}
      />
    );

    expect(screen.getByText('ultrasonic:')).toBeInTheDocument();
    expect(screen.getByText('camera:')).toBeInTheDocument();
  });

  it('displays preview controls', () => {
    render(
      <PreviewPanel
        config={sampleConfig}
        onClose={mockOnClose}
      />
    );

    expect(screen.getByText('🔄 Rotate View')).toBeInTheDocument();
    expect(screen.getByText('🔍 Zoom In')).toBeInTheDocument();
    expect(screen.getByText('🔍 Zoom Out')).toBeInTheDocument();
    expect(screen.getByText('📷 Screenshot')).toBeInTheDocument();
  });

  it('handles empty sensor list', () => {
    const configWithoutSensors: VehicleCustomizationConfig = {
      ...sampleConfig,
      sensors: []
    };

    render(
      <PreviewPanel
        config={configWithoutSensors}
        onClose={mockOnClose}
      />
    );

    expect(screen.getByText('0')).toBeInTheDocument(); // Total sensors
    // Should not show sensor breakdown section
    expect(screen.queryByText('ultrasonic:')).not.toBeInTheDocument();
  });

  it('positions sensors correctly based on their coordinates', () => {
    render(
      <PreviewPanel
        config={sampleConfig}
        onClose={mockOnClose}
      />
    );

    const sensorIndicators = screen.getAllByText('📡');
    
    // First sensor at (0, 0.5, 2) should be positioned at center-front
    expect(sensorIndicators[0]).toHaveStyle({
      left: '50%', // x=0 maps to 50%
      top: '83.33333333333334%' // z=2 maps to ~83%
    });

    // Second sensor at (0, 1.2, 1.8) should be positioned slightly forward
    expect(sensorIndicators[1]).toHaveStyle({
      left: '50%', // x=0 maps to 50%
      top: '80%' // z=1.8 maps to 80%
    });
  });

  it('shows color swatch with correct background', () => {
    render(
      <PreviewPanel
        config={sampleConfig}
        onClose={mockOnClose}
      />
    );

    const colorSwatch = screen.getByText('#FF0000');
    expect(colorSwatch).toHaveStyle({
      backgroundColor: '#FF0000'
    });
  });

  it('handles different body types correctly', () => {
    const sedanConfig: VehicleCustomizationConfig = {
      ...sampleConfig,
      appearance: { ...sampleConfig.appearance, bodyType: 'sedan' }
    };

    render(
      <PreviewPanel
        config={sedanConfig}
        onClose={mockOnClose}
      />
    );

    expect(screen.getByText('SEDAN')).toBeInTheDocument();
    expect(screen.getByText('sedan')).toBeInTheDocument();
  });

  it('applies vehicle scale transformation', () => {
    render(
      <PreviewPanel
        config={sampleConfig}
        onClose={mockOnClose}
      />
    );

    const vehiclePreview = screen.getByText('SPORTS').parentElement;
    expect(vehiclePreview).toHaveStyle({
      transform: 'scale(1.2, 1.1)'
    });
  });

  it('shows sensor tooltips', () => {
    render(
      <PreviewPanel
        config={sampleConfig}
        onClose={mockOnClose}
      />
    );

    const sensorIndicators = screen.getAllByText('📡');
    expect(sensorIndicators[0]).toHaveAttribute('title', 'ultrasonic sensor');
    expect(sensorIndicators[1]).toHaveAttribute('title', 'camera sensor');
  });
});