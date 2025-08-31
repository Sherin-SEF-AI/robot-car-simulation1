import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { HUD } from '../HUD';
import { TelemetryData, HUDConfig, MiniMapData } from '../types';
import { Vector3 } from 'three';

// Mock CSS imports
jest.mock('../HUD.css', () => ({}));

// Mock canvas context
const mockGetContext = jest.fn();
const mockCanvas = {
  getContext: mockGetContext,
  width: 150,
  height: 150
};

// Mock canvas methods
const mockCanvasContext = {
  clearRect: jest.fn(),
  fillRect: jest.fn(),
  beginPath: jest.fn(),
  arc: jest.fn(),
  fill: jest.fn(),
  stroke: jest.fn(),
  moveTo: jest.fn(),
  lineTo: jest.fn(),
  save: jest.fn(),
  restore: jest.fn(),
  translate: jest.fn(),
  rotate: jest.fn(),
  set fillStyle(value) {},
  set strokeStyle(value) {},
  set lineWidth(value) {}
};

beforeEach(() => {
  mockGetContext.mockReturnValue(mockCanvasContext);
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    value: mockGetContext,
    writable: true
  });
});

describe('HUD Component', () => {
  const mockTelemetryData: TelemetryData = {
    timestamp: 1000,
    vehicleId: 'test-vehicle',
    position: new Vector3(10, 0, 5),
    velocity: new Vector3(15, 0, 0),
    speed: 54, // km/h
    acceleration: new Vector3(2, 0, 0),
    steering: 0.3,
    throttle: 0.7,
    brake: 0.1,
    rpm: 3500,
    gear: 3,
    fuelLevel: 0.8,
    engineTemperature: 92,
    tireTemperatures: [45, 47, 43, 46],
    brakeTemperatures: [85, 88, 82, 87],
    damage: {
      engine: 0.1,
      tires: 0.05,
      suspension: 0.02,
      body: 0.08,
      total: 0.25
    },
    sensors: {
      gps: {
        latitude: 40.7128,
        longitude: -74.0060,
        accuracy: 3.2
      },
      ultrasonic: {
        front: 12.5,
        rear: 8.3,
        left: 15.2,
        right: 11.8
      },
      camera: {
        objectsDetected: ['car', 'pedestrian', 'traffic_sign'],
        lanesDetected: true
      }
    },
    performance: {
      fps: 58,
      frameTime: 17.2,
      memoryUsage: 145
    }
  };

  const mockMiniMapData: MiniMapData = {
    vehiclePosition: new Vector3(0, 0, 0),
    vehicleRotation: 0.5,
    obstacles: [
      {
        id: 'obstacle1',
        position: new Vector3(10, 0, 5),
        size: new Vector3(2, 1, 2),
        type: 'static'
      }
    ],
    waypoints: [
      {
        id: 'waypoint1',
        position: new Vector3(20, 0, 10),
        reached: false
      },
      {
        id: 'waypoint2',
        position: new Vector3(-5, 0, -8),
        reached: true
      }
    ],
    mapBounds: {
      min: new Vector3(-50, -5, -50),
      max: new Vector3(50, 5, 50)
    }
  };

  const defaultConfig: HUDConfig = {
    showSpeedometer: true,
    showMiniMap: true,
    showTelemetry: true,
    showPerformance: true,
    showDamage: true,
    showSensors: true,
    opacity: 1.0,
    scale: 1.0,
    position: 'top-left'
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should render HUD with all components when config enables them', () => {
      render(
        <HUD
          telemetryData={mockTelemetryData}
          miniMapData={mockMiniMapData}
          config={defaultConfig}
        />
      );

      // Check for speedometer
      expect(screen.getByText('Speed')).toBeInTheDocument();
      expect(screen.getByText('54 km/h')).toBeInTheDocument();
      expect(screen.getByText('RPM')).toBeInTheDocument();
      expect(screen.getByText('3500')).toBeInTheDocument();

      // Check for telemetry panel
      expect(screen.getByText('Telemetry')).toBeInTheDocument();
      expect(screen.getByText('10.0, 0.0, 5.0')).toBeInTheDocument();

      // Check for mini map
      expect(screen.getByText('Mini Map')).toBeInTheDocument();

      // Check for performance panel
      expect(screen.getByText('Performance')).toBeInTheDocument();
      expect(screen.getByText('58')).toBeInTheDocument();

      // Check for damage panel
      expect(screen.getByText('Vehicle Status')).toBeInTheDocument();

      // Check for sensor panel
      expect(screen.getByText('Sensors')).toBeInTheDocument();
    });

    it('should not render when telemetry data is null', () => {
      const { container } = render(
        <HUD
          telemetryData={null}
          miniMapData={mockMiniMapData}
          config={defaultConfig}
        />
      );

      expect(container.firstChild).toBeNull();
    });

    it('should apply correct CSS classes based on position', () => {
      const { rerender } = render(
        <HUD
          telemetryData={mockTelemetryData}
          miniMapData={mockMiniMapData}
          config={{ ...defaultConfig, position: 'top-right' }}
        />
      );

      expect(document.querySelector('.hud--top-right')).toBeInTheDocument();

      rerender(
        <HUD
          telemetryData={mockTelemetryData}
          miniMapData={mockMiniMapData}
          config={{ ...defaultConfig, position: 'bottom-left' }}
        />
      );

      expect(document.querySelector('.hud--bottom-left')).toBeInTheDocument();
    });

    it('should apply opacity and scale from config', () => {
      render(
        <HUD
          telemetryData={mockTelemetryData}
          miniMapData={mockMiniMapData}
          config={{ ...defaultConfig, opacity: 0.7, scale: 1.2 }}
        />
      );

      const hudElement = document.querySelector('.hud');
      expect(hudElement).toHaveStyle({
        opacity: '0.7',
        transform: 'scale(1.2)'
      });
    });
  });

  describe('Speedometer', () => {
    it('should display correct speed and RPM values', () => {
      render(
        <HUD
          telemetryData={mockTelemetryData}
          miniMapData={mockMiniMapData}
          config={defaultConfig}
        />
      );

      expect(screen.getByText('54 km/h')).toBeInTheDocument();
      expect(screen.getByText('3500')).toBeInTheDocument();
    });

    it('should display correct gear', () => {
      render(
        <HUD
          telemetryData={mockTelemetryData}
          miniMapData={mockMiniMapData}
          config={defaultConfig}
        />
      );

      expect(screen.getByText('3')).toBeInTheDocument();
    });

    it('should display neutral gear correctly', () => {
      const neutralData = { ...mockTelemetryData, gear: 0 };
      render(
        <HUD
          telemetryData={neutralData}
          miniMapData={mockMiniMapData}
          config={defaultConfig}
        />
      );

      expect(screen.getByText('N')).toBeInTheDocument();
    });

    it('should display reverse gear correctly', () => {
      const reverseData = { ...mockTelemetryData, gear: -1 };
      render(
        <HUD
          telemetryData={reverseData}
          miniMapData={mockMiniMapData}
          config={defaultConfig}
        />
      );

      expect(screen.getByText('R')).toBeInTheDocument();
    });

    it('should display fuel level correctly', () => {
      render(
        <HUD
          telemetryData={mockTelemetryData}
          miniMapData={mockMiniMapData}
          config={defaultConfig}
        />
      );

      expect(screen.getByText('80%')).toBeInTheDocument();
    });
  });

  describe('Telemetry Panel', () => {
    it('should display position coordinates', () => {
      render(
        <HUD
          telemetryData={mockTelemetryData}
          miniMapData={mockMiniMapData}
          config={defaultConfig}
        />
      );

      expect(screen.getByText('10.0, 0.0, 5.0')).toBeInTheDocument();
    });

    it('should display velocity magnitude', () => {
      render(
        <HUD
          telemetryData={mockTelemetryData}
          miniMapData={mockMiniMapData}
          config={defaultConfig}
        />
      );

      expect(screen.getByText('15.0 m/s')).toBeInTheDocument();
    });

    it('should display control inputs as percentages', () => {
      render(
        <HUD
          telemetryData={mockTelemetryData}
          miniMapData={mockMiniMapData}
          config={defaultConfig}
        />
      );

      expect(screen.getByText('30%')).toBeInTheDocument(); // Steering
      expect(screen.getByText('70%')).toBeInTheDocument(); // Throttle
      expect(screen.getByText('10%')).toBeInTheDocument(); // Brake
    });
  });

  describe('Performance Panel', () => {
    it('should display performance metrics', () => {
      render(
        <HUD
          telemetryData={mockTelemetryData}
          miniMapData={mockMiniMapData}
          config={defaultConfig}
        />
      );

      expect(screen.getByText('58')).toBeInTheDocument(); // FPS
      expect(screen.getByText('17.2ms')).toBeInTheDocument(); // Frame time
      expect(screen.getByText('145MB')).toBeInTheDocument(); // Memory
    });

    it('should apply warning class for low FPS', () => {
      const lowFpsData = {
        ...mockTelemetryData,
        performance: { ...mockTelemetryData.performance, fps: 25 }
      };

      render(
        <HUD
          telemetryData={lowFpsData}
          miniMapData={mockMiniMapData}
          config={defaultConfig}
        />
      );

      const fpsElement = screen.getByText('25');
      expect(fpsElement).toHaveClass('performance-panel__value--warning');
    });

    it('should apply warning class for high frame time', () => {
      const highFrameTimeData = {
        ...mockTelemetryData,
        performance: { ...mockTelemetryData.performance, frameTime: 40 }
      };

      render(
        <HUD
          telemetryData={highFrameTimeData}
          miniMapData={mockMiniMapData}
          config={defaultConfig}
        />
      );

      const frameTimeElement = screen.getByText('40.0ms');
      expect(frameTimeElement).toHaveClass('performance-panel__value--warning');
    });
  });

  describe('Damage Panel', () => {
    it('should display damage percentages', () => {
      render(
        <HUD
          telemetryData={mockTelemetryData}
          miniMapData={mockMiniMapData}
          config={defaultConfig}
        />
      );

      // Use more specific selectors for damage percentages
      const damagePanel = document.querySelector('.damage-panel');
      expect(damagePanel).toBeInTheDocument();
      expect(damagePanel!.textContent).toContain('10%'); // Engine damage
      expect(damagePanel!.textContent).toContain('5%'); // Tire damage
      expect(damagePanel!.textContent).toContain('2%'); // Suspension damage
      expect(damagePanel!.textContent).toContain('8%'); // Body damage
    });
  });

  describe('Sensor Panel', () => {
    it('should display GPS coordinates', () => {
      render(
        <HUD
          telemetryData={mockTelemetryData}
          miniMapData={mockMiniMapData}
          config={defaultConfig}
        />
      );

      expect(screen.getByText('40.712800')).toBeInTheDocument(); // Latitude
      expect(screen.getByText('-74.006000')).toBeInTheDocument(); // Longitude
      expect(screen.getByText('3.2m')).toBeInTheDocument(); // Accuracy
    });

    it('should display ultrasonic sensor readings', () => {
      render(
        <HUD
          telemetryData={mockTelemetryData}
          miniMapData={mockMiniMapData}
          config={defaultConfig}
        />
      );

      expect(screen.getByText('12.5m')).toBeInTheDocument(); // Front
      expect(screen.getByText('8.3m')).toBeInTheDocument(); // Rear
      expect(screen.getByText('15.2m')).toBeInTheDocument(); // Left
      expect(screen.getByText('11.8m')).toBeInTheDocument(); // Right
    });

    it('should display camera detection results', () => {
      render(
        <HUD
          telemetryData={mockTelemetryData}
          miniMapData={mockMiniMapData}
          config={defaultConfig}
        />
      );

      expect(screen.getByText('Detected')).toBeInTheDocument(); // Lanes detected
      expect(screen.getByText('Objects:')).toBeInTheDocument();
      // Use more specific selector for objects count to avoid conflict with gear
      const sensorPanel = document.querySelector('.sensor-panel');
      expect(sensorPanel).toBeInTheDocument();
      expect(sensorPanel!.textContent).toContain('3');
      expect(screen.getByText('car')).toBeInTheDocument();
      expect(screen.getByText('pedestrian')).toBeInTheDocument();
      expect(screen.getByText('traffic_sign')).toBeInTheDocument();
    });

    it('should handle missing sensor data gracefully', () => {
      const noSensorData = { ...mockTelemetryData, sensors: undefined };
      render(
        <HUD
          telemetryData={noSensorData}
          miniMapData={mockMiniMapData}
          config={{ ...defaultConfig, showSensors: true }}
        />
      );

      expect(screen.queryByText('Sensors')).not.toBeInTheDocument();
    });
  });

  describe('Mini Map', () => {
    it('should render canvas for mini map', () => {
      render(
        <HUD
          telemetryData={mockTelemetryData}
          miniMapData={mockMiniMapData}
          config={defaultConfig}
        />
      );

      const canvas = document.querySelector('canvas');
      expect(canvas).toBeInTheDocument();
      expect(mockGetContext).toHaveBeenCalledWith('2d');
    });

    it('should not render mini map when data is null', () => {
      render(
        <HUD
          telemetryData={mockTelemetryData}
          miniMapData={null}
          config={defaultConfig}
        />
      );

      expect(screen.queryByText('Mini Map')).not.toBeInTheDocument();
    });
  });

  describe('Visibility Toggle', () => {
    it('should toggle visibility with H key', () => {
      const { container } = render(
        <HUD
          telemetryData={mockTelemetryData}
          miniMapData={mockMiniMapData}
          config={defaultConfig}
        />
      );

      // Initially visible
      expect(container.firstChild).not.toBeNull();

      // Press H key
      fireEvent.keyDown(window, { key: 'h' });

      // Should be hidden
      expect(container.firstChild).toBeNull();

      // Press H key again
      fireEvent.keyDown(window, { key: 'H' });

      // Should be visible again
      expect(container.firstChild).not.toBeNull();
    });

    it('should not toggle with H key when modifier keys are pressed', () => {
      const { container } = render(
        <HUD
          telemetryData={mockTelemetryData}
          miniMapData={mockMiniMapData}
          config={defaultConfig}
        />
      );

      // Press Ctrl+H
      fireEvent.keyDown(window, { key: 'h', ctrlKey: true });

      // Should still be visible
      expect(container.firstChild).not.toBeNull();

      // Press Alt+H
      fireEvent.keyDown(window, { key: 'h', altKey: true });

      // Should still be visible
      expect(container.firstChild).not.toBeNull();
    });
  });

  describe('Component Configuration', () => {
    it('should hide components based on config', () => {
      const minimalConfig: HUDConfig = {
        showSpeedometer: false,
        showMiniMap: false,
        showTelemetry: false,
        showPerformance: false,
        showDamage: false,
        showSensors: false,
        opacity: 1.0,
        scale: 1.0,
        position: 'top-left'
      };

      render(
        <HUD
          telemetryData={mockTelemetryData}
          miniMapData={mockMiniMapData}
          config={minimalConfig}
        />
      );

      expect(screen.queryByText('Speed')).not.toBeInTheDocument();
      expect(screen.queryByText('Telemetry')).not.toBeInTheDocument();
      expect(screen.queryByText('Mini Map')).not.toBeInTheDocument();
      expect(screen.queryByText('Performance')).not.toBeInTheDocument();
      expect(screen.queryByText('Vehicle Status')).not.toBeInTheDocument();
      expect(screen.queryByText('Sensors')).not.toBeInTheDocument();
    });
  });
});