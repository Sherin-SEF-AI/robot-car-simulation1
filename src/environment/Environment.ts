import * as THREE from 'three';
import { TerrainGenerator } from './TerrainGenerator';
import { LightingSystem } from './LightingSystem';
import { WeatherSystem } from './WeatherSystem';
import { EnvironmentObject, EnvironmentConfig, EnvironmentPreset, WeatherType, WeatherConfig, WeatherEffects } from './types';

export class Environment {
  private scene: THREE.Scene;
  private renderer: THREE.WebGLRenderer;
  private terrainGenerator: TerrainGenerator;
  private lightingSystem: LightingSystem;
  private weatherSystem: WeatherSystem;
  private objects: Map<string, EnvironmentObject> = new Map();
  private currentPreset: EnvironmentPreset | null = null;

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.terrainGenerator = new TerrainGenerator();
    this.lightingSystem = new LightingSystem(scene);
    this.weatherSystem = new WeatherSystem(scene, renderer);
  }

  /**
   * Initialize the environment with a configuration
   */
  async initialize(config: EnvironmentConfig): Promise<void> {
    // Clear existing environment
    this.clear();

    // Generate terrain
    const terrain = await this.terrainGenerator.generate(config.terrain);
    this.scene.add(terrain);

    // Set up lighting
    this.lightingSystem.setup(config.lighting);

    // Load and position environment objects
    for (const objectConfig of config.objects) {
      await this.loadObject(objectConfig);
    }

    this.currentPreset = config.preset;
  }

  /**
   * Load a preset environment
   */
  async loadPreset(preset: EnvironmentPreset): Promise<void> {
    const config = this.getPresetConfig(preset);
    await this.initialize(config);
  }

  /**
   * Add an object to the environment
   */
  async addObject(objectConfig: EnvironmentObject): Promise<void> {
    await this.loadObject(objectConfig);
  }

  /**
   * Remove an object from the environment
   */
  removeObject(id: string): void {
    const object = this.objects.get(id);
    if (object && object.mesh) {
      this.scene.remove(object.mesh);
      this.objects.delete(id);
    }
  }

  /**
   * Get all environment objects
   */
  getObjects(): EnvironmentObject[] {
    return Array.from(this.objects.values());
  }

  /**
   * Update environment (for dynamic elements)
   */
  update(deltaTime: number): void {
    this.lightingSystem.update(deltaTime);
    this.weatherSystem.update(deltaTime);
    
    // Apply weather effects to lighting
    const weatherEffects = this.weatherSystem.getWeatherEffects();
    this.lightingSystem.applyWeatherEffects(weatherEffects.lightingMultiplier);
    
    // Update dynamic objects
    for (const object of this.objects.values()) {
      if (object.dynamic && object.mesh) {
        // Update dynamic object properties
        if (object.animation) {
          this.updateObjectAnimation(object, deltaTime);
        }
      }
    }
  }

  /**
   * Clear all environment objects
   */
  clear(): void {
    // Remove all objects from scene
    for (const object of this.objects.values()) {
      if (object.mesh) {
        this.scene.remove(object.mesh);
      }
    }
    this.objects.clear();

    // Clear terrain
    this.terrainGenerator.clear(this.scene);

    // Reset lighting
    this.lightingSystem.clear();

    // Reset weather
    this.weatherSystem.clear();

    // Reset current preset
    this.currentPreset = null;
  }

  /**
   * Get current preset
   */
  getCurrentPreset(): EnvironmentPreset | null {
    return this.currentPreset;
  }

  /**
   * Get lighting system for external control
   */
  getLightingSystem(): LightingSystem {
    return this.lightingSystem;
  }

  /**
   * Get weather system for external control
   */
  getWeatherSystem(): WeatherSystem {
    return this.weatherSystem;
  }

  /**
   * Set weather conditions
   */
  setWeather(weatherType: WeatherType, config?: Partial<WeatherConfig>): void {
    this.weatherSystem.setWeather(weatherType, config);
  }

  /**
   * Get current weather effects for physics integration
   */
  getWeatherEffects(): WeatherEffects {
    return this.weatherSystem.getWeatherEffects();
  }

  private async loadObject(objectConfig: EnvironmentObject): Promise<void> {
    let mesh: THREE.Object3D;

    switch (objectConfig.type) {
      case 'building':
        mesh = this.createBuilding(objectConfig);
        break;
      case 'tree':
        mesh = this.createTree(objectConfig);
        break;
      case 'obstacle':
        mesh = this.createObstacle(objectConfig);
        break;
      case 'road_sign':
        mesh = this.createRoadSign(objectConfig);
        break;
      default:
        mesh = this.createGenericObject(objectConfig);
    }

    // Apply position, rotation, and scale
    mesh.position.copy(objectConfig.position);
    mesh.rotation.copy(objectConfig.rotation);
    mesh.scale.copy(objectConfig.scale);

    // Add to scene and store reference
    this.scene.add(mesh);
    objectConfig.mesh = mesh;
    this.objects.set(objectConfig.id, objectConfig);
  }

  private createBuilding(config: EnvironmentObject): THREE.Object3D {
    const geometry = new THREE.BoxGeometry(
      config.dimensions?.width || 10,
      config.dimensions?.height || 15,
      config.dimensions?.depth || 10
    );
    const material = new THREE.MeshLambertMaterial({ 
      color: config.color || 0x888888 
    });
    return new THREE.Mesh(geometry, material);
  }

  private createTree(config: EnvironmentObject): THREE.Object3D {
    const group = new THREE.Group();
    
    // Trunk
    const trunkGeometry = new THREE.CylinderGeometry(0.3, 0.5, 3, 8);
    const trunkMaterial = new THREE.MeshLambertMaterial({ color: 0x8B4513 });
    const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
    trunk.position.y = 1.5;
    group.add(trunk);

    // Foliage
    const foliageGeometry = new THREE.SphereGeometry(2, 8, 6);
    const foliageMaterial = new THREE.MeshLambertMaterial({ color: 0x228B22 });
    const foliage = new THREE.Mesh(foliageGeometry, foliageMaterial);
    foliage.position.y = 4;
    group.add(foliage);

    return group;
  }

  private createObstacle(config: EnvironmentObject): THREE.Object3D {
    const geometry = new THREE.BoxGeometry(
      config.dimensions?.width || 2,
      config.dimensions?.height || 1,
      config.dimensions?.depth || 2
    );
    const material = new THREE.MeshLambertMaterial({ 
      color: config.color || 0xFF4444 
    });
    return new THREE.Mesh(geometry, material);
  }

  private createRoadSign(config: EnvironmentObject): THREE.Object3D {
    const group = new THREE.Group();
    
    // Post
    const postGeometry = new THREE.CylinderGeometry(0.1, 0.1, 3, 8);
    const postMaterial = new THREE.MeshLambertMaterial({ color: 0x666666 });
    const post = new THREE.Mesh(postGeometry, postMaterial);
    post.position.y = 1.5;
    group.add(post);

    // Sign
    const signGeometry = new THREE.PlaneGeometry(1, 1);
    const signMaterial = new THREE.MeshLambertMaterial({ 
      color: config.color || 0xFFFFFF 
    });
    const sign = new THREE.Mesh(signGeometry, signMaterial);
    sign.position.y = 2.5;
    group.add(sign);

    return group;
  }

  private createGenericObject(config: EnvironmentObject): THREE.Object3D {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.MeshLambertMaterial({ 
      color: config.color || 0x888888 
    });
    return new THREE.Mesh(geometry, material);
  }

  private updateObjectAnimation(object: EnvironmentObject, deltaTime: number): void {
    if (!object.animation || !object.mesh) return;

    // Simple rotation animation
    if (object.animation.type === 'rotate') {
      object.mesh.rotation.y += object.animation.speed * deltaTime;
    }
  }

  private getPresetConfig(preset: EnvironmentPreset): EnvironmentConfig {
    switch (preset) {
      case 'city':
        return this.getCityPreset();
      case 'racing_track':
        return this.getRacingTrackPreset();
      case 'off_road':
        return this.getOffRoadPreset();
      case 'parking_lot':
        return this.getParkingLotPreset();
      default:
        return this.getCityPreset();
    }
  }

  private getCityPreset(): EnvironmentConfig {
    return {
      preset: 'city',
      terrain: {
        type: 'flat',
        size: 200,
        roads: true,
        roadWidth: 8,
        roadNetwork: [
          { start: new THREE.Vector3(-100, 0, -100), end: new THREE.Vector3(100, 0, -100) },
          { start: new THREE.Vector3(-100, 0, 0), end: new THREE.Vector3(100, 0, 0) },
          { start: new THREE.Vector3(-100, 0, 100), end: new THREE.Vector3(100, 0, 100) },
          { start: new THREE.Vector3(-100, 0, -100), end: new THREE.Vector3(-100, 0, 100) },
          { start: new THREE.Vector3(0, 0, -100), end: new THREE.Vector3(0, 0, 100) },
          { start: new THREE.Vector3(100, 0, -100), end: new THREE.Vector3(100, 0, 100) }
        ]
      },
      lighting: {
        ambientIntensity: 0.4,
        directionalIntensity: 0.8,
        directionalPosition: new THREE.Vector3(50, 100, 50),
        shadows: true
      },
      objects: [
        // Buildings
        {
          id: 'building1',
          type: 'building',
          position: new THREE.Vector3(-50, 7.5, -50),
          rotation: new THREE.Euler(0, 0, 0),
          scale: new THREE.Vector3(1, 1, 1),
          dimensions: { width: 15, height: 15, depth: 15 },
          color: 0x888888
        },
        {
          id: 'building2',
          type: 'building',
          position: new THREE.Vector3(50, 10, -50),
          rotation: new THREE.Euler(0, 0, 0),
          scale: new THREE.Vector3(1, 1, 1),
          dimensions: { width: 12, height: 20, depth: 12 },
          color: 0xAAAAAA
        },
        // Trees
        {
          id: 'tree1',
          type: 'tree',
          position: new THREE.Vector3(-25, 0, 25),
          rotation: new THREE.Euler(0, 0, 0),
          scale: new THREE.Vector3(1, 1, 1)
        },
        {
          id: 'tree2',
          type: 'tree',
          position: new THREE.Vector3(25, 0, 25),
          rotation: new THREE.Euler(0, 0, 0),
          scale: new THREE.Vector3(1, 1, 1)
        }
      ]
    };
  }

  private getRacingTrackPreset(): EnvironmentConfig {
    return {
      preset: 'racing_track',
      terrain: {
        type: 'track',
        size: 300,
        roads: true,
        roadWidth: 12,
        trackLayout: 'oval'
      },
      lighting: {
        ambientIntensity: 0.6,
        directionalIntensity: 1.0,
        directionalPosition: new THREE.Vector3(100, 150, 100),
        shadows: true
      },
      objects: [
        // Track barriers
        {
          id: 'barrier1',
          type: 'obstacle',
          position: new THREE.Vector3(-80, 0.5, 0),
          rotation: new THREE.Euler(0, 0, 0),
          scale: new THREE.Vector3(1, 1, 20),
          dimensions: { width: 1, height: 1, depth: 40 },
          color: 0xFF0000
        }
      ]
    };
  }

  private getOffRoadPreset(): EnvironmentConfig {
    return {
      preset: 'off_road',
      terrain: {
        type: 'rough',
        size: 250,
        roads: false,
        elevation: true
      },
      lighting: {
        ambientIntensity: 0.5,
        directionalIntensity: 0.9,
        directionalPosition: new THREE.Vector3(75, 120, 75),
        shadows: true
      },
      objects: [
        // Rocks and obstacles
        {
          id: 'rock1',
          type: 'obstacle',
          position: new THREE.Vector3(-30, 1, -30),
          rotation: new THREE.Euler(0, Math.PI / 4, 0),
          scale: new THREE.Vector3(2, 2, 2),
          dimensions: { width: 2, height: 2, depth: 2 },
          color: 0x666666
        },
        // Trees
        {
          id: 'tree_offroad1',
          type: 'tree',
          position: new THREE.Vector3(40, 0, -40),
          rotation: new THREE.Euler(0, 0, 0),
          scale: new THREE.Vector3(1.5, 1.5, 1.5)
        }
      ]
    };
  }

  private getParkingLotPreset(): EnvironmentConfig {
    return {
      preset: 'parking_lot',
      terrain: {
        type: 'flat',
        size: 100,
        roads: true,
        roadWidth: 6,
        parkingSpaces: true
      },
      lighting: {
        ambientIntensity: 0.7,
        directionalIntensity: 0.6,
        directionalPosition: new THREE.Vector3(30, 80, 30),
        shadows: false
      },
      objects: [
        // Parking barriers
        {
          id: 'parking_barrier1',
          type: 'obstacle',
          position: new THREE.Vector3(-20, 0.2, -10),
          rotation: new THREE.Euler(0, 0, 0),
          scale: new THREE.Vector3(1, 1, 1),
          dimensions: { width: 4, height: 0.4, depth: 0.2 },
          color: 0xFFFF00
        }
      ]
    };
  }
}