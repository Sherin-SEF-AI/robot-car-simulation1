import { Vector3 } from 'three';
import { RecordingSession, RecordingFrame, VehicleFrameData } from './DataRecorder';
import { Vehicle } from '../vehicles/Vehicle';
import { Environment } from '../environment/Environment';

export enum PlaybackState {
  STOPPED = 'stopped',
  PLAYING = 'playing',
  PAUSED = 'paused'
}

export interface PlaybackControls {
  play(): void;
  pause(): void;
  stop(): void;
  seek(time: number): void;
  setSpeed(speed: number): void;
  getCurrentTime(): number;
  getDuration(): number;
  getState(): PlaybackState;
}

export interface ReplayAnalytics {
  averageSpeed: number;
  maxSpeed: number;
  totalDistance: number;
  collisionCount: number;
  pathEfficiency: number;
  sensorAccuracy: number;
}

export class ReplaySystem implements PlaybackControls {
  private session: RecordingSession | null = null;
  private currentFrameIndex: number = 0;
  private playbackState: PlaybackState = PlaybackState.STOPPED;
  private playbackSpeed: number = 1.0;
  private lastUpdateTime: number = 0;
  private frameTime: number = 0;
  private vehicles: Map<string, Vehicle> = new Map();
  private environment: Environment | null = null;
  private onFrameUpdate?: (frame: RecordingFrame) => void;
  private analytics: ReplayAnalytics | null = null;

  constructor() {
    this.reset();
  }

  loadSession(session: RecordingSession): void {
    this.session = session;
    this.reset();
    this.calculateAnalytics();
  }

  setVehicles(vehicles: Vehicle[]): void {
    this.vehicles.clear();
    vehicles.forEach(vehicle => {
      this.vehicles.set(vehicle.id, vehicle);
    });
  }

  setEnvironment(environment: Environment): void {
    this.environment = environment;
  }

  setFrameUpdateCallback(callback: (frame: RecordingFrame) => void): void {
    this.onFrameUpdate = callback;
  }

  play(): void {
    if (!this.session || this.session.frames.length === 0) {
      return;
    }

    this.playbackState = PlaybackState.PLAYING;
    this.lastUpdateTime = Date.now();
  }

  pause(): void {
    this.playbackState = PlaybackState.PAUSED;
  }

  stop(): void {
    this.playbackState = PlaybackState.STOPPED;
    this.currentFrameIndex = 0;
    this.frameTime = 0;
  }

  seek(time: number): void {
    if (!this.session) {
      return;
    }

    const clampedTime = Math.max(0, Math.min(time, this.session.duration));
    this.frameTime = clampedTime;
    
    // Find the closest frame
    this.currentFrameIndex = this.session.frames.findIndex(
      frame => frame.timestamp >= clampedTime
    );
    
    if (this.currentFrameIndex === -1) {
      this.currentFrameIndex = this.session.frames.length - 1;
    }

    const frame = this.session.frames[this.currentFrameIndex];
    this.applyFrame(frame);
    
    // Notify callback
    if (this.onFrameUpdate) {
      this.onFrameUpdate(frame);
    }
  }

  setSpeed(speed: number): void {
    this.playbackSpeed = Math.max(0.1, Math.min(speed, 5.0));
  }

  getCurrentTime(): number {
    return this.frameTime;
  }

  getDuration(): number {
    return this.session?.duration || 0;
  }

  getState(): PlaybackState {
    return this.playbackState;
  }

  getAnalytics(): ReplayAnalytics | null {
    return this.analytics;
  }

  update(deltaTime: number): void {
    if (this.playbackState !== PlaybackState.PLAYING || !this.session) {
      return;
    }

    const now = Date.now();
    const realDeltaTime = now - this.lastUpdateTime;
    this.lastUpdateTime = now;

    // Advance frame time based on playback speed
    this.frameTime += realDeltaTime * this.playbackSpeed;

    // Find current frame
    while (
      this.currentFrameIndex < this.session.frames.length - 1 &&
      this.session.frames[this.currentFrameIndex + 1].timestamp <= this.frameTime
    ) {
      this.currentFrameIndex++;
    }

    // Check if we've reached the end
    if (this.currentFrameIndex >= this.session.frames.length - 1) {
      this.stop();
      return;
    }

    // Apply current frame
    const currentFrame = this.session.frames[this.currentFrameIndex];
    this.applyFrame(currentFrame);

    // Interpolate between frames for smooth playback
    if (this.currentFrameIndex < this.session.frames.length - 1) {
      const nextFrame = this.session.frames[this.currentFrameIndex + 1];
      const interpolationFactor = this.calculateInterpolationFactor(
        currentFrame,
        nextFrame
      );
      this.interpolateFrame(currentFrame, nextFrame, interpolationFactor);
    }

    // Notify callback
    if (this.onFrameUpdate) {
      this.onFrameUpdate(currentFrame);
    }
  }

  private applyFrame(frame: RecordingFrame): void {
    // Apply vehicle states
    frame.vehicles.forEach(vehicleData => {
      const vehicle = this.vehicles.get(vehicleData.id);
      if (vehicle) {
        this.applyVehicleData(vehicle, vehicleData);
      }
    });

    // Apply environment state
    if (this.environment) {
      this.applyEnvironmentData(this.environment, frame.environment);
    }
  }

  private applyVehicleData(vehicle: Vehicle, data: VehicleFrameData): void {
    try {
      // Convert plain objects back to Vector3
      const position = new Vector3(data.position.x, data.position.y, data.position.z);
      const rotation = new Vector3(data.rotation.x, data.rotation.y, data.rotation.z);
      const velocity = new Vector3(data.velocity.x, data.velocity.y, data.velocity.z);

      // Set position and rotation
      vehicle.physics.setPosition(position);
      vehicle.physics.setRotation(rotation);
      vehicle.physics.setVelocity(velocity);

      // Set control inputs
      vehicle.controller.setInputs({
        steering: data.steering,
        throttle: data.throttle,
        brake: data.brake
      });

      // Update telemetry
      vehicle.telemetry.setData(data.telemetry);

      // Update sensor data
      vehicle.sensors.setSensorData(data.sensorData);
    } catch (error) {
      console.warn(`Failed to apply vehicle data for ${data.id}:`, error);
    }
  }

  private applyEnvironmentData(environment: Environment, data: any): void {
    // Apply weather
    environment.weather.setWeatherType(data.weather.type);
    environment.weather.setIntensity(data.weather.intensity);

    // Apply lighting
    environment.lighting.setTimeOfDay(data.lighting.timeOfDay);
    environment.lighting.setAmbientIntensity(data.lighting.ambientIntensity);

    // Apply dynamic objects
    data.dynamicObjects.forEach((objData: any) => {
      const obj = environment.getDynamicObject(objData.id);
      if (obj) {
        const position = new Vector3(objData.position.x, objData.position.y, objData.position.z);
        const rotation = new Vector3(objData.rotation.x, objData.rotation.y, objData.rotation.z);
        obj.position.copy(position);
        obj.rotation.copy(rotation);
      }
    });
  }

  private calculateInterpolationFactor(
    currentFrame: RecordingFrame,
    nextFrame: RecordingFrame
  ): number {
    const frameDuration = nextFrame.timestamp - currentFrame.timestamp;
    const elapsed = this.frameTime - currentFrame.timestamp;
    return Math.max(0, Math.min(1, elapsed / frameDuration));
  }

  private interpolateFrame(
    currentFrame: RecordingFrame,
    nextFrame: RecordingFrame,
    factor: number
  ): void {
    // Interpolate vehicle positions for smooth playback
    currentFrame.vehicles.forEach((currentVehicle, index) => {
      const nextVehicle = nextFrame.vehicles[index];
      if (!nextVehicle) return;

      const vehicle = this.vehicles.get(currentVehicle.id);
      if (!vehicle) return;

      // Convert to Vector3 objects for interpolation
      const currentPos = new Vector3(currentVehicle.position.x, currentVehicle.position.y, currentVehicle.position.z);
      const nextPos = new Vector3(nextVehicle.position.x, nextVehicle.position.y, nextVehicle.position.z);
      const currentRot = new Vector3(currentVehicle.rotation.x, currentVehicle.rotation.y, currentVehicle.rotation.z);
      const nextRot = new Vector3(nextVehicle.rotation.x, nextVehicle.rotation.y, nextVehicle.rotation.z);

      // Interpolate position
      const interpolatedPosition = new Vector3().lerpVectors(currentPos, nextPos, factor);

      // Interpolate rotation
      const interpolatedRotation = new Vector3().lerpVectors(currentRot, nextRot, factor);

      vehicle.physics.setPosition(interpolatedPosition);
      vehicle.physics.setRotation(interpolatedRotation);
    });
  }

  private calculateAnalytics(): void {
    if (!this.session || this.session.frames.length === 0) {
      this.analytics = null;
      return;
    }

    let totalDistance = 0;
    let maxSpeed = 0;
    let speedSum = 0;
    let collisionCount = 0;
    let frameCount = 0;

    // Analyze each vehicle's performance
    const vehicleIds = new Set(
      this.session.frames[0].vehicles.map(v => v.id)
    );

    vehicleIds.forEach(vehicleId => {
      let lastPosition: Vector3 | null = null;
      
      this.session!.frames.forEach(frame => {
        const vehicleData = frame.vehicles.find(v => v.id === vehicleId);
        if (!vehicleData) return;

        const velocity = new Vector3(vehicleData.velocity.x, vehicleData.velocity.y, vehicleData.velocity.z);
        const speed = velocity.length();
        maxSpeed = Math.max(maxSpeed, speed);
        speedSum += speed;
        frameCount++;

        const position = new Vector3(vehicleData.position.x, vehicleData.position.y, vehicleData.position.z);
        if (lastPosition) {
          totalDistance += lastPosition.distanceTo(position);
        }
        lastPosition = position.clone();

        // Check for collisions (simplified)
        if (vehicleData.telemetry.collisionDetected) {
          collisionCount++;
        }
      });
    });

    const averageSpeed = frameCount > 0 ? speedSum / frameCount : 0;
    const duration = this.session.duration / 1000; // Convert to seconds
    const straightLineDistance = this.calculateStraightLineDistance();
    const pathEfficiency = straightLineDistance > 0 ? straightLineDistance / totalDistance : 0;

    this.analytics = {
      averageSpeed,
      maxSpeed,
      totalDistance,
      collisionCount,
      pathEfficiency,
      sensorAccuracy: this.calculateSensorAccuracy()
    };
  }

  private calculateStraightLineDistance(): number {
    if (!this.session || this.session.frames.length < 2) {
      return 0;
    }

    const firstFrame = this.session.frames[0];
    const lastFrame = this.session.frames[this.session.frames.length - 1];

    if (firstFrame.vehicles.length === 0 || lastFrame.vehicles.length === 0) {
      return 0;
    }

    const firstPos = new Vector3(
      firstFrame.vehicles[0].position.x,
      firstFrame.vehicles[0].position.y,
      firstFrame.vehicles[0].position.z
    );
    const lastPos = new Vector3(
      lastFrame.vehicles[0].position.x,
      lastFrame.vehicles[0].position.y,
      lastFrame.vehicles[0].position.z
    );
    return firstPos.distanceTo(lastPos);
  }

  private calculateSensorAccuracy(): number {
    // Simplified sensor accuracy calculation
    // In a real implementation, this would compare sensor readings with ground truth
    return 0.95; // Placeholder value
  }

  private reset(): void {
    this.currentFrameIndex = 0;
    this.frameTime = 0;
    this.playbackState = PlaybackState.STOPPED;
    this.lastUpdateTime = 0;
  }
}