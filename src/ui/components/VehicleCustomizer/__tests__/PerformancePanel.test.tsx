import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { PerformancePanel } from '../PerformancePanel';
import { VehicleCustomizationConfig } from '../types';

describe('PerformancePanel', () => {
  const mockOnChange = jest.fn();

  const defaultPerformance: VehicleCustomizationConfig['performance'] = {
    maxSpeed: 120,
    acceleration: 2.5,
    brakeForce: 4000,
    steeringAngle: 30,
    mass: 1200
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders performance parameters correctly', () => {
    render(
      <PerformancePanel
        performance={defaultPerformance}
        onChange={mockOnChange}
      />
    );

    expect(screen.getByText('Max Speed')).toBeInTheDocument();
    expect(screen.getByText('Acceleration')).toBeInTheDocument();
    expect(screen.getByText('Brake Force')).toBeInTheDocument();
    expect(screen.getByText('Steering Angle')).toBeInTheDocument();
    expect(screen.getByText('Vehicle Mass')).toBeInTheDocument();
  });

  it('displays current parameter values', () => {
    render(
      <PerformancePanel
        performance={defaultPerformance}
        onChange={mockOnChange}
      />
    );

    expect(screen.getByText('120 km/h')).toBeInTheDocument();
    expect(screen.getByText('2.5 m/s²')).toBeInTheDocument();
    expect(screen.getByText('4000 N')).toBeInTheDocument();
    expect(screen.getByText('30 °')).toBeInTheDocument();
    expect(screen.getByText('1200 kg')).toBeInTheDocument();
  });

  it('calculates and displays performance rating', () => {
    render(
      <PerformancePanel
        performance={defaultPerformance}
        onChange={mockOnChange}
      />
    );

    // Should show a performance rating
    expect(screen.getByText('Rating')).toBeInTheDocument();
    
    // Should show a performance category
    const categories = ['High Performance', 'Sport', 'Balanced', 'Economy'];
    const hasCategory = categories.some(category => 
      screen.queryByText(category) !== null
    );
    expect(hasCategory).toBe(true);
  });

  it('displays calculated performance stats', () => {
    render(
      <PerformancePanel
        performance={defaultPerformance}
        onChange={mockOnChange}
      />
    );

    expect(screen.getByText('Power-to-Weight')).toBeInTheDocument();
    expect(screen.getByText('Brake Distance (100-0)')).toBeInTheDocument();
    expect(screen.getByText('Turning Radius')).toBeInTheDocument();
  });

  it('handles parameter slider changes', () => {
    render(
      <PerformancePanel
        performance={defaultPerformance}
        onChange={mockOnChange}
      />
    );

    const maxSpeedSlider = screen.getByDisplayValue('120');
    fireEvent.change(maxSpeedSlider, { target: { value: '150' } });

    expect(mockOnChange).toHaveBeenCalledWith({ maxSpeed: 150 });
  });

  it('handles preset button clicks', () => {
    render(
      <PerformancePanel
        performance={defaultPerformance}
        onChange={mockOnChange}
      />
    );

    // Click on Sport preset for max speed
    const sportButtons = screen.getAllByText('Sport');
    fireEvent.click(sportButtons[0]); // First Sport button (for max speed)

    expect(mockOnChange).toHaveBeenCalledWith({
      maxSpeed: expect.any(Number)
    });
  });

  it('handles Eco preset button clicks', () => {
    render(
      <PerformancePanel
        performance={defaultPerformance}
        onChange={mockOnChange}
      />
    );

    // Click on Eco preset for acceleration
    const ecoButtons = screen.getAllByText('Eco');
    fireEvent.click(ecoButtons[1]); // Second Eco button (for acceleration)

    expect(mockOnChange).toHaveBeenCalledWith({
      acceleration: expect.any(Number)
    });
  });

  it('handles Balanced preset button clicks', () => {
    render(
      <PerformancePanel
        performance={defaultPerformance}
        onChange={mockOnChange}
      />
    );

    // Click on Balanced preset for brake force
    const balancedButtons = screen.getAllByText('Balanced');
    fireEvent.click(balancedButtons[2]); // Third Balanced button (for brake force)

    expect(mockOnChange).toHaveBeenCalledWith({
      brakeForce: expect.any(Number)
    });
  });

  it('shows performance warnings for extreme values', () => {
    const extremePerformance: VehicleCustomizationConfig['performance'] = {
      maxSpeed: 250, // High speed
      acceleration: 4.5, // High acceleration
      brakeForce: 4000,
      steeringAngle: 42, // Sharp steering
      mass: 900 // Low mass
    };

    render(
      <PerformancePanel
        performance={extremePerformance}
        onChange={mockOnChange}
      />
    );

    expect(screen.getByText('⚠️ High speed may affect vehicle stability')).toBeInTheDocument();
    expect(screen.getByText('⚠️ High acceleration may cause wheel spin')).toBeInTheDocument();
    expect(screen.getByText('⚠️ Low mass may reduce stability in turns')).toBeInTheDocument();
    expect(screen.getByText('⚠️ Sharp steering may cause instability at speed')).toBeInTheDocument();
  });

  it('updates performance rating when parameters change', () => {
    const { rerender } = render(
      <PerformancePanel
        performance={defaultPerformance}
        onChange={mockOnChange}
      />
    );

    const initialRating = screen.getByText(/\d+/).textContent;

    // Update with high performance values
    const highPerformance: VehicleCustomizationConfig['performance'] = {
      maxSpeed: 280,
      acceleration: 4.8,
      brakeForce: 7500,
      steeringAngle: 40,
      mass: 1000
    };

    rerender(
      <PerformancePanel
        performance={highPerformance}
        onChange={mockOnChange}
      />
    );

    const newRating = screen.getByText(/\d+/).textContent;
    expect(newRating).not.toBe(initialRating);
  });

  it('displays parameter descriptions', () => {
    render(
      <PerformancePanel
        performance={defaultPerformance}
        onChange={mockOnChange}
      />
    );

    expect(screen.getByText('Maximum achievable speed of the vehicle')).toBeInTheDocument();
    expect(screen.getByText('Rate of speed increase when accelerating')).toBeInTheDocument();
    expect(screen.getByText('Maximum braking force applied to wheels')).toBeInTheDocument();
    expect(screen.getByText('Maximum steering wheel turn angle')).toBeInTheDocument();
    expect(screen.getByText('Total mass of the vehicle affecting physics')).toBeInTheDocument();
  });

  it('shows correct slider track ranges', () => {
    render(
      <PerformancePanel
        performance={defaultPerformance}
        onChange={mockOnChange}
      />
    );

    // Check min/max values are displayed
    expect(screen.getByText('50')).toBeInTheDocument(); // Max speed min
    expect(screen.getByText('300')).toBeInTheDocument(); // Max speed max
    expect(screen.getByText('0.5')).toBeInTheDocument(); // Acceleration min
    expect(screen.getByText('5')).toBeInTheDocument(); // Acceleration max
  });

  it('handles edge case values correctly', () => {
    const edgePerformance: VehicleCustomizationConfig['performance'] = {
      maxSpeed: 50, // Minimum
      acceleration: 5.0, // Maximum
      brakeForce: 1000, // Minimum
      steeringAngle: 45, // Maximum
      mass: 3000 // Maximum
    };

    render(
      <PerformancePanel
        performance={edgePerformance}
        onChange={mockOnChange}
      />
    );

    expect(screen.getByText('50 km/h')).toBeInTheDocument();
    expect(screen.getByText('5 m/s²')).toBeInTheDocument();
    expect(screen.getByText('1000 N')).toBeInTheDocument();
    expect(screen.getByText('45 °')).toBeInTheDocument();
    expect(screen.getByText('3000 kg')).toBeInTheDocument();
  });
});