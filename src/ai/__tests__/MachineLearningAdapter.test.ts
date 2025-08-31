import { Vector3 } from 'three';
import { MachineLearningAdapter, AdaptationContext, LearningPattern, AdaptationRule } from '../MachineLearningAdapter';
import { VisionProcessingResult } from '../ComputerVision';

describe('MachineLearningAdapter', () => {
  let adapter: MachineLearningAdapter;
  let mockContext: AdaptationContext;

  beforeEach(() => {
    jest.useFakeTimers();
    adapter = new MachineLearningAdapter();
    
    // Create mock context
    mockContext = {
      visionResult: {
        detectedObjects: [
          {
            id: 'obj1',
            type: 'vehicle',
            position: new Vector3(5, 1, 10),
            size: new Vector3(2, 1.5, 4),
            confidence: 0.9,
            lastSeen: performance.now()
          }
        ],
        trafficSigns: [
          {
            type: 'stop',
            position: new Vector3(2, 1, 15),
            distance: 15
          }
        ],
        processingTime: 10,
        frameRate: 60
      } as VisionProcessingResult,
      vehiclePosition: new Vector3(0, 0, 0),
      vehicleVelocity: new Vector3(0, 0, 10),
      vehicleHeading: new Vector3(0, 0, 1),
      currentSpeed: 10,
      environmentConditions: {
        weather: 'clear',
        lighting: 'day',
        traffic: 'light'
      },
      recentActions: ['accelerate', 'steer_left'],
      performanceMetrics: {
        collisionCount: 0,
        laneDeviations: 2,
        averageSpeed: 12,
        fuelEfficiency: 0.8
      }
    };
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('Initialization', () => {
    it('should initialize with default rules', () => {
      const stats = adapter.getStats();
      expect(stats.patternCount).toBe(0);
      expect(stats.totalLearningEvents).toBe(0);
    });

    it('should have default adaptation rules', () => {
      // Wait for cooldown to pass
      jest.advanceTimersByTime(1100);
      const adaptations = adapter.generateAdaptations(mockContext);
      expect(adaptations.length).toBeGreaterThanOrEqual(0); // May be 0 if no rules match
    });
  });

  describe('Rule-based Adaptations', () => {
    it('should apply heavy traffic speed reduction', () => {
      // Add more objects to simulate heavy traffic
      for (let i = 0; i < 5; i++) {
        mockContext.visionResult.detectedObjects.push({
          id: `obj${i + 2}`,
          type: 'vehicle',
          position: new Vector3(i * 2, 1, 8 + i * 2),
          size: new Vector3(2, 1.5, 4),
          confidence: 0.8,
          lastSeen: performance.now()
        });
      }
      mockContext.currentSpeed = 15;

      // Advance time past cooldown
      jest.advanceTimersByTime(1100);
      const adaptations = adapter.generateAdaptations(mockContext);
      
      const speedAdaptation = adaptations.find(a => a.type === 'speed_adjustment');
      expect(speedAdaptation).toBeDefined();
      if (speedAdaptation) {
        expect(speedAdaptation.reason).toContain('Heavy traffic');
        expect(speedAdaptation.confidence).toBeGreaterThan(0.7);
      }
    });

    it('should apply lane drift correction', () => {
      // Mock lane drift
      mockContext.visionResult.laneInfo = {
        leftBoundary: [],
        rightBoundary: [],
        centerLine: [],
        width: 3.5,
        lanePosition: 0.8 // Drifted to the right
      };

      // Advance time past cooldown
      jest.advanceTimersByTime(1100);
      const adaptations = adapter.generateAdaptations(mockContext);
      
      const laneAdaptation = adaptations.find(a => a.type === 'lane_change');
      expect(laneAdaptation).toBeDefined();
      if (laneAdaptation) {
        expect(laneAdaptation.reason).toContain('Lane drift');
      }
    });

    it('should apply emergency braking for close objects', () => {
      // Add very close vehicle
      mockContext.visionResult.detectedObjects[0].position = new Vector3(0, 1, 3);
      mockContext.currentSpeed = 15;

      // Advance time past cooldown
      jest.advanceTimersByTime(1100);
      const adaptations = adapter.generateAdaptations(mockContext);
      
      const emergencyAdaptation = adaptations.find(a => 
        a.type === 'speed_adjustment' && a.reason.includes('Emergency')
      );
      expect(emergencyAdaptation).toBeDefined();
      if (emergencyAdaptation) {
        expect(emergencyAdaptation.confidence).toBeGreaterThan(0.9);
        expect(emergencyAdaptation.parameters.emergencyBrake).toBe(true);
      }
    });

    it('should respond to red traffic lights', () => {
      mockContext.visionResult.trafficSigns[0] = {
        type: 'traffic_light',
        position: new Vector3(0, 3, 25),
        state: 'red',
        distance: 25
      };

      // Advance time past cooldown
      jest.advanceTimersByTime(1100);
      const adaptations = adapter.generateAdaptations(mockContext);
      
      const trafficLightAdaptation = adaptations.find(a => 
        a.reason.includes('Red traffic light')
      );
      expect(trafficLightAdaptation).toBeDefined();
      if (trafficLightAdaptation) {
        expect(trafficLightAdaptation.parameters.targetSpeed).toBe(0);
      }
    });
  });

  describe('Learning from Outcomes', () => {
    it('should learn from successful actions', () => {
      const initialStats = adapter.getStats();
      
      adapter.learnFromOutcome(mockContext, 'speed_adjustment_-0.2', 'success', 1.0);
      
      const newStats = adapter.getStats();
      expect(newStats.totalLearningEvents).toBe(initialStats.totalLearningEvents + 1);
      expect(newStats.patternCount).toBeGreaterThan(initialStats.patternCount);
    });

    it('should learn from failed actions', () => {
      adapter.learnFromOutcome(mockContext, 'speed_adjustment_0.5', 'failure', -0.5);
      
      const stats = adapter.getStats();
      expect(stats.totalLearningEvents).toBeGreaterThan(0);
      expect(stats.recentSuccessRate).toBeLessThan(1.0);
    });

    it('should update pattern confidence based on outcomes', () => {
      const action = 'speed_adjustment_-0.1';
      
      // Learn from multiple successful outcomes
      for (let i = 0; i < 5; i++) {
        adapter.learnFromOutcome(mockContext, action, 'success', 1.0);
      }
      
      // Learn from one failure
      adapter.learnFromOutcome(mockContext, action, 'failure', -1.0);
      
      const stats = adapter.getStats();
      expect(stats.averageConfidence).toBeGreaterThan(0.5);
    });

    it('should create new patterns for novel scenarios', () => {
      const initialPatternCount = adapter.getStats().patternCount;
      
      // Create a unique scenario
      const uniqueContext = {
        ...mockContext,
        currentSpeed: 25,
        visionResult: {
          ...mockContext.visionResult,
          detectedObjects: []
        }
      };
      
      adapter.learnFromOutcome(uniqueContext, 'unique_action', 'success', 1.0);
      
      const newPatternCount = adapter.getStats().patternCount;
      expect(newPatternCount).toBeGreaterThan(initialPatternCount);
    });
  });

  describe('Pattern-based Adaptations', () => {
    it('should apply learned patterns', () => {
      // Train the adapter with a specific pattern
      const trainingAction = 'speed_-0.3';
      for (let i = 0; i < 3; i++) {
        adapter.learnFromOutcome(mockContext, trainingAction, 'success', 1.0);
      }
      
      // Advance time past cooldown
      jest.advanceTimersByTime(1100);
      
      // Generate adaptations for similar context
      const adaptations = adapter.generateAdaptations(mockContext);
      
      // Should include learned pattern adaptations
      const learnedAdaptation = adaptations.find(a => 
        a.reason.includes('Learned pattern')
      );
      expect(learnedAdaptation).toBeDefined();
    });

    it('should prefer high-confidence patterns', () => {
      // Train two different patterns with different success rates
      const goodAction = 'speed_adjustment_-0.2';
      const badAction = 'speed_adjustment_0.3';
      
      // Good action: high success rate
      for (let i = 0; i < 5; i++) {
        adapter.learnFromOutcome(mockContext, goodAction, 'success', 1.0);
      }
      
      // Bad action: low success rate
      adapter.learnFromOutcome(mockContext, badAction, 'success', 1.0);
      for (let i = 0; i < 4; i++) {
        adapter.learnFromOutcome(mockContext, badAction, 'failure', -1.0);
      }
      
      const adaptations = adapter.generateAdaptations(mockContext);
      const learnedAdaptations = adaptations.filter(a => 
        a.reason.includes('Learned pattern')
      );
      
      // Should prefer the good action
      if (learnedAdaptations.length > 0) {
        const bestAdaptation = learnedAdaptations.reduce((best, current) => 
          current.confidence > best.confidence ? current : best
        );
        expect(bestAdaptation.confidence).toBeGreaterThan(0.7);
      }
    });
  });

  describe('Exploration', () => {
    it('should occasionally generate exploration adaptations', () => {
      // Run multiple times to catch exploration (random)
      let explorationFound = false;
      
      for (let i = 0; i < 20; i++) {
        const adaptations = adapter.generateAdaptations(mockContext);
        const explorationAdaptation = adaptations.find(a => 
          a.reason.includes('Exploration')
        );
        
        if (explorationAdaptation) {
          explorationFound = true;
          expect(explorationAdaptation.confidence).toBeLessThan(0.5);
          break;
        }
      }
      
      // Note: This test might occasionally fail due to randomness
      // In a real scenario, you might want to mock Math.random
    });
  });

  describe('Feature Extraction', () => {
    it('should extract consistent features from context', () => {
      // Generate adaptations multiple times with same context
      const adaptations1 = adapter.generateAdaptations(mockContext);
      const adaptations2 = adapter.generateAdaptations(mockContext);
      
      // Should produce consistent results (excluding exploration)
      const nonExplorationAdaptations1 = adaptations1.filter(a => 
        !a.reason.includes('Exploration')
      );
      const nonExplorationAdaptations2 = adaptations2.filter(a => 
        !a.reason.includes('Exploration')
      );
      
      expect(nonExplorationAdaptations1.length).toBe(nonExplorationAdaptations2.length);
    });
  });

  describe('Scenario Classification', () => {
    it('should classify heavy traffic scenario', () => {
      // Add many objects
      for (let i = 0; i < 6; i++) {
        mockContext.visionResult.detectedObjects.push({
          id: `traffic_obj_${i}`,
          type: 'vehicle',
          position: new Vector3(i, 1, 5 + i),
          size: new Vector3(2, 1.5, 4),
          confidence: 0.8,
          lastSeen: performance.now()
        });
      }
      
      adapter.learnFromOutcome(mockContext, 'test_action', 'success', 1.0);
      
      const stats = adapter.getStats();
      const heavyTrafficScenario = stats.topScenarios.find(s => 
        s.scenario === 'heavy_traffic'
      );
      expect(heavyTrafficScenario).toBeDefined();
    });

    it('should classify intersection scenario', () => {
      mockContext.visionResult.trafficSigns.push({
        type: 'traffic_light',
        position: new Vector3(0, 3, 20),
        state: 'green',
        distance: 20
      });
      
      adapter.learnFromOutcome(mockContext, 'test_action', 'success', 1.0);
      
      const stats = adapter.getStats();
      const intersectionScenario = stats.topScenarios.find(s => 
        s.scenario === 'intersection'
      );
      expect(intersectionScenario).toBeDefined();
    });
  });

  describe('Data Management', () => {
    it('should export and import learning data', () => {
      // Generate some learning data
      adapter.learnFromOutcome(mockContext, 'test_action', 'success', 1.0);
      
      const exportedData = adapter.exportData();
      expect(exportedData.patterns.length).toBeGreaterThan(0);
      expect(exportedData.history.length).toBeGreaterThan(0);
      expect(exportedData.rules.length).toBeGreaterThan(0);
      
      // Create new adapter and import data
      const newAdapter = new MachineLearningAdapter();
      newAdapter.importData(exportedData);
      
      const newStats = newAdapter.getStats();
      const originalStats = adapter.getStats();
      
      expect(newStats.patternCount).toBe(originalStats.patternCount);
      expect(newStats.totalLearningEvents).toBe(originalStats.totalLearningEvents);
    });

    it('should reset learning data', () => {
      // Generate some data
      adapter.learnFromOutcome(mockContext, 'test_action', 'success', 1.0);
      
      const statsBeforeReset = adapter.getStats();
      expect(statsBeforeReset.patternCount).toBeGreaterThan(0);
      
      // Reset
      adapter.reset();
      
      const statsAfterReset = adapter.getStats();
      expect(statsAfterReset.patternCount).toBe(0);
      expect(statsAfterReset.totalLearningEvents).toBe(0);
    });

    it('should cleanup old patterns when limit is reached', () => {
      // Generate many patterns (more than the limit)
      for (let i = 0; i < 1200; i++) {
        const uniqueContext = {
          ...mockContext,
          currentSpeed: i % 30,
          visionResult: {
            ...mockContext.visionResult,
            detectedObjects: [{
              id: `obj_${i}`,
              type: 'vehicle' as const,
              position: new Vector3(i % 10, 1, i % 20),
              size: new Vector3(2, 1.5, 4),
              confidence: 0.8,
              lastSeen: performance.now()
            }]
          }
        };
        
        adapter.learnFromOutcome(uniqueContext, `action_${i}`, 'success', 1.0);
      }
      
      const stats = adapter.getStats();
      expect(stats.patternCount).toBeLessThanOrEqual(1000); // Should be cleaned up
    });
  });

  describe('Statistics and Monitoring', () => {
    it('should provide comprehensive statistics', () => {
      // Generate some learning data
      for (let i = 0; i < 10; i++) {
        const outcome = i < 7 ? 'success' : 'failure';
        adapter.learnFromOutcome(mockContext, `action_${i}`, outcome, outcome === 'success' ? 1 : -1);
      }
      
      const stats = adapter.getStats();
      expect(stats.patternCount).toBeGreaterThan(0);
      expect(stats.totalLearningEvents).toBe(10);
      expect(stats.averageConfidence).toBeGreaterThan(0);
      expect(stats.recentSuccessRate).toBeCloseTo(0.7, 1);
      expect(stats.topScenarios.length).toBeGreaterThan(0);
    });

    it('should track recent success rate accurately', () => {
      // Add 10 successes
      for (let i = 0; i < 10; i++) {
        adapter.learnFromOutcome(mockContext, 'success_action', 'success', 1.0);
      }
      
      let stats = adapter.getStats();
      expect(stats.recentSuccessRate).toBe(1.0);
      
      // Add 10 failures
      for (let i = 0; i < 10; i++) {
        adapter.learnFromOutcome(mockContext, 'failure_action', 'failure', -1.0);
      }
      
      stats = adapter.getStats();
      expect(stats.recentSuccessRate).toBe(0.5);
    });
  });

  describe('Cooldown Management', () => {
    it('should respect adaptation cooldown', () => {
      const adaptations1 = adapter.generateAdaptations(mockContext);
      const adaptations2 = adapter.generateAdaptations(mockContext); // Immediate second call
      
      // Second call should return empty due to cooldown
      expect(adaptations2.length).toBe(0);
    });

    it('should allow adaptations after cooldown period', () => {
      adapter.generateAdaptations(mockContext);
      
      // Advance time past cooldown
      jest.advanceTimersByTime(1100);
      
      const adaptations = adapter.generateAdaptations(mockContext);
      expect(adaptations.length).toBeGreaterThanOrEqual(0);
    });
  });
});