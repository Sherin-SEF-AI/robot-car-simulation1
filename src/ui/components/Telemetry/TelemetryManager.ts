import { Vector3 } from 'three';
import { TelemetryData, MiniMapData, PerformanceMetrics } from './types';
import { TelemetryRecorder } from './TelemetryRecorder';
import { Vehicle, VehicleTelemetry } from '../../../vehicles/Vehicle';

export class TelemetryManager {
  private recorder: TelemetryRecorder;
  private vehicles: Map<string, Vehicle> = new Map();
  private performanceMonitor: PerformanceMonitor;
  private updateInterval: number | null = null;
  private sampleRate: number = 60; // Hz
  private isActive: boolean = false;
  private listeners: Map<string, ((data: TelemetryData) => void)[]> = new Map();

  constructor() {
    this.recorder = new TelemetryRecorder();
    this.performanceMonitor = new PerformanceMonitor();
  }

  /**
   * Initialize telemetry manager
   */
  initialize(): void {
    if (this.isActive) {
      return;
    }

    this.isActive = true;
    this.startUpdateLoop();
  }

  /**
   * Start the telemetry update loop
   */
  private startUpdateLoop(): void {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
    }

    const intervalMs = 1000 / this.sampleRate;
    this.updateInterval = window.setInterval(() => {
      this.updateTelemetry();
    }, intervalMs);
  }

  /**
   * Update telemetry data for all vehicles
   */
  private updateTelemetry(): void {
    if (!this.isActive) {
      return;
    }

    this.vehicles.forEach((vehicle, vehicleId) => {
      const telemetryData = this.collectTelemetryData(vehicle);
      
      // Add to recording if active
      if (this.recorder.getRecordingStatus().isRecording) {
        this.recorder.addDataPoint(telemetryData);
      }

      // Notify listeners
      this.notifyListeners(vehicleId, telemetryData);
    });
  }

  /**
   * Collect telemetry data from a vehicle
   */
  private collectTelemetryData(vehicle: Vehicle): TelemetryData {
    const vehicleTelemetry = vehicle.getTelemetry();
    const position = vehicle.getPosition();
    const velocity = vehicle.getVelocity();
    const speed = vehicle.getSpeed();
    const performanceMetrics = this.performanceMonitor.getMetrics();

    // Calculate acceleration (simplified - would need previous velocity for accurate calculation)
    const acceleration = new Vector3(0, 0, 0); // Placeholder

    // Extract sensor data if available
    let sensorData: TelemetryData['sensors'] = undefined;
    if (vehicle.hasSensors()) {
      const fusionData = vehicle.getSensorFusionData();
      if (fusionData) {
        sensorData = {
          gps: fusionData.gps ? {
            latitude: fusionData.gps.latitude,
            longitude: fusionData.gps.longitude,
            accuracy: fusionData.gps.accuracy
          } : { latitude: 0, longitude: 0, accuracy: 0 },
          ultrasonic: fusionData.ultrasonic ? {
            front: fusionData.ultrasonic.distances[0] || 0,
            rear: fusionData.ultrasonic.distances[1] || 0,
            left: fusionData.ultrasonic.distances[2] || 0,
            right: fusionData.ultrasonic.distances[3] || 0
          } : { front: 0, rear: 0, left: 0, right: 0 },
          camera: fusionData.camera ? {
            objectsDetected: fusionData.camera.detectedObjects || [],
            lanesDetected: fusionData.camera.lanesDetected || false
          } : { objectsDetected: [], lanesDetected: false }
        };
      }
    }

    return {
      timestamp: performance.now(),
      vehicleId: vehicle.getId(),
      position: position.clone(),
      velocity: velocity.clone(),
      speed: speed * 3.6, // Convert m/s to km/h
      acceleration,
      steering: 0, // Would need to get from vehicle controller
      throttle: 0, // Would need to get from vehicle controller
      brake: 0, // Would need to get from vehicle controller
      rpm: this.calculateRPM(speed, 1), // Simplified RPM calculation
      gear: this.calculateGear(speed), // Simplified gear calculation
      fuelLevel: 1.0, // Would get from vehicle
      engineTemperature: vehicleTelemetry.performance?.tireTemperature?.[0] || 85,
      tireTemperatures: vehicleTelemetry.performance?.tireTemperature || [25, 25, 25, 25],
      brakeTemperatures: vehicleTelemetry.performance?.brakeTemperature || [25, 25, 25, 25],
      damage: {
        engine: vehicleTelemetry.state.damage.engineDamage,
        tires: vehicleTelemetry.state.damage.tireDamage,
        suspension: vehicleTelemetry.state.damage.suspensionDamage,
        body: vehicleTelemetry.state.damage.bodyDamage,
        total: vehicleTelemetry.state.damage.totalDamage
      },
      sensors: sensorData,
      performance: {
        fps: performanceMetrics.fps,
        frameTime: performanceMetrics.frameTime,
        memoryUsage: performanceMetrics.memoryUsage
      }
    };
  }

  /**
   * Calculate RPM based on speed and gear (simplified)
   */
  private calculateRPM(speed: number, gear: number): number {
    const baseRPM = 800; // Idle RPM
    const maxRPM = 6000;
    const speedKmh = speed * 3.6;
    
    if (speedKmh < 1) {
      return baseRPM;
    }

    // Simplified RPM calculation
    const rpm = baseRPM + (speedKmh / 200) * (maxRPM - baseRPM);
    return Math.min(maxRPM, Math.max(baseRPM, rpm));
  }

  /**
   * Calculate gear based on speed (simplified automatic transmission)
   */
  private calculateGear(speed: number): number {
    const speedKmh = speed * 3.6;
    
    if (speedKmh < 1) return 0; // Neutral/Park
    if (speedKmh < 20) return 1;
    if (speedKmh < 40) return 2;
    if (speedKmh < 60) return 3;
    if (speedKmh < 80) return 4;
    if (speedKmh < 100) return 5;
    return 6;
  }

  /**
   * Generate mini-map data for a vehicle
   */
  generateMiniMapData(vehicleId: string, obstacles: any[] = [], waypoints: any[] = []): MiniMapData | null {
    const vehicle = this.vehicles.get(vehicleId);
    if (!vehicle) {
      return null;
    }

    const position = vehicle.getPosition();
    const rotation = vehicle.getRotation();

    // Convert quaternion to euler angle for 2D rotation
    const euler = new Vector3();
    // Extract Y rotation from quaternion for top-down view
    const yRotation = Math.atan2(2 * (rotation.w * rotation.y + rotation.x * rotation.z), 
                                 1 - 2 * (rotation.y * rotation.y + rotation.z * rotation.z));

    return {
      vehiclePosition: position.clone(),
      vehicleRotation: yRotation, // Y-axis rotation for top-down view
      obstacles: obstacles.map(obstacle => ({
        id: obstacle.id || 'unknown',
        position: obstacle.position || new Vector3(),
        size: obstacle.size || new Vector3(1, 1, 1),
        type: obstacle.type || 'static'
      })),
      waypoints: waypoints.map(waypoint => ({
        id: waypoint.id || 'unknown',
        position: waypoint.position || new Vector3(),
        reached: waypoint.reached || false
      })),
      mapBounds: {
        min: new Vector3(-100, -10, -100),
        max: new Vector3(100, 10, 100)
      }
    };
  }

  /**
   * Add a vehicle to telemetry monitoring
   */
  addVehicle(vehicle: Vehicle): void {
    this.vehicles.set(vehicle.getId(), vehicle);
  }

  /**
   * Remove a vehicle from telemetry monitoring
   */
  removeVehicle(vehicleId: string): void {
    this.vehicles.delete(vehicleId);
    this.listeners.delete(vehicleId);
  }

  /**
   * Get telemetry recorder
   */
  getRecorder(): TelemetryRecorder {
    return this.recorder;
  }

  /**
   * Add telemetry data listener
   */
  addListener(vehicleId: string, callback: (data: TelemetryData) => void): void {
    if (!this.listeners.has(vehicleId)) {
      this.listeners.set(vehicleId, []);
    }
    this.listeners.get(vehicleId)!.push(callback);
  }

  /**
   * Remove telemetry data listener
   */
  removeListener(vehicleId: string, callback: (data: TelemetryData) => void): void {
    const listeners = this.listeners.get(vehicleId);
    if (listeners) {
      const index = listeners.indexOf(callback);
      if (index > -1) {
        listeners.splice(index, 1);
      }
    }
  }

  /**
   * Notify listeners of telemetry updates
   */
  private notifyListeners(vehicleId: string, data: TelemetryData): void {
    const listeners = this.listeners.get(vehicleId);
    if (listeners) {
      listeners.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error('Error in telemetry listener:', error);
        }
      });
    }
  }

  /**
   * Set sample rate for telemetry collection
   */
  setSampleRate(rate: number): void {
    this.sampleRate = Math.max(1, Math.min(120, rate));
    this.recorder.setSampleRate(this.sampleRate);
    
    if (this.isActive) {
      this.startUpdateLoop();
    }
  }

  /**
   * Get current sample rate
   */
  getSampleRate(): number {
    return this.sampleRate;
  }

  /**
   * Get current telemetry data for a vehicle
   */
  getCurrentTelemetry(vehicleId: string): TelemetryData | null {
    const vehicle = this.vehicles.get(vehicleId);
    if (!vehicle) {
      return null;
    }
    return this.collectTelemetryData(vehicle);
  }

  /**
   * Get all monitored vehicles
   */
  getVehicles(): Vehicle[] {
    return Array.from(this.vehicles.values());
  }

  /**
   * Check if telemetry is active
   */
  isRunning(): boolean {
    return this.isActive;
  }

  /**
   * Stop telemetry collection
   */
  stop(): void {
    this.isActive = false;
    
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }

    // Stop any active recording
    this.recorder.stopRecording();
  }

  /**
   * Dispose of telemetry manager
   */
  dispose(): void {
    this.stop();
    this.vehicles.clear();
    this.listeners.clear();
  }
}

/**
 * Performance monitoring utility
 */
class PerformanceMonitor {
  private frameCount: number = 0;
  private lastTime: number = performance.now();
  private fps: number = 0;
  private frameTime: number = 0;
  private memoryUsage: number = 0;

  constructor() {
    this.startMonitoring();
  }

  private startMonitoring(): void {
    const updatePerformance = () => {
      const currentTime = performance.now();
      const deltaTime = currentTime - this.lastTime;
      
      this.frameCount++;
      this.frameTime = deltaTime;
      
      // Update FPS every second
      if (deltaTime >= 1000) {
        this.fps = Math.round((this.frameCount * 1000) / deltaTime);
        this.frameCount = 0;
        this.lastTime = currentTime;
      }

      // Update memory usage if available
      if ('memory' in performance) {
        const memory = (performance as any).memory;
        this.memoryUsage = Math.round(memory.usedJSHeapSize / 1024 / 1024);
      }

      requestAnimationFrame(updatePerformance);
    };

    requestAnimationFrame(updatePerformance);
  }

  getMetrics(): PerformanceMetrics {
    return {
      fps: this.fps,
      frameTime: this.frameTime,
      memoryUsage: this.memoryUsage,
      drawCalls: 0, // Would need renderer integration
      triangles: 0, // Would need renderer integration
      geometries: 0, // Would need renderer integration
      textures: 0 // Would need renderer integration
    };
  }
}