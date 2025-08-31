import { ChallengeManager } from '../ChallengeManager';
import { ScenarioBuilder } from '../ScenarioBuilder';
import { ChallengeType, ChallengeDifficulty, ChallengeStatus } from '../types';
import { Vehicle } from '../../vehicles/Vehicle';
import { Vector3 } from 'three';

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', { value: localStorageMock });

// Mock Vehicle class
jest.mock('../../vehicles/Vehicle');

describe('Challenge System Integration', () => {
  let challengeManager: ChallengeManager;
  let scenarioBuilder: ScenarioBuilder;
  let mockVehicle: jest.Mocked<Vehicle>;

  beforeEach(() => {
    jest.clearAllMocks();
    localStorageMock.getItem.mockReturnValue(null);
    
    challengeManager = new ChallengeManager();
    scenarioBuilder = new ScenarioBuilder('Integration Test Scenario', 'test_env');
    
    mockVehicle = {
      on: jest.fn(),
      off: jest.fn(),
      getVelocity: jest.fn().mockReturnValue(new Vector3(0, 0, 0)),
      getRotation: jest.fn().mockReturnValue(new Vector3(0, 0, 0))
    } as any;
  });

  describe('Custom Challenge Creation and Execution', () => {
    it('should create custom challenge from scenario and execute it successfully', async () => {
      // Build a custom scenario
      scenarioBuilder.setName('Custom Parking Challenge');
      scenarioBuilder.setDescription('A custom parking challenge with multiple spots');
      
      // Add parking spots
      const parkingSpot1 = scenarioBuilder.addParkingSpot(
        new Vector3(10, 0, 5),
        new Vector3(0, 0, 0)
      );
      const parkingSpot2 = scenarioBuilder.addParkingSpot(
        new Vector3(20, 0, 5),
        new Vector3(0, Math.PI / 2, 0)
      );
      
      // Add some obstacles
      scenarioBuilder.addObstacle(new Vector3(15, 0, 0), new Vector3(2, 1, 2));
      scenarioBuilder.addObstacle(new Vector3(15, 0, 10), new Vector3(2, 1, 2));
      
      // Create challenge from scenario
      const challengeConfig = scenarioBuilder.createChallengeFromScenario(
        ChallengeType.PARKING,
        ChallengeDifficulty.MEDIUM,
        180
      );
      
      // Add challenge to manager
      challengeManager.addChallengeConfig(challengeConfig);
      
      // Verify challenge was added
      const challenges = challengeManager.getChallengeConfigs();
      const customChallenge = challenges.find(c => c.id === challengeConfig.id);
      expect(customChallenge).toBeDefined();
      expect(customChallenge?.name).toBe('Custom Parking Challenge Challenge');
      
      // Start the challenge
      const challenge = challengeManager.startChallenge(challengeConfig.id, mockVehicle);
      expect(challenge.getStatus()).toBe(ChallengeStatus.IN_PROGRESS);
      
      // Verify objectives were created correctly
      const objectives = challenge.getObjectives();
      expect(objectives.length).toBeGreaterThan(0);
      
      const parkingObjectives = objectives.filter(obj => obj.type === 'park_vehicle');
      expect(parkingObjectives.length).toBeGreaterThan(0); // Should have parking objectives
    });

    it('should handle obstacle course scenario with checkpoints', () => {
      // Create obstacle course scenario
      scenarioBuilder.setName('Custom Obstacle Course');
      
      // Add checkpoints in sequence
      const checkpoint1 = scenarioBuilder.addCheckpoint(new Vector3(10, 0, 0), 3);
      const checkpoint2 = scenarioBuilder.addCheckpoint(new Vector3(20, 0, 10), 3);
      const checkpoint3 = scenarioBuilder.addCheckpoint(new Vector3(30, 0, 0), 3);
      
      // Add obstacles between checkpoints
      scenarioBuilder.addObstacle(new Vector3(15, 0, 5));
      scenarioBuilder.addObstacle(new Vector3(25, 0, 5));
      
      // Create challenge
      const challengeConfig = scenarioBuilder.createChallengeFromScenario(
        ChallengeType.OBSTACLE_COURSE,
        ChallengeDifficulty.HARD,
        240
      );
      
      challengeManager.addChallengeConfig(challengeConfig);
      
      // Start challenge
      const challenge = challengeManager.startChallenge(challengeConfig.id, mockVehicle);
      
      // Verify objectives
      const objectives = challenge.getObjectives();
      const checkpointObjectives = objectives.filter(obj => obj.type === 'reach_position');
      expect(checkpointObjectives).toHaveLength(3);
      
      // Verify scoring is appropriate for hard difficulty
      expect(challengeConfig.scoring.baseScore).toBe(2000);
      expect(challengeConfig.scoring.collisionPenalty).toBe(200);
    });
  });

  describe('Challenge Progression and Unlocking', () => {
    it('should unlock challenges based on completion', () => {
      // Create a chain of challenges with unlock requirements
      const basicChallenge = scenarioBuilder.createChallengeFromScenario(
        ChallengeType.PARKING,
        ChallengeDifficulty.EASY
      );
      basicChallenge.id = 'basic_custom';
      basicChallenge.name = 'Basic Custom Challenge';
      
      const advancedChallenge = scenarioBuilder.createChallengeFromScenario(
        ChallengeType.PARKING,
        ChallengeDifficulty.MEDIUM
      );
      advancedChallenge.id = 'advanced_custom';
      advancedChallenge.name = 'Advanced Custom Challenge';
      advancedChallenge.unlockRequirements = ['basic_custom'];
      
      challengeManager.addChallengeConfig(basicChallenge);
      challengeManager.addChallengeConfig(advancedChallenge);
      
      // Initially, advanced should be locked
      expect(challengeManager.isChallengeUnlocked('basic_custom')).toBe(true);
      expect(challengeManager.isChallengeUnlocked('advanced_custom')).toBe(false);
      
      // Complete basic challenge
      const challenge = challengeManager.startChallenge('basic_custom', mockVehicle);
      
      const mockResult = {
        challengeId: 'basic_custom',
        playerId: 'test_player',
        score: 1500,
        completionTime: 60,
        attempts: 1,
        objectives: { 'objective_1': true },
        collisions: 0,
        damage: 0,
        timestamp: Date.now()
      };
      
      challenge.emit('challengeCompleted', mockResult);
      
      // Advanced should now be unlocked
      expect(challengeManager.isChallengeUnlocked('advanced_custom')).toBe(true);
    });
  });

  describe('Leaderboard Integration', () => {
    it('should maintain leaderboards across multiple challenge completions', () => {
      // Create a time trial challenge
      scenarioBuilder.addCheckpoint(new Vector3(50, 0, 0), 5);
      
      const challengeConfig = scenarioBuilder.createChallengeFromScenario(
        ChallengeType.TIME_TRIAL,
        ChallengeDifficulty.MEDIUM,
        120
      );
      
      challengeManager.addChallengeConfig(challengeConfig);
      
      // Simulate multiple players completing the challenge
      const players = [
        { id: 'player1', name: 'Speed Racer', score: 2000, time: 45 },
        { id: 'player2', name: 'Careful Driver', score: 1800, time: 35 },
        { id: 'player3', name: 'Risk Taker', score: 2200, time: 55 }
      ];
      
      players.forEach(player => {
        const challenge = challengeManager.startChallenge(challengeConfig.id, mockVehicle);
        
        const result = {
          challengeId: challengeConfig.id,
          playerId: player.id,
          score: player.score,
          completionTime: player.time,
          attempts: 1,
          objectives: { 'checkpoint_1': true },
          collisions: 0,
          damage: 0,
          timestamp: Date.now()
        };
        
        challenge.emit('challengeCompleted', result);
      });
      
      // Check leaderboard
      const leaderboard = challengeManager.getLeaderboard(challengeConfig.id);
      expect(leaderboard).toHaveLength(3);
      
      // Should be sorted by score (descending)
      expect(leaderboard[0].score).toBe(2200); // Risk Taker
      expect(leaderboard[1].score).toBe(2000); // Speed Racer
      expect(leaderboard[2].score).toBe(1800); // Careful Driver
    });

    it('should update player best scores correctly', () => {
      scenarioBuilder.addCheckpoint(new Vector3(30, 0, 0), 4);
      
      const challengeConfig = scenarioBuilder.createChallengeFromScenario(
        ChallengeType.TIME_TRIAL,
        ChallengeDifficulty.EASY
      );
      
      challengeManager.addChallengeConfig(challengeConfig);
      
      // First attempt
      const challenge1 = challengeManager.startChallenge(challengeConfig.id, mockVehicle);
      challenge1.emit('challengeCompleted', {
        challengeId: challengeConfig.id,
        playerId: 'improving_player',
        score: 1200,
        completionTime: 70,
        attempts: 1,
        objectives: { 'checkpoint_1': true },
        collisions: 2,
        damage: 10,
        timestamp: Date.now()
      });
      
      // Second attempt with improvement
      const challenge2 = challengeManager.startChallenge(challengeConfig.id, mockVehicle);
      challenge2.emit('challengeCompleted', {
        challengeId: challengeConfig.id,
        playerId: 'improving_player',
        score: 1800,
        completionTime: 50,
        attempts: 2,
        objectives: { 'checkpoint_1': true },
        collisions: 0,
        damage: 0,
        timestamp: Date.now() + 1000
      });
      
      // Check progress tracking
      const progress = challengeManager.getProgress(challengeConfig.id);
      expect(progress?.bestScore).toBe(1800);
      expect(progress?.bestTime).toBe(50);
      expect(progress?.attempts).toBe(2);
      
      // Check leaderboard only has one entry per player
      const leaderboard = challengeManager.getLeaderboard(challengeConfig.id);
      expect(leaderboard).toHaveLength(1);
      expect(leaderboard[0].score).toBe(1800);
    });
  });

  describe('Data Persistence Integration', () => {
    it('should persist and restore complete challenge state', () => {
      // Create and complete a challenge
      scenarioBuilder.addParkingSpot(new Vector3(0, 0, 0), new Vector3(0, 0, 0));
      
      const challengeConfig = scenarioBuilder.createChallengeFromScenario(
        ChallengeType.PARKING,
        ChallengeDifficulty.MEDIUM
      );
      
      challengeManager.addChallengeConfig(challengeConfig);
      
      const challenge = challengeManager.startChallenge(challengeConfig.id, mockVehicle);
      challenge.emit('challengeCompleted', {
        challengeId: challengeConfig.id,
        playerId: 'persistent_player',
        score: 1600,
        completionTime: 65,
        attempts: 1,
        objectives: { 'park_objective': true },
        collisions: 1,
        damage: 5,
        timestamp: Date.now()
      });
      
      // Export data
      const exportedData = challengeManager.exportProgress();
      expect(exportedData).toBeDefined();
      
      // Create new manager and import data
      const newManager = new ChallengeManager();
      newManager.addChallengeConfig(challengeConfig);
      newManager.importProgress(exportedData);
      
      // Verify data was restored
      const restoredProgress = newManager.getProgress(challengeConfig.id);
      expect(restoredProgress?.bestScore).toBe(1600);
      expect(restoredProgress?.bestTime).toBe(65);
      
      const restoredLeaderboard = newManager.getLeaderboard(challengeConfig.id);
      expect(restoredLeaderboard).toHaveLength(1);
      expect(restoredLeaderboard[0].score).toBe(1600);
    });
  });

  describe('Scenario Validation and Challenge Generation', () => {
    it('should validate scenario before challenge creation', () => {
      // Create invalid scenario (no name)
      scenarioBuilder.setName('');
      scenarioBuilder.addObstacle(new Vector3(0, 0, 0));
      
      const validation = scenarioBuilder.validate();
      expect(validation.valid).toBe(false);
      expect(validation.errors).toContain('Scenario name is required');
      
      // Fix the scenario
      scenarioBuilder.setName('Fixed Scenario');
      
      const fixedValidation = scenarioBuilder.validate();
      expect(fixedValidation.valid).toBe(true);
      
      // Should be able to create challenge from valid scenario
      const challengeConfig = scenarioBuilder.createChallengeFromScenario(
        ChallengeType.OBSTACLE_COURSE,
        ChallengeDifficulty.EASY
      );
      
      expect(challengeConfig.name).toBe('Fixed Scenario Challenge');
    });

    it('should handle empty scenarios gracefully', () => {
      // Create scenario with no elements
      const emptyBuilder = new ScenarioBuilder('Empty Scenario', 'empty_env');
      
      const validation = emptyBuilder.validate();
      expect(validation.valid).toBe(false);
      expect(validation.errors).toContain('Scenario must contain at least one element');
      
      // Should still create challenge with default objective
      const challengeConfig = emptyBuilder.createChallengeFromScenario(
        ChallengeType.TIME_TRIAL,
        ChallengeDifficulty.EASY
      );
      
      expect(challengeConfig.objectives).toHaveLength(1);
      expect(challengeConfig.objectives[0].description).toBe('Complete the scenario');
    });
  });

  describe('Challenge Failure and Recovery', () => {
    it('should handle challenge failures and allow retries', () => {
      scenarioBuilder.addCheckpoint(new Vector3(10, 0, 0), 2);
      
      const challengeConfig = scenarioBuilder.createChallengeFromScenario(
        ChallengeType.TIME_TRIAL,
        ChallengeDifficulty.EASY,
        30 // Very short time limit
      );
      
      challengeManager.addChallengeConfig(challengeConfig);
      
      // First attempt - fail due to time limit
      const challenge1 = challengeManager.startChallenge(challengeConfig.id, mockVehicle);
      challenge1.emit('challengeFailed', {
        challengeId: challengeConfig.id,
        reason: 'Time limit exceeded',
        attempt: 1
      });
      
      const progress1 = challengeManager.getProgress(challengeConfig.id);
      expect(progress1?.status).toBe(ChallengeStatus.FAILED);
      expect(progress1?.attempts).toBe(1);
      
      // Second attempt - succeed
      const challenge2 = challengeManager.startChallenge(challengeConfig.id, mockVehicle);
      challenge2.emit('challengeCompleted', {
        challengeId: challengeConfig.id,
        playerId: 'retry_player',
        score: 1000,
        completionTime: 25,
        attempts: 2,
        objectives: { 'checkpoint_1': true },
        collisions: 0,
        damage: 0,
        timestamp: Date.now()
      });
      
      const progress2 = challengeManager.getProgress(challengeConfig.id);
      expect(progress2?.status).toBe(ChallengeStatus.COMPLETED);
      expect(progress2?.attempts).toBe(2);
      expect(progress2?.bestScore).toBe(1000);
    });
  });

  describe('Multi-Challenge Scenarios', () => {
    it('should handle scenarios with multiple challenge types', () => {
      // Create a complex scenario that could work for multiple challenge types
      scenarioBuilder.setName('Multi-Purpose Scenario');
      
      // Add elements that work for different challenge types
      scenarioBuilder.addCheckpoint(new Vector3(20, 0, 0), 3); // For time trial/obstacle course
      scenarioBuilder.addParkingSpot(new Vector3(40, 0, 0), new Vector3(0, 0, 0)); // For parking
      scenarioBuilder.addObstacle(new Vector3(30, 0, 5)); // General obstacle
      
      // Create different challenge types from same scenario
      const timeTrialConfig = scenarioBuilder.createChallengeFromScenario(
        ChallengeType.TIME_TRIAL,
        ChallengeDifficulty.MEDIUM
      );
      timeTrialConfig.id = 'multi_time_trial';
      
      const parkingConfig = scenarioBuilder.createChallengeFromScenario(
        ChallengeType.PARKING,
        ChallengeDifficulty.MEDIUM
      );
      parkingConfig.id = 'multi_parking';
      
      const obstacleConfig = scenarioBuilder.createChallengeFromScenario(
        ChallengeType.OBSTACLE_COURSE,
        ChallengeDifficulty.MEDIUM
      );
      obstacleConfig.id = 'multi_obstacle';
      
      // Add all challenges
      challengeManager.addChallengeConfig(timeTrialConfig);
      challengeManager.addChallengeConfig(parkingConfig);
      challengeManager.addChallengeConfig(obstacleConfig);
      
      // Verify different objective types were created
      expect(timeTrialConfig.objectives.some(obj => obj.type === 'reach_position')).toBe(true);
      expect(parkingConfig.objectives.some(obj => obj.type === 'park_vehicle')).toBe(true);
      expect(obstacleConfig.objectives.some(obj => obj.type === 'reach_position')).toBe(true);
      
      // All should be startable
      expect(() => challengeManager.startChallenge('multi_time_trial', mockVehicle)).not.toThrow();
      expect(() => challengeManager.startChallenge('multi_parking', mockVehicle)).not.toThrow();
      expect(() => challengeManager.startChallenge('multi_obstacle', mockVehicle)).not.toThrow();
    });
  });
});