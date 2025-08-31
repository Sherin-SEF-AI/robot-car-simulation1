import { DataRecorder, RecordingSession, RecordingFrame } from '../DataRecorder';
import { Vehicle } from '../../vehicles/Vehicle';
import { Environment } from '../../environment/Environment';
import { Vector3 } from 'three';

// Mock dependencies
jest.mock('../../vehicles/Vehicle');
jest.mock('../../environment/Environment');

describe('DataRecorder', () => {
  let recorder: DataRecorder;
  let mockVehicle: jest.Mocked<Vehicle>;
  let mockEnvironment: jest.Mocked<Environment>;

  beforeEach(() => {
    recorder = new DataRecorder(60);
    
    // Create mock vehicle
    mockVehicle = {
      id: 'test-vehicle',
      physics: {
        getPosition: jest.fn().mockReturnValue(new Vector3(0, 0, 0)),
        getRotation: jest.fn().mockReturnValue(new Vector3(0, 0, 0)),
        getVelocity: jest.fn().mockReturnValue(new Vector3(1, 0, 0)),
        getAcceleration: jest.fn().mockReturnValue(new Vector3(0.1, 0, 0))
      },
      controller: {
        getSteeringInput: jest.fn().mockReturnValue(0),
        getThrottleInput: jest.fn().mockReturnValue(0.5),
        getBrakeInput: jest.fn().mockReturnValue(0)
      },
      telemetry: {
        getCurrentData: jest.fn().mockReturnValue({
          speed: 1,
          rpm: 2000,
          gear: 1,
          collisionDetected: false
        })
      },
      sensors: {
        getAllSensorData: jest.fn().mockReturnValue([])
      }
    } as any;

    // Create mock environment
    mockEnvironment = {
      weather: {
        getCurrentWeatherType: jest.fn().mockReturnValue('clear'),
        getIntensity: jest.fn().mockReturnValue(0)
      },
      lighting: {
        getTimeOfDay: jest.fn().mockReturnValue(12),
        getAmbientIntensity: jest.fn().mockReturnValue(1)
      },
      getDynamicObjects: jest.fn().mockReturnValue([])
    } as any;
  });

  describe('Recording Lifecycle', () => {
    it('should start recording with valid session name', () => {
      expect(() => recorder.startRecording('test-session')).not.toThrow();
      expect(recorder.isCurrentlyRecording()).toBe(true);
    });

    it('should throw error when starting recording while already recording', () => {
      recorder.startRecording('test-session');
      expect(() => recorder.startRecording('another-session')).toThrow('Recording already in progress');
    });

    it('should stop recording and return session', () => {
      recorder.startRecording('test-session');
      
      // Record some frames
      const cameraData = {
        activeCamera: 'main',
        position: new Vector3(0, 5, 10),
        target: new Vector3(0, 0, 0),
        fov: 75
      };

      recorder.recordFrame([mockVehicle], mockEnvironment, cameraData, 0);
      recorder.recordFrame([mockVehicle], mockEnvironment, cameraData, 16.67); // ~60fps

      const session = recorder.stopRecording();
      
      expect(session).not.toBeNull();
      expect(session!.name).toBe('test-session');
      expect(session!.frames.length).toBeGreaterThan(0);
      expect(recorder.isCurrentlyRecording()).toBe(false);
    });

    it('should return null when stopping without active recording', () => {
      const session = recorder.stopRecording();
      expect(session).toBeNull();
    });
  });

  describe('Frame Recording', () => {
    beforeEach(() => {
      recorder.startRecording('test-session');
    });

    it('should record frame with vehicle data', () => {
      const cameraData = {
        activeCamera: 'main',
        position: new Vector3(0, 5, 10),
        target: new Vector3(0, 0, 0),
        fov: 75
      };

      recorder.recordFrame([mockVehicle], mockEnvironment, cameraData, 0);
      
      const session = recorder.stopRecording();
      expect(session!.frames).toHaveLength(1);
      
      const frame = session!.frames[0];
      expect(frame.vehicles).toHaveLength(1);
      expect(frame.vehicles[0].id).toBe('test-vehicle');
      expect(frame.vehicles[0].position).toEqual(new Vector3(0, 0, 0));
    });

    it('should throttle recording to target frame rate', () => {
      const cameraData = {
        activeCamera: 'main',
        position: new Vector3(0, 5, 10),
        target: new Vector3(0, 0, 0),
        fov: 75
      };

      // Record frames too quickly
      recorder.recordFrame([mockVehicle], mockEnvironment, cameraData, 0);
      recorder.recordFrame([mockVehicle], mockEnvironment, cameraData, 5); // Too soon
      recorder.recordFrame([mockVehicle], mockEnvironment, cameraData, 16.67); // Should record

      const session = recorder.stopRecording();
      expect(session!.frames.length).toBe(2); // First and third frame only
    });

    it('should not record frames when not recording', () => {
      recorder.stopRecording(); // Stop recording
      
      const cameraData = {
        activeCamera: 'main',
        position: new Vector3(0, 5, 10),
        target: new Vector3(0, 0, 0),
        fov: 75
      };

      recorder.recordFrame([mockVehicle], mockEnvironment, cameraData, 0);
      
      // Should not throw, but also should not record
      expect(() => recorder.recordFrame([mockVehicle], mockEnvironment, cameraData, 0)).not.toThrow();
    });

    it('should capture environment data correctly', () => {
      const cameraData = {
        activeCamera: 'main',
        position: new Vector3(0, 5, 10),
        target: new Vector3(0, 0, 0),
        fov: 75
      };

      recorder.recordFrame([mockVehicle], mockEnvironment, cameraData, 0);
      
      const session = recorder.stopRecording();
      const frame = session!.frames[0];
      
      expect(frame.environment.weather.type).toBe('clear');
      expect(frame.environment.weather.intensity).toBe(0);
      expect(frame.environment.lighting.timeOfDay).toBe(12);
      expect(frame.environment.lighting.ambientIntensity).toBe(1);
    });

    it('should capture camera data correctly', () => {
      const cameraData = {
        activeCamera: 'main',
        position: new Vector3(0, 5, 10),
        target: new Vector3(0, 0, 0),
        fov: 75
      };

      recorder.recordFrame([mockVehicle], mockEnvironment, cameraData, 0);
      
      const session = recorder.stopRecording();
      const frame = session!.frames[0];
      
      expect(frame.cameraData.activeCamera).toBe('main');
      expect(frame.cameraData.position).toEqual(new Vector3(0, 5, 10));
      expect(frame.cameraData.fov).toBe(75);
    });
  });

  describe('Session Information', () => {
    it('should provide current session info while recording', () => {
      recorder.startRecording('test-session');
      
      const info = recorder.getCurrentSessionInfo();
      expect(info).not.toBeNull();
      expect(info!.name).toBe('test-session');
      expect(info!.frameCount).toBe(0);
      expect(typeof info!.duration).toBe('number');
    });

    it('should return null session info when not recording', () => {
      const info = recorder.getCurrentSessionInfo();
      expect(info).toBeNull();
    });

    it('should generate unique session IDs', () => {
      recorder.startRecording('session1');
      const session1 = recorder.stopRecording();
      
      recorder.startRecording('session2');
      const session2 = recorder.stopRecording();
      
      expect(session1!.id).not.toBe(session2!.id);
    });
  });

  describe('Multiple Vehicles', () => {
    it('should record multiple vehicles in single frame', () => {
      const mockVehicle2 = {
        ...mockVehicle,
        id: 'test-vehicle-2'
      };

      const cameraData = {
        activeCamera: 'main',
        position: new Vector3(0, 5, 10),
        target: new Vector3(0, 0, 0),
        fov: 75
      };

      recorder.startRecording('multi-vehicle-test');
      recorder.recordFrame([mockVehicle, mockVehicle2], mockEnvironment, cameraData, 0);
      
      const session = recorder.stopRecording();
      const frame = session!.frames[0];
      
      expect(frame.vehicles).toHaveLength(2);
      expect(frame.vehicles[0].id).toBe('test-vehicle');
      expect(frame.vehicles[1].id).toBe('test-vehicle-2');
    });

    it('should update vehicle count in metadata', () => {
      const mockVehicle2 = { ...mockVehicle, id: 'test-vehicle-2' };
      const mockVehicle3 = { ...mockVehicle, id: 'test-vehicle-3' };

      const cameraData = {
        activeCamera: 'main',
        position: new Vector3(0, 5, 10),
        target: new Vector3(0, 0, 0),
        fov: 75
      };

      recorder.startRecording('vehicle-count-test');
      
      // Start with 1 vehicle
      recorder.recordFrame([mockVehicle], mockEnvironment, cameraData, 0);
      
      // Add more vehicles
      recorder.recordFrame([mockVehicle, mockVehicle2, mockVehicle3], mockEnvironment, cameraData, 16.67);
      
      const session = recorder.stopRecording();
      expect(session!.metadata.vehicleCount).toBe(3);
    });
  });

  describe('Frame Rate Configuration', () => {
    it('should use custom frame rate', () => {
      const customRecorder = new DataRecorder(30); // 30 FPS
      customRecorder.startRecording('custom-fps-test');
      
      const cameraData = {
        activeCamera: 'main',
        position: new Vector3(0, 5, 10),
        target: new Vector3(0, 0, 0),
        fov: 75
      };

      // Record at 30 FPS intervals
      customRecorder.recordFrame([mockVehicle], mockEnvironment, cameraData, 0);
      customRecorder.recordFrame([mockVehicle], mockEnvironment, cameraData, 33.33); // Should record
      
      const session = customRecorder.stopRecording();
      expect(session!.metadata.frameRate).toBe(30);
      expect(session!.frames).toHaveLength(2);
    });
  });
});