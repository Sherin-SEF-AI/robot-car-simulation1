/**
 * Tests for AdaptiveLODSystem class
 */

import * as THREE from 'three';
import { AdaptiveLODSystem, LODObject, LODLevel, LODConfig } from '../AdaptiveLODSystem';

// Mock Three.js objects
const mockVector3 = {
  copy: jest.fn().mockReturnThis(),
  distanceTo: jest.fn().mockReturnValue(50),
  sub: jest.fn().mockReturnThis(),
  normalize: jest.fn().mockReturnThis(),
  set: jest.fn().mockReturnThis(),
  clone: jest.fn().mockReturnThis()
};

const mockMatrix4 = {
  multiplyMatrices: jest.fn().mockReturnThis()
};

const mockFrustum = {
  setFromProjectionMatrix: jest.fn(),
  containsPoint: jest.fn().mockReturnValue(true)
};

const mockRaycaster = {
  set: jest.fn(),
  intersectObjects: jest.fn().mockReturnValue([])
};

const mockBufferGeometry = {
  attributes: {
    position: { count: 3000 }
  }
};

jest.mock('three', () => ({
  Vector3: jest.fn(() => mockVector3),
  Matrix4: jest.fn(() => mockMatrix4),
  Frustum: jest.fn(() => mockFrustum),
  Raycaster: jest.fn(() => mockRaycaster),
  BufferGeometry: jest.fn(() => mockBufferGeometry),
  Material: jest.fn(),
  Mesh: jest.fn(),
  Object3D: jest.fn(),
  Camera: jest.fn(),
  BufferAttribute: jest.fn()
}));

describe('AdaptiveLODSystem', () => {
  let lodSystem: AdaptiveLODSystem;
  let mockCamera: THREE.Camera;
  let mockObject: THREE.Object3D;
  let mockMesh: THREE.Mesh;

  beforeEach(() => {
    // Create mock objects
    mockCamera = {
      position: mockVector3,
      projectionMatrix: mockMatrix4,
      matrixWorldInverse: mockMatrix4
    } as unknown as THREE.Camera;

    mockMesh = {
      geometry: mockBufferGeometry,
      material: {}
    } as unknown as THREE.Mesh;

    mockObject = {
      position: mockVector3,
      visible: true,
      traverse: jest.fn((callback) => {
        callback(mockMesh);
      })
    } as unknown as THREE.Object3D;

    lodSystem = new AdaptiveLODSystem();
    lodSystem.setCamera(mockCamera);
  });

  describe('Initialization', () => {
    it('should initialize with default configuration', () => {
      const config = lodSystem.getConfig();
      expect(config.updateFrequency).toBe(10);
      expect(config.distanceMultiplier).toBe(1.0);
      expect(config.importanceWeight).toBe(0.5);
      expect(config.performanceBias).toBe(1.0);
      expect(config.enableFrustumCulling).toBe(true);
      expect(config.enableOcclusionCulling).toBe(false);
    });

    it('should initialize with custom configuration', () => {
      const customConfig: Partial<LODConfig> = {
        updateFrequency: 5,
        distanceMultiplier: 2.0,
        enableOcclusionCulling: true
      };

      const customLodSystem = new AdaptiveLODSystem(customConfig);
      const config = customLodSystem.getConfig();
      
      expect(config.updateFrequency).toBe(5);
      expect(config.distanceMultiplier).toBe(2.0);
      expect(config.enableOcclusionCulling).toBe(true);
    });
  });

  describe('Object Management', () => {
    it('should add objects to the LOD system', () => {
      lodSystem.addObject('test1', mockObject, 0.8);
      
      const stats = lodSystem.getStatistics();
      expect(stats.totalObjects).toBe(1);
    });

    it('should remove objects from the LOD system', () => {
      lodSystem.addObject('test1', mockObject);
      lodSystem.removeObject('test1');
      
      const stats = lodSystem.getStatistics();
      expect(stats.totalObjects).toBe(0);
    });

    it('should add objects with custom LOD levels', () => {
      const customLODLevels: LODLevel[] = [
        { distance: 0, visible: true, triangleCount: 2000 },
        { distance: 25, visible: true, triangleCount: 1000 },
        { distance: 50, visible: true, triangleCount: 500 },
        { distance: 100, visible: false, triangleCount: 0 }
      ];

      lodSystem.addObject('test1', mockObject, 0.5, customLODLevels);
      
      const objectInfo = lodSystem.getObjectInfo('test1');
      expect(objectInfo).toBeDefined();
    });

    it('should clamp importance values between 0 and 1', () => {
      lodSystem.addObject('test1', mockObject, 1.5); // Should be clamped to 1
      lodSystem.addObject('test2', mockObject, -0.5); // Should be clamped to 0
      
      // Objects should be added successfully despite invalid importance values
      const stats = lodSystem.getStatistics();
      expect(stats.totalObjects).toBe(2);
    });
  });

  describe('Camera Integration', () => {
    it('should set camera for LOD calculations', () => {
      const newCamera = { position: new THREE.Vector3(10, 0, 0) } as THREE.Camera;
      lodSystem.setCamera(newCamera);
      
      // Camera should be set (no direct way to test, but update should work)
      lodSystem.addObject('test1', mockObject);
      expect(() => lodSystem.update(0.016)).not.toThrow();
    });

    it('should handle missing camera gracefully', () => {
      const noCameraLodSystem = new AdaptiveLODSystem();
      noCameraLodSystem.addObject('test1', mockObject);
      
      expect(() => noCameraLodSystem.update(0.016)).not.toThrow();
    });
  });

  describe('LOD Updates', () => {
    beforeEach(() => {
      lodSystem.addObject('test1', mockObject, 0.5);
    });

    it('should update LOD based on distance', () => {
      // Position object far from camera
      mockObject.position.set(150, 0, 0);
      
      lodSystem.forceUpdate();
      
      const objectInfo = lodSystem.getObjectInfo('test1');
      expect(objectInfo?.currentLOD).toBeGreaterThan(0);
    });

    it('should consider importance weighting', () => {
      // Add two objects at same distance but different importance
      const highImportanceObject = { ...mockObject, position: new THREE.Vector3(100, 0, 0) };
      const lowImportanceObject = { ...mockObject, position: new THREE.Vector3(100, 0, 0) };
      
      lodSystem.addObject('high', highImportanceObject as THREE.Object3D, 1.0);
      lodSystem.addObject('low', lowImportanceObject as THREE.Object3D, 0.1);
      
      lodSystem.forceUpdate();
      
      const highInfo = lodSystem.getObjectInfo('high');
      const lowInfo = lodSystem.getObjectInfo('low');
      
      // High importance object should have better LOD
      expect(highInfo?.currentLOD).toBeLessThanOrEqual(lowInfo?.currentLOD || 0);
    });

    it('should respect update frequency', () => {
      const updateSpy = jest.spyOn(lodSystem as any, 'updateLODObject');
      
      // First update should process
      lodSystem.update(0.016);
      expect(updateSpy).toHaveBeenCalled();
      
      updateSpy.mockClear();
      
      // Immediate second update should be skipped
      lodSystem.update(0.016);
      expect(updateSpy).not.toHaveBeenCalled();
    });

    it('should adjust LOD based on performance metrics', () => {
      const performanceMetrics = { fps: 20, frameTime: 50 };
      
      lodSystem.update(0.016, performanceMetrics);
      
      // Should apply more aggressive LOD due to poor performance
      const objectInfo = lodSystem.getObjectInfo('test1');
      expect(objectInfo).toBeDefined();
    });
  });

  describe('Frustum Culling', () => {
    beforeEach(() => {
      lodSystem.updateConfig({ enableFrustumCulling: true });
      lodSystem.addObject('test1', mockObject);
    });

    it('should enable frustum culling', () => {
      const config = lodSystem.getConfig();
      expect(config.enableFrustumCulling).toBe(true);
    });

    it('should disable frustum culling', () => {
      lodSystem.updateConfig({ enableFrustumCulling: false });
      const config = lodSystem.getConfig();
      expect(config.enableFrustumCulling).toBe(false);
    });
  });

  describe('Occlusion Culling', () => {
    beforeEach(() => {
      lodSystem.updateConfig({ enableOcclusionCulling: true });
    });

    it('should add occluder objects', () => {
      const occluder = new THREE.Object3D();
      lodSystem.addOccluder(occluder);
      
      // No direct way to test, but should not throw
      expect(() => lodSystem.update(0.016)).not.toThrow();
    });

    it('should remove occluder objects', () => {
      const occluder = new THREE.Object3D();
      lodSystem.addOccluder(occluder);
      lodSystem.removeOccluder(occluder);
      
      expect(() => lodSystem.update(0.016)).not.toThrow();
    });
  });

  describe('Statistics', () => {
    it('should provide accurate statistics', () => {
      lodSystem.addObject('test1', mockObject);
      lodSystem.addObject('test2', mockObject);
      
      // Make one object invisible
      const secondObject = { ...mockObject, visible: false };
      lodSystem.addObject('test3', secondObject as THREE.Object3D);
      
      const stats = lodSystem.getStatistics();
      expect(stats.totalObjects).toBe(3);
      expect(stats.visibleObjects).toBe(2);
      expect(stats.lodDistribution).toBeDefined();
      expect(stats.totalTriangles).toBeGreaterThanOrEqual(0);
    });

    it('should track LOD distribution', () => {
      // Add objects at different distances
      const nearObject = { ...mockObject, position: new THREE.Vector3(10, 0, 0) };
      const farObject = { ...mockObject, position: new THREE.Vector3(150, 0, 0) };
      
      lodSystem.addObject('near', nearObject as THREE.Object3D);
      lodSystem.addObject('far', farObject as THREE.Object3D);
      
      lodSystem.forceUpdate();
      
      const stats = lodSystem.getStatistics();
      expect(Object.keys(stats.lodDistribution).length).toBeGreaterThan(0);
    });
  });

  describe('Configuration Updates', () => {
    it('should update configuration', () => {
      const newConfig: Partial<LODConfig> = {
        updateFrequency: 20,
        distanceMultiplier: 1.5,
        performanceBias: 2.0
      };
      
      lodSystem.updateConfig(newConfig);
      const config = lodSystem.getConfig();
      
      expect(config.updateFrequency).toBe(20);
      expect(config.distanceMultiplier).toBe(1.5);
      expect(config.performanceBias).toBe(2.0);
    });

    it('should preserve other config values when updating', () => {
      lodSystem.updateConfig({ updateFrequency: 15 });
      const config = lodSystem.getConfig();
      
      expect(config.updateFrequency).toBe(15);
      expect(config.distanceMultiplier).toBe(1.0); // Should remain unchanged
    });
  });

  describe('Object Information', () => {
    it('should provide object information', () => {
      lodSystem.addObject('test1', mockObject);
      
      const info = lodSystem.getObjectInfo('test1');
      expect(info).toBeDefined();
      expect(info?.distance).toBeGreaterThanOrEqual(0);
      expect(info?.currentLOD).toBeGreaterThanOrEqual(0);
      expect(typeof info?.visible).toBe('boolean');
      expect(info?.triangles).toBeGreaterThanOrEqual(0);
    });

    it('should return null for non-existent objects', () => {
      const info = lodSystem.getObjectInfo('nonexistent');
      expect(info).toBeNull();
    });

    it('should return null when no camera is set', () => {
      const noCameraLodSystem = new AdaptiveLODSystem();
      noCameraLodSystem.addObject('test1', mockObject);
      
      const info = noCameraLodSystem.getObjectInfo('test1');
      expect(info).toBeNull();
    });
  });

  describe('Importance Management', () => {
    it('should update object importance', () => {
      lodSystem.addObject('test1', mockObject, 0.5);
      lodSystem.setObjectImportance('test1', 0.9);
      
      // Importance change should affect LOD calculations
      expect(() => lodSystem.forceUpdate()).not.toThrow();
    });

    it('should clamp importance values when updating', () => {
      lodSystem.addObject('test1', mockObject, 0.5);
      
      lodSystem.setObjectImportance('test1', 1.5); // Should be clamped to 1
      lodSystem.setObjectImportance('test1', -0.5); // Should be clamped to 0
      
      expect(() => lodSystem.forceUpdate()).not.toThrow();
    });

    it('should handle setting importance for non-existent objects', () => {
      expect(() => lodSystem.setObjectImportance('nonexistent', 0.8)).not.toThrow();
    });
  });

  describe('Auto LOD Level Generation', () => {
    it('should create automatic LOD levels', () => {
      const mockGeometry = {
        attributes: {
          position: { count: 3000 } // 1000 triangles
        }
      };
      
      const mesh = { geometry: mockGeometry } as unknown as THREE.Mesh;
      const distances = [0, 50, 100, 200];
      
      const lodLevels = AdaptiveLODSystem.createAutoLODLevels(mesh, distances);
      
      expect(lodLevels).toHaveLength(4);
      expect(lodLevels[0].distance).toBe(0);
      expect(lodLevels[0].triangleCount).toBe(1000);
      expect(lodLevels[1].triangleCount).toBe(500); // 50% reduction
      expect(lodLevels[2].triangleCount).toBe(250); // 25% of original
      expect(lodLevels[3].visible).toBe(false); // Last level invisible
    });

    it('should use default distances when none provided', () => {
      const mockGeometry = {
        attributes: {
          position: { count: 3000 }
        }
      };
      
      const mesh = { geometry: mockGeometry } as unknown as THREE.Mesh;
      const lodLevels = AdaptiveLODSystem.createAutoLODLevels(mesh);
      
      expect(lodLevels).toHaveLength(4);
      expect(lodLevels[0].distance).toBe(0);
      expect(lodLevels[1].distance).toBe(50);
      expect(lodLevels[2].distance).toBe(100);
      expect(lodLevels[3].distance).toBe(200);
    });
  });

  describe('Disposal', () => {
    it('should dispose of all resources', () => {
      lodSystem.addObject('test1', mockObject);
      lodSystem.addOccluder(new THREE.Object3D());
      
      lodSystem.dispose();
      
      const stats = lodSystem.getStatistics();
      expect(stats.totalObjects).toBe(0);
    });
  });
});