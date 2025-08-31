import { Vector3 } from 'three';
import { BehaviorAdaptation, VisionProcessingResult } from './ComputerVision';

export interface LearningPattern {
  id: string;
  scenario: string;
  inputFeatures: number[];
  outputAction: string;
  confidence: number;
  successRate: number;
  usageCount: number;
  lastUsed: number;
}

export interface AdaptationRule {
  id: string;
  condition: (context: AdaptationContext) => boolean;
  adaptation: BehaviorAdaptation;
  priority: number;
  enabled: boolean;
}

export interface AdaptationContext {
  visionResult: VisionProcessingResult;
  vehiclePosition: Vector3;
  vehicleVelocity: Vector3;
  vehicleHeading: Vector3;
  currentSpeed: number;
  environmentConditions: {
    weather: string;
    lighting: string;
    traffic: string;
  };
  recentActions: string[];
  performanceMetrics: {
    collisionCount: number;
    laneDeviations: number;
    averageSpeed: number;
    fuelEfficiency: number;
  };
}

/**
 * Machine learning adapter for autonomous driving behavior
 * Learns from driving patterns and adapts behavior accordingly
 */
export class MachineLearningAdapter {
  private patterns: Map<string, LearningPattern> = new Map();
  private adaptationRules: AdaptationRule[] = [];
  private learningHistory: Array<{
    timestamp: number;
    context: AdaptationContext;
    action: string;
    outcome: 'success' | 'failure';
    reward: number;
  }> = [];
  
  private config = {
    learningRate: 0.1,
    explorationRate: 0.1,
    maxPatterns: 1000,
    minConfidenceThreshold: 0.6,
    adaptationCooldown: 1000, // ms
    rewardDecay: 0.95
  };

  private lastAdaptationTime = 0;
  private patternIdCounter = 0;

  constructor() {
    this.initializeDefaultRules();
  }

  /**
   * Initialize default adaptation rules
   */
  private initializeDefaultRules(): void {
    this.adaptationRules = [
      {
        id: 'heavy_traffic_speed',
        condition: (context) => {
          const objectCount = context.visionResult.detectedObjects.length;
          return objectCount > 3 && context.currentSpeed > 10;
        },
        adaptation: {
          type: 'speed_adjustment',
          confidence: 0.8,
          parameters: { speedReduction: 0.3 },
          reason: 'Heavy traffic detected'
        },
        priority: 8,
        enabled: true
      },
      {
        id: 'lane_drift_correction',
        condition: (context) => {
          const laneInfo = context.visionResult.laneInfo;
          return laneInfo && Math.abs(laneInfo.lanePosition) > 0.6;
        },
        adaptation: {
          type: 'lane_change',
          confidence: 0.7,
          parameters: { 
            correctionStrength: 0.5,
            targetPosition: 0
          },
          reason: 'Lane drift correction'
        },
        priority: 9,
        enabled: true
      },
      {
        id: 'emergency_braking',
        condition: (context) => {
          const nearbyObjects = context.visionResult.detectedObjects.filter(obj => 
            context.vehiclePosition.distanceTo(obj.position) < 5 && 
            obj.type === 'vehicle'
          );
          return nearbyObjects.length > 0 && context.currentSpeed > 5;
        },
        adaptation: {
          type: 'speed_adjustment',
          confidence: 0.95,
          parameters: { emergencyBrake: true },
          reason: 'Emergency braking for collision avoidance'
        },
        priority: 10,
        enabled: true
      },
      {
        id: 'traffic_light_response',
        condition: (context) => {
          const redLights = context.visionResult.trafficSigns.filter(sign => 
            sign.type === 'traffic_light' && 
            sign.state === 'red' && 
            sign.distance < 30
          );
          return redLights.length > 0;
        },
        adaptation: {
          type: 'speed_adjustment',
          confidence: 0.9,
          parameters: { targetSpeed: 0 },
          reason: 'Red traffic light ahead'
        },
        priority: 9,
        enabled: true
      }
    ];
  }

  /**
   * Generate behavior adaptations using machine learning
   */
  generateAdaptations(context: AdaptationContext): BehaviorAdaptation[] {
    const currentTime = performance.now();
    
    // Check cooldown
    if (currentTime - this.lastAdaptationTime < this.config.adaptationCooldown) {
      return [];
    }

    const adaptations: BehaviorAdaptation[] = [];

    // Apply rule-based adaptations
    const ruleAdaptations = this.applyRules(context);
    adaptations.push(...ruleAdaptations);

    // Apply learned pattern adaptations
    const patternAdaptations = this.applyLearnedPatterns(context);
    adaptations.push(...patternAdaptations);

    // Exploration: occasionally try new behaviors
    if (Math.random() < this.config.explorationRate) {
      const explorationAdaptation = this.generateExplorationAdaptation(context);
      if (explorationAdaptation) {
        adaptations.push(explorationAdaptation);
      }
    }

    this.lastAdaptationTime = currentTime;
    return adaptations;
  }

  /**
   * Apply rule-based adaptations
   */
  private applyRules(context: AdaptationContext): BehaviorAdaptation[] {
    const adaptations: BehaviorAdaptation[] = [];

    // Sort rules by priority
    const enabledRules = this.adaptationRules
      .filter(rule => rule.enabled)
      .sort((a, b) => b.priority - a.priority);

    for (const rule of enabledRules) {
      if (rule.condition(context)) {
        adaptations.push({
          ...rule.adaptation,
          reason: `${rule.adaptation.reason} (Rule: ${rule.id})`
        });
      }
    }

    return adaptations;
  }

  /**
   * Apply learned pattern adaptations
   */
  private applyLearnedPatterns(context: AdaptationContext): BehaviorAdaptation[] {
    const adaptations: BehaviorAdaptation[] = [];
    const features = this.extractFeatures(context);
    const scenario = this.classifyScenario(context);

    // Find matching patterns
    const matchingPatterns = Array.from(this.patterns.values())
      .filter(pattern => 
        pattern.scenario === scenario && 
        pattern.confidence >= this.config.minConfidenceThreshold &&
        this.featuresMatch(features, pattern.inputFeatures)
      )
      .sort((a, b) => b.confidence - a.confidence);

    for (const pattern of matchingPatterns.slice(0, 2)) { // Top 2 patterns
      const adaptation = this.patternToAdaptation(pattern, context);
      if (adaptation) {
        adaptations.push(adaptation);
        
        // Update pattern usage
        pattern.usageCount++;
        pattern.lastUsed = performance.now();
      }
    }

    return adaptations;
  }

  /**
   * Generate exploration adaptation
   */
  private generateExplorationAdaptation(context: AdaptationContext): BehaviorAdaptation | null {
    const explorationTypes: BehaviorAdaptation['type'][] = [
      'speed_adjustment',
      'lane_change',
      'following_distance',
      'reaction_time'
    ];

    const randomType = explorationTypes[Math.floor(Math.random() * explorationTypes.length)];
    
    switch (randomType) {
      case 'speed_adjustment':
        return {
          type: 'speed_adjustment',
          confidence: 0.3,
          parameters: { 
            speedAdjustment: (Math.random() - 0.5) * 0.4 // ±20% speed change
          },
          reason: 'Exploration: speed adjustment'
        };
        
      case 'following_distance':
        return {
          type: 'following_distance',
          confidence: 0.3,
          parameters: { 
            distanceMultiplier: 0.8 + Math.random() * 0.4 // 0.8x to 1.2x
          },
          reason: 'Exploration: following distance'
        };
        
      default:
        return null;
    }
  }

  /**
   * Learn from action outcome
   */
  learnFromOutcome(
    context: AdaptationContext,
    action: string,
    outcome: 'success' | 'failure',
    reward: number = 0
  ): void {
    const timestamp = performance.now();
    
    // Record in learning history
    this.learningHistory.push({
      timestamp,
      context,
      action,
      outcome,
      reward
    });

    // Extract features and scenario
    const features = this.extractFeatures(context);
    const scenario = this.classifyScenario(context);

    // Find or create pattern
    const patternKey = `${scenario}_${action}`;
    let pattern = this.patterns.get(patternKey);

    if (!pattern) {
      pattern = {
        id: `pattern_${++this.patternIdCounter}`,
        scenario,
        inputFeatures: features,
        outputAction: action,
        confidence: 0.5,
        successRate: 0,
        usageCount: 0,
        lastUsed: timestamp
      };
      this.patterns.set(patternKey, pattern);
    }

    // Update pattern based on outcome
    const isSuccess = outcome === 'success';
    const oldSuccessRate = pattern.successRate;
    const totalAttempts = pattern.usageCount + 1;
    
    pattern.successRate = (oldSuccessRate * pattern.usageCount + (isSuccess ? 1 : 0)) / totalAttempts;
    pattern.confidence = Math.min(0.95, pattern.successRate * (1 + Math.log(totalAttempts) * 0.1));
    pattern.usageCount = totalAttempts;
    pattern.lastUsed = timestamp;

    // Update input features (weighted average)
    for (let i = 0; i < features.length && i < pattern.inputFeatures.length; i++) {
      pattern.inputFeatures[i] = pattern.inputFeatures[i] * 0.9 + features[i] * 0.1;
    }

    // Cleanup old patterns
    this.cleanupPatterns();

    // Keep learning history manageable
    if (this.learningHistory.length > 500) {
      this.learningHistory.splice(0, 250);
    }
  }

  /**
   * Extract numerical features from context
   */
  private extractFeatures(context: AdaptationContext): number[] {
    const features: number[] = [];

    // Vehicle state features
    features.push(context.currentSpeed / 30); // Normalized speed
    features.push(context.vehicleVelocity.length() / 30); // Normalized velocity magnitude
    
    // Vision features
    features.push(context.visionResult.detectedObjects.length / 10); // Normalized object count
    features.push(context.visionResult.trafficSigns.length / 5); // Normalized sign count
    
    // Lane features
    if (context.visionResult.laneInfo) {
      features.push((context.visionResult.laneInfo.lanePosition + 1) / 2); // Normalized lane position
      features.push(context.visionResult.laneInfo.width / 5); // Normalized lane width
    } else {
      features.push(0.5, 0.7); // Default values
    }

    // Object proximity features
    const nearbyObjects = context.visionResult.detectedObjects.filter(obj => 
      context.vehiclePosition.distanceTo(obj.position) < 20
    );
    features.push(nearbyObjects.length / 5); // Normalized nearby object count

    // Closest object distance
    if (nearbyObjects.length > 0) {
      const closestDistance = Math.min(...nearbyObjects.map(obj => 
        context.vehiclePosition.distanceTo(obj.position)
      ));
      features.push(closestDistance / 20); // Normalized distance
    } else {
      features.push(1.0); // No nearby objects
    }

    // Performance features
    features.push(Math.min(1, context.performanceMetrics.collisionCount / 10));
    features.push(Math.min(1, context.performanceMetrics.laneDeviations / 20));

    return features;
  }

  /**
   * Classify current scenario
   */
  private classifyScenario(context: AdaptationContext): string {
    const objectCount = context.visionResult.detectedObjects.length;
    const hasTrafficSigns = context.visionResult.trafficSigns.length > 0;
    const hasLaneInfo = !!context.visionResult.laneInfo;
    const speed = context.currentSpeed;

    if (objectCount > 5) return 'heavy_traffic';
    if (hasTrafficSigns && context.visionResult.trafficSigns.some(s => s.type === 'traffic_light')) return 'intersection';
    if (hasLaneInfo && Math.abs(context.visionResult.laneInfo.lanePosition) > 0.6) return 'lane_drift';
    if (objectCount > 2 && speed > 15) return 'highway_traffic';
    if (objectCount === 0 && speed > 20) return 'open_road';
    if (speed < 5) return 'slow_traffic';
    return 'normal_driving';
  }

  /**
   * Check if features match pattern
   */
  private featuresMatch(features1: number[], features2: number[], threshold = 0.3): boolean {
    if (features1.length !== features2.length) return false;

    let totalDifference = 0;
    for (let i = 0; i < features1.length; i++) {
      totalDifference += Math.abs(features1[i] - features2[i]);
    }

    const averageDifference = totalDifference / features1.length;
    return averageDifference < threshold;
  }

  /**
   * Convert pattern to adaptation
   */
  private patternToAdaptation(pattern: LearningPattern, context: AdaptationContext): BehaviorAdaptation | null {
    const actionParts = pattern.outputAction.split('_');
    const actionType = actionParts[0] as BehaviorAdaptation['type'];

    switch (actionType) {
      case 'speed':
        return {
          type: 'speed_adjustment',
          confidence: pattern.confidence,
          parameters: { 
            speedAdjustment: parseFloat(actionParts[1]) || 0
          },
          reason: `Learned pattern: ${pattern.scenario}`
        };

      case 'lane':
        return {
          type: 'lane_change',
          confidence: pattern.confidence,
          parameters: { 
            direction: parseInt(actionParts[1]) || 0
          },
          reason: `Learned pattern: ${pattern.scenario}`
        };

      case 'following':
        return {
          type: 'following_distance',
          confidence: pattern.confidence,
          parameters: { 
            distanceMultiplier: parseFloat(actionParts[1]) || 1.0
          },
          reason: `Learned pattern: ${pattern.scenario}`
        };

      default:
        return null;
    }
  }

  /**
   * Cleanup old and low-performing patterns
   */
  private cleanupPatterns(): void {
    if (this.patterns.size <= this.config.maxPatterns) return;

    const currentTime = performance.now();
    const patternsArray = Array.from(this.patterns.entries());

    // Sort by performance score (combination of confidence, success rate, and recency)
    patternsArray.sort(([, a], [, b]) => {
      const scoreA = a.confidence * a.successRate * Math.exp(-(currentTime - a.lastUsed) / 86400000); // 1 day decay
      const scoreB = b.confidence * b.successRate * Math.exp(-(currentTime - b.lastUsed) / 86400000);
      return scoreB - scoreA;
    });

    // Keep top patterns
    const keepCount = Math.floor(this.config.maxPatterns * 0.8);
    const toKeep = patternsArray.slice(0, keepCount);
    
    this.patterns.clear();
    for (const [key, pattern] of toKeep) {
      this.patterns.set(key, pattern);
    }
  }

  /**
   * Get learning statistics
   */
  getStats(): {
    patternCount: number;
    totalLearningEvents: number;
    averageConfidence: number;
    topScenarios: Array<{ scenario: string; count: number }>;
    recentSuccessRate: number;
  } {
    const patterns = Array.from(this.patterns.values());
    const recentHistory = this.learningHistory.slice(-100);
    
    const scenarioCounts = new Map<string, number>();
    for (const pattern of patterns) {
      scenarioCounts.set(pattern.scenario, (scenarioCounts.get(pattern.scenario) || 0) + 1);
    }

    const topScenarios = Array.from(scenarioCounts.entries())
      .map(([scenario, count]) => ({ scenario, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const recentSuccesses = recentHistory.filter(h => h.outcome === 'success').length;
    const recentSuccessRate = recentHistory.length > 0 ? recentSuccesses / recentHistory.length : 0;

    return {
      patternCount: patterns.length,
      totalLearningEvents: this.learningHistory.length,
      averageConfidence: patterns.length > 0 ? 
        patterns.reduce((sum, p) => sum + p.confidence, 0) / patterns.length : 0,
      topScenarios,
      recentSuccessRate
    };
  }

  /**
   * Export learning data
   */
  exportData(): {
    patterns: LearningPattern[];
    rules: AdaptationRule[];
    history: typeof this.learningHistory;
    config: typeof this.config;
  } {
    return {
      patterns: Array.from(this.patterns.values()),
      rules: [...this.adaptationRules],
      history: [...this.learningHistory],
      config: { ...this.config }
    };
  }

  /**
   * Import learning data
   */
  importData(data: {
    patterns?: LearningPattern[];
    rules?: AdaptationRule[];
    history?: typeof this.learningHistory;
    config?: Partial<typeof this.config>;
  }): void {
    if (data.patterns) {
      this.patterns.clear();
      for (const pattern of data.patterns) {
        this.patterns.set(`${pattern.scenario}_${pattern.outputAction}`, pattern);
      }
    }

    if (data.rules) {
      this.adaptationRules = [...data.rules];
    }

    if (data.history) {
      this.learningHistory = [...data.history];
    }

    if (data.config) {
      this.config = { ...this.config, ...data.config };
    }
  }

  /**
   * Reset learning data
   */
  reset(): void {
    this.patterns.clear();
    this.learningHistory.length = 0;
    this.initializeDefaultRules();
    this.patternIdCounter = 0;
    this.lastAdaptationTime = 0;
  }
}