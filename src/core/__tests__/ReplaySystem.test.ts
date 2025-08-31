import { ReplaySystem, PlaybackState } from '../ReplaySystem';
import { RecordingSession, RecordingFrame } from '../DataRecorder';
import { Vehicle } from '../../vehicles/Vehicle';
import { Environment } from '../../environment/Environment';
import { Vector3 } from 'three';

// Mock dependencies
jest.mock('../../vehicles/Vehicle');
jest.mock('../../environment/Environment');

describe('ReplaySystem', () => {
  let replaySystem: ReplaySystem;
  let mockSession: RecordingSession;
  let mockVehicle: jest.Mocked<Vehicle>;
  let mockEnvironment: jest.Mocked<Environment>;

  beforeEach(() => {
    replaySystem = new ReplaySystem();
    
    // Create mock vehicle
    mockVehicle = {
      id: 'test-vehicle',
      physics: {
        setPosition: jest.fn(),
        setRotation: jest.fn(),
        setVelocity: jest.fn()
      },
      controller: {
        setInputs: jest.fn()
      },
      telemetry: {
        setData: jest.fn()
      },
      sensors: {
        setSensorData: jest.fn()
      }
    } as any;

    // Create mock environment
    mockEnvironment = {
      weather: {
        setWeatherType: jest.fn(),
        setIntensity: jest.fn()
      },
      lighting: {
        setTimeOfDay: jest.fn(),
        setAmbientIntensity: jest.fn()
      },
      getDynamicObject: jest.fn().mockReturnValue({
        position: new Vector3(),
        rotation: new Vector3()
      })
    } as any;

    // Create mock session with test data
    mockSession = {
      id: 'test-session',
      name: 'Test Session',
      startTime: Date.now() - 10000,
      endTime: Date.now(),
      duration: 10000,
      frames: [
        {
          timestamp: 0,
          vehicles: [{
            id: 'test-vehicle',
            position: new Vector3(0, 0, 0),
            rotation: new Vector3(0, 0, 0),
            velocity: new Vector3(1, 0, 0),
            acceleration: new Vector3(0.1, 0, 0),
            steering: 0,
            throttle: 0.5,
            brake: 0,
            telemetry: { speed: 1, rpm: 2000, gear: 1, collisionDetected: false },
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
        },
        {
          timestamp: 5000,
          vehicles: [{
            id: 'test-vehicle',
            position: new Vector3(5, 0, 0),
            rotation: new Vector3(0, 0.1, 0),
            velocity: new Vector3(2, 0, 0),
            acceleration: new Vector3(0.2, 0, 0),
            steering: 0.1,
            throttle: 0.7,
            brake: 0,
            telemetry: { speed: 2, rpm: 2500, gear: 2, collisionDetected: false },
            sensorData: []
          }],
          environment: {
            weather: { type: 'clear', intensity: 0 },
            lighting: { timeOfDay: 12, ambientIntensity: 1 },
            dynamicObjects: []
          },
          cameraData: {
            activeCamera: 'main',
            position: new Vector3(5, 5, 10),
            target: new Vector3(5, 0, 0),
            fov: 75
          }
        },
        {
          timestamp: 10000,
          vehicles: [{
            id: 'test-vehicle',
            position: new Vector3(10, 0, 0),
            rotation: new Vector3(0, 0.2, 0),
            velocity: new Vector3(1.5, 0, 0),
            acceleration: new Vector3(-0.1, 0, 0),
            steering: -0.1,
            throttle: 0.3,
            brake: 0.2,
            telemetry: { speed: 1.5, rpm: 2200, gear: 2, collisionDetected: false },
            sensorData: []
          }],
          environment: {
            weather: { type: 'clear', intensity: 0 },
            lighting: { timeOfDay: 12, ambientIntensity: 1 },
            dynamicObjects: []
          },
          cameraData: {
            activeCamera: 'main',
            position: new Vector3(10, 5, 10),
            target: new Vector3(10, 0, 0),
            fov: 75
          }
        }
      ],
      metadata: {
        version: '1.0.0',
        environment: 'test',
        vehicleCount: 1,
        frameRate: 60,
        totalFrames: 3
      }
    };
  });

  describe('Session Loading', () => {
    it('should load session successfully', () => {
      expect(() => replaySystem.loadSession(mockSession)).not.toThrow();
      expect(replaySystem.getDuration()).toBe(10000);
    });

    it('should reset state when loading new session', () => {
      replaySystem.loadSession(mockSession);
      replaySystem.play();
      
      // Load another session
      const newSession = { ...mockSession, id: 'new-session' };
      replaySystem.loadSession(newSession);
      
      expect(replaySystem.getState()).toBe(PlaybackState.STOPPED);
      expect(replaySystem.getCurrentTime()).toBe(0);
    });

    it('should calculate analytics when loading session', () => {
      replaySystem.loadSession(mockSession);
      const analytics = replaySystem.getAnalytics();
      
      expect(analytics).not.toBeNull();
      expect(analytics!.maxSpeed).toBeGreaterThan(0);
      expect(analytics!.totalDistance).toBeGreaterThan(0);
    });
  });

  describe('Playback Controls', () => {
    beforeEach(() => {
      replaySystem.loadSession(mockSession);
      replaySystem.setVehicles([mockVehicle]);
      replaySystem.setEnvironment(mockEnvironment);
    });

    it('should start playback', () => {
      replaySystem.play();
      expect(replaySystem.getState()).toBe(PlaybackState.PLAYING);
    });

    it('should pause playback', () => {
      replaySystem.play();
      replaySystem.pause();
      expect(replaySystem.getState()).toBe(PlaybackState.PAUSED);
    });

    it('should stop playback and reset position', () => {
      replaySystem.play();
      replaySystem.stop();
      
      expect(replaySystem.getState()).toBe(PlaybackState.STOPPED);
      expect(replaySystem.getCurrentTime()).toBe(0);
    });

    it('should not play without loaded session', () => {
      const emptyReplaySystem = new ReplaySystem();
      emptyReplaySystem.play();
      expect(emptyReplaySystem.getState()).toBe(PlaybackState.STOPPED);
    });
  });

  describe('Seeking', () => {
    beforeEach(() => {
      replaySystem.loadSession(mockSession);
      replaySystem.setVehicles([mockVehicle]);
      replaySystem.setEnvironment(mockEnvironment);
    });

    it('should seek to specific time', () => {
      replaySystem.seek(5000);
      expect(replaySystem.getCurrentTime()).toBe(5000);
    });

    it('should clamp seek time to valid range', () => {
      replaySystem.seek(-1000);
      expect(replaySystem.getCurrentTime()).toBe(0);
      
      replaySystem.seek(15000);
      expect(replaySystem.getCurrentTime()).toBe(10000);
    });

    it('should apply correct frame when seeking', () => {
      replaySystem.seek(5000);
      
      // Should apply the middle frame
      expect(mockVehicle.physics.setPosition).toHaveBeenCalledWith(new Vector3(5, 0, 0));
      expect(mockVehicle.controller.setInputs).toHaveBeenCalledWith({
        steering: 0.1,
        throttle: 0.7,
        brake: 0
      });
    });
  });

  describe('Playback Speed', () => {
    beforeEach(() => {
      replaySystem.loadSession(mockSession);
    });

    it('should set playback speed', () => {
      replaySystem.setSpeed(2.0);
      // Speed is internal, but we can test it doesn't throw
      expect(() => replaySystem.setSpeed(2.0)).not.toThrow();
    });

    it('should clamp playback speed to valid range', () => {
      expect(() => replaySystem.setSpeed(0.05)).not.toThrow(); // Should clamp to 0.1
      expect(() => replaySystem.setSpeed(10)).not.toThrow(); // Should clamp to 5.0
    });
  });

  describe('Frame Updates', () => {
    beforeEach(() => {
      replaySystem.loadSession(mockSession);
      replaySystem.setVehicles([mockVehicle]);
      replaySystem.setEnvironment(mockEnvironment);
    });

    it('should update playback position during play', () => {
      replaySystem.play();
      
      // Simulate time passing
      const initialTime = replaySystem.getCurrentTime();
      replaySystem.update(16.67); // One frame at 60fps
      
      // Time should have advanced (though exact amount depends on internal timing)
      expect(replaySystem.getCurrentTime()).toBeGreaterThanOrEqual(initialTime);
    });

    it('should not update when paused', () => {
      replaySystem.play();
      replaySystem.pause();
      
      const timeBeforeUpdate = replaySystem.getCurrentTime();
      replaySystem.update(16.67);
      
      expect(replaySystem.getCurrentTime()).toBe(timeBeforeUpdate);
    });

    it('should not update when stopped', () => {
      const timeBeforeUpdate = replaySystem.getCurrentTime();
      replaySystem.update(16.67);
      
      expect(replaySystem.getCurrentTime()).toBe(timeBeforeUpdate);
    });

    it('should stop at end of session', () => {
      replaySystem.seek(9900); // Near the end
      replaySystem.play();
      
      // Update enough to reach the end
      replaySystem.update(200);
      
      expect(replaySystem.getState()).toBe(PlaybackState.STOPPED);
    });
  });

  describe('Vehicle State Application', () => {
    beforeEach(() => {
      replaySystem.loadSession(mockSession);
      replaySystem.setVehicles([mockVehicle]);
      replaySystem.setEnvironment(mockEnvironment);
    });

    it('should apply vehicle position and rotation', () => {
      replaySystem.seek(0);
      
      expect(mockVehicle.physics.setPosition).toHaveBeenCalledWith(new Vector3(0, 0, 0));
      expect(mockVehicle.physics.setRotation).toHaveBeenCalledWith(new Vector3(0, 0, 0));
      expect(mockVehicle.physics.setVelocity).toHaveBeenCalledWith(new Vector3(1, 0, 0));
    });

    it('should apply control inputs', () => {
      replaySystem.seek(0);
      
      expect(mockVehicle.controller.setInputs).toHaveBeenCalledWith({
        steering: 0,
        throttle: 0.5,
        brake: 0
      });
    });

    it('should apply telemetry data', () => {
      replaySystem.seek(0);
      
      expect(mockVehicle.telemetry.setData).toHaveBeenCalledWith({
        speed: 1,
        rpm: 2000,
        gear: 1,
        collisionDetected: false
      });
    });

    it('should apply sensor data', () => {
      replaySystem.seek(0);
      
      expect(mockVehicle.sensors.setSensorData).toHaveBeenCalledWith([]);
    });
  });

  describe('Environment State Application', () => {
    beforeEach(() => {
      replaySystem.loadSession(mockSession);
      replaySystem.setVehicles([mockVehicle]);
      replaySystem.setEnvironment(mockEnvironment);
    });

    it('should apply weather settings', () => {
      replaySystem.seek(0);
      
      expect(mockEnvironment.weather.setWeatherType).toHaveBeenCalledWith('clear');
      expect(mockEnvironment.weather.setIntensity).toHaveBeenCalledWith(0);
    });

    it('should apply lighting settings', () => {
      replaySystem.seek(0);
      
      expect(mockEnvironment.lighting.setTimeOfDay).toHaveBeenCalledWith(12);
      expect(mockEnvironment.lighting.setAmbientIntensity).toHaveBeenCalledWith(1);
    });
  });

  describe('Frame Update Callbacks', () => {
    beforeEach(() => {
      replaySystem.loadSession(mockSession);
      replaySystem.setVehicles([mockVehicle]);
      replaySystem.setEnvironment(mockEnvironment);
    });

    it('should call frame update callback', () => {
      const callback = jest.fn();
      replaySystem.setFrameUpdateCallback(callback);
      
      replaySystem.seek(0);
      
      expect(callback).toHaveBeenCalledWith(mockSession.frames[0]);
    });
  });

  describe('Analytics Calculation', () => {
    beforeEach(() => {
      replaySystem.loadSession(mockSession);
    });

    it('should calculate basic analytics', () => {
      const analytics = replaySystem.getAnalytics();
      
      expect(analytics).not.toBeNull();
      expect(analytics!.maxSpeed).toBe(2); // Max speed from test data
      expect(analytics!.averageSpeed).toBeGreaterThan(0);
      expect(analytics!.totalDistance).toBeGreaterThan(0);
      expect(analytics!.collisionCount).toBe(0);
    });

    it('should return null analytics for empty session', () => {
      const emptySession = { ...mockSession, frames: [] };
      replaySystem.loadSession(emptySession);
      
      const analytics = replaySystem.getAnalytics();
      expect(analytics).toBeNull();
    });
  });
});