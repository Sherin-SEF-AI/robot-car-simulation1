import { BehaviorLibrary } from '../BehaviorLibrary';
import { BehaviorLibraryItem, VisualProgram } from '../types';

describe('BehaviorLibrary', () => {
  let library: BehaviorLibrary;

  beforeEach(() => {
    // Reset singleton instance for testing
    (BehaviorLibrary as any).instance = undefined;
    library = BehaviorLibrary.getInstance();
  });

  const createTestBehavior = (id: string, name: string, category: string): BehaviorLibraryItem => ({
    id,
    name,
    description: `Test behavior: ${name}`,
    category,
    tags: ['test', category.toLowerCase()],
    program: {
      id: `${id}_program`,
      name,
      description: `Program for ${name}`,
      blocks: [],
      connections: [],
      createdAt: new Date(),
      modifiedAt: new Date()
    }
  });

  describe('singleton pattern', () => {
    it('should return the same instance', () => {
      const instance1 = BehaviorLibrary.getInstance();
      const instance2 = BehaviorLibrary.getInstance();
      
      expect(instance1).toBe(instance2);
    });
  });

  describe('behavior management', () => {
    it('should add and retrieve behaviors', () => {
      const behavior = createTestBehavior('test1', 'Test Behavior', 'Test');
      
      library.addBehavior(behavior);
      const retrieved = library.getBehavior('test1');
      
      expect(retrieved).toEqual(behavior);
    });

    it('should return undefined for non-existent behavior', () => {
      const retrieved = library.getBehavior('non_existent');
      expect(retrieved).toBeUndefined();
    });

    it('should get all behaviors', () => {
      const behavior1 = createTestBehavior('test1', 'Test 1', 'Category A');
      const behavior2 = createTestBehavior('test2', 'Test 2', 'Category B');
      
      library.addBehavior(behavior1);
      library.addBehavior(behavior2);
      
      const allBehaviors = library.getAllBehaviors();
      expect(allBehaviors.length).toBeGreaterThanOrEqual(2);
      expect(allBehaviors.some(b => b.id === 'test1')).toBe(true);
      expect(allBehaviors.some(b => b.id === 'test2')).toBe(true);
    });

    it('should remove behaviors', () => {
      const behavior = createTestBehavior('test1', 'Test Behavior', 'Test');
      
      library.addBehavior(behavior);
      expect(library.getBehavior('test1')).toBeDefined();
      
      const removed = library.removeBehavior('test1');
      expect(removed).toBe(true);
      expect(library.getBehavior('test1')).toBeUndefined();
    });

    it('should return false when removing non-existent behavior', () => {
      const removed = library.removeBehavior('non_existent');
      expect(removed).toBe(false);
    });
  });

  describe('filtering and searching', () => {
    beforeEach(() => {
      const behaviors = [
        createTestBehavior('nav1', 'Lane Following', 'Navigation'),
        createTestBehavior('nav2', 'Path Planning', 'Navigation'),
        createTestBehavior('safety1', 'Obstacle Avoidance', 'Safety'),
        createTestBehavior('safety2', 'Emergency Stop', 'Safety'),
        createTestBehavior('basic1', 'Move Forward', 'Basic Movement')
      ];
      
      behaviors.forEach(b => library.addBehavior(b));
    });

    it('should filter behaviors by category', () => {
      const navigationBehaviors = library.getBehaviorsByCategory('Navigation');
      expect(navigationBehaviors.length).toBeGreaterThanOrEqual(2);
      expect(navigationBehaviors.every(b => b.category === 'Navigation')).toBe(true);
    });

    it('should filter behaviors by tag', () => {
      const testBehaviors = library.getBehaviorsByTag('test');
      expect(testBehaviors.length).toBeGreaterThanOrEqual(5);
      expect(testBehaviors.every(b => b.tags.includes('test'))).toBe(true);
    });

    it('should search behaviors by name', () => {
      const results = library.searchBehaviors('lane');
      expect(results.length).toBeGreaterThanOrEqual(1);
      expect(results.some(b => b.name.toLowerCase().includes('lane'))).toBe(true);
    });

    it('should search behaviors by description', () => {
      const results = library.searchBehaviors('obstacle');
      expect(results.length).toBeGreaterThanOrEqual(1);
      expect(results.some(b => 
        b.name.toLowerCase().includes('obstacle') || 
        b.description.toLowerCase().includes('obstacle')
      )).toBe(true);
    });

    it('should search behaviors by tags', () => {
      const results = library.searchBehaviors('safety');
      expect(results.length).toBeGreaterThanOrEqual(2);
      expect(results.every(b => 
        b.tags.some(tag => tag.toLowerCase().includes('safety')) ||
        b.category.toLowerCase().includes('safety')
      )).toBe(true);
    });

    it('should return empty array for non-matching search', () => {
      const results = library.searchBehaviors('nonexistent');
      expect(results).toHaveLength(0);
    });
  });

  describe('categories', () => {
    beforeEach(() => {
      const behaviors = [
        createTestBehavior('nav1', 'Lane Following', 'Navigation'),
        createTestBehavior('safety1', 'Obstacle Avoidance', 'Safety'),
        createTestBehavior('basic1', 'Move Forward', 'Basic Movement')
      ];
      
      behaviors.forEach(b => library.addBehavior(b));
    });

    it('should get all categories', () => {
      const categories = library.getCategories();
      expect(categories).toContain('Navigation');
      expect(categories).toContain('Safety');
      expect(categories).toContain('Basic Movement');
    });

    it('should return sorted categories', () => {
      const categories = library.getCategories();
      const sortedCategories = [...categories].sort();
      expect(categories).toEqual(sortedCategories);
    });
  });

  describe('import/export', () => {
    it('should export behavior as JSON', () => {
      const behavior = createTestBehavior('test1', 'Test Behavior', 'Test');
      library.addBehavior(behavior);
      
      const exported = library.exportBehavior('test1');
      expect(exported).toBeDefined();
      
      const parsed = JSON.parse(exported!);
      expect(parsed.id).toBe('test1');
      expect(parsed.name).toBe('Test Behavior');
      expect(parsed.category).toBe('Test');
    });

    it('should return null for non-existent behavior export', () => {
      const exported = library.exportBehavior('non_existent');
      expect(exported).toBeNull();
    });

    it('should import behavior from JSON', () => {
      const behavior = createTestBehavior('imported1', 'Imported Behavior', 'Imported');
      const jsonData = JSON.stringify(behavior);
      
      const success = library.importBehavior(jsonData);
      expect(success).toBe(true);
      
      const retrieved = library.getBehavior('imported1');
      expect(retrieved).toBeDefined();
      expect(retrieved!.name).toBe('Imported Behavior');
    });

    it('should reject invalid JSON import', () => {
      const success = library.importBehavior('invalid json');
      expect(success).toBe(false);
    });

    it('should reject incomplete behavior data', () => {
      const incompleteBehavior = {
        name: 'Incomplete Behavior'
        // Missing required fields like id and program
      };
      
      const success = library.importBehavior(JSON.stringify(incompleteBehavior));
      expect(success).toBe(false);
    });
  });

  describe('default behaviors', () => {
    it('should have default behaviors loaded', () => {
      const allBehaviors = library.getAllBehaviors();
      expect(allBehaviors.length).toBeGreaterThan(0);
    });

    it('should have simple forward movement behavior', () => {
      const behavior = library.getBehavior('simple_forward');
      expect(behavior).toBeDefined();
      expect(behavior!.name).toBe('Simple Forward Movement');
      expect(behavior!.category).toBe('Basic Movement');
    });

    it('should have obstacle avoidance behavior', () => {
      const behavior = library.getBehavior('obstacle_avoidance');
      expect(behavior).toBeDefined();
      expect(behavior!.name).toBe('Basic Obstacle Avoidance');
      expect(behavior!.category).toBe('Safety');
    });

    it('should have lane following behavior', () => {
      const behavior = library.getBehavior('lane_following');
      expect(behavior).toBeDefined();
      expect(behavior!.name).toBe('Lane Following');
      expect(behavior!.category).toBe('Navigation');
    });

    it('should have emergency stop behavior', () => {
      const behavior = library.getBehavior('emergency_stop');
      expect(behavior).toBeDefined();
      expect(behavior!.name).toBe('Emergency Stop');
      expect(behavior!.category).toBe('Safety');
    });
  });

  describe('default behavior validation', () => {
    it('should have valid programs in default behaviors', () => {
      const allBehaviors = library.getAllBehaviors();
      
      for (const behavior of allBehaviors) {
        expect(behavior.program).toBeDefined();
        expect(behavior.program.blocks).toBeDefined();
        expect(behavior.program.connections).toBeDefined();
        expect(Array.isArray(behavior.program.blocks)).toBe(true);
        expect(Array.isArray(behavior.program.connections)).toBe(true);
      }
    });

    it('should have consistent connection references in default behaviors', () => {
      const allBehaviors = library.getAllBehaviors();
      
      for (const behavior of allBehaviors) {
        const { blocks, connections } = behavior.program;
        
        for (const connection of connections) {
          const fromBlock = blocks.find(b => b.id === connection.fromBlockId);
          const toBlock = blocks.find(b => b.id === connection.toBlockId);
          
          expect(fromBlock).toBeDefined();
          expect(toBlock).toBeDefined();
          
          const fromOutput = fromBlock!.outputs.find(o => o.id === connection.fromOutputId);
          const toInput = toBlock!.inputs.find(i => i.id === connection.toInputId);
          
          expect(fromOutput).toBeDefined();
          expect(toInput).toBeDefined();
        }
      }
    });
  });
});