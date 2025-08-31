import * as THREE from 'three';

export interface LODLevel {
  distance: number;
  geometry?: THREE.BufferGeometry;
  material?: THREE.Material;
  visible?: boolean;
}

export interface LODConfig {
  levels: LODLevel[];
  hysteresis?: number; // Prevents flickering between LOD levels
  updateFrequency?: number; // How often to update LOD (in ms)
}

export class LODObject extends THREE.Object3D {
  private levels: LODLevel[];
  private currentLevel: number = 0;
  private hysteresis: number;
  private lastUpdateTime: number = 0;
  private updateFrequency: number;
  private mesh: THREE.Mesh;
  private camera: THREE.Camera | null = null;

  constructor(config: LODConfig) {
    super();
    
    this.levels = config.levels.sort((a, b) => a.distance - b.distance);
    this.hysteresis = config.hysteresis ?? 0.1;
    this.updateFrequency = config.updateFrequency ?? 100; // Update every 100ms
    
    // Create mesh with first LOD level
    if (this.levels.length > 0) {
      const firstLevel = this.levels[0];
      this.mesh = new THREE.Mesh(firstLevel.geometry, firstLevel.material);
      this.add(this.mesh);
    }
  }

  public update(camera: THREE.Camera): void {
    const now = Date.now();
    if (now - this.lastUpdateTime < this.updateFrequency) {
      return;
    }
    
    this.lastUpdateTime = now;
    this.camera = camera;
    
    const distance = this.getDistanceToCamera(camera);
    const newLevel = this.selectLODLevel(distance);
    
    if (newLevel !== this.currentLevel) {
      this.switchToLevel(newLevel);
    }
  }

  private getDistanceToCamera(camera: THREE.Camera): number {
    const cameraPosition = new THREE.Vector3();
    camera.getWorldPosition(cameraPosition);
    
    const objectPosition = new THREE.Vector3();
    this.getWorldPosition(objectPosition);
    
    return cameraPosition.distanceTo(objectPosition);
  }

  private selectLODLevel(distance: number): number {
    // Apply hysteresis to prevent flickering
    const hysteresisOffset = this.currentLevel > 0 ? this.hysteresis : -this.hysteresis;
    const adjustedDistance = distance + hysteresisOffset;
    
    for (let i = this.levels.length - 1; i >= 0; i--) {
      if (adjustedDistance >= this.levels[i].distance) {
        return i;
      }
    }
    
    return 0;
  }

  private switchToLevel(levelIndex: number): void {
    if (levelIndex < 0 || levelIndex >= this.levels.length) {
      return;
    }
    
    const level = this.levels[levelIndex];
    
    // Update geometry if provided
    if (level.geometry && this.mesh.geometry !== level.geometry) {
      this.mesh.geometry = level.geometry;
    }
    
    // Update material if provided
    if (level.material && this.mesh.material !== level.material) {
      this.mesh.material = level.material;
    }
    
    // Update visibility
    if (level.visible !== undefined) {
      this.mesh.visible = level.visible;
    }
    
    this.currentLevel = levelIndex;
  }

  public getCurrentLevel(): number {
    return this.currentLevel;
  }

  public getLevelCount(): number {
    return this.levels.length;
  }

  public addLevel(level: LODLevel): void {
    this.levels.push(level);
    this.levels.sort((a, b) => a.distance - b.distance);
  }

  public removeLevel(index: number): void {
    if (index >= 0 && index < this.levels.length) {
      this.levels.splice(index, 1);
      
      // Adjust current level if necessary
      if (this.currentLevel >= this.levels.length) {
        this.currentLevel = Math.max(0, this.levels.length - 1);
        if (this.camera) {
          this.update(this.camera);
        }
      }
    }
  }

  public dispose(): void {
    this.levels.forEach(level => {
      level.geometry?.dispose();
      if (level.material) {
        if (Array.isArray(level.material)) {
          level.material.forEach(mat => mat.dispose());
        } else {
          level.material.dispose();
        }
      }
    });
    
    this.mesh?.geometry?.dispose();
    if (this.mesh?.material) {
      if (Array.isArray(this.mesh.material)) {
        this.mesh.material.forEach(mat => mat.dispose());
      } else {
        this.mesh.material.dispose();
      }
    }
  }
}

export class LODManager {
  private lodObjects: Set<LODObject> = new Set();
  private camera: THREE.Camera | null = null;
  private isEnabled: boolean = true;
  private updateFrequency: number = 100;
  private lastUpdateTime: number = 0;

  constructor(updateFrequency: number = 100) {
    this.updateFrequency = updateFrequency;
  }

  public addLODObject(lodObject: LODObject): void {
    this.lodObjects.add(lodObject);
  }

  public removeLODObject(lodObject: LODObject): void {
    this.lodObjects.delete(lodObject);
  }

  public setCamera(camera: THREE.Camera): void {
    this.camera = camera;
  }

  public enable(): void {
    this.isEnabled = true;
  }

  public disable(): void {
    this.isEnabled = false;
  }

  public update(): void {
    if (!this.isEnabled || !this.camera) {
      return;
    }

    const now = Date.now();
    if (now - this.lastUpdateTime < this.updateFrequency) {
      return;
    }
    
    this.lastUpdateTime = now;

    // Update all LOD objects
    this.lodObjects.forEach(lodObject => {
      lodObject.update(this.camera!);
    });
  }

  public getStats(): { totalObjects: number; activeObjects: number } {
    let activeObjects = 0;
    
    this.lodObjects.forEach(lodObject => {
      if (lodObject.visible) {
        activeObjects++;
      }
    });

    return {
      totalObjects: this.lodObjects.size,
      activeObjects
    };
  }

  public dispose(): void {
    this.lodObjects.forEach(lodObject => {
      lodObject.dispose();
    });
    this.lodObjects.clear();
  }
}

// Utility function to create simplified geometries for LOD levels
export class LODGeometryGenerator {
  public static createSimplifiedBox(
    width: number, 
    height: number, 
    depth: number, 
    simplificationLevel: number = 0
  ): THREE.BufferGeometry {
    const segments = Math.max(1, 4 - simplificationLevel);
    return new THREE.BoxGeometry(width, height, depth, segments, segments, segments);
  }

  public static createSimplifiedSphere(
    radius: number, 
    simplificationLevel: number = 0
  ): THREE.BufferGeometry {
    const widthSegments = Math.max(8, 32 - simplificationLevel * 8);
    const heightSegments = Math.max(6, 16 - simplificationLevel * 4);
    return new THREE.SphereGeometry(radius, widthSegments, heightSegments);
  }

  public static createSimplifiedCylinder(
    radiusTop: number,
    radiusBottom: number,
    height: number,
    simplificationLevel: number = 0
  ): THREE.BufferGeometry {
    const radialSegments = Math.max(8, 32 - simplificationLevel * 8);
    const heightSegments = Math.max(1, 4 - simplificationLevel);
    return new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radialSegments, heightSegments);
  }

  public static createBillboard(width: number, height: number): THREE.BufferGeometry {
    return new THREE.PlaneGeometry(width, height);
  }
}