import { Vector3, Quaternion } from 'three';
import { SensorArray } from '../SensorArray';
import { SensorArrayConfig, UltrasonicConfig, GPSConfig, CameraConfig } from '../types';

describe('SensorArray', () => {
  let sensorArray: SensorArray;
  let config: SensorArrayConfig;

  beforeEach(() => {
    const ultrasonicConfig: UltrasonicConfig = {
      id: 'ultrasonic-front',
      type: 'ultrasonic',
      enabled: true,
      updateRate: 20,
      position: new Vector3(0, 0, 1),
      rotation: new Quaternion(),
      maxRange: 5.0,
      minRange: 0.1,
      beamAngle: Math.PI / 6,
      accuracy: 0.02
    };

    const gpsConfig: GPSConfig = {
      id: 'gps-main',
      type: 'gps',
      enabled: true,
      updateRate: 5,
      position: new Vector3(0, 1, 0),
      rotation: new Quaternion(),
      accuracy: 2.0,
      enableNoise: true,
      noiseLevel: 1.0
    };

    const cameraConfig: CameraConfig = {
      id: 'camera-front',
      type: 'camera',
      enabled: true,
      updateRate: 30,
      position: new Vector3(0, 0, 1),
      rotation: new Quaternion(),
      resolution: { width: 640, height: 480 },
      fieldOfView: Math.PI / 3,
      maxRange: 100,
      enableObjectDetection: true,
      detectionAccuracy: 0.8
    };

    config = {
      sensors: [ultrasonicConfig, gpsConfig, cameraConfig],
      fusionEnabled: true,
      fusionUpdateRate: 10
    };

    sensorArray = new SensorArray(config);
  });

  afterEach(() => {
    sensorArray.dispose();
  });

  describe('initialization', () => {
    it('should initialize all sensors successfully', async () => {
      await sensorArray.initialize();
      
      const diagnostics = sensorArray.getDiagnostics();
      expect(diagnostics.totalSensors).toBe(3);
      expect(diagnostics.activeSensors).toBe(3);
      expect(diagnostics.sensorTypes).toContain('ultrasonic');
      expect(diagnostics.sensorTypes).toContain('gps');
      expect(diagnostics.sensorTypes).toContain('camera');
    });

    it('should handle sensor initialization failures gracefully', async () => {
      // Create config with invalid sensor type
      const invalidConfig = {
        ...config,
        sensors: [
          ...config.sensors,
          {
            id: 'invalid-sensor',
            type: 'invalid',
            enabled: true,
            updateRate: 10,
            position: new Vector3(),
            rotation: new Quaternion()
          } as any
        ]
      };

      const invalidSensorArray = new SensorArray(invalidConfig);
      
      // Should not throw, but should skip invalid sensor
      await invalidSensorArray.initialize();
      
      const diagnostics = invalidSensorArray.getDiagnostics();
      expect(diagnostics.totalSensors).toBe(3); // Only valid sensors
      
      invalidSensorArray.dispose();
    });
  });

  describe('sensor management', () => {
    beforeEach(async () => {
      await sensorArray.initialize();
    });

    it('should get sensor readings', () => {
      const ultrasonicReading = sensorArray.getSensorReading('ultrasonic-front');
      const gpsReading = sensorArray.getSensorReading('gps-main');
      const cameraReading = sensorArray.getSensorReading('camera-front');

      // Initially null until first update
      expect(ultrasonicReading).toBeNull();
      expect(gpsReading).toBeNull();
      expect(cameraReading).toBeNull();
    });

    it('should get all sensor readings', () => {
      const allReadings = sensorArray.getAllReadings();
      expect(Array.isArray(allReadings)).toBe(true);
      expect(allReadings.length).toBe(0); // No readings until update
    });

    it('should get readings by type', () => {
      const ultrasonicReadings = sensorArray.getReadingsByType('ultrasonic');
      const gpsReadings = sensorArray.getReadingsByType('gps');
      const cameraReadings = sensorArray.getReadingsByType('camera');

      expect(Array.isArray(ultrasonicReadings)).toBe(true);
      expect(Array.isArray(gpsReadings)).toBe(true);
      expect(Array.isArray(cameraReadings)).toBe(true);
    });

    it('should check for sensor types', () => {
      expect(sensorArray.hasSensorType('ultrasonic')).toBe(true);
      expect(sensorArray.hasSensorType('gps')).toBe(true);
      expect(sensorArray.hasSensorType('camera')).toBe(true);
      expect(sensorArray.hasSensorType('lidar')).toBe(false);
    });

    it('should get sensor count by type', () => {
      expect(sensorArray.getSensorCountByType('ultrasonic')).toBe(1);
      expect(sensorArray.getSensorCountByType('gps')).toBe(1);
      expect(sensorArray.getSensorCountByType('camera')).toBe(1);
      expect(sensorArray.getSensorCountByType('lidar')).toBe(0);
    });

    it('should get total sensor count', () => {
      expect(sensorArray.getTotalSensorCount()).toBe(3);
    });
  });

  describe('sensor updates', () => {
    beforeEach(async () => {
      await sensorArray.initialize();
    });

    it('should update all sensors', () => {
      const vehiclePosition = new Vector3(10, 0, 20);
      const vehicleRotation = new Quaternion();
      const vehicleVelocity = new Vector3(5, 0, 0);

      const fusionData = sensorArray.update(
        vehiclePosition,
        vehicleRotation,
        vehicleVelocity,
        0.1
      );

      // Should return fusion data if fusion is enabled
      if (config.fusionEnabled) {
        expect(fusionData).not.toBeNull();
        expect(fusionData!.position).toBeInstanceOf(Vector3);
        expect(fusionData!.velocity).toBeInstanceOf(Vector3);
      }

      // Check that readings are now available
      const allReadings = sensorArray.getAllReadings();
      expect(allReadings.length).toBeGreaterThan(0);
    });

    it('should respect fusion update rate', () => {
      const vehiclePosition = new Vector3(10, 0, 20);
      const vehicleRotation = new Quaternion();
      const vehicleVelocity = new Vector3(5, 0, 0);

      // First update
      const fusionData1 = sensorArray.update(
        vehiclePosition,
        vehicleRotation,
        vehicleVelocity,
        0.01
      );

      // Immediate second update should not generate new fusion data
      const fusionData2 = sensorArray.update(
        new Vector3(11, 0, 20),
        vehicleRotation,
        vehicleVelocity,
        0.01
      );

      if (config.fusionEnabled && fusionData1 && fusionData2) {
        expect(fusionData2.timestamp).toBe(fusionData1.timestamp);
      }
    });
  });

  describe('sensor configuration', () => {
    beforeEach(async () => {
      await sensorArray.initialize();
    });

    it('should get sensor configurations', () => {
      const ultrasonicConfig = sensorArray.getSensorConfig('ultrasonic-front');
      const gpsConfig = sensorArray.getSensorConfig('gps-main');
      const cameraConfig = sensorArray.getSensorConfig('camera-front');

      expect(ultrasonicConfig).not.toBeNull();
      expect(gpsConfig).not.toBeNull();
      expect(cameraConfig).not.toBeNull();

      expect(ultrasonicConfig!.type).toBe('ultrasonic');
      expect(gpsConfig!.type).toBe('gps');
      expect(cameraConfig!.type).toBe('camera');
    });

    it('should get all sensor configurations', () => {
      const allConfigs = sensorArray.getAllSensorConfigs();
      expect(allConfigs).toHaveLength(3);
      
      const types = allConfigs.map(config => config.type);
      expect(types).toContain('ultrasonic');
      expect(types).toContain('gps');
      expect(types).toContain('camera');
    });

    it('should update sensor configuration', () => {
      const success = sensorArray.updateSensorConfig('ultrasonic-front', {
        maxRange: 10.0,
        enabled: false
      });

      expect(success).toBe(true);

      const updatedConfig = sensorArray.getSensorConfig('ultrasonic-front');
      expect(updatedConfig!.maxRange).toBe(10.0);
      expect(updatedConfig!.enabled).toBe(false);
    });

    it('should enable/disable sensors', () => {
      expect(sensorArray.setSensorEnabled('gps-main', false)).toBe(true);
      
      const config = sensorArray.getSensorConfig('gps-main');
      expect(config!.enabled).toBe(false);

      expect(sensorArray.setSensorEnabled('gps-main', true)).toBe(true);
      
      const enabledConfig = sensorArray.getSensorConfig('gps-main');
      expect(enabledConfig!.enabled).toBe(true);
    });
  });

  describe('dynamic sensor management', () => {
    beforeEach(async () => {
      await sensorArray.initialize();
    });

    it('should add new sensor', async () => {
      const newUltrasonicConfig: UltrasonicConfig = {
        id: 'ultrasonic-rear',
        type: 'ultrasonic',
        enabled: true,
        updateRate: 15,
        position: new Vector3(0, 0, -1),
        rotation: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI),
        maxRange: 3.0,
        minRange: 0.1,
        beamAngle: Math.PI / 4,
        accuracy: 0.03
      };

      const success = await sensorArray.addSensor(newUltrasonicConfig);
      expect(success).toBe(true);

      expect(sensorArray.getTotalSensorCount()).toBe(4);
      expect(sensorArray.getSensorCountByType('ultrasonic')).toBe(2);

      const newSensorConfig = sensorArray.getSensorConfig('ultrasonic-rear');
      expect(newSensorConfig).not.toBeNull();
      expect(newSensorConfig!.id).toBe('ultrasonic-rear');
    });

    it('should not add sensor with duplicate ID', async () => {
      const duplicateConfig: UltrasonicConfig = {
        id: 'ultrasonic-front', // Duplicate ID
        type: 'ultrasonic',
        enabled: true,
        updateRate: 15,
        position: new Vector3(0, 0, -1),
        rotation: new Quaternion(),
        maxRange: 3.0,
        minRange: 0.1,
        beamAngle: Math.PI / 4,
        accuracy: 0.03
      };

      const success = await sensorArray.addSensor(duplicateConfig);
      expect(success).toBe(false);
      expect(sensorArray.getTotalSensorCount()).toBe(3); // Should remain unchanged
    });

    it('should remove sensor', () => {
      const success = sensorArray.removeSensor('camera-front');
      expect(success).toBe(true);

      expect(sensorArray.getTotalSensorCount()).toBe(2);
      expect(sensorArray.hasSensorType('camera')).toBe(false);

      const removedConfig = sensorArray.getSensorConfig('camera-front');
      expect(removedConfig).toBeNull();
    });

    it('should not remove non-existent sensor', () => {
      const success = sensorArray.removeSensor('non-existent');
      expect(success).toBe(false);
      expect(sensorArray.getTotalSensorCount()).toBe(3); // Should remain unchanged
    });
  });

  describe('fusion configuration', () => {
    beforeEach(async () => {
      await sensorArray.initialize();
    });

    it('should get array configuration', () => {
      const arrayConfig = sensorArray.getArrayConfig();
      expect(arrayConfig.fusionEnabled).toBe(true);
      expect(arrayConfig.fusionUpdateRate).toBe(10);
      expect(arrayConfig.sensors).toHaveLength(3);
    });

    it('should update array configuration', () => {
      sensorArray.updateArrayConfig({
        fusionEnabled: false,
        fusionUpdateRate: 5
      });

      const updatedConfig = sensorArray.getArrayConfig();
      expect(updatedConfig.fusionEnabled).toBe(false);
      expect(updatedConfig.fusionUpdateRate).toBe(5);
    });

    it('should enable/disable fusion', () => {
      sensorArray.setFusionEnabled(false);
      expect(sensorArray.getArrayConfig().fusionEnabled).toBe(false);

      sensorArray.setFusionEnabled(true);
      expect(sensorArray.getArrayConfig().fusionEnabled).toBe(true);
    });

    it('should set fusion update rate', () => {
      sensorArray.setFusionUpdateRate(20);
      expect(sensorArray.getArrayConfig().fusionUpdateRate).toBe(20);

      // Should clamp to valid range
      sensorArray.setFusionUpdateRate(0);
      expect(sensorArray.getArrayConfig().fusionUpdateRate).toBe(1);

      sensorArray.setFusionUpdateRate(200);
      expect(sensorArray.getArrayConfig().fusionUpdateRate).toBe(100);
    });
  });

  describe('sensor health and diagnostics', () => {
    beforeEach(async () => {
      await sensorArray.initialize();
    });

    it('should get active sensors', () => {
      const activeSensors = sensorArray.getActiveSensors();
      expect(activeSensors).toHaveLength(3);
      expect(activeSensors).toContain('ultrasonic-front');
      expect(activeSensors).toContain('gps-main');
      expect(activeSensors).toContain('camera-front');
    });

    it('should get available sensor types', () => {
      const types = sensorArray.getAvailableSensorTypes();
      expect(types).toContain('ultrasonic');
      expect(types).toContain('gps');
      expect(types).toContain('camera');
    });

    it('should get sensor health status', () => {
      const health = sensorArray.getSensorHealth();
      
      expect(health).toHaveProperty('ultrasonic-front');
      expect(health).toHaveProperty('gps-main');
      expect(health).toHaveProperty('camera-front');

      Object.values(health).forEach(status => {
        expect(status).toHaveProperty('active');
        expect(status).toHaveProperty('lastReading');
        expect(typeof status.active).toBe('boolean');
      });
    });

    it('should get diagnostics', () => {
      const diagnostics = sensorArray.getDiagnostics();
      
      expect(diagnostics.totalSensors).toBe(3);
      expect(diagnostics.activeSensors).toBe(3);
      expect(diagnostics.sensorTypes).toHaveLength(3);
      expect(diagnostics.fusionEnabled).toBe(true);
      expect(diagnostics.lastFusionUpdate).toBeNull(); // No fusion data yet
    });
  });

  describe('data export', () => {
    beforeEach(async () => {
      await sensorArray.initialize();
    });

    it('should export sensor data', () => {
      // Generate some data first
      sensorArray.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(),
        0.1
      );

      const exportData = sensorArray.exportData();
      
      expect(exportData).toHaveProperty('config');
      expect(exportData).toHaveProperty('readings');
      expect(exportData).toHaveProperty('fusionHistory');

      expect(exportData.config.sensors).toHaveLength(3);
      expect(Array.isArray(exportData.readings)).toBe(true);
      expect(Array.isArray(exportData.fusionHistory)).toBe(true);
    });
  });

  describe('reset and disposal', () => {
    beforeEach(async () => {
      await sensorArray.initialize();
    });

    it('should reset all sensors', () => {
      // Generate some data first
      sensorArray.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(),
        0.1
      );

      // Reset
      sensorArray.reset();

      // Readings should be cleared
      const allReadings = sensorArray.getAllReadings();
      expect(allReadings).toHaveLength(0);

      const fusionData = sensorArray.getFusionData();
      expect(fusionData).toBeNull();
    });

    it('should dispose of all resources', () => {
      sensorArray.dispose();

      expect(sensorArray.getTotalSensorCount()).toBe(0);
      expect(sensorArray.getActiveSensors()).toHaveLength(0);
    });
  });

  describe('fusion data access', () => {
    beforeEach(async () => {
      await sensorArray.initialize();
    });

    it('should get fusion data', () => {
      // Initially no fusion data
      expect(sensorArray.getFusionData()).toBeNull();

      // Update to generate fusion data
      sensorArray.update(
        new Vector3(0, 0, 0),
        new Quaternion(),
        new Vector3(),
        0.2 // Ensure fusion update interval is met
      );

      const fusionData = sensorArray.getFusionData();
      if (config.fusionEnabled) {
        expect(fusionData).not.toBeNull();
        expect(fusionData!.position).toBeInstanceOf(Vector3);
        expect(fusionData!.velocity).toBeInstanceOf(Vector3);
      }
    });

    it('should get fusion history', () => {
      const history = sensorArray.getFusionHistory();
      expect(Array.isArray(history)).toBe(true);
      expect(history).toHaveLength(0); // Initially empty

      // Generate some fusion data
      for (let i = 0; i < 3; i++) {
        sensorArray.update(
          new Vector3(i, 0, 0),
          new Quaternion(),
          new Vector3(),
          0.2
        );
      }

      const updatedHistory = sensorArray.getFusionHistory();
      if (config.fusionEnabled) {
        expect(updatedHistory.length).toBeGreaterThan(0);
      }
    });
  });
});