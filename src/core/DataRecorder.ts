import { Vector3 } from 'three';
import { TelemetryData } from '../ui/components/Telemetry/types';
import { Vehicle } from '../vehicles/Vehicle';
import { Environment } from '../environment/Environment';

export interface RecordingFrame {
  timestamp: number;
  vehicles: VehicleFrameData[];
  environment: EnvironmentFrameData;
  cameraData: CameraFrameData;
}

export interface VehicleFrameData {
  id: string;
  position: Vector3;
  rotation: Vector3;
  velocity: Vector3;
  acceleration: Vector3;
  steering: number;
  throttle: number;
  brake: number;
  telemetry: TelemetryData;
  sensorData: any[];
}

export interface EnvironmentFrameData {
  weather: {
    type: string;
    intensity: number;
  };
  lighting: {
    timeOfDay: number;
    ambientIntensity: number;
  };
  dynamicObjects: any[];
}

export interface CameraFrameData {
  activeCamera: string;
  position: Vector3;
  target: Vector3;
  fov: number;
}

export interface RecordingSession {
  id: string;
  name: string;
  startTime: number;
  endTime: number;
  duration: number;
  frames: RecordingFrame[];
  metadata: {
    version: string;
    environment: string;
    vehicleCount: number;
    frameRate: number;
    totalFrames: number;
  };
}

export class DataRecorder {
  private isRecording: boolean = false;
  private currentSession: RecordingSession | null = null;
  private frames: RecordingFrame[] = [];
  private startTime: number = 0;
  private frameRate: number = 60;
  private lastFrameTime: number = 0;

  constructor(frameRate: number = 60) {
    this.frameRate = frameRate;
  }

  startRecording(sessionName: string): void {
    if (this.isRecording) {
      throw new Error('Recording already in progress');
    }

    this.isRecording = true;
    this.startTime = Date.now();
    this.lastFrameTime = 0;
    this.frames = [];

    this.currentSession = {
      id: this.generateSessionId(),
      name: sessionName,
      startTime: this.startTime,
      endTime: 0,
      duration: 0,
      frames: [],
      metadata: {
        version: '1.0.0',
        environment: '',
        vehicleCount: 0,
        frameRate: this.frameRate,
        totalFrames: 0
      }
    };
  }

  stopRecording(): RecordingSession | null {
    if (!this.isRecording || !this.currentSession) {
      return null;
    }

    this.isRecording = false;
    const endTime = Date.now();
    
    this.currentSession.endTime = endTime;
    this.currentSession.duration = endTime - this.startTime;
    this.currentSession.frames = [...this.frames];
    this.currentSession.metadata.totalFrames = this.frames.length;

    const session = this.currentSession;
    this.currentSession = null;
    this.frames = [];

    return session;
  }

  recordFrame(
    vehicles: Vehicle[],
    environment: Environment,
    cameraData: CameraFrameData,
    currentTime: number
  ): void {
    if (!this.isRecording) {
      return;
    }

    // Throttle recording to target frame rate
    const frameInterval = 1000 / this.frameRate;
    if (this.lastFrameTime > 0 && currentTime - this.lastFrameTime < frameInterval) {
      return;
    }

    try {
      const frame: RecordingFrame = {
        timestamp: currentTime - this.startTime,
        vehicles: vehicles.map(vehicle => this.captureVehicleData(vehicle)),
        environment: this.captureEnvironmentData(environment),
        cameraData: { ...cameraData }
      };

      this.frames.push(frame);
      this.lastFrameTime = currentTime;

      // Update metadata
      if (this.currentSession) {
        this.currentSession.metadata.vehicleCount = Math.max(
          this.currentSession.metadata.vehicleCount,
          vehicles.length
        );
      }
    } catch (error) {
      console.warn('Failed to record frame:', error);
      // Continue recording, just skip this frame
    }
  }

  private captureVehicleData(vehicle: Vehicle): VehicleFrameData {
    try {
      return {
        id: vehicle.id,
        position: vehicle.physics.getPosition().clone(),
        rotation: vehicle.physics.getRotation().clone(),
        velocity: vehicle.physics.getVelocity().clone(),
        acceleration: vehicle.physics.getAcceleration().clone(),
        steering: vehicle.controller.getSteeringInput(),
        throttle: vehicle.controller.getThrottleInput(),
        brake: vehicle.controller.getBrakeInput(),
        telemetry: vehicle.telemetry.getCurrentData(),
        sensorData: vehicle.sensors.getAllSensorData()
      };
    } catch (error) {
      // Return default data if vehicle data capture fails
      return {
        id: vehicle.id,
        position: new Vector3(0, 0, 0),
        rotation: new Vector3(0, 0, 0),
        velocity: new Vector3(0, 0, 0),
        acceleration: new Vector3(0, 0, 0),
        steering: 0,
        throttle: 0,
        brake: 0,
        telemetry: { speed: 0, rpm: 0, gear: 1, collisionDetected: false },
        sensorData: []
      };
    }
  }

  private captureEnvironmentData(environment: Environment): EnvironmentFrameData {
    try {
      return {
        weather: {
          type: environment.weather.getCurrentWeatherType(),
          intensity: environment.weather.getIntensity()
        },
        lighting: {
          timeOfDay: environment.lighting.getTimeOfDay(),
          ambientIntensity: environment.lighting.getAmbientIntensity()
        },
        dynamicObjects: environment.getDynamicObjects().map(obj => ({
          id: obj.id,
          position: obj.position.clone(),
          rotation: obj.rotation.clone()
        }))
      };
    } catch (error) {
      // Return default environment data if capture fails
      return {
        weather: { type: 'clear', intensity: 0 },
        lighting: { timeOfDay: 12, ambientIntensity: 1 },
        dynamicObjects: []
      };
    }
  }

  private generateSessionId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  isCurrentlyRecording(): boolean {
    return this.isRecording;
  }

  getCurrentSessionInfo(): { name: string; duration: number; frameCount: number } | null {
    if (!this.currentSession) {
      return null;
    }

    return {
      name: this.currentSession.name,
      duration: Date.now() - this.startTime,
      frameCount: this.frames.length
    };
  }
}