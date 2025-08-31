import * as THREE from 'three';
import { LODObject, LODManager, LODGeometryGenerator, LODLevel, LODConfig } from '../LODSystem';

// Mock Three.js classes
jest.mock('three', () => {
  const originalThree = jest.requireActual('three');
  
  const mockGeometry = {
    dispose: jest.fn()
  };
  
  const mockMaterial = {
    dispose: jest.fn()
  };
  
  const mockMesh = {
    geometry: mockGeometry,
    material: mockMaterial,
    visible: true
  };

  return {
    ...originalThree,
    Object3D: class MockObject3D {
      add = jest.fn();
      remove = jest.fn();
      getWorldPosition = jest.fn((target) => target.set(0, 0, 0));
      visible = true;
    },
    Mesh: jest.fn(() => mockMesh),
    Vector3: jest.fn(() => ({
      set: jest.fn().mockReturnThis(),
      distanceTo: jest.fn(() => 10),
      getWorldPosition: jest.fn()
    })),
    Camera: jest.fn(() => ({
      getWorldPosition: jest.fn((target) => target.set(5, 5, 5))
    })),
    BoxGeometry: jest.fn(() => mockGeometry),
    SphereGeometry: jest.fn(() => mockGeometry),
    CylinderGeometry: jest.fn(() => mockGeometry),
    PlaneGeometry: jest.fn(() => mockGeometry)
  };
});

describe('LODObject', () => {
  let lodObject: LODObject;
  let mockCamera: THREE.Camera;
  let mockGeometry1: THREE.BufferGeometry;
  let mockGeometry2: THREE.BufferGeometry;
  let mockMaterial1: THREE.Material;
  let mockMaterial2: THREE.Material;

  beforeEach(() => {
    mockCamera = new THREE.Camera();
    mockGeometry1 = new THREE.BoxGeometry();
    mockGeometry2 = new THREE.BoxGeometry();
    mockMaterial1 = { dispose: jest.fn() } as any;
    mockMaterial2 = { dispose: jest.fn() } as any;
    
    jest.clearAllMocks();
  });

  afterEach(() => {
    if (lodObject) {
      lodObject.dispose();
    }
  });

  describe('Constructor', () => {
    it('should create LOD object with sorted levels', () => {
      const config: LODConfig = {
        levels: [
          { distance: 20, geometry: mockGeometry2 },
          { distance: 10, geometry: mockGeometry1 }
        ]
      };

      lodObject = new LODObject(config);
      
      expect(lodObject.getLevelCount()).toBe(2);
      expect(THREE.Mesh).toHaveBeenCalledWith(mockGeometry1, undefined);
    });

    it('should create LOD object with custom hysteresis and update frequency', () => {
      const config: LODConfig = {
        levels: [{ distance: 10, geometry: mockGeometry1 }],
        hysteresis: 0.2,
        updateFrequency: 200
      };

      lodObject = new LODObject(config);
      expect(lodObject).toBeInstanceOf(LODObject);
    });

    it('should handle empty levels array', () => {
      const config: LODConfig = { levels: [] };
      lodObject = new LODObject(config);
      
      expect(lodObject.getLevelCount()).toBe(0);
      expect(THREE.Mesh).not.toHaveBeenCalled();
    });
  });

  describe('LOD Level Selection', () => {
    beforeEach(() => {
      const config: LODConfig = {
        levels: [
          { distance: 0, geometry: mockGeometry1, material: mockMaterial1 },
          { distance: 15, geometry: mockGeometry2, material: mockMaterial2 },
          { distance: 30, visible: false }
        ],
        updateFrequency: 0 // Update immediately
      };

      lodObject = new LODObject(config);
    });

    it('should select appropriate LOD level based on distance', () => {
      // Mock distance calculation - distance 20 should select level 1 (distance 15)
      const mockVector3 = THREE.Vector3 as jest.MockedClass<typeof THREE.Vector3>;
      mockVector3.prototype.distanceTo = jest.fn(() => 20); // Distance of 20 should select level 1

      lodObject.update(mockCamera);
      
      expect(lodObject.getCurrentLevel()).toBe(1); // Should select second level
    });

    it('should apply hysteresis to prevent flickering', () => {
      const mockVector3 = THREE.Vector3 as jest.MockedClass<typeof THREE.Vector3>;
      
      // Start at level 0
      mockVector3.prototype.distanceTo = jest.fn(() => 5);
      lodObject.update(mockCamera);
      expect(lodObject.getCurrentLevel()).toBe(0);
      
      // Move to distance that would normally trigger level 1, but hysteresis should prevent it
      mockVector3.prototype.distanceTo = jest.fn(() => 15.05);
      lodObject.update(mockCamera);
      expect(lodObject.getCurrentLevel()).toBe(0); // Should stay at level 0 due to hysteresis
    });

    it('should respect update frequency', () => {
      const config: LODConfig = {
        levels: [{ distance: 0, geometry: mockGeometry1 }],
        updateFrequency: 1000 // 1 second
      };

      const lodObjectWithDelay = new LODObject(config);
      
      // First update should work
      lodObjectWithDelay.update(mockCamera);
      const initialLevel = lodObjectWithDelay.getCurrentLevel();
      
      // Immediate second update should be ignored
      lodObjectWithDelay.update(mockCamera);
      expect(lodObjectWithDelay.getCurrentLevel()).toBe(initialLevel);
      
      lodObjectWithDelay.dispose();
    });
  });

  describe('Level Management', () => {
    beforeEach(() => {
      const config: LODConfig = {
        levels: [{ distance: 0, geometry: mockGeometry1 }]
      };
      lodObject = new LODObject(config);
    });

    it('should add new LOD level', () => {
      const newLevel: LODLevel = { distance: 25, geometry: mockGeometry2 };
      lodObject.addLevel(newLevel);
      
      expect(lodObject.getLevelCount()).toBe(2);
    });

    it('should remove LOD level', () => {
      lodObject.addLevel({ distance: 25, geometry: mockGeometry2 });
      expect(lodObject.getLevelCount()).toBe(2);
      
      lodObject.removeLevel(1);
      expect(lodObject.getLevelCount()).toBe(1);
    });

    it('should adjust current level when removing active level', () => {
      lodObject.addLevel({ distance: 25, geometry: mockGeometry2 });
      
      // Force to level 1 - distance 35 should select level 1 (distance 30)
      const mockVector3 = THREE.Vector3 as jest.MockedClass<typeof THREE.Vector3>;
      mockVector3.prototype.distanceTo = jest.fn(() => 35);
      lodObject.update(mockCamera);
      expect(lodObject.getCurrentLevel()).toBe(1);
      
      // Remove level 1
      lodObject.removeLevel(1);
      expect(lodObject.getCurrentLevel()).toBe(0);
    });
  });

  describe('Dispose', () => {
    it('should dispose all geometries and materials', () => {
      const config: LODConfig = {
        levels: [
          { distance: 0, geometry: mockGeometry1, material: mockMaterial1 },
          { distance: 15, geometry: mockGeometry2, material: mockMaterial2 }
        ]
      };

      lodObject = new LODObject(config);
      lodObject.dispose();
      
      expect(mockGeometry1.dispose).toHaveBeenCalled();
      expect(mockGeometry2.dispose).toHaveBeenCalled();
      expect(mockMaterial1.dispose).toHaveBeenCalled();
      expect(mockMaterial2.dispose).toHaveBeenCalled();
    });

    it('should handle array materials', () => {
      const arrayMaterial = [mockMaterial1, mockMaterial2];
      const config: LODConfig = {
        levels: [{ distance: 0, geometry: mockGeometry1, material: arrayMaterial as any }]
      };

      lodObject = new LODObject(config);
      lodObject.dispose();
      
      expect(mockMaterial1.dispose).toHaveBeenCalled();
      expect(mockMaterial2.dispose).toHaveBeenCalled();
    });
  });
});

describe('LODManager', () => {
  let lodManager: LODManager;
  let mockCamera: THREE.Camera;
  let mockLODObject1: LODObject;
  let mockLODObject2: LODObject;

  beforeEach(() => {
    lodManager = new LODManager(50); // 50ms update frequency
    mockCamera = new THREE.Camera();
    
    // Create mock LOD objects
    mockLODObject1 = {
      update: jest.fn(),
      visible: true,
      dispose: jest.fn()
    } as any;
    
    mockLODObject2 = {
      update: jest.fn(),
      visible: false,
      dispose: jest.fn()
    } as any;
    
    jest.clearAllMocks();
  });

  afterEach(() => {
    lodManager.dispose();
  });

  describe('Object Management', () => {
    it('should add and remove LOD objects', () => {
      lodManager.addLODObject(mockLODObject1);
      lodManager.addLODObject(mockLODObject2);
      
      const stats = lodManager.getStats();
      expect(stats.totalObjects).toBe(2);
      expect(stats.activeObjects).toBe(1); // Only mockLODObject1 is visible
      
      lodManager.removeLODObject(mockLODObject1);
      const newStats = lodManager.getStats();
      expect(newStats.totalObjects).toBe(1);
    });

    it('should set camera', () => {
      lodManager.setCamera(mockCamera);
      expect(lodManager['camera']).toBe(mockCamera);
    });
  });

  describe('Update System', () => {
    beforeEach(() => {
      lodManager.addLODObject(mockLODObject1);
      lodManager.addLODObject(mockLODObject2);
      lodManager.setCamera(mockCamera);
    });

    it('should update all LOD objects when enabled', () => {
      // Mock Date.now to simulate time passage
      const originalDateNow = Date.now;
      let currentTime = 1000;
      Date.now = jest.fn(() => currentTime);
      
      lodManager.update();
      currentTime += 100; // Advance time beyond update frequency
      lodManager.update();
      
      expect(mockLODObject1.update).toHaveBeenCalledWith(mockCamera);
      expect(mockLODObject2.update).toHaveBeenCalledWith(mockCamera);
      
      Date.now = originalDateNow;
    });

    it('should not update when disabled', () => {
      lodManager.disable();
      lodManager.update();
      
      expect(mockLODObject1.update).not.toHaveBeenCalled();
      expect(mockLODObject2.update).not.toHaveBeenCalled();
    });

    it('should not update without camera', () => {
      lodManager.setCamera(null as any);
      lodManager.update();
      
      expect(mockLODObject1.update).not.toHaveBeenCalled();
      expect(mockLODObject2.update).not.toHaveBeenCalled();
    });

    it('should respect update frequency', () => {
      const originalDateNow = Date.now;
      let currentTime = 1000;
      Date.now = jest.fn(() => currentTime);
      
      lodManager.update();
      expect(mockLODObject1.update).toHaveBeenCalledTimes(1);
      
      // Update again immediately (within frequency threshold)
      lodManager.update();
      expect(mockLODObject1.update).toHaveBeenCalledTimes(1); // Should not update again
      
      // Advance time and update
      currentTime += 100;
      lodManager.update();
      expect(mockLODObject1.update).toHaveBeenCalledTimes(2); // Should update now
      
      Date.now = originalDateNow;
    });
  });

  describe('Enable/Disable', () => {
    it('should enable and disable LOD system', () => {
      expect(lodManager['isEnabled']).toBe(true);
      
      lodManager.disable();
      expect(lodManager['isEnabled']).toBe(false);
      
      lodManager.enable();
      expect(lodManager['isEnabled']).toBe(true);
    });
  });

  describe('Dispose', () => {
    it('should dispose all LOD objects', () => {
      lodManager.addLODObject(mockLODObject1);
      lodManager.addLODObject(mockLODObject2);
      
      lodManager.dispose();
      
      expect(mockLODObject1.dispose).toHaveBeenCalled();
      expect(mockLODObject2.dispose).toHaveBeenCalled();
      expect(lodManager.getStats().totalObjects).toBe(0);
    });
  });
});

describe('LODGeometryGenerator', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should create simplified box geometry', () => {
    const geometry = LODGeometryGenerator.createSimplifiedBox(2, 2, 2, 1);
    
    expect(THREE.BoxGeometry).toHaveBeenCalledWith(2, 2, 2, 3, 3, 3);
    expect(geometry).toBeDefined();
  });

  it('should create simplified sphere geometry', () => {
    const geometry = LODGeometryGenerator.createSimplifiedSphere(1, 2);
    
    expect(THREE.SphereGeometry).toHaveBeenCalledWith(1, 16, 8);
    expect(geometry).toBeDefined();
  });

  it('should create simplified cylinder geometry', () => {
    const geometry = LODGeometryGenerator.createSimplifiedCylinder(1, 1, 2, 1);
    
    expect(THREE.CylinderGeometry).toHaveBeenCalledWith(1, 1, 2, 24, 3);
    expect(geometry).toBeDefined();
  });

  it('should create billboard geometry', () => {
    const geometry = LODGeometryGenerator.createBillboard(2, 2);
    
    expect(THREE.PlaneGeometry).toHaveBeenCalledWith(2, 2);
    expect(geometry).toBeDefined();
  });

  it('should handle minimum segment counts', () => {
    const geometry = LODGeometryGenerator.createSimplifiedBox(1, 1, 1, 10); // High simplification
    
    expect(THREE.BoxGeometry).toHaveBeenCalledWith(1, 1, 1, 1, 1, 1); // Should clamp to minimum
  });
});