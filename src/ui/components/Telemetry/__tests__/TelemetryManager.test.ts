import { TelemetryManager } from '../TelemetryManager';
import { Vehicle } from '../../../../vehicles/Vehicle';
import { PhysicsWorld } from '../../../../physics/PhysicsWorld';
import { Vector3, Quaternion } from 'three';

// Mock the Vehicle class
jest.mock('../../../../vehicles/Vehicle');
jest.mock('../../../../physics/PhysicsWorld');

// Mock performance.now
const mockPerformanceNow = jest.fn();
Object.defineProperty(global.performance, 'now', {
  value: mockPerformanceNow,
  writable: true
});

// Mock requestAnimationFrame
const mockRequestAnimationFrame = jest.fn();
Object.defineProperty(global, 'requestAnimationFrame', {
  value: mockRequestAnimationFrame,
  writable: true
});

describe('TelemetryManager', () => {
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
    mockVehicle.getSpeed.mockReturnValue(15); // m/s
    mockVehicle.getRotation.mockReturnValue(new Quaternion(0, 0, 0, 1));
    mockVehicle.hasSensors.mockReturnValue(false);
    mockVehicle.getSensorFusionData.mockReturnValue(null);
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

  describe('Initialization', () => {
    it('should initialize successfully', () => {
      expect(() => telemetryManager.initialize()).not.toThrow();
      expect(telemetryManager.isRunning()).toBe(true);
    });

    it('should not reinitialize if already active', () => {
      telemetryManager.initialize();
      const firstState = telemetryManager.isRunning();
      
      telemetryManager.initialize();
      const secondState = telemetryManager.isRunning();
      
      expect(firstState).toBe(secondState);
    });
  });

  describe('Vehicle Management', () => {
    beforeEach(() => {
      telemetryManager.initialize();
    });

    it('should add vehicle to monitoring', () => {
      telemetryManager.addVehicle(mockVehicle);
      
      const vehicles = telemetryManager.getVehicles();
      expect(vehicles).toHaveLength(1);
      expect(vehicles[0]).toBe(mockVehicle);
    });

    it('should remove vehicle from monitoring', () => {
      telemetryManager.addVehicle(mockVehicle);
      telemetryManager.removeVehicle('test-vehicle');
      
      const vehicles = telemetryManager.getVehicles();
      expect(vehicles).toHaveLength(0);
    });

    it('should get current telemetry for vehicle', () => {
      telemetryManager.addVehicle(mockVehicle);
      
      const telemetry = telemetryManager.getCurrentTelemetry('test-vehicle');
      
      expect(telemetry).toBeDefined();
      expect(telemetry!.vehicleId).toBe('test-vehicle');
      expect(telemetry!.speed).toBe(54); // 15 m/s * 3.6 = 54 km/h
    });

    it('should return null for non-existent vehicle telemetry', () => {
      const telemetry = telemetryManager.getCurrentTelemetry('non-existent');
      expect(telemetry).toBeNull();
    });
  });

  describe('Telemetry Data Collection', () => {
    beforeEach(() => {
      telemetryManager.initialize();
      telemetryManager.addVehicle(mockVehicle);
    });

    it('should collect basic telemetry data', () => {
      const telemetry = telemetryManager.getCurrentTelemetry('test-vehicle');
      
      expect(telemetry).toBeDefined();
      expect(telemetry!.vehicleId).toBe('test-vehicle');
      expect(telemetry!.position).toEqual(new Vector3(10, 0, 5));
      expect(telemetry!.velocity).toEqual(new Vector3(15, 0, 0));
      expect(telemetry!.speed).toBe(54); // km/h
    });

    it('should calculate RPM based on speed', () => {
      const telemetry = telemetryManager.getCurrentTelemetry('test-vehicle');
      
      expect(telemetry!.rpm).toBeGreaterThan(800); // Should be above idle
      expect(telemetry!.rpm).toBeLessThan(6000); // Should be below max
    });

    it('should calculate gear based on speed', () => {
      // Test different speeds
      mockVehicle.getSpeed.mockReturnValue(2.78); // 10 km/h
      let telemetry = telemetryManager.getCurrentTelemetry('test-vehicle');
      expect(telemetry!.gear).toBe(1);

      mockVehicle.getSpeed.mockReturnValue(16.67); // 60 km/h
      telemetry = telemetryManager.getCurrentTelemetry('test-vehicle');
      expect(telemetry!.gear).toBe(4); // 60 km/h should be gear 4 based on the logic

      mockVehicle.getSpeed.mockReturnValue(0); // Stationary
      telemetry = telemetryManager.getCurrentTelemetry('test-vehicle');
      expect(telemetry!.gear).toBe(0); // Neutral
    });

    it('should include damage information', () => {
      const telemetry = telemetryManager.getCurrentTelemetry('test-vehicle');
      
      expect(telemetry!.damage).toBeDefined();
      expect(telemetry!.damage.engine).toBe(0.1);
      expect(telemetry!.damage.tires).toBe(0.05);
      expect(telemetry!.damage.suspension).toBe(0.02);
      expect(telemetry!.damage.body).toBe(0.08);
      expect(telemetry!.damage.total).toBe(0.25);
    });

    it('should include performance metrics', () => {
      const telemetry = telemetryManager.getCurrentTelemetry('test-vehicle');
      
      expect(telemetry!.performance).toBeDefined();
      expect(telemetry!.performance.fps).toBeGreaterThanOrEqual(0);
      expect(telemetry!.performance.frameTime).toBeGreaterThanOrEqual(0);
      expect(telemetry!.performance.memoryUsage).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Sensor Data Integration', () => {
    beforeEach(() => {
      telemetryManager.initialize();
      telemetryManager.addVehicle(mockVehicle);
    });

    it('should include sensor data when available', () => {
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

      const telemetry = telemetryManager.getCurrentTelemetry('test-vehicle');
      
      expect(telemetry!.sensors).toBeDefined();
      expect(telemetry!.sensors!.gps.latitude).toBe(40.7128);
      expect(telemetry!.sensors!.ultrasonic.front).toBe(12.5);
      expect(telemetry!.sensors!.camera.objectsDetected).toContain('car');
    });

    it('should handle missing sensor data gracefully', () => {
      mockVehicle.hasSensors.mockReturnValue(false);
      
      const telemetry = telemetryManager.getCurrentTelemetry('test-vehicle');
      
      expect(telemetry!.sensors).toBeUndefined();
    });
  });

  describe('Mini Map Data Generation', () => {
    beforeEach(() => {
      telemetryManager.initialize();
      telemetryManager.addVehicle(mockVehicle);
    });

    it('should generate mini map data for vehicle', () => {
      const obstacles = [
        { id: 'obs1', position: new Vector3(5, 0, 3), size: new Vector3(2, 1, 2), type: 'static' }
      ];
      const waypoints = [
        { id: 'wp1', position: new Vector3(20, 0, 10), reached: false }
      ];

      const miniMapData = telemetryManager.generateMiniMapData('test-vehicle', obstacles, waypoints);
      
      expect(miniMapData).toBeDefined();
      expect(miniMapData!.vehiclePosition).toEqual(new Vector3(10, 0, 5));
      expect(miniMapData!.obstacles).toHaveLength(1);
      expect(miniMapData!.waypoints).toHaveLength(1);
    });

    it('should return null for non-existent vehicle', () => {
      const miniMapData = telemetryManager.generateMiniMapData('non-existent');
      expect(miniMapData).toBeNull();
    });
  });

  describe('Event Listeners', () => {
    let mockCallback: jest.Mock;

    beforeEach(() => {
      telemetryManager.initialize();
      telemetryManager.addVehicle(mockVehicle);
      mockCallback = jest.fn();
    });

    it('should add and notify listeners', () => {
      telemetryManager.addListener('test-vehicle', mockCallback);
      
      // Trigger telemetry update (would normally happen in update loop)
      const telemetry = telemetryManager.getCurrentTelemetry('test-vehicle');
      
      // Manually trigger listener for testing
      telemetryManager['notifyListeners']('test-vehicle', telemetry!);
      
      expect(mockCallback).toHaveBeenCalledWith(telemetry);
    });

    it('should remove listeners', () => {
      telemetryManager.addListener('test-vehicle', mockCallback);
      telemetryManager.removeListener('test-vehicle', mockCallback);
      
      const telemetry = telemetryManager.getCurrentTelemetry('test-vehicle');
      telemetryManager['notifyListeners']('test-vehicle', telemetry!);
      
      expect(mockCallback).not.toHaveBeenCalled();
    });

    it('should handle listener errors gracefully', () => {
      const errorCallback = jest.fn().mockImplementation(() => {
        throw new Error('Listener error');
      });
      
      telemetryManager.addListener('test-vehicle', errorCallback);
      
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      
      const telemetry = telemetryManager.getCurrentTelemetry('test-vehicle');
      telemetryManager['notifyListeners']('test-vehicle', telemetry!);
      
      expect(consoleSpy).toHaveBeenCalled();
      consoleSpy.mockRestore();
    });
  });

  describe('Configuration', () => {
    it('should set and get sample rate', () => {
      telemetryManager.setSampleRate(30);
      expect(telemetryManager.getSampleRate()).toBe(30);
    });

    it('should clamp sample rate to valid range', () => {
      telemetryManager.setSampleRate(0);
      expect(telemetryManager.getSampleRate()).toBe(1);
      
      telemetryManager.setSampleRate(200);
      expect(telemetryManager.getSampleRate()).toBe(120);
    });

    it('should update recorder sample rate when changed', () => {
      const recorder = telemetryManager.getRecorder();
      const setSampleRateSpy = jest.spyOn(recorder, 'setSampleRate');
      
      telemetryManager.setSampleRate(45);
      
      expect(setSampleRateSpy).toHaveBeenCalledWith(45);
    });
  });

  describe('Recording Integration', () => {
    beforeEach(() => {
      telemetryManager.initialize();
      telemetryManager.addVehicle(mockVehicle);
    });

    it('should provide access to recorder', () => {
      const recorder = telemetryManager.getRecorder();
      expect(recorder).toBeDefined();
      expect(typeof recorder.startRecording).toBe('function');
    });
  });

  describe('Lifecycle Management', () => {
    it('should stop telemetry collection', () => {
      telemetryManager.initialize();
      expect(telemetryManager.isRunning()).toBe(true);
      
      telemetryManager.stop();
      expect(telemetryManager.isRunning()).toBe(false);
    });

    it('should dispose of resources', () => {
      telemetryManager.initialize();
      telemetryManager.addVehicle(mockVehicle);
      
      telemetryManager.dispose();
      
      expect(telemetryManager.isRunning()).toBe(false);
      expect(telemetryManager.getVehicles()).toHaveLength(0);
    });
  });
});