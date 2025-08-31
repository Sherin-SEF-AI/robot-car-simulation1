/**
 * Adaptive Level of Detail system with distance and importance weighting
 */

import * as THREE from 'three';

export interface LODObject {
  id: string;
  object: THREE.Object3D;
  position: THREE.Vector3;
  importance: number; // 0-1, higher = more important
  lodLevels: LODLevel[];
  currentLOD: number;
  lastUpdateTime: number;
}

export interface LODLevel {
  distance: number;
  geometry?: THREE.BufferGeometry;
  material?: THREE.Material;
  visible: boolean;
  triangleCount: number;
}

export interface LODConfig {
  updateFrequency: number; // Hz
  distanceMultiplier: number;
  importanceWeight: number;
  performanceBias: number; // 0-2, higher = more aggressive LOD
  enableFrustumCulling: boolean;
  enableOcclusionCulling: boolean;
}

export class AdaptiveLODSystem {
  private objects: Map<string, LODObject> = new Map();
  private camera: THREE.Camera | null = null;
  private config: LODConfig;
  private lastUpdateTime: number = 0;
  private updateInterval: number;
  private frustum: THREE.Frustum = new THREE.Frustum();
  private cameraMatrix: THREE.Matrix4 = new THREE.Matrix4();
  private tempVector: THREE.Vector3 = new THREE.Vector3();
  private raycaster: THREE.Raycaster = new THREE.Raycaster();
  private occluders: THREE.Object3D[] = [];

  constructor(config?: Partial<LODConfig>) {
    this.config = {
      updateFrequency: 10, // 10 Hz
      distanceMultiplier: 1.0,
      importanceWeight: 0.5,
      performanceBias: 1.0,
      enableFrustumCulling: true,
      enableOcclusionCulling: false,
      ...config
    };

    this.updateInterval = 1000 / this.config.updateFrequency;
  }

  /**
   * Set the camera for LOD calculations
   */
  public setCamera(camera: THREE.Camera): void {
    this.camera = camera;
  }

  /**
   * Add an object to the LOD system
   */
  public addObject(
    id: string,
    object: THREE.Object3D,
    importance: number = 0.5,
    lodLevels?: LODLevel[]
  ): void {
    const defaultLODLevels: LODLevel[] = lodLevels || [
      { distance: 0, visible: true, triangleCount: 1000 },
      { distance: 50, visible: true, triangleCount: 500 },
      { distance: 100, visible: true, triangleCount: 250 },
      { distance: 200, visible: false, triangleCount: 0 }
    ];

    const lodObject: LODObject = {
      id,
      object,
      position: object.position.clone(),
      importance: Math.max(0, Math.min(1, importance)),
      lodLevels: defaultLODLevels,
      currentLOD: 0,
      lastUpdateTime: 0
    };

    this.objects.set(id, lodObject);
  }

  /**
   * Remove an object from the LOD system
   */
  public removeObject(id: string): void {
    this.objects.delete(id);
  }

  /**
   * Add occluder objects for occlusion culling
   */
  public addOccluder(object: THREE.Object3D): void {
    this.occluders.push(object);
  }

  /**
   * Remove occluder object
   */
  public removeOccluder(object: THREE.Object3D): void {
    const index = this.occluders.indexOf(object);
    if (index !== -1) {
      this.occluders.splice(index, 1);
    }
  }

  /**
   * Update LOD system
   */
  public update(deltaTime: number, performanceMetrics?: { fps: number; frameTime: number }): void {
    if (!this.camera) return;

    const currentTime = performance.now();
    if (currentTime - this.lastUpdateTime < this.updateInterval) {
      return;
    }

    // Update frustum for culling
    if (this.config.enableFrustumCulling) {
      this.cameraMatrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
      this.frustum.setFromProjectionMatrix(this.cameraMatrix);
    }

    // Adjust performance bias based on current performance
    let dynamicBias = this.config.performanceBias;
    if (performanceMetrics) {
      if (performanceMetrics.fps < 30) {
        dynamicBias *= 1.5; // More aggressive LOD
      } else if (performanceMetrics.fps > 60) {
        dynamicBias *= 0.8; // Less aggressive LOD
      }
    }

    // Update each LOD object
    this.objects.forEach(lodObject => {
      this.updateLODObject(lodObject, dynamicBias);
    });

    this.lastUpdateTime = currentTime;
  }

  /**
   * Update individual LOD object
   */
  private updateLODObject(lodObject: LODObject, performanceBias: number): void {
    if (!this.camera) return;

    // Update object position
    lodObject.position.copy(lodObject.object.position);

    // Calculate distance to camera
    const distance = this.tempVector.copy(lodObject.position).distanceTo(this.camera.position);

    // Apply importance weighting to effective distance
    const importanceMultiplier = 1.0 - (lodObject.importance * this.config.importanceWeight);
    const effectiveDistance = distance * importanceMultiplier * this.config.distanceMultiplier * performanceBias;

    // Frustum culling
    if (this.config.enableFrustumCulling) {
      const inFrustum = this.frustum.containsPoint(lodObject.position);
      if (!inFrustum) {
        lodObject.object.visible = false;
        return;
      }
    }

    // Occlusion culling
    if (this.config.enableOcclusionCulling && this.occluders.length > 0) {
      const occluded = this.isOccluded(lodObject.position);
      if (occluded) {
        lodObject.object.visible = false;
        return;
      }
    }

    // Determine appropriate LOD level
    let newLOD = 0;
    for (let i = lodObject.lodLevels.length - 1; i >= 0; i--) {
      if (effectiveDistance >= lodObject.lodLevels[i].distance) {
        newLOD = i;
        break;
      }
    }

    // Apply LOD if changed
    if (newLOD !== lodObject.currentLOD) {
      this.applyLOD(lodObject, newLOD);
      lodObject.currentLOD = newLOD;
    }

    // Update visibility
    const lodLevel = lodObject.lodLevels[newLOD];
    lodObject.object.visible = lodLevel.visible;
  }

  /**
   * Apply LOD level to object
   */
  private applyLOD(lodObject: LODObject, lodLevel: number): void {
    const level = lodObject.lodLevels[lodLevel];
    
    // Apply geometry LOD if available
    if (level.geometry) {
      lodObject.object.traverse(child => {
        if (child instanceof THREE.Mesh) {
          child.geometry = level.geometry!;
        }
      });
    }

    // Apply material LOD if available
    if (level.material) {
      lodObject.object.traverse(child => {
        if (child instanceof THREE.Mesh) {
          child.material = level.material!;
        }
      });
    }
  }

  /**
   * Check if object is occluded by other objects
   */
  private isOccluded(position: THREE.Vector3): boolean {
    if (!this.camera || this.occluders.length === 0) return false;

    this.raycaster.set(this.camera.position, 
      this.tempVector.copy(position).sub(this.camera.position).normalize());

    const intersections = this.raycaster.intersectObjects(this.occluders, true);
    
    if (intersections.length > 0) {
      const occluderDistance = intersections[0].distance;
      const objectDistance = this.camera.position.distanceTo(position);
      return occluderDistance < objectDistance * 0.95; // 5% tolerance
    }

    return false;
  }

  /**
   * Get LOD statistics
   */
  public getStatistics(): {
    totalObjects: number;
    visibleObjects: number;
    lodDistribution: { [key: number]: number };
    totalTriangles: number;
  } {
    const stats = {
      totalObjects: this.objects.size,
      visibleObjects: 0,
      lodDistribution: {} as { [key: number]: number },
      totalTriangles: 0
    };

    this.objects.forEach(lodObject => {
      if (lodObject.object.visible) {
        stats.visibleObjects++;
        
        const lodLevel = lodObject.currentLOD;
        stats.lodDistribution[lodLevel] = (stats.lodDistribution[lodLevel] || 0) + 1;
        stats.totalTriangles += lodObject.lodLevels[lodLevel].triangleCount;
      }
    });

    return stats;
  }

  /**
   * Update configuration
   */
  public updateConfig(config: Partial<LODConfig>): void {
    this.config = { ...this.config, ...config };
    this.updateInterval = 1000 / this.config.updateFrequency;
  }

  /**
   * Get current configuration
   */
  public getConfig(): LODConfig {
    return { ...this.config };
  }

  /**
   * Force update all objects
   */
  public forceUpdate(): void {
    this.lastUpdateTime = 0;
    this.update(0);
  }

  /**
   * Set importance for an object
   */
  public setObjectImportance(id: string, importance: number): void {
    const lodObject = this.objects.get(id);
    if (lodObject) {
      lodObject.importance = Math.max(0, Math.min(1, importance));
    }
  }

  /**
   * Get object information
   */
  public getObjectInfo(id: string): {
    distance: number;
    currentLOD: number;
    visible: boolean;
    triangles: number;
  } | null {
    const lodObject = this.objects.get(id);
    if (!lodObject || !this.camera) return null;

    const distance = this.tempVector.copy(lodObject.position).distanceTo(this.camera.position);
    const currentLevel = lodObject.lodLevels[lodObject.currentLOD];

    return {
      distance,
      currentLOD: lodObject.currentLOD,
      visible: lodObject.object.visible,
      triangles: currentLevel.triangleCount
    };
  }

  /**
   * Create automatic LOD levels for a mesh
   */
  public static createAutoLODLevels(
    mesh: THREE.Mesh,
    distances: number[] = [0, 50, 100, 200]
  ): LODLevel[] {
    const levels: LODLevel[] = [];
    const originalGeometry = mesh.geometry;
    const originalTriangles = originalGeometry.attributes.position.count / 3;

    distances.forEach((distance, index) => {
      const reductionFactor = Math.pow(0.5, index); // 50% reduction each level
      const triangleCount = Math.floor(originalTriangles * reductionFactor);
      
      levels.push({
        distance,
        visible: index < distances.length - 1, // Last level is invisible
        triangleCount,
        geometry: index === 0 ? originalGeometry : undefined // TODO: Implement geometry simplification
      });
    });

    return levels;
  }

  /**
   * Dispose of all resources
   */
  public dispose(): void {
    this.objects.clear();
    this.occluders.length = 0;
  }
}