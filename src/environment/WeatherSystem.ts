import * as THREE from 'three';
import { WeatherConfig, WeatherType, WeatherEffects } from './types';

export class WeatherSystem {
  private scene: THREE.Scene;
  private renderer: THREE.WebGLRenderer;
  private currentWeather: WeatherType = 'clear';
  private weatherEffects: WeatherEffects;
  private rainSystem: THREE.Points | null = null;
  private fogSystem: THREE.Fog | null = null;
  private windDirection: THREE.Vector3 = new THREE.Vector3(1, 0, 0);
  private windStrength: number = 0;
  private transitionDuration: number = 5000; // 5 seconds
  private transitionStartTime: number = 0;
  private isTransitioning: boolean = false;
  private previousWeather: WeatherType = 'clear';

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.weatherEffects = {
      visibility: 1.0,
      frictionMultiplier: 1.0,
      lightingMultiplier: 1.0,
      windStrength: 0,
      windDirection: new THREE.Vector3(1, 0, 0),
      precipitation: 0,
      temperature: 20 // Celsius
    };
  }

  /**
   * Set weather configuration
   */
  setWeather(weatherType: WeatherType, config?: Partial<WeatherConfig>): void {
    if (this.currentWeather === weatherType && !this.isTransitioning) {
      return;
    }

    this.previousWeather = this.currentWeather;
    this.currentWeather = weatherType;
    this.isTransitioning = true;
    this.transitionStartTime = performance.now();

    this.applyWeatherEffects(weatherType, config);
  }

  /**
   * Get current weather type
   */
  getCurrentWeather(): WeatherType {
    return this.currentWeather;
  }

  /**
   * Get current weather effects for physics integration
   */
  getWeatherEffects(): WeatherEffects {
    return { ...this.weatherEffects };
  }

  /**
   * Update weather system
   */
  update(deltaTime: number): void {
    if (this.isTransitioning) {
      this.updateTransition();
    }

    this.updateRainSystem(deltaTime);
    this.updateWindEffects(deltaTime);
  }

  /**
   * Set wind parameters
   */
  setWind(direction: THREE.Vector3, strength: number): void {
    this.windDirection.copy(direction).normalize();
    this.windStrength = Math.max(0, Math.min(1, strength));
    this.weatherEffects.windDirection = this.windDirection.clone();
    this.weatherEffects.windStrength = this.windStrength;
  }

  /**
   * Get visibility factor (0-1)
   */
  getVisibility(): number {
    return this.weatherEffects.visibility;
  }

  /**
   * Get friction multiplier for physics
   */
  getFrictionMultiplier(): number {
    return this.weatherEffects.frictionMultiplier;
  }

  /**
   * Clear all weather effects
   */
  clear(): void {
    this.clearRainSystem();
    this.clearFogSystem();
    this.currentWeather = 'clear';
    this.isTransitioning = false;
    this.resetWeatherEffects();
  }

  private applyWeatherEffects(weatherType: WeatherType, config?: Partial<WeatherConfig>): void {
    switch (weatherType) {
      case 'clear':
        this.applyClearWeather(config);
        break;
      case 'rain':
        this.applyRainWeather(config);
        break;
      case 'fog':
        this.applyFogWeather(config);
        break;
      case 'storm':
        this.applyStormWeather(config);
        break;
      case 'snow':
        this.applySnowWeather(config);
        break;
    }
  }

  private applyClearWeather(config?: Partial<WeatherConfig>): void {
    this.clearRainSystem();
    this.clearFogSystem();
    
    this.weatherEffects.visibility = 1.0;
    this.weatherEffects.frictionMultiplier = 1.0;
    this.weatherEffects.lightingMultiplier = 1.0;
    this.weatherEffects.precipitation = 0;
    this.weatherEffects.temperature = config?.temperature || 20;
    this.setWind(new THREE.Vector3(1, 0, 0), config?.windStrength || 0.1);
  }

  private applyRainWeather(config?: Partial<WeatherConfig>): void {
    this.clearFogSystem();
    this.createRainSystem(config?.intensity || 0.5);
    
    const intensity = config?.intensity || 0.5;
    this.weatherEffects.visibility = Math.max(0.3, 1.0 - intensity * 0.4);
    this.weatherEffects.frictionMultiplier = Math.max(0.4, 1.0 - intensity * 0.6);
    this.weatherEffects.lightingMultiplier = Math.max(0.6, 1.0 - intensity * 0.3);
    this.weatherEffects.precipitation = intensity;
    this.weatherEffects.temperature = config?.temperature || 15;
    this.setWind(new THREE.Vector3(1, 0, 0.2), config?.windStrength || 0.3);
  }

  private applyFogWeather(config?: Partial<WeatherConfig>): void {
    this.clearRainSystem();
    this.createFogSystem(config?.intensity || 0.7);
    
    const intensity = config?.intensity || 0.7;
    this.weatherEffects.visibility = Math.max(0.1, 1.0 - intensity * 0.8);
    this.weatherEffects.frictionMultiplier = Math.max(0.8, 1.0 - intensity * 0.2);
    this.weatherEffects.lightingMultiplier = Math.max(0.4, 1.0 - intensity * 0.5);
    this.weatherEffects.precipitation = 0;
    this.weatherEffects.temperature = config?.temperature || 10;
    this.setWind(new THREE.Vector3(0.5, 0, 1), config?.windStrength || 0.1);
  }

  private applyStormWeather(config?: Partial<WeatherConfig>): void {
    this.clearFogSystem();
    this.createRainSystem(config?.intensity || 0.9);
    
    const intensity = config?.intensity || 0.9;
    this.weatherEffects.visibility = Math.max(0.2, 1.0 - intensity * 0.6);
    this.weatherEffects.frictionMultiplier = Math.max(0.3, 1.0 - intensity * 0.7);
    this.weatherEffects.lightingMultiplier = Math.max(0.3, 1.0 - intensity * 0.6);
    this.weatherEffects.precipitation = intensity;
    this.weatherEffects.temperature = config?.temperature || 12;
    this.setWind(new THREE.Vector3(1, 0, 0.5), config?.windStrength || 0.8);
  }

  private applySnowWeather(config?: Partial<WeatherConfig>): void {
    this.clearFogSystem();
    this.createSnowSystem(config?.intensity || 0.4);
    
    const intensity = config?.intensity || 0.4;
    this.weatherEffects.visibility = Math.max(0.4, 1.0 - intensity * 0.5);
    this.weatherEffects.frictionMultiplier = Math.max(0.2, 1.0 - intensity * 0.8);
    this.weatherEffects.lightingMultiplier = Math.max(0.7, 1.0 - intensity * 0.2);
    this.weatherEffects.precipitation = intensity;
    this.weatherEffects.temperature = config?.temperature || -2;
    this.setWind(new THREE.Vector3(0.8, 0, 0.3), config?.windStrength || 0.2);
  }

  private createRainSystem(intensity: number): void {
    this.clearRainSystem();

    const particleCount = Math.floor(intensity * 10000);
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const velocities = new Float32Array(particleCount * 3);

    // Create rain particles
    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;
      
      // Random position in a large area above the scene
      positions[i3] = (Math.random() - 0.5) * 400;
      positions[i3 + 1] = Math.random() * 200 + 100;
      positions[i3 + 2] = (Math.random() - 0.5) * 400;

      // Downward velocity with some wind effect
      velocities[i3] = this.windDirection.x * this.windStrength * 10;
      velocities[i3 + 1] = -50 - Math.random() * 50;
      velocities[i3 + 2] = this.windDirection.z * this.windStrength * 10;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));

    const material = new THREE.PointsMaterial({
      color: 0x87CEEB,
      size: 0.5,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending
    });

    this.rainSystem = new THREE.Points(geometry, material);
    this.scene.add(this.rainSystem);
  }

  private createSnowSystem(intensity: number): void {
    this.clearRainSystem();

    const particleCount = Math.floor(intensity * 5000);
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const velocities = new Float32Array(particleCount * 3);

    // Create snow particles
    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;
      
      positions[i3] = (Math.random() - 0.5) * 400;
      positions[i3 + 1] = Math.random() * 200 + 100;
      positions[i3 + 2] = (Math.random() - 0.5) * 400;

      // Slower falling speed for snow
      velocities[i3] = this.windDirection.x * this.windStrength * 5;
      velocities[i3 + 1] = -10 - Math.random() * 15;
      velocities[i3 + 2] = this.windDirection.z * this.windStrength * 5;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));

    const material = new THREE.PointsMaterial({
      color: 0xFFFFFF,
      size: 2.0,
      transparent: true,
      opacity: 0.8
    });

    this.rainSystem = new THREE.Points(geometry, material);
    this.scene.add(this.rainSystem);
  }

  private createFogSystem(intensity: number): void {
    this.clearFogSystem();

    const fogColor = 0xCCCCCC;
    const fogNear = 10;
    const fogFar = Math.max(50, 300 - intensity * 250);

    this.fogSystem = new THREE.Fog(fogColor, fogNear, fogFar);
    this.scene.fog = this.fogSystem;
  }

  private updateRainSystem(deltaTime: number): void {
    if (!this.rainSystem) return;

    const positions = this.rainSystem.geometry.getAttribute('position') as THREE.BufferAttribute;
    const velocities = this.rainSystem.geometry.getAttribute('velocity') as THREE.BufferAttribute;

    for (let i = 0; i < positions.count; i++) {
      const i3 = i * 3;

      // Update position based on velocity
      positions.array[i3] += velocities.array[i3] * deltaTime;
      positions.array[i3 + 1] += velocities.array[i3 + 1] * deltaTime;
      positions.array[i3 + 2] += velocities.array[i3 + 2] * deltaTime;

      // Reset particles that fall below ground
      if (positions.array[i3 + 1] < 0) {
        positions.array[i3] = (Math.random() - 0.5) * 400;
        positions.array[i3 + 1] = Math.random() * 50 + 150;
        positions.array[i3 + 2] = (Math.random() - 0.5) * 400;
      }

      // Keep particles within bounds
      if (Math.abs(positions.array[i3]) > 200) {
        positions.array[i3] = (Math.random() - 0.5) * 400;
      }
      if (Math.abs(positions.array[i3 + 2]) > 200) {
        positions.array[i3 + 2] = (Math.random() - 0.5) * 400;
      }
    }

    positions.needsUpdate = true;
  }

  private updateWindEffects(deltaTime: number): void {
    // Add some variation to wind
    const time = performance.now() * 0.001;
    const windVariation = Math.sin(time * 0.5) * 0.1;
    this.weatherEffects.windStrength = Math.max(0, this.windStrength + windVariation);
  }

  private updateTransition(): void {
    const elapsed = performance.now() - this.transitionStartTime;
    const progress = Math.min(elapsed / this.transitionDuration, 1);

    if (progress >= 1) {
      this.isTransitioning = false;
    }

    // Smooth transition could be implemented here for gradual weather changes
  }

  private clearRainSystem(): void {
    if (this.rainSystem) {
      this.scene.remove(this.rainSystem);
      this.rainSystem.geometry.dispose();
      if (this.rainSystem.material instanceof THREE.Material) {
        this.rainSystem.material.dispose();
      }
      this.rainSystem = null;
    }
  }

  private clearFogSystem(): void {
    if (this.fogSystem) {
      this.scene.fog = null;
      this.fogSystem = null;
    }
  }

  private resetWeatherEffects(): void {
    this.weatherEffects = {
      visibility: 1.0,
      frictionMultiplier: 1.0,
      lightingMultiplier: 1.0,
      windStrength: 0,
      windDirection: new THREE.Vector3(1, 0, 0),
      precipitation: 0,
      temperature: 20
    };
  }
}