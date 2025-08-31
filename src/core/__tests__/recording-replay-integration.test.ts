import { DataRecorder } from '../DataRecorder';
import { ReplaySystem, PlaybackState } from '../ReplaySystem';
import { SessionManager } from '../SessionManager';
import { Vehicle } from '../../vehicles/Vehicle';
import { Environment } from '../../environment/Environment';
import { Vector3 } from 'three';

// Mock dependencies
jest.mock('../../vehicles/Vehicle');
jest.mock('../../environment/Environment');

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: jest.fn((key: string) => store[key] || null),
    setItem: jest.fn((key: string, value: string) => { store[key] = value; }),
    removeItem: jest.fn((key: string) => { delete store[key]; }),
    clear: jest.fn(() => { store = {}; }),
    get length() { return Object.keys(store).length; },
    key: jest.fn((index: number) => Object.keys(store)[index] || null)
  };
})();

Object.defineProperty(window, 'localStorage', { value: localStorageMock });

// Mock Blob.text method
global.Blob.prototype.text = jest.fn().mockResolvedValue('{"id":"test","name":"test"}');

describe('Recording and Replay Integration', () => {
  let recorder: DataRecorder;
  let replaySystem: ReplaySystem;
  let mockVehicle: jest.Mocked<Vehicle>;
  let mockEnvironment: jest.Mocked<Environment>;

  beforeEach(() => {
    localStorageMock.clear();
    jest.clearAllMocks();

    recorder = new DataRecorder(60);
    replaySystem = new ReplaySystem();

    // Create comprehensive mock vehicle
    mockVehicle = {
      id: 'integration-test-vehicle',
      physics: {
        getPosition: jest.fn(),
        getRotation: jest.fn(),
        getVelocity: jest.fn(),
        getAcceleration: jest.fn(),
        setPosition: jest.fn(),
        setRotation: jest.fn(),
        setVelocity: jest.fn()
      },
      controller: {
        getSteeringInput: jest.fn(),
        getThrottleInput: jest.fn(),
        getBrakeInput: jest.fn(),
        setInputs: jest.fn()
      },
      telemetry: {
        getCurrentData: jest.fn(),
        setData: jest.fn()
      },
      sensors: {
        getAllSensorData: jest.fn(),
        setSensorData: jest.fn()
      }
    } as any;

    // Create comprehensive mock environment
    mockEnvironment = {
      weather: {
        getCurrentWeatherType: jest.fn(),
        getIntensity: jest.fn(),
        setWeatherType: jest.fn(),
        setIntensity: jest.fn()
      },
      lighting: {
        getTimeOfDay: jest.fn(),
        getAmbientIntensity: jest.fn(),
        setTimeOfDay: jest.fn(),
        setAmbientIntensity: jest.fn()
      },
      getDynamicObjects: jest.fn(),
      getDynamicObject: jest.fn()
    } as any;
  });

  describe('Complete Recording and Replay Workflow', () => {
    it('should record, save, load, and replay a complete session', async () => {
      // Setup mock data for recording
      let currentPosition = new Vector3(0, 0, 0);
      let currentVelocity = new Vector3(1, 0, 0);
      let currentThrottle = 0.5;

      mockVehicle.physics.getPosition.mockImplementation(() => currentPosition.clone());
      mockVehicle.physics.getVelocity.mockImplementation(() => currentVelocity.clone());
      mockVehicle.physics.getRotation.mockReturnValue(new Vector3(0, 0, 0));
      mockVehicle.physics.getAcceleration.mockReturnValue(new Vector3(0.1, 0, 0));
      mockVehicle.controller.getThrottleInput.mockImplementation(() => currentThrottle);
      mockVehicle.controller.getSteeringInput.mockReturnValue(0);
      mockVehicle.controller.getBrakeInput.mockReturnValue(0);
      mockVehicle.telemetry.getCurrentData.mockReturnValue({
        speed: currentVelocity.length(),
        rpm: 2000,
        gear: 1,
        collisionDetected: false
      });
      mockVehicle.sensors.getAllSensorData.mockReturnValue([]);

      mockEnvironment.weather.getCurrentWeatherType.mockReturnValue('clear');
      mockEnvironment.weather.getIntensity.mockReturnValue(0);
      mockEnvironment.lighting.getTimeOfDay.mockReturnValue(12);
      mockEnvironment.lighting.getAmbientIntensity.mockReturnValue(1);
      mockEnvironment.getDynamicObjects.mockReturnValue([]);

      const cameraData = {
        activeCamera: 'main',
        position: new Vector3(0, 5, 10),
        target: new Vector3(0, 0, 0),
        fov: 75
      };

      // Step 1: Record a session
      recorder.startRecording('Integration Test Session');

      // Simulate vehicle movement over time
      const startTime = Date.now();
      for (let i = 0; i < 5; i++) {
        const time = startTime + i * 16.67; // 60 FPS
        
        // Update vehicle state for this frame
        const framePosition = new Vector3(i * 2, 0, 0);
        const frameVelocity = new Vector3(1 + i * 0.1, 0, 0);
        const frameThrottle = 0.5 + i * 0.1;

        // Update mocks to return current frame values
        mockVehicle.physics.getPosition.mockReturnValue(framePosition);
        mockVehicle.physics.getVelocity.mockReturnValue(frameVelocity);
        mockVehicle.controller.getThrottleInput.mockReturnValue(frameThrottle);

        recorder.recordFrame([mockVehicle], mockEnvironment, cameraData, time);
      }

      const recordedSession = recorder.stopRecording();
      expect(recordedSession).not.toBeNull();
      expect(recordedSession!.frames.length).toBeGreaterThan(0);

      // Step 2: Save the session
      await SessionManager.saveSession(recordedSession!);

      // Step 3: Load the session
      const loadedSession = await SessionManager.loadSession(recordedSession!.id);
      expect(loadedSession).not.toBeNull();
      expect(loadedSession!.id).toBe(recordedSession!.id);

      // Step 4: Set up replay system
      replaySystem.loadSession(loadedSession!);
      replaySystem.setVehicles([mockVehicle]);
      replaySystem.setEnvironment(mockEnvironment);

      // Step 5: Test replay functionality
      expect(replaySystem.getDuration()).toBe(loadedSession!.duration);
      expect(replaySystem.getState()).toBe(PlaybackState.STOPPED);

      // Test seeking to the beginning
      replaySystem.seek(0);
      
      // The seek should go to the first frame (timestamp 0)
      const firstFrame = loadedSession!.frames[0];
      const expectedPosition = new Vector3(
        firstFrame.vehicles[0].position.x,
        firstFrame.vehicles[0].position.y,
        firstFrame.vehicles[0].position.z
      );
      expect(mockVehicle.physics.setPosition).toHaveBeenCalledWith(expectedPosition);

      // Test playback
      replaySystem.play();
      expect(replaySystem.getState()).toBe(PlaybackState.PLAYING);

      // Test pause
      replaySystem.pause();
      expect(replaySystem.getState()).toBe(PlaybackState.PAUSED);

      // Test stop
      replaySystem.stop();
      expect(replaySystem.getState()).toBe(PlaybackState.STOPPED);
      expect(replaySystem.getCurrentTime()).toBe(0);
    });

    it('should maintain data fidelity through record-replay cycle', async () => {
      // Record with specific, verifiable data
      const testPosition = new Vector3(5, 2, -3);
      const testVelocity = new Vector3(2.5, 0, 1.2);
      const testRotation = new Vector3(0, 0.5, 0);
      const testSteering = 0.3;
      const testThrottle = 0.8;
      const testBrake = 0.1;

      mockVehicle.physics.getPosition.mockReturnValue(testPosition);
      mockVehicle.physics.getVelocity.mockReturnValue(testVelocity);
      mockVehicle.physics.getRotation.mockReturnValue(testRotation);
      mockVehicle.physics.getAcceleration.mockReturnValue(new Vector3(0.2, 0, 0.1));
      mockVehicle.controller.getSteeringInput.mockReturnValue(testSteering);
      mockVehicle.controller.getThrottleInput.mockReturnValue(testThrottle);
      mockVehicle.controller.getBrakeInput.mockReturnValue(testBrake);
      mockVehicle.telemetry.getCurrentData.mockReturnValue({
        speed: testVelocity.length(),
        rpm: 2500,
        gear: 2,
        collisionDetected: false
      });
      mockVehicle.sensors.getAllSensorData.mockReturnValue([
        { type: 'ultrasonic', distance: 5.5 },
        { type: 'camera', objects: ['car', 'tree'] }
      ]);

      mockEnvironment.weather.getCurrentWeatherType.mockReturnValue('rain');
      mockEnvironment.weather.getIntensity.mockReturnValue(0.7);
      mockEnvironment.lighting.getTimeOfDay.mockReturnValue(18);
      mockEnvironment.lighting.getAmbientIntensity.mockReturnValue(0.3);
      mockEnvironment.getDynamicObjects.mockReturnValue([
        { id: 'obj1', position: new Vector3(10, 0, 5), rotation: new Vector3(0, 1, 0) }
      ]);

      const cameraData = {
        activeCamera: 'drone',
        position: new Vector3(10, 15, 20),
        target: new Vector3(5, 2, -3),
        fov: 90
      };

      // Record single frame
      recorder.startRecording('Fidelity Test');
      recorder.recordFrame([mockVehicle], mockEnvironment, cameraData, 0);
      const session = recorder.stopRecording();

      // Save and reload
      await SessionManager.saveSession(session!);
      const reloadedSession = await SessionManager.loadSession(session!.id);

      // Verify data integrity
      expect(reloadedSession).not.toBeNull();
      const frame = reloadedSession!.frames[0];
      const vehicleData = frame.vehicles[0];

      expect(vehicleData.position).toEqual(testPosition);
      expect(vehicleData.velocity).toEqual(testVelocity);
      expect(vehicleData.rotation).toEqual(testRotation);
      expect(vehicleData.steering).toBe(testSteering);
      expect(vehicleData.throttle).toBe(testThrottle);
      expect(vehicleData.brake).toBe(testBrake);
      expect(vehicleData.sensorData).toEqual([
        { type: 'ultrasonic', distance: 5.5 },
        { type: 'camera', objects: ['car', 'tree'] }
      ]);

      expect(frame.environment.weather.type).toBe('rain');
      expect(frame.environment.weather.intensity).toBe(0.7);
      expect(frame.environment.lighting.timeOfDay).toBe(18);
      expect(frame.environment.lighting.ambientIntensity).toBe(0.3);

      expect(frame.cameraData.activeCamera).toBe('drone');
      expect(frame.cameraData.position).toEqual(new Vector3(10, 15, 20));
      expect(frame.cameraData.fov).toBe(90);

      // Test replay applies data correctly
      replaySystem.loadSession(reloadedSession!);
      replaySystem.setVehicles([mockVehicle]);
      replaySystem.setEnvironment(mockEnvironment);

      replaySystem.seek(0);

      expect(mockVehicle.physics.setPosition).toHaveBeenCalledWith(testPosition);
      expect(mockVehicle.physics.setVelocity).toHaveBeenCalledWith(testVelocity);
      expect(mockVehicle.controller.setInputs).toHaveBeenCalledWith({
        steering: testSteering,
        throttle: testThrottle,
        brake: testBrake
      });
      expect(mockEnvironment.weather.setWeatherType).toHaveBeenCalledWith('rain');
      expect(mockEnvironment.weather.setIntensity).toHaveBeenCalledWith(0.7);
    });
  });

  describe('Multi-Vehicle Recording and Replay', () => {
    it('should handle multiple vehicles correctly', async () => {
      const mockVehicle2 = {
        ...mockVehicle,
        id: 'vehicle-2'
      };

      // Setup different states for each vehicle
      const vehicle1Position = new Vector3(0, 0, 0);
      const vehicle2Position = new Vector3(10, 0, 5);
      
      mockVehicle.physics.getPosition.mockReturnValue(vehicle1Position);
      mockVehicle.physics.getVelocity.mockReturnValue(new Vector3(1, 0, 0));
      mockVehicle.controller.getThrottleInput.mockReturnValue(0.5);

      mockVehicle2.physics.getPosition.mockReturnValue(vehicle2Position);
      mockVehicle2.physics.getVelocity.mockReturnValue(new Vector3(-1, 0, 0));
      mockVehicle2.controller.getThrottleInput.mockReturnValue(0.3);

      // Common setup for both vehicles
      [mockVehicle, mockVehicle2].forEach(vehicle => {
        vehicle.physics.getRotation.mockReturnValue(new Vector3(0, 0, 0));
        vehicle.physics.getAcceleration.mockReturnValue(new Vector3(0, 0, 0));
        vehicle.controller.getSteeringInput.mockReturnValue(0);
        vehicle.controller.getBrakeInput.mockReturnValue(0);
        vehicle.telemetry.getCurrentData.mockReturnValue({
          speed: 1,
          rpm: 2000,
          gear: 1,
          collisionDetected: false
        });
        vehicle.sensors.getAllSensorData.mockReturnValue([]);
      });

      mockEnvironment.weather.getCurrentWeatherType.mockReturnValue('clear');
      mockEnvironment.weather.getIntensity.mockReturnValue(0);
      mockEnvironment.lighting.getTimeOfDay.mockReturnValue(12);
      mockEnvironment.lighting.getAmbientIntensity.mockReturnValue(1);
      mockEnvironment.getDynamicObjects.mockReturnValue([]);

      const cameraData = {
        activeCamera: 'main',
        position: new Vector3(5, 10, 15),
        target: new Vector3(5, 0, 2.5),
        fov: 75
      };

      // Record multi-vehicle session
      recorder.startRecording('Multi-Vehicle Test');
      recorder.recordFrame([mockVehicle, mockVehicle2], mockEnvironment, cameraData, 0);
      const session = recorder.stopRecording();

      expect(session!.frames[0].vehicles).toHaveLength(2);
      expect(session!.metadata.vehicleCount).toBe(2);

      // Save and replay
      await SessionManager.saveSession(session!);
      const loadedSession = await SessionManager.loadSession(session!.id);

      replaySystem.loadSession(loadedSession!);
      replaySystem.setVehicles([mockVehicle, mockVehicle2]);
      replaySystem.setEnvironment(mockEnvironment);

      replaySystem.seek(0);

      // Verify both vehicles are positioned correctly
      const recordedFrame = loadedSession!.frames[0];
      const expectedPos1 = new Vector3(
        recordedFrame.vehicles[0].position.x,
        recordedFrame.vehicles[0].position.y,
        recordedFrame.vehicles[0].position.z
      );
      const expectedPos2 = new Vector3(
        recordedFrame.vehicles[1].position.x,
        recordedFrame.vehicles[1].position.y,
        recordedFrame.vehicles[1].position.z
      );
      expect(mockVehicle.physics.setPosition).toHaveBeenCalledWith(expectedPos1);
      expect(mockVehicle2.physics.setPosition).toHaveBeenCalledWith(expectedPos2);
    });
  });

  describe('Export and Import Integration', () => {
    it('should export and import sessions maintaining full functionality', async () => {
      // Setup and record a session
      mockVehicle.physics.getPosition.mockReturnValue(new Vector3(1, 2, 3));
      mockVehicle.physics.getVelocity.mockReturnValue(new Vector3(0.5, 0, 0.2));
      mockVehicle.physics.getRotation.mockReturnValue(new Vector3(0, 0.1, 0));
      mockVehicle.physics.getAcceleration.mockReturnValue(new Vector3(0.1, 0, 0));
      mockVehicle.controller.getSteeringInput.mockReturnValue(0.2);
      mockVehicle.controller.getThrottleInput.mockReturnValue(0.6);
      mockVehicle.controller.getBrakeInput.mockReturnValue(0);
      mockVehicle.telemetry.getCurrentData.mockReturnValue({
        speed: 0.54,
        rpm: 2200,
        gear: 1,
        collisionDetected: false
      });
      mockVehicle.sensors.getAllSensorData.mockReturnValue([
        { type: 'gps', lat: 40.7128, lng: -74.0060 }
      ]);

      mockEnvironment.weather.getCurrentWeatherType.mockReturnValue('fog');
      mockEnvironment.weather.getIntensity.mockReturnValue(0.4);
      mockEnvironment.lighting.getTimeOfDay.mockReturnValue(6);
      mockEnvironment.lighting.getAmbientIntensity.mockReturnValue(0.2);
      mockEnvironment.getDynamicObjects.mockReturnValue([]);

      const cameraData = {
        activeCamera: 'first-person',
        position: new Vector3(1, 3, 3),
        target: new Vector3(2, 2, 3),
        fov: 60
      };

      recorder.startRecording('Export-Import Test');
      recorder.recordFrame([mockVehicle], mockEnvironment, cameraData, 0);
      const originalSession = recorder.stopRecording();

      // Save original session
      await SessionManager.saveSession(originalSession!);

      // Export as JSON
      const exportedBlob = await SessionManager.exportSession(originalSession!.id, 'JSON');
      expect(exportedBlob.type).toBe('application/json');

      // Create a proper session JSON for import
      const sessionForImport = JSON.stringify(originalSession);
      const importFile = new File([sessionForImport], 'exported-session.json', { type: 'application/json' });

      // Import the session
      const importedSession = await SessionManager.importSession(importFile);
      expect(importedSession.name).toBe(originalSession!.name);
      expect(importedSession.frames).toHaveLength(originalSession!.frames.length);

      // Test that imported session works in replay
      replaySystem.loadSession(importedSession);
      replaySystem.setVehicles([mockVehicle]);
      replaySystem.setEnvironment(mockEnvironment);

      replaySystem.seek(0);

      // Verify all data is preserved and applied correctly
      expect(mockVehicle.physics.setPosition).toHaveBeenCalledWith(new Vector3(1, 2, 3));
      expect(mockVehicle.physics.setVelocity).toHaveBeenCalledWith(new Vector3(0.5, 0, 0.2));
      expect(mockVehicle.controller.setInputs).toHaveBeenCalledWith({
        steering: 0.2,
        throttle: 0.6,
        brake: 0
      });
      expect(mockEnvironment.weather.setWeatherType).toHaveBeenCalledWith('fog');
      expect(mockEnvironment.weather.setIntensity).toHaveBeenCalledWith(0.4);
    });
  });

  describe('Performance and Reliability', () => {
    it('should handle large sessions efficiently', async () => {
      // Create a large session with many frames
      const frameCount = 1000;
      
      mockVehicle.physics.getPosition.mockImplementation(() => new Vector3(Math.random() * 100, 0, Math.random() * 100));
      mockVehicle.physics.getVelocity.mockImplementation(() => new Vector3(Math.random() * 5, 0, Math.random() * 5));
      mockVehicle.physics.getRotation.mockReturnValue(new Vector3(0, 0, 0));
      mockVehicle.physics.getAcceleration.mockReturnValue(new Vector3(0, 0, 0));
      mockVehicle.controller.getSteeringInput.mockImplementation(() => (Math.random() - 0.5) * 2);
      mockVehicle.controller.getThrottleInput.mockImplementation(() => Math.random());
      mockVehicle.controller.getBrakeInput.mockImplementation(() => Math.random() * 0.5);
      mockVehicle.telemetry.getCurrentData.mockReturnValue({
        speed: 2,
        rpm: 2000,
        gear: 1,
        collisionDetected: false
      });
      mockVehicle.sensors.getAllSensorData.mockReturnValue([]);

      mockEnvironment.weather.getCurrentWeatherType.mockReturnValue('clear');
      mockEnvironment.weather.getIntensity.mockReturnValue(0);
      mockEnvironment.lighting.getTimeOfDay.mockReturnValue(12);
      mockEnvironment.lighting.getAmbientIntensity.mockReturnValue(1);
      mockEnvironment.getDynamicObjects.mockReturnValue([]);

      const cameraData = {
        activeCamera: 'main',
        position: new Vector3(0, 5, 10),
        target: new Vector3(0, 0, 0),
        fov: 75
      };

      const startTime = Date.now();
      
      recorder.startRecording('Large Session Test');
      
      for (let i = 0; i < frameCount; i++) {
        recorder.recordFrame([mockVehicle], mockEnvironment, cameraData, i * 16.67);
      }
      
      const session = recorder.stopRecording();
      const recordingTime = Date.now() - startTime;

      expect(session!.frames.length).toBeGreaterThan(0);
      expect(recordingTime).toBeLessThan(5000); // Should complete within 5 seconds

      // Test save/load performance
      const saveStartTime = Date.now();
      await SessionManager.saveSession(session!);
      const saveTime = Date.now() - saveStartTime;

      const loadStartTime = Date.now();
      const loadedSession = await SessionManager.loadSession(session!.id);
      const loadTime = Date.now() - loadStartTime;

      expect(loadedSession).not.toBeNull();
      expect(saveTime).toBeLessThan(2000); // Should save within 2 seconds
      expect(loadTime).toBeLessThan(1000); // Should load within 1 second

      // Test replay initialization performance
      const replayStartTime = Date.now();
      replaySystem.loadSession(loadedSession!);
      const replayLoadTime = Date.now() - replayStartTime;

      expect(replayLoadTime).toBeLessThan(1000); // Should initialize within 1 second
      expect(replaySystem.getAnalytics()).not.toBeNull();
    });

    it('should handle errors gracefully throughout the pipeline', async () => {
      // Test recording with invalid data
      mockVehicle.physics.getPosition.mockImplementation(() => {
        throw new Error('Physics error');
      });

      recorder.startRecording('Error Test');
      
      // Should not throw, but should handle gracefully
      expect(() => {
        const cameraData = {
          activeCamera: 'main',
          position: new Vector3(0, 5, 10),
          target: new Vector3(0, 0, 0),
          fov: 75
        };
        recorder.recordFrame([mockVehicle], mockEnvironment, cameraData, 0);
      }).not.toThrow();

      // Test replay with missing vehicle
      const validSession = {
        id: 'error-test',
        name: 'Error Test',
        startTime: Date.now(),
        endTime: Date.now(),
        duration: 1000,
        frames: [{
          timestamp: 0,
          vehicles: [{
            id: 'missing-vehicle',
            position: new Vector3(0, 0, 0),
            rotation: new Vector3(0, 0, 0),
            velocity: new Vector3(0, 0, 0),
            acceleration: new Vector3(0, 0, 0),
            steering: 0,
            throttle: 0,
            brake: 0,
            telemetry: { speed: 0, rpm: 0, gear: 1, collisionDetected: false },
            sensorData: []
          }],
          environment: {
            weather: { type: 'clear', intensity: 0 },
            lighting: { timeOfDay: 12, ambientIntensity: 1 },
            dynamicObjects: []
          },
          cameraData: {
            activeCamera: 'main',
            position: new Vector3(0, 5, 10),
            target: new Vector3(0, 0, 0),
            fov: 75
          }
        }],
        metadata: {
          version: '1.0.0',
          environment: 'test',
          vehicleCount: 1,
          frameRate: 60,
          totalFrames: 1
        }
      };

      replaySystem.loadSession(validSession);
      replaySystem.setVehicles([]); // No vehicles provided

      // Should not throw when trying to replay
      expect(() => {
        replaySystem.seek(0);
        replaySystem.play();
        replaySystem.update(16.67);
      }).not.toThrow();
    });
  });
});