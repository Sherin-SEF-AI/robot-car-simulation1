import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Vector3, Quaternion } from 'three';
import { SensorConfigPanel } from '../SensorConfigPanel';
import { SensorConfig } from '../../../../vehicles/sensors/types';

// Mock drag and drop events
const createDragEvent = (type: string, dataTransfer: any = {}) => {
  const event = new Event(type, { bubbles: true });
  Object.defineProperty(event, 'dataTransfer', {
    value: {
      effectAllowed: 'none',
      dropEffect: 'none',
      files: [],
      items: [],
      types: [],
      setData: jest.fn(),
      getData: jest.fn(),
      ...dataTransfer
    }
  });
  return event;
};

describe('SensorConfigPanel', () => {
  const mockOnChange = jest.fn();

  const sampleSensors: SensorConfig[] = [
    {
      id: 'ultrasonic_1',
      type: 'ultrasonic',
      enabled: true,
      updateRate: 20,
      position: new Vector3(0, 0.5, 2),
      rotation: new Quaternion(0, 0, 0, 1),
      maxRange: 5,
      minRange: 0.1,
      beamAngle: 0.26,
      accuracy: 0.05
    },
    {
      id: 'camera_1',
      type: 'camera',
      enabled: true,
      updateRate: 30,
      position: new Vector3(0, 1.2, 1.8),
      rotation: new Quaternion(0, 0, 0, 1),
      resolution: { width: 640, height: 480 },
      fieldOfView: 1.047,
      maxRange: 100,
      enableObjectDetection: true,
      detectionAccuracy: 0.8
    }
  ];

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders sensor templates', () => {
    render(
      <SensorConfigPanel
        sensors={[]}
        onChange={mockOnChange}
      />
    );

    expect(screen.getByText('Available Sensors')).toBeInTheDocument();
    expect(screen.getByText('Ultrasonic Sensor')).toBeInTheDocument();
    expect(screen.getByText('Camera Sensor')).toBeInTheDocument();
    expect(screen.getByText('GPS Sensor')).toBeInTheDocument();
  });

  it('displays vehicle diagram', () => {
    render(
      <SensorConfigPanel
        sensors={[]}
        onChange={mockOnChange}
      />
    );

    expect(screen.getByText('Vehicle Layout')).toBeInTheDocument();
    expect(screen.getByText('Drag sensors from the left panel onto the vehicle diagram')).toBeInTheDocument();
  });

  it('shows placed sensors on vehicle diagram', () => {
    render(
      <SensorConfigPanel
        sensors={sampleSensors}
        onChange={mockOnChange}
      />
    );

    // Should show sensor icons on the diagram
    const sensorElements = screen.getAllByTitle(/sensor/);
    expect(sensorElements.length).toBeGreaterThan(0);
  });

  it('handles sensor selection', () => {
    render(
      <SensorConfigPanel
        sensors={sampleSensors}
        onChange={mockOnChange}
      />
    );

    // Click on a sensor
    const sensorElement = screen.getByTitle('ultrasonic sensor');
    fireEvent.click(sensorElement);

    // Should show sensor properties
    expect(screen.getByText('📡 ultrasonic')).toBeInTheDocument();
    expect(screen.getByText('Update Rate (Hz)')).toBeInTheDocument();
  });

  it('handles sensor deletion', () => {
    render(
      <SensorConfigPanel
        sensors={sampleSensors}
        onChange={mockOnChange}
      />
    );

    // Hover over sensor to show delete button
    const sensorElement = screen.getByTitle('ultrasonic sensor');
    fireEvent.mouseEnter(sensorElement);
    
    // Click delete button
    const deleteButton = screen.getByText('×');
    fireEvent.click(deleteButton);

    expect(mockOnChange).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ id: 'camera_1' })
      ])
    );
  });

  it('handles quick placement buttons', () => {
    render(
      <SensorConfigPanel
        sensors={[]}
        onChange={mockOnChange}
      />
    );

    // Click quick place button for ultrasonic sensor
    const frontButton = screen.getAllByText('front')[0];
    fireEvent.click(frontButton);

    expect(mockOnChange).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'ultrasonic',
          position: expect.objectContaining({
            x: 0,
            y: 0.5,
            z: 2
          })
        })
      ])
    );
  });

  it('updates sensor properties', async () => {
    render(
      <SensorConfigPanel
        sensors={sampleSensors}
        onChange={mockOnChange}
      />
    );

    // Select a sensor
    fireEvent.click(screen.getByTitle('ultrasonic sensor'));

    // Update update rate
    const updateRateInput = screen.getByDisplayValue('20');
    fireEvent.change(updateRateInput, { target: { value: '25' } });

    await waitFor(() => {
      expect(mockOnChange).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'ultrasonic_1',
            updateRate: 25
          })
        ])
      );
    });
  });

  it('toggles sensor enabled state', async () => {
    render(
      <SensorConfigPanel
        sensors={sampleSensors}
        onChange={mockOnChange}
      />
    );

    // Select a sensor
    fireEvent.click(screen.getByTitle('ultrasonic sensor'));

    // Toggle enabled checkbox
    const enabledCheckbox = screen.getByRole('checkbox', { name: /enabled/i });
    fireEvent.click(enabledCheckbox);

    await waitFor(() => {
      expect(mockOnChange).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'ultrasonic_1',
            enabled: false
          })
        ])
      );
    });
  });

  it('updates sensor position', async () => {
    render(
      <SensorConfigPanel
        sensors={sampleSensors}
        onChange={mockOnChange}
      />
    );

    // Select a sensor
    fireEvent.click(screen.getByTitle('ultrasonic sensor'));

    // Update X position
    const xInput = screen.getByDisplayValue('0.0');
    fireEvent.change(xInput, { target: { value: '1.5' } });

    await waitFor(() => {
      expect(mockOnChange).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'ultrasonic_1',
            position: expect.objectContaining({
              x: 1.5
            })
          })
        ])
      );
    });
  });

  it('shows type-specific properties for ultrasonic sensor', () => {
    render(
      <SensorConfigPanel
        sensors={sampleSensors}
        onChange={mockOnChange}
      />
    );

    // Select ultrasonic sensor
    fireEvent.click(screen.getByTitle('ultrasonic sensor'));

    expect(screen.getByText('Max Range (m)')).toBeInTheDocument();
    expect(screen.getByText('Beam Angle (degrees)')).toBeInTheDocument();
  });

  it('shows type-specific properties for camera sensor', () => {
    render(
      <SensorConfigPanel
        sensors={sampleSensors}
        onChange={mockOnChange}
      />
    );

    // Select camera sensor
    fireEvent.click(screen.getByTitle('camera sensor'));

    expect(screen.getByText('Field of View (degrees)')).toBeInTheDocument();
    expect(screen.getByText('Max Range (m)')).toBeInTheDocument();
  });

  it('displays sensor summary statistics', () => {
    render(
      <SensorConfigPanel
        sensors={sampleSensors}
        onChange={mockOnChange}
      />
    );

    expect(screen.getByText('Sensor Summary')).toBeInTheDocument();
    expect(screen.getByText('Total Sensors:')).toBeInTheDocument();
    expect(screen.getByText('Active:')).toBeInTheDocument();
    expect(screen.getByText('Update Rate:')).toBeInTheDocument();
  });

  it('calculates correct summary statistics', () => {
    render(
      <SensorConfigPanel
        sensors={sampleSensors}
        onChange={mockOnChange}
      />
    );

    // Should show 2 total sensors
    const totalSensorsValue = screen.getByText('2');
    expect(totalSensorsValue).toBeInTheDocument();

    // Should show 2 active sensors (both enabled)
    const activeSensorsValues = screen.getAllByText('2');
    expect(activeSensorsValues.length).toBeGreaterThan(0);

    // Should show combined update rate (20 + 30 = 50 Hz)
    expect(screen.getByText('50 Hz')).toBeInTheDocument();
  });

  it('handles drag and drop sensor placement', () => {
    render(
      <SensorConfigPanel
        sensors={[]}
        onChange={mockOnChange}
      />
    );

    const vehicleDiagram = screen.getByText('Drag sensors from the left panel onto the vehicle diagram').parentElement;
    const sensorTemplate = screen.getByText('Ultrasonic Sensor').parentElement;

    // Simulate drag start
    const dragStartEvent = createDragEvent('dragstart', {
      effectAllowed: 'copy'
    });
    fireEvent(sensorTemplate!, dragStartEvent);

    // Simulate drag over
    const dragOverEvent = createDragEvent('dragover', {
      dropEffect: 'copy'
    });
    fireEvent(vehicleDiagram!, dragOverEvent);

    // Simulate drop
    const dropEvent = createDragEvent('drop');
    Object.defineProperty(dropEvent, 'clientX', { value: 100 });
    Object.defineProperty(dropEvent, 'clientY', { value: 100 });
    fireEvent(vehicleDiagram!, dropEvent);

    // Should add a new sensor
    expect(mockOnChange).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'ultrasonic'
        })
      ])
    );
  });

  it('shows no selection message when no sensor is selected', () => {
    render(
      <SensorConfigPanel
        sensors={sampleSensors}
        onChange={mockOnChange}
      />
    );

    expect(screen.getByText('Select a sensor to edit its properties')).toBeInTheDocument();
  });

  it('handles empty sensor list', () => {
    render(
      <SensorConfigPanel
        sensors={[]}
        onChange={mockOnChange}
      />
    );

    // Should show 0 in summary (use getAllByText since there might be multiple "0"s)
    const zeroElements = screen.getAllByText('0');
    expect(zeroElements.length).toBeGreaterThan(0);
    expect(screen.getByText('0 Hz')).toBeInTheDocument();
  });

  it('updates ultrasonic-specific properties', async () => {
    render(
      <SensorConfigPanel
        sensors={sampleSensors}
        onChange={mockOnChange}
      />
    );

    // Select ultrasonic sensor
    fireEvent.click(screen.getByTitle('ultrasonic sensor'));

    // Update max range
    const maxRangeInput = screen.getByDisplayValue('5');
    fireEvent.change(maxRangeInput, { target: { value: '8' } });

    await waitFor(() => {
      expect(mockOnChange).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'ultrasonic_1',
            maxRange: 8
          })
        ])
      );
    });
  });

  it('converts beam angle between radians and degrees', async () => {
    render(
      <SensorConfigPanel
        sensors={sampleSensors}
        onChange={mockOnChange}
      />
    );

    // Select ultrasonic sensor
    fireEvent.click(screen.getByTitle('ultrasonic sensor'));

    // Beam angle should be displayed in degrees (0.26 rad ≈ 15 degrees)
    const beamAngleInput = screen.getByDisplayValue('15');
    fireEvent.change(beamAngleInput, { target: { value: '30' } });

    await waitFor(() => {
      expect(mockOnChange).toHaveBeenCalledWith(
        expect.arrayContaining([
          expect.objectContaining({
            id: 'ultrasonic_1',
            beamAngle: expect.closeTo(30 * Math.PI / 180, 2)
          })
        ])
      );
    });
  });
});