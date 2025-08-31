import { Vector3, Quaternion } from 'three';
import { VehicleConfig } from '../../../vehicles/Vehicle';
import { SensorConfig } from '../../../vehicles/sensors/types';

export interface VehicleCustomizationConfig {
  appearance: {
    color: string;
    texture?: string;
    scale: Vector3;
    bodyType: 'sedan' | 'suv' | 'sports' | 'truck';
  };
  performance: {
    maxSpeed: number;
    acceleration: number;
    brakeForce: number;
    steeringAngle: number;
    mass: number;
  };
  sensors: SensorConfig[];
}

export interface ColorOption {
  name: string;
  value: string;
  preview: string;
}

export interface PerformanceParameter {
  key: keyof VehicleCustomizationConfig['performance'];
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  description: string;
}

export interface SensorTemplate {
  type: string;
  name: string;
  description: string;
  defaultConfig: Partial<SensorConfig>;
  icon: string;
}

export interface CustomizationPreset {
  id: string;
  name: string;
  description: string;
  config: VehicleCustomizationConfig;
  thumbnail?: string;
}

export interface VehicleCustomizerProps {
  initialConfig?: VehicleConfig;
  onConfigChange: (config: VehicleCustomizationConfig) => void;
  onPreview: (config: VehicleCustomizationConfig) => void;
  onSave: (config: VehicleCustomizationConfig, name: string) => void;
  onLoad: (presetId: string) => void;
  presets?: CustomizationPreset[];
  className?: string;
}