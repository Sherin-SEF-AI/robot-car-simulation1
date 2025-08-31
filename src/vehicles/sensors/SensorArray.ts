import { Vector3, Quaternion } from 'three';
import { BaseSensor } from './BaseSensor';
import { UltrasonicSensor } from './UltrasonicSensor';
import { GPSSensor } from './GPSSensor';
import { CameraSensor } from './CameraSensor';
import { LIDARSensor } from './LIDARSensor';
import { SensorFusion } from './SensorFusion';
import {
  SensorReading,
  SensorArrayConfig,
  SensorConfig,
  UltrasonicConfig,
  GPSConfig,
  CameraConfig,
  LIDARConfig,
  SensorFusionData
} from './types';

/**
 * Manages an array of sensors for a vehicle
 * Handles sensor initialization, updates, and data fusion
 */
export class SensorArray {
  private sensors: Map<string, BaseSensor<any, any>> = new Map();
  private sensorFusion: SensorFusion;
  private config: SensorArrayConfig;
  private isInitialized: boolean = false;
  private lastUpdateTime: number = 0;

  constructor(config: SensorArrayConfig) {
    this.config = { ...config };
    this.sensorFusion = new SensorFusion();
  }

  /**
   * Initialize all sensors in the array
   */
  async initialize(): Promise<void> {
    // Clear existing sensors
    this.dispose();
    
    // Create and initialize sensors based on configuration
    for (const sensorConfig of this.config.sensors) {
      const sensor = this.createSensor(sensorConfig);
      if (sensor) {
        await sensor.initialize();
        this.sensors.set(sensorConfig.id, sensor);
      }
    }
    
    this.isInitialized = true;
  }

  /**
   * Create a sensor based on its configuration
   */
  private createSensor(config: SensorConfig): BaseSensor<any, any> | null {
    switch (config.type) {
      case 'ultrasonic':
        return new UltrasonicSensor(config as UltrasonicConfig);
      case 'gps':
        return new GPSSensor(config as GPSConfig);
      case 'camera':
        return new CameraSensor(config as CameraConfig);
      case 'lidar':
        return new LIDARSensor(config as LIDARConfig);
      default:
        console.warn(`Unknown sensor type: ${config.type}`);
        return null;
    }
  }

  /**
   * Update all sensors and perform data fusion
   */
  update(
    vehiclePosition: Vector3,
    vehicleRotation: Quaternion,
    vehicleVelocity: Vector3,
    deltaTime: number
  ): SensorFusionData | null {
    if (!this.isInitialized) return null;

    const currentTime = performance.now();
    
    // Update individual sensors
    const readings: SensorReading[] = [];
    for (const [sensorId, sensor] of this.sensors) {
      if (sensor.isActive()) {
        const reading = sensor.update(vehiclePosition, vehicleRotation, vehicleVelocity, deltaTime);
        if (reading) {
          readings.push(reading);
          this.sensorFusion.addReading(reading);
        }
      }
    }

    // Perform sensor fusion if enabled
    let fusionData: SensorFusionData | null = null;
    if (this.config.fusionEnabled) {
      const fusionUpdateInterval = 1000 / this.config.fusionUpdateRate;
      if (currentTime - this.lastUpdateTime >= fusionUpdateInterval) {
        fusionData = this.sensorFusion.fuse(vehiclePosition, vehicleVelocity);
        this.lastUpdateTime = currentTime;
      }
    }

    return fusionData;
  }

  /**
   * Get reading from a specific sensor
   */
  getSensorReading(sensorId: string): SensorReading | null {
    const sensor = this.sensors.get(sensorId);
    return sensor ? sensor.getReading() : null;
  }

  /**
   * Get all sensor readings
   */
  getAllReadings(): SensorReading[] {
    const readings: SensorReading[] = [];
    for (const sensor of this.sensors.values()) {
      const reading = sensor.getReading();
      if (reading) {
        readings.push(reading);
      }
    }
    return readings;
  }

  /**
   * Get readings by sensor type
   */
  getReadingsByType(type: string): SensorReading[] {
    return this.getAllReadings().filter(reading => reading.sensorType === type);
  }

  /**
   * Get the latest fusion data
   */
  getFusionData(): SensorFusionData | null {
    return this.sensorFusion.getLatestFusion();
  }

  /**
   * Get fusion history
   */
  getFusionHistory(): SensorFusionData[] {
    return this.sensorFusion.getHistory();
  }

  /**
   * Add a new sensor to the array
   */
  async addSensor(config: SensorConfig): Promise<boolean> {
    if (this.sensors.has(config.id)) {
      console.warn(`Sensor with ID ${config.id} already exists`);
      return false;
    }

    const sensor = this.createSensor(config);
    if (!sensor) return false;

    try {
      await sensor.initialize();
      this.sensors.set(config.id, sensor);
      
      // Update configuration
      this.config.sensors.push(config);
      
      return true;
    } catch (error) {
      console.error(`Failed to initialize sensor ${config.id}:`, error);
      return false;
    }
  }

  /**
   * Remove a sensor from the array
   */
  removeSensor(sensorId: string): boolean {
    const sensor = this.sensors.get(sensorId);
    if (!sensor) return false;

    sensor.dispose();
    this.sensors.delete(sensorId);
    
    // Update configuration
    this.config.sensors = this.config.sensors.filter(config => config.id !== sensorId);
    
    return true;
  }

  /**
   * Enable or disable a sensor
   */
  setSensorEnabled(sensorId: string, enabled: boolean): boolean {
    const sensor = this.sensors.get(sensorId);
    if (!sensor) return false;

    sensor.setEnabled(enabled);
    
    // Update configuration
    const config = this.config.sensors.find(config => config.id === sensorId);
    if (config) {
      config.enabled = enabled;
    }
    
    return true;
  }

  /**
   * Update sensor configuration
   */
  updateSensorConfig(sensorId: string, configUpdate: Partial<SensorConfig>): boolean {
    const sensor = this.sensors.get(sensorId);
    if (!sensor) return false;

    sensor.updateConfig(configUpdate);
    
    // Update stored configuration
    const config = this.config.sensors.find(config => config.id === sensorId);
    if (config) {
      Object.assign(config, configUpdate);
    }
    
    return true;
  }

  /**
   * Get sensor configuration
   */
  getSensorConfig(sensorId: string): SensorConfig | null {
    const sensor = this.sensors.get(sensorId);
    return sensor ? sensor.getConfig() : null;
  }

  /**
   * Get all sensor configurations
   */
  getAllSensorConfigs(): SensorConfig[] {
    return [...this.config.sensors];
  }

  /**
   * Get array configuration
   */
  getArrayConfig(): SensorArrayConfig {
    return { ...this.config };
  }

  /**
   * Update array configuration
   */
  updateArrayConfig(configUpdate: Partial<SensorArrayConfig>): void {
    this.config = { ...this.config, ...configUpdate };
  }

  /**
   * Enable or disable sensor fusion
   */
  setFusionEnabled(enabled: boolean): void {
    this.config.fusionEnabled = enabled;
  }

  /**
   * Set fusion update rate
   */
  setFusionUpdateRate(rate: number): void {
    this.config.fusionUpdateRate = Math.max(1, Math.min(100, rate)); // Clamp between 1-100 Hz
  }

  /**
   * Get list of active sensors
   */
  getActiveSensors(): string[] {
    const activeSensors: string[] = [];
    for (const [sensorId, sensor] of this.sensors) {
      if (sensor.isActive()) {
        activeSensors.push(sensorId);
      }
    }
    return activeSensors;
  }

  /**
   * Get list of available sensor types
   */
  getAvailableSensorTypes(): string[] {
    const types = new Set<string>();
    for (const sensor of this.sensors.values()) {
      types.add(sensor.getType());
    }
    return Array.from(types);
  }

  /**
   * Check if a sensor type is available
   */
  hasSensorType(type: string): boolean {
    return this.getAvailableSensorTypes().includes(type);
  }

  /**
   * Get sensor count by type
   */
  getSensorCountByType(type: string): number {
    return Array.from(this.sensors.values()).filter(sensor => sensor.getType() === type).length;
  }

  /**
   * Get total sensor count
   */
  getTotalSensorCount(): number {
    return this.sensors.size;
  }

  /**
   * Get sensor health status
   */
  getSensorHealth(): { [sensorId: string]: { active: boolean; lastReading: number | null } } {
    const health: { [sensorId: string]: { active: boolean; lastReading: number | null } } = {};
    
    for (const [sensorId, sensor] of this.sensors) {
      const reading = sensor.getReading();
      health[sensorId] = {
        active: sensor.isActive(),
        lastReading: reading ? reading.timestamp : null
      };
    }
    
    return health;
  }

  /**
   * Reset all sensors
   */
  reset(): void {
    for (const sensor of this.sensors.values()) {
      // Reset sensor state if method exists
      if ('reset' in sensor && typeof sensor.reset === 'function') {
        (sensor as any).reset();
      }
    }
    
    this.sensorFusion.clearReadings();
  }

  /**
   * Get diagnostic information
   */
  getDiagnostics(): {
    totalSensors: number;
    activeSensors: number;
    sensorTypes: string[];
    fusionEnabled: boolean;
    lastFusionUpdate: number | null;
  } {
    const fusionData = this.sensorFusion.getLatestFusion();
    
    return {
      totalSensors: this.sensors.size,
      activeSensors: this.getActiveSensors().length,
      sensorTypes: this.getAvailableSensorTypes(),
      fusionEnabled: this.config.fusionEnabled,
      lastFusionUpdate: fusionData ? fusionData.timestamp : null
    };
  }

  /**
   * Export sensor data for analysis
   */
  exportData(): {
    config: SensorArrayConfig;
    readings: SensorReading[];
    fusionHistory: SensorFusionData[];
  } {
    return {
      config: this.getArrayConfig(),
      readings: this.getAllReadings(),
      fusionHistory: this.getFusionHistory()
    };
  }

  /**
   * Set scene objects for LIDAR sensors (for raycasting)
   */
  setSceneObjects(objects: any[]): void {
    for (const sensor of this.sensors.values()) {
      if (sensor.getType() === 'lidar' && 'setSceneObjects' in sensor) {
        (sensor as any).setSceneObjects(objects);
      }
    }
  }

  /**
   * Get LIDAR sensor by ID
   */
  getLIDARSensor(sensorId: string): LIDARSensor | null {
    const sensor = this.sensors.get(sensorId);
    return (sensor && sensor.getType() === 'lidar') ? sensor as LIDARSensor : null;
  }

  /**
   * Get all LIDAR sensors
   */
  getAllLIDARSensors(): LIDARSensor[] {
    const lidarSensors: LIDARSensor[] = [];
    for (const sensor of this.sensors.values()) {
      if (sensor.getType() === 'lidar') {
        lidarSensors.push(sensor as LIDARSensor);
      }
    }
    return lidarSensors;
  }

  /**
   * Dispose of all sensors and clean up resources
   */
  dispose(): void {
    for (const sensor of this.sensors.values()) {
      sensor.dispose();
    }
    this.sensors.clear();
    this.sensorFusion.clearReadings();
    this.isInitialized = false;
  }
}