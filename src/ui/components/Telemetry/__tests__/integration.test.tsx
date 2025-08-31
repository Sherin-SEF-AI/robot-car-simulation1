import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { TelemetryManager } from '../TelemetryManager';
import { HUD } from '../HUD';
import { TelemetryDashboard } from '../TelemetryDashboard';
import { Vehicle } from '../../../../vehicles/Vehicle';
import { PhysicsWorld } from '../../../../physics/PhysicsWorld';
import { Vector3, Quaternion } from 'three';

// Mock CSS imports
jest.mock('../HUD.css', () => ({}));
jest.mock('../TelemetryDashboard.css', () => ({}));

// Mock dependencies
jest.mock('../../../../vehicles/Vehicle');
jest.mock('../../../../physics/PhysicsWorld');

// Mock canvas and performance APIs
const mockGetContext = jest.fn();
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
  fillText: jest.fn(),
  set fillStyle(value) {},
  set strokeStyle(value) {},
  set lineWidth(value) {},
  set font(value) {},
  set textAlign(value) {}
};

beforeEach(() => {
  mockGetContext.mockReturnValue(mockCanvasContext);
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    value: mockGetContext,
    writable: true
  });
});

const mockPerformanceNow = jest.fn();
Object.defineProperty(global.performance, 'now', {
  value: mockPerformanceNow,
  writable: true
});

const mockRequestAnimationFrame = jest.fn();
Object.defineProperty(global, 'requestAnimationFrame', {
  value: mockRequestAnimationFrame,
  writable: true
});

describe('Telemetry System Integration', () => {
  let telemetryManager: TelemetryManager;
  let mockVehicle: jest.Mocked<Vehicle>;
  let mockPhysicsWorld: jest.Mocked<PhysicsWorld>;

  beforeEach(() => {
    jest.clearAllMocks();
    mockPerformanceNow.mockReturnValue(1000);

    // Setup mock vehicle
    mockPhysicsWorld = new PhysicsWorld() as jest.Mocked<PhysicsWorld>;
    mockVehicle = new Vehicle(mockPhysicsWorld, {
      id: 'test-vehicle',
      name: 'Test Vehicle',
      physics: {} as any,
      tires: {} as any,
      suspension: {} as any,
      constraints: {} as any
    }) as jest.Mocked<Vehicle>;

    // Mock vehicle methods
    mockVehicle.getId.mockReturnValue('test-vehicle');
    mockVehicle.getPosition.mockReturnValue(new Vector3(10, 0, 5));
    mockVehicle.getVelocity.mockReturnValue(new Vector3(15, 0, 0));
    mockVehicle.getSpeed.mockReturnValue(15);
    mockVehicle.getRotation.mockReturnValue(new Quaternion(0, 0, 0, 1));
    mockVehicle.hasSensors.mockReturnValue(true);
    mockVehicle.getSensorFusionData.mockReturnValue({
      gps: {
        latitude: 40.7128,
        longitude: -74.0060,
        accuracy: 3.2
      },
      ultrasonic: {
        distances: [12.5, 8.3, 15.2, 11.8]
      },
      camera: {
        detectedObjects: ['car', 'pedestrian'],
        lanesDetected: true
      }
    } as any);
    mockVehicle.getTelemetry.mockReturnValue({
      state: {
        position: new Vector3(10, 0, 5),
        velocity: new Vector3(15, 0, 0),
        rotation: new Quaternion(0, 0, 0, 1),
        speed: 15,
        damage: {
          engineDamage: 0.1,
          tireDamage: 0.05,
          suspensionDamage: 0.02,
          bodyDamage: 0.08,
          totalDamage: 0.25
        }
      },
      stability: {} as any,
      violations: [],
      controlSystemStatus: {} as any,
      performance: {
        tireTemperature: [45, 47, 43, 46],
        brakeTemperature: [85, 88, 82, 87]
      }
    });

    telemetryManager = new TelemetryManager();
  });

  afterEach(() => {
    telemetryManager.dispose();
  });

  describe('End-to-End Telemetry Flow', () => {
    it('should collect telemetry data and display in HUD', async () => {
      // Initialize telemetry manager and add vehicle
      telemetryManager.initialize();
      telemetryManager.addVehicle(mockVehicle);

      // Get current telemetry data
      const telemetryData = telemetryManager.getCurrentTelemetry('test-vehicle');
      expect(telemetryData).toBeDefined();

      // Generate mini map data
      const miniMapData = telemetryManager.generateMiniMapData('test-vehicle');

      // Render HUD with telemetry data
      const hudConfig = {
        showSpeedometer: true,
        showMiniMap: true,
        showTelemetry: true,
        showPerformance: true,
        showDamage: true,
        showSensors: true,
        opacity: 1.0,
        scale: 1.0,
        position: 'top-left' as const
      };

      render(
        <HUD
          telemetryData={telemetryData}
          miniMapData={miniMapData}
          config={hudConfig}
        />
      );

      // Verify HUD displays correct data
      expect(screen.getByText('54 km/h')).toBeInTheDocument(); // Speed conversion
      expect(screen.getByText('10.0, 0.0, 5.0')).toBeInTheDocument(); // Position
      expect(screen.getByText('Detected')).toBeInTheDocument(); // Lanes detected
      expect(screen.getByText('car')).toBeInTheDocument(); // Detected object
    });

    it('should record telemetry data and display in dashboard', async () => {
      // Initialize telemetry manager and add vehicle
      telemetryManager.initialize();
      telemetryManager.addVehicle(mockVehicle);

      const recorder = telemetryManager.getRecorder();
      const telemetryData = telemetryManager.getCurrentTelemetry('test-vehicle');

      // Render dashboard
      render(
        <TelemetryDashboard
          telemetryData={telemetryData}
          recorder={recorder}
        />
      );

      // Start recording
      const startButton = screen.getByText('Start Recording');
      fireEvent.click(startButton);

      // Verify recording started
      await waitFor(() => {
        expect(screen.getByText('Stop Recording')).toBeInTheDocument();
      });

      // Add some telemetry data points
      if (telemetryData) {
        recorder.addDataPoint(telemetryData);
        recorder.addDataPoint({ ...telemetryData, timestamp: 2000, speed: 60 });
      }

      // Stop recording
      const stopButton = screen.getByText('Stop Recording');
      fireEvent.click(stopButton);

      // Switch to recordings tab
      fireEvent.click(screen.getByText('Recordings'));

      // Verify recording appears in list
      await waitFor(() => {
        expect(screen.getByText(/Recording/)).toBeInTheDocument();
      });
    });

    it('should handle real-time telemetry updates', async () => {
      jest.useFakeTimers();

      // Initialize telemetry manager
      telemetryManager.initialize();
      telemetryManager.addVehicle(mockVehicle);

      let callbackData: any = null;
      const callback = jest.fn((data) => {
        callbackData = data;
      });

      // Add listener for telemetry updates
      telemetryManager.addListener('test-vehicle', callback);

      // Simulate telemetry update
      const telemetryData = telemetryManager.getCurrentTelemetry('test-vehicle');
      if (telemetryData) {
        telemetryManager['notifyListeners']('test-vehicle', telemetryData);
      }

      expect(callback).toHaveBeenCalled();
      expect(callbackData).toBeDefined();
      expect(callbackData.vehicleId).toBe('test-vehicle');

      jest.useRealTimers();
    });

    it('should export and import telemetry data', async () => {
      // Initialize and record some data
      telemetryManager.initialize();
      telemetryManager.addVehicle(mockVehicle);

      const recorder = telemetryManager.getRecorder();
      const recordingId = recorder.startRecording('test-vehicle', 'Integration Test');

      const telemetryData = telemetryManager.getCurrentTelemetry('test-vehicle');
      if (telemetryData) {
        recorder.addDataPoint(telemetryData);
        recorder.addDataPoint({ ...telemetryData, timestamp: 2000, speed: 45 });
        recorder.addDataPoint({ ...telemetryData, timestamp: 3000, speed: 60 });
      }

      recorder.stopRecording();

      // Export as JSON
      const jsonExport = recorder.exportRecording(recordingId, {
        format: 'json',
        includeMetadata: true,
        includePerformance: true,
        includeSensors: true
      });

      expect(jsonExport).toBeDefined();
      expect(typeof jsonExport).toBe('string');

      const parsedData = JSON.parse(jsonExport!);
      expect(parsedData.recording).toBeDefined();
      expect(parsedData.data).toHaveLength(3);
      expect(parsedData.data[0].vehicleId).toBe('test-vehicle');

      // Export as CSV
      const csvExport = recorder.exportRecording(recordingId, {
        format: 'csv',
        includeMetadata: false,
        includePerformance: true,
        includeSensors: false
      });

      expect(csvExport).toBeDefined();
      expect(typeof csvExport).toBe('string');
      expect(csvExport!.includes('timestamp')).toBe(true);
      expect(csvExport!.includes('vehicleId')).toBe(true);
    });

    it('should handle multiple vehicles simultaneously', async () => {
      // Create second vehicle
      const mockVehicle2 = new Vehicle(mockPhysicsWorld, {
        id: 'test-vehicle-2',
        name: 'Test Vehicle 2',
        physics: {} as any,
        tires: {} as any,
        suspension: {} as any,
        constraints: {} as any
      }) as jest.Mocked<Vehicle>;

      mockVehicle2.getId.mockReturnValue('test-vehicle-2');
      mockVehicle2.getPosition.mockReturnValue(new Vector3(20, 0, 10));
      mockVehicle2.getVelocity.mockReturnValue(new Vector3(10, 0, 0));
      mockVehicle2.getSpeed.mockReturnValue(10);
      mockVehicle2.getRotation.mockReturnValue(new Quaternion(0, 0, 0, 1));
      mockVehicle2.hasSensors.mockReturnValue(false);
      mockVehicle2.getTelemetry.mockReturnValue({
        state: {
          position: new Vector3(20, 0, 10),
          velocity: new Vector3(10, 0, 0),
          rotation: new Quaternion(0, 0, 0, 1),
          speed: 10,
          damage: {
            engineDamage: 0.05,
            tireDamage: 0.02,
            suspensionDamage: 0.01,
            bodyDamage: 0.03,
            totalDamage: 0.11
          }
        },
        stability: {} as any,
        violations: [],
        controlSystemStatus: {} as any,
        performance: {
          tireTemperature: [30, 32, 28, 31],
          brakeTemperature: [40, 42, 38, 41]
        }
      });

      // Initialize telemetry manager and add both vehicles
      telemetryManager.initialize();
      telemetryManager.addVehicle(mockVehicle);
      telemetryManager.addVehicle(mockVehicle2);

      // Get telemetry for both vehicles
      const telemetry1 = telemetryManager.getCurrentTelemetry('test-vehicle');
      const telemetry2 = telemetryManager.getCurrentTelemetry('test-vehicle-2');

      expect(telemetry1).toBeDefined();
      expect(telemetry2).toBeDefined();
      expect(telemetry1!.vehicleId).toBe('test-vehicle');
      expect(telemetry2!.vehicleId).toBe('test-vehicle-2');
      expect(telemetry1!.speed).toBe(54); // 15 m/s * 3.6
      expect(telemetry2!.speed).toBe(36); // 10 m/s * 3.6

      // Verify both vehicles are tracked
      const vehicles = telemetryManager.getVehicles();
      expect(vehicles).toHaveLength(2);
    });

    it('should handle performance monitoring accurately', async () => {
      telemetryManager.initialize();
      telemetryManager.addVehicle(mockVehicle);

      const telemetryData = telemetryManager.getCurrentTelemetry('test-vehicle');
      expect(telemetryData).toBeDefined();
      expect(telemetryData!.performance).toBeDefined();
      expect(telemetryData!.performance.fps).toBeGreaterThanOrEqual(0);
      expect(telemetryData!.performance.frameTime).toBeGreaterThanOrEqual(0);
      expect(telemetryData!.performance.memoryUsage).toBeGreaterThanOrEqual(0);
    });

    it('should maintain data consistency across components', async () => {
      // Initialize system
      telemetryManager.initialize();
      telemetryManager.addVehicle(mockVehicle);

      const recorder = telemetryManager.getRecorder();
      const telemetryData = telemetryManager.getCurrentTelemetry('test-vehicle');
      const miniMapData = telemetryManager.generateMiniMapData('test-vehicle');

      // Start recording
      const recordingId = recorder.startRecording('test-vehicle');
      if (telemetryData) {
        recorder.addDataPoint(telemetryData);
      }

      // Render both HUD and Dashboard
      const hudConfig = {
        showSpeedometer: true,
        showMiniMap: true,
        showTelemetry: true,
        showPerformance: true,
        showDamage: true,
        showSensors: true,
        opacity: 1.0,
        scale: 1.0,
        position: 'top-left' as const
      };

      const { rerender } = render(
        <div>
          <HUD
            telemetryData={telemetryData}
            miniMapData={miniMapData}
            config={hudConfig}
          />
          <TelemetryDashboard
            telemetryData={telemetryData}
            recorder={recorder}
          />
        </div>
      );

      // Verify data consistency between components
      const speedInHUD = screen.getByText('54 km/h');
      expect(speedInHUD).toBeInTheDocument();

      // Switch to live data in dashboard and verify same speed
      expect(screen.getByText('54.0 km/h')).toBeInTheDocument();

      // Update vehicle data and verify both components update
      mockVehicle.getSpeed.mockReturnValue(20); // 20 m/s = 72 km/h
      const updatedTelemetry = telemetryManager.getCurrentTelemetry('test-vehicle');

      rerender(
        <div>
          <HUD
            telemetryData={updatedTelemetry}
            miniMapData={miniMapData}
            config={hudConfig}
          />
          <TelemetryDashboard
            telemetryData={updatedTelemetry}
            recorder={recorder}
          />
        </div>
      );

      expect(screen.getByText('72 km/h')).toBeInTheDocument();
      expect(screen.getByText('72.0 km/h')).toBeInTheDocument();
    });
  });

  describe('Error Recovery and Edge Cases', () => {
    it('should handle vehicle removal gracefully', () => {
      telemetryManager.initialize();
      telemetryManager.addVehicle(mockVehicle);

      expect(telemetryManager.getVehicles()).toHaveLength(1);

      telemetryManager.removeVehicle('test-vehicle');

      expect(telemetryManager.getVehicles()).toHaveLength(0);
      expect(telemetryManager.getCurrentTelemetry('test-vehicle')).toBeNull();
    });

    it('should handle missing sensor data gracefully', () => {
      mockVehicle.hasSensors.mockReturnValue(false);
      mockVehicle.getSensorFusionData.mockReturnValue(null);

      telemetryManager.initialize();
      telemetryManager.addVehicle(mockVehicle);

      const telemetryData = telemetryManager.getCurrentTelemetry('test-vehicle');
      expect(telemetryData).toBeDefined();
      expect(telemetryData!.sensors).toBeUndefined();
    });

    it('should handle telemetry manager disposal', () => {
      telemetryManager.initialize();
      telemetryManager.addVehicle(mockVehicle);

      expect(telemetryManager.isRunning()).toBe(true);

      telemetryManager.dispose();

      expect(telemetryManager.isRunning()).toBe(false);
      expect(telemetryManager.getVehicles()).toHaveLength(0);
    });

    it('should handle invalid sample rates', () => {
      telemetryManager.setSampleRate(-10);
      expect(telemetryManager.getSampleRate()).toBe(1);

      telemetryManager.setSampleRate(1000);
      expect(telemetryManager.getSampleRate()).toBe(120);

      telemetryManager.setSampleRate(60);
      expect(telemetryManager.getSampleRate()).toBe(60);
    });
  });
});