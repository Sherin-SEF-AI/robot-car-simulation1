import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Vector3 } from 'three';
import { PresetManager } from '../PresetManager';
import { VehicleCustomizationConfig, CustomizationPreset } from '../types';

// Mock window.confirm
const mockConfirm = jest.fn();
Object.defineProperty(window, 'confirm', {
  value: mockConfirm,
  writable: true
});

describe('PresetManager', () => {
  const mockOnSave = jest.fn();
  const mockOnLoad = jest.fn();
  const mockOnReset = jest.fn();

  const currentConfig: VehicleCustomizationConfig = {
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

  const samplePresets: CustomizationPreset[] = [
    {
      id: 'preset-1',
      name: 'Sports Car',
      description: 'High performance configuration',
      config: {
        ...currentConfig,
        appearance: { ...currentConfig.appearance, bodyType: 'sports' },
        performance: { ...currentConfig.performance, maxSpeed: 200, acceleration: 4.0 }
      }
    },
    {
      id: 'preset-2',
      name: 'Economy Car',
      description: 'Fuel efficient setup',
      config: {
        ...currentConfig,
        performance: { ...currentConfig.performance, maxSpeed: 90, acceleration: 1.5 }
      }
    }
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    mockConfirm.mockReturnValue(true);
  });

  it('renders save and reset buttons', () => {
    render(
      <PresetManager
        presets={[]}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={false}
      />
    );

    expect(screen.getByText('💾 Save Current Configuration')).toBeInTheDocument();
    expect(screen.getByText('🔄 Reset to Defaults')).toBeInTheDocument();
  });

  it('disables save button when no unsaved changes', () => {
    render(
      <PresetManager
        presets={[]}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={false}
      />
    );

    const saveButton = screen.getByText('💾 Save Current Configuration');
    expect(saveButton).toBeDisabled();
  });

  it('enables save button when there are unsaved changes', () => {
    render(
      <PresetManager
        presets={[]}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={true}
      />
    );

    const saveButton = screen.getByText('💾 Save Current Configuration');
    expect(saveButton).not.toBeDisabled();
  });

  it('shows save dialog when save button is clicked', () => {
    render(
      <PresetManager
        presets={[]}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={true}
      />
    );

    fireEvent.click(screen.getByText('💾 Save Current Configuration'));
    
    expect(screen.getByText('Save Configuration')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter preset name...')).toBeInTheDocument();
  });

  it('handles save dialog input and submission', async () => {
    render(
      <PresetManager
        presets={[]}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={true}
      />
    );

    // Open save dialog
    fireEvent.click(screen.getByText('💾 Save Current Configuration'));
    
    // Enter preset name
    const nameInput = screen.getByPlaceholderText('Enter preset name...');
    fireEvent.change(nameInput, { target: { value: 'My Custom Preset' } });
    
    // Click save
    fireEvent.click(screen.getByText('Save'));

    expect(mockOnSave).toHaveBeenCalledWith('My Custom Preset');
  });

  it('handles save dialog cancellation', () => {
    render(
      <PresetManager
        presets={[]}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={true}
      />
    );

    // Open save dialog
    fireEvent.click(screen.getByText('💾 Save Current Configuration'));
    
    // Click cancel
    fireEvent.click(screen.getByText('Cancel'));

    expect(screen.queryByText('Save Configuration')).not.toBeInTheDocument();
    expect(mockOnSave).not.toHaveBeenCalled();
  });

  it('handles Enter key in save dialog', () => {
    render(
      <PresetManager
        presets={[]}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={true}
      />
    );

    // Open save dialog
    fireEvent.click(screen.getByText('💾 Save Current Configuration'));
    
    // Enter preset name
    const nameInput = screen.getByPlaceholderText('Enter preset name...');
    fireEvent.change(nameInput, { target: { value: 'Quick Save' } });
    
    // Press Enter
    fireEvent.keyPress(nameInput, { key: 'Enter', code: 'Enter' });

    expect(mockOnSave).toHaveBeenCalledWith('Quick Save');
  });

  it('disables save button in dialog when name is empty', () => {
    render(
      <PresetManager
        presets={[]}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={true}
      />
    );

    // Open save dialog
    fireEvent.click(screen.getByText('💾 Save Current Configuration'));
    
    const saveButton = screen.getByText('Save');
    expect(saveButton).toBeDisabled();
  });

  it('displays preset list when presets are available', () => {
    render(
      <PresetManager
        presets={samplePresets}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={false}
      />
    );

    expect(screen.getByText('Sports Car')).toBeInTheDocument();
    expect(screen.getByText('Economy Car')).toBeInTheDocument();
    expect(screen.getByText('High performance configuration')).toBeInTheDocument();
    expect(screen.getByText('Fuel efficient setup')).toBeInTheDocument();
  });

  it('shows no presets message when list is empty', () => {
    render(
      <PresetManager
        presets={[]}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={false}
      />
    );

    expect(screen.getByText('No saved presets yet.')).toBeInTheDocument();
    expect(screen.getByText('Save your current configuration to create your first preset!')).toBeInTheDocument();
  });

  it('handles preset loading', () => {
    render(
      <PresetManager
        presets={samplePresets}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={false}
      />
    );

    fireEvent.click(screen.getByText('Sports Car'));
    expect(mockOnLoad).toHaveBeenCalledWith('preset-1');
  });

  it('shows confirmation dialog when loading preset with unsaved changes', () => {
    render(
      <PresetManager
        presets={samplePresets}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={true}
      />
    );

    fireEvent.click(screen.getByText('Sports Car'));
    
    expect(mockConfirm).toHaveBeenCalledWith(
      'You have unsaved changes. Loading a preset will discard them. Continue?'
    );
  });

  it('cancels preset loading when user declines confirmation', () => {
    mockConfirm.mockReturnValue(false);
    
    render(
      <PresetManager
        presets={samplePresets}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={true}
      />
    );

    fireEvent.click(screen.getByText('Sports Car'));
    expect(mockOnLoad).not.toHaveBeenCalled();
  });

  it('handles reset with confirmation', () => {
    render(
      <PresetManager
        presets={samplePresets}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={true}
      />
    );

    fireEvent.click(screen.getByText('🔄 Reset to Defaults'));
    
    expect(mockConfirm).toHaveBeenCalledWith(
      'You have unsaved changes. Resetting will discard them. Continue?'
    );
    expect(mockOnReset).toHaveBeenCalled();
  });

  it('displays preset statistics correctly', () => {
    render(
      <PresetManager
        presets={samplePresets}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={false}
      />
    );

    // Should show performance ratings and sensor counts
    const performanceRatings = screen.getAllByText(/\d+%/);
    expect(performanceRatings.length).toBeGreaterThan(0);
  });

  it('displays current configuration info', () => {
    render(
      <PresetManager
        presets={samplePresets}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={false}
      />
    );

    expect(screen.getByText('Current Configuration')).toBeInTheDocument();
    expect(screen.getByText('sedan')).toBeInTheDocument();
    expect(screen.getByText('120 km/h')).toBeInTheDocument();
    expect(screen.getByText('0 total, 0 active')).toBeInTheDocument();
  });

  it('shows unsaved changes warning', () => {
    render(
      <PresetManager
        presets={samplePresets}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={true}
      />
    );

    expect(screen.getByText('⚠️ You have unsaved changes')).toBeInTheDocument();
  });

  it('displays import/export section', () => {
    render(
      <PresetManager
        presets={samplePresets}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={false}
      />
    );

    expect(screen.getByText('Import/Export')).toBeInTheDocument();
    expect(screen.getByText('📁 Import Preset')).toBeInTheDocument();
    expect(screen.getByText('📤 Export All Presets')).toBeInTheDocument();
    expect(screen.getByText('🔗 Share Preset')).toBeInTheDocument();
  });

  it('disables export and share buttons when appropriate', () => {
    render(
      <PresetManager
        presets={[]}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={false}
      />
    );

    expect(screen.getByText('📤 Export All Presets')).toBeDisabled();
    expect(screen.getByText('🔗 Share Preset')).toBeDisabled();
  });

  it('shows selected indicator on current preset', () => {
    render(
      <PresetManager
        presets={samplePresets}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={false}
      />
    );

    // Load a preset first
    fireEvent.click(screen.getByText('Sports Car'));

    // Should show selected indicator
    expect(screen.getByText('✓ Current')).toBeInTheDocument();
  });

  it('calculates performance rating correctly', () => {
    const highPerformancePreset: CustomizationPreset = {
      id: 'high-perf',
      name: 'High Performance',
      description: 'Maximum performance',
      config: {
        ...currentConfig,
        performance: {
          maxSpeed: 300,
          acceleration: 5.0,
          brakeForce: 8000,
          steeringAngle: 45,
          mass: 800
        }
      }
    };

    render(
      <PresetManager
        presets={[highPerformancePreset]}
        currentConfig={currentConfig}
        onSave={mockOnSave}
        onLoad={mockOnLoad}
        onReset={mockOnReset}
        hasUnsavedChanges={false}
      />
    );

    // Should show a high performance rating
    const performanceText = screen.getByText(/\d+%/);
    const rating = parseInt(performanceText.textContent!);
    expect(rating).toBeGreaterThan(80);
  });
});