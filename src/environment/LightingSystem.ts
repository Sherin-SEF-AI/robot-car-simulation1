import * as THREE from 'three';
import { LightingConfig, DayNightConfig } from './types';

export class LightingSystem {
  private scene: THREE.Scene;
  private ambientLight: THREE.AmbientLight | null = null;
  private directionalLight: THREE.DirectionalLight | null = null;
  private shadowCamera: THREE.OrthographicCamera | null = null;
  private timeOfDay: number = 0.5; // 0 = midnight, 0.5 = noon, 1 = midnight
  private dayNightConfig: DayNightConfig | null = null;
  private cycleStartTime: number = 0;
  private baseAmbientIntensity: number = 0.4;
  private baseDirectionalIntensity: number = 0.8;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  /**
   * Set up lighting system with configuration
   */
  setup(config: LightingConfig): void {
    this.clear();
    this.baseAmbientIntensity = config.ambientIntensity;
    this.baseDirectionalIntensity = config.directionalIntensity;
    this.createAmbientLight(config);
    this.createDirectionalLight(config);
    
    if (config.dayNightCycle) {
      this.setupDayNightCycle(config.dayNightCycle);
    }
  }

  /**
   * Update lighting system (for day/night cycle)
   */
  update(deltaTime: number): void {
    if (this.dayNightConfig && this.dayNightConfig.enabled) {
      this.updateDayNightCycle(deltaTime);
    }
  }

  /**
   * Set time of day (0-1, where 0.5 is noon)
   */
  setTimeOfDay(time: number): void {
    this.timeOfDay = Math.max(0, Math.min(1, time));
    this.updateLightingForTime();
  }

  /**
   * Get current time of day
   */
  getTimeOfDay(): number {
    return this.timeOfDay;
  }

  /**
   * Enable or disable shadows
   */
  setShadowsEnabled(enabled: boolean): void {
    if (this.directionalLight) {
      this.directionalLight.castShadow = enabled;
    }
  }

  /**
   * Set ambient light intensity
   */
  setAmbientIntensity(intensity: number): void {
    if (this.ambientLight) {
      this.ambientLight.intensity = intensity;
    }
  }

  /**
   * Set directional light intensity
   */
  setDirectionalIntensity(intensity: number): void {
    if (this.directionalLight) {
      this.directionalLight.intensity = intensity;
    }
  }

  /**
   * Set directional light position
   */
  setDirectionalLightPosition(position: THREE.Vector3): void {
    if (this.directionalLight) {
      this.directionalLight.position.copy(position);
      this.directionalLight.target.position.set(0, 0, 0);
    }
  }

  /**
   * Clear all lights from the scene
   */
  clear(): void {
    if (this.ambientLight) {
      this.scene.remove(this.ambientLight);
      this.ambientLight = null;
    }

    if (this.directionalLight) {
      this.scene.remove(this.directionalLight);
      if (this.directionalLight.target) {
        this.scene.remove(this.directionalLight.target);
      }
      this.directionalLight = null;
    }

    this.shadowCamera = null;
  }

  /**
   * Get ambient light reference
   */
  getAmbientLight(): THREE.AmbientLight | null {
    return this.ambientLight;
  }

  /**
   * Get directional light reference
   */
  getDirectionalLight(): THREE.DirectionalLight | null {
    return this.directionalLight;
  }

  /**
   * Setup day/night cycle
   */
  setupDayNightCycle(config: DayNightConfig): void {
    this.dayNightConfig = { ...config };
    this.timeOfDay = config.startTime;
    this.cycleStartTime = performance.now();
    this.updateLightingForTime();
  }

  /**
   * Enable or disable day/night cycle
   */
  setDayNightCycleEnabled(enabled: boolean): void {
    if (this.dayNightConfig) {
      this.dayNightConfig.enabled = enabled;
      if (enabled) {
        this.cycleStartTime = performance.now();
      }
    }
  }

  /**
   * Set day/night cycle speed (duration in seconds)
   */
  setDayNightCycleDuration(duration: number): void {
    if (this.dayNightConfig) {
      this.dayNightConfig.cycleDuration = duration;
    }
  }

  /**
   * Apply weather lighting effects
   */
  applyWeatherEffects(lightingMultiplier: number): void {
    if (this.ambientLight) {
      this.ambientLight.intensity = this.baseAmbientIntensity * lightingMultiplier;
    }
    if (this.directionalLight) {
      this.directionalLight.intensity = this.baseDirectionalIntensity * lightingMultiplier;
    }
  }

  private createAmbientLight(config: LightingConfig): void {
    this.ambientLight = new THREE.AmbientLight(
      0xffffff,
      config.ambientIntensity || 0.4
    );
    this.scene.add(this.ambientLight);
  }

  private createDirectionalLight(config: LightingConfig): void {
    this.directionalLight = new THREE.DirectionalLight(
      0xffffff,
      config.directionalIntensity || 0.8
    );

    // Set position
    const position = config.directionalPosition || new THREE.Vector3(50, 100, 50);
    this.directionalLight.position.copy(position);
    this.directionalLight.target.position.set(0, 0, 0);

    // Configure shadows if enabled
    if (config.shadows) {
      this.directionalLight.castShadow = true;
      this.setupShadows();
    }

    this.scene.add(this.directionalLight);
    this.scene.add(this.directionalLight.target);
  }

  private setupShadows(): void {
    if (!this.directionalLight) return;

    // Configure shadow camera
    const shadowMapSize = 2048;
    const shadowCameraSize = 200;

    this.directionalLight.shadow.mapSize.width = shadowMapSize;
    this.directionalLight.shadow.mapSize.height = shadowMapSize;

    this.shadowCamera = this.directionalLight.shadow.camera as THREE.OrthographicCamera;
    this.shadowCamera.left = -shadowCameraSize;
    this.shadowCamera.right = shadowCameraSize;
    this.shadowCamera.top = shadowCameraSize;
    this.shadowCamera.bottom = -shadowCameraSize;
    this.shadowCamera.near = 0.1;
    this.shadowCamera.far = 500;

    // Improve shadow quality
    this.directionalLight.shadow.bias = -0.0001;
    this.directionalLight.shadow.normalBias = 0.02;
  }

  private updateDayNightCycle(deltaTime: number): void {
    if (!this.dayNightConfig) return;

    const elapsed = (performance.now() - this.cycleStartTime) / 1000; // seconds
    const cycleProgress = (elapsed / this.dayNightConfig.cycleDuration) % 1;
    this.timeOfDay = (this.dayNightConfig.startTime + cycleProgress) % 1;
    
    this.updateLightingForTime();
  }

  private updateLightingForTime(): void {
    if (!this.ambientLight || !this.directionalLight) return;

    // Calculate sun position based on time of day
    const sunAngle = (this.timeOfDay - 0.5) * Math.PI; // -π/2 to π/2
    const sunHeight = Math.sin(sunAngle * 2); // -1 to 1
    const sunIntensity = Math.max(0, sunHeight);

    // Update directional light intensity and color
    const dayColor = new THREE.Color(0xffffff);
    const sunsetColor = new THREE.Color(0xff8844);
    const nightColor = new THREE.Color(0x4444ff);

    let lightColor: THREE.Color;
    let ambientIntensity: number;
    let directionalIntensity: number;

    if (sunHeight > 0.5) {
      // Day time
      lightColor = dayColor;
      ambientIntensity = this.baseAmbientIntensity * 1.5;
      directionalIntensity = this.baseDirectionalIntensity * 1.2;
    } else if (sunHeight > -0.2) {
      // Sunset/sunrise
      const t = (sunHeight + 0.2) / 0.7; // 0 to 1
      lightColor = sunsetColor.clone().lerp(dayColor, t);
      ambientIntensity = this.baseAmbientIntensity * (0.5 + 0.5 * t);
      directionalIntensity = this.baseDirectionalIntensity * (0.3 + 0.7 * t);
    } else {
      // Night time
      lightColor = nightColor;
      ambientIntensity = this.baseAmbientIntensity * 0.3;
      directionalIntensity = this.baseDirectionalIntensity * 0.1;
    }

    this.directionalLight.color = lightColor;
    this.directionalLight.intensity = directionalIntensity;
    this.ambientLight.intensity = ambientIntensity;

    // Update sun position
    const distance = 200;
    const x = Math.cos(sunAngle) * distance;
    const y = Math.abs(Math.sin(sunAngle)) * distance;
    const z = Math.sin(sunAngle) * distance * 0.3;

    this.directionalLight.position.set(x, y, z);
  }
}