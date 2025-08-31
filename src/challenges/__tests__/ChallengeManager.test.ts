import { ChallengeManager } from '../ChallengeManager';
import { ChallengeConfig, ChallengeType, ChallengeDifficulty, ChallengeStatus } from '../types';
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

describe('ChallengeManager', () => {
  let challengeManager: ChallengeManager;
  let mockVehicle: jest.Mocked<Vehicle>;

  beforeEach(() => {
    jest.clearAllMocks();
    localStorageMock.getItem.mockReturnValue(null);
    
    challengeManager = new ChallengeManager();
    
    mockVehicle = {
      on: jest.fn(),
      off: jest.fn(),
      getVelocity: jest.fn().mockReturnValue(new Vector3(0, 0, 0)),
      getRotation: jest.fn().mockReturnValue(new Vector3(0, 0, 0))
    } as any;
  });

  describe('initialization', () => {
    it('should initialize with built-in challenges', () => {
      const challenges = challengeManager.getChallengeConfigs();
      
      expect(challenges.length).toBeGreaterThan(0);
      expect(challenges.some(c => c.id === 'parking_basic')).toBe(true);
      expect(challenges.some(c => c.id === 'time_trial_circuit')).toBe(true);
      expect(challenges.some(c => c.id === 'obstacle_course_basic')).toBe(true);
    });

    it('should load progress from localStorage', () => {
      const mockProgress = JSON.stringify([
        ['test_challenge', {
          challengeId: 'test_challenge',
          status: ChallengeStatus.COMPLETED,
          bestScore: 1500,
          bestTime: 45.5,
          attempts: 3,
          lastAttempt: Date.now()
        }]
      ]);
      
      localStorageMock.getItem.mockReturnValue(mockProgress);
      
      const manager = new ChallengeManager();
      const progress = manager.getProgress('test_challenge');
      
      expect(progress?.bestScore).toBe(1500);
      expect(progress?.bestTime).toBe(45.5);
    });
  });

  describe('challenge management', () => {
    it('should add custom challenge configs', () => {
      const customConfig: ChallengeConfig = {
        id: 'custom_challenge',
        name: 'Custom Challenge',
        description: 'A custom test challenge',
        type: ChallengeType.PARKING,
        difficulty: ChallengeDifficulty.MEDIUM,
        objectives: [],
        environment: 'test',
        scoring: {
          baseScore: 1000,
          timeBonus: false,
          damageePenalty: true,
          collisionPenalty: 50,
          completionBonus: 200
        }
      };

      const addSpy = jest.fn();
      challengeManager.on('challengeAdded', addSpy);

      challengeManager.addChallengeConfig(customConfig);

      expect(addSpy).toHaveBeenCalledWith(customConfig);
      
      const challenges = challengeManager.getChallengeConfigs();
      expect(challenges.some(c => c.id === 'custom_challenge')).toBe(true);
    });

    it('should filter challenges by difficulty', () => {
      const easyChallenges = challengeManager.getChallengesByDifficulty(ChallengeDifficulty.EASY);
      const mediumChallenges = challengeManager.getChallengesByDifficulty(ChallengeDifficulty.MEDIUM);
      
      expect(easyChallenges.every(c => c.difficulty === ChallengeDifficulty.EASY)).toBe(true);
      expect(mediumChallenges.every(c => c.difficulty === ChallengeDifficulty.MEDIUM)).toBe(true);
    });

    it('should return only unlocked challenges', () => {
      const unlockedChallenges = challengeManager.getUnlockedChallenges();
      const allChallenges = challengeManager.getChallengeConfigs();
      
      // Should have fewer or equal unlocked challenges
      expect(unlockedChallenges.length).toBeLessThanOrEqual(allChallenges.length);
      
      // All unlocked challenges should not have unlock requirements or have them satisfied
      unlockedChallenges.forEach(challenge => {
        expect(challengeManager.isChallengeUnlocked(challenge.id)).toBe(true);
      });
    });
  });

  describe('challenge execution', () => {
    it('should start a challenge successfully', () => {
      const challenge = challengeManager.startChallenge('parking_basic', mockVehicle);
      
      expect(challenge).toBeDefined();
      expect(challengeManager.getCurrentChallenge()).toBe(challenge);
    });

    it('should throw error when starting non-existent challenge', () => {
      expect(() => {
        challengeManager.startChallenge('non_existent', mockVehicle);
      }).toThrow('Challenge non_existent not found');
    });

    it('should throw error when starting locked challenge', () => {
      // Try to start a challenge that requires completion of another
      expect(() => {
        challengeManager.startChallenge('parking_parallel', mockVehicle);
      }).toThrow('Challenge parking_parallel is not unlocked');
    });

    it('should handle challenge completion', () => {
      const completeSpy = jest.fn();
      challengeManager.on('challengeCompleted', completeSpy);

      const challenge = challengeManager.startChallenge('parking_basic', mockVehicle);
      
      // Simulate challenge completion
      const mockResult = {
        challengeId: 'parking_basic',
        playerId: 'current_player',
        score: 1500,
        completionTime: 45.5,
        attempts: 1,
        objectives: { 'park_in_spot': true },
        collisions: 0,
        damage: 0,
        timestamp: Date.now()
      };

      challenge.emit('challengeCompleted', mockResult);

      expect(completeSpy).toHaveBeenCalledWith(mockResult);
      
      const progress = challengeManager.getProgress('parking_basic');
      expect(progress?.status).toBe(ChallengeStatus.COMPLETED);
      expect(progress?.bestScore).toBe(1500);
      expect(progress?.bestTime).toBe(45.5);
    });

    it('should handle challenge failure', () => {
      const failSpy = jest.fn();
      challengeManager.on('challengeFailed', failSpy);

      const challenge = challengeManager.startChallenge('parking_basic', mockVehicle);
      
      const mockFailData = {
        challengeId: 'parking_basic',
        reason: 'Time limit exceeded',
        attempt: 1
      };

      challenge.emit('challengeFailed', mockFailData);

      expect(failSpy).toHaveBeenCalledWith(mockFailData);
      
      const progress = challengeManager.getProgress('parking_basic');
      expect(progress?.status).toBe(ChallengeStatus.FAILED);
    });
  });

  describe('unlock system', () => {
    it('should unlock challenges when requirements are met', () => {
      const unlockSpy = jest.fn();
      challengeManager.on('challengeUnlocked', unlockSpy);

      // Complete the basic parking challenge
      const challenge = challengeManager.startChallenge('parking_basic', mockVehicle);
      
      const mockResult = {
        challengeId: 'parking_basic',
        playerId: 'current_player',
        score: 1500,
        completionTime: 45.5,
        attempts: 1,
        objectives: { 'park_in_spot': true },
        collisions: 0,
        damage: 0,
        timestamp: Date.now()
      };

      challenge.emit('challengeCompleted', mockResult);

      // Check if parallel parking is now unlocked
      expect(challengeManager.isChallengeUnlocked('parking_parallel')).toBe(true);
    });

    it('should check unlock requirements correctly', () => {
      // Initially, parallel parking should be locked
      expect(challengeManager.isChallengeUnlocked('parking_parallel')).toBe(false);
      
      // Basic parking should be unlocked (no requirements)
      expect(challengeManager.isChallengeUnlocked('parking_basic')).toBe(true);
    });
  });

  describe('leaderboard system', () => {
    it('should update leaderboard on challenge completion', () => {
      const challenge = challengeManager.startChallenge('parking_basic', mockVehicle);
      
      const mockResult = {
        challengeId: 'parking_basic',
        playerId: 'player1',
        score: 1500,
        completionTime: 45.5,
        attempts: 1,
        objectives: { 'park_in_spot': true },
        collisions: 0,
        damage: 0,
        timestamp: Date.now()
      };

      challenge.emit('challengeCompleted', mockResult);

      const leaderboard = challengeManager.getLeaderboard('parking_basic');
      expect(leaderboard).toHaveLength(1);
      expect(leaderboard[0].score).toBe(1500);
      expect(leaderboard[0].playerId).toBe('player1');
    });

    it('should sort leaderboard by score descending', () => {
      const challenge = challengeManager.startChallenge('parking_basic', mockVehicle);
      
      // Add multiple results
      const results = [
        { score: 1200, playerId: 'player1', completionTime: 60 },
        { score: 1800, playerId: 'player2', completionTime: 40 },
        { score: 1500, playerId: 'player3', completionTime: 50 }
      ];

      results.forEach((result, index) => {
        const mockResult = {
          challengeId: 'parking_basic',
          playerId: result.playerId,
          score: result.score,
          completionTime: result.completionTime,
          attempts: 1,
          objectives: { 'park_in_spot': true },
          collisions: 0,
          damage: 0,
          timestamp: Date.now() + index
        };

        challenge.emit('challengeCompleted', mockResult);
      });

      const leaderboard = challengeManager.getLeaderboard('parking_basic');
      expect(leaderboard[0].score).toBe(1800); // Highest score first
      expect(leaderboard[1].score).toBe(1500);
      expect(leaderboard[2].score).toBe(1200);
    });

    it('should replace existing player entry with better score', () => {
      const challenge = challengeManager.startChallenge('parking_basic', mockVehicle);
      
      // First attempt
      const firstResult = {
        challengeId: 'parking_basic',
        playerId: 'player1',
        score: 1200,
        completionTime: 60,
        attempts: 1,
        objectives: { 'park_in_spot': true },
        collisions: 2,
        damage: 10,
        timestamp: Date.now()
      };

      challenge.emit('challengeCompleted', firstResult);

      // Second attempt with better score
      const secondResult = {
        challengeId: 'parking_basic',
        playerId: 'player1',
        score: 1800,
        completionTime: 45,
        attempts: 2,
        objectives: { 'park_in_spot': true },
        collisions: 0,
        damage: 0,
        timestamp: Date.now() + 1000
      };

      challenge.emit('challengeCompleted', secondResult);

      const leaderboard = challengeManager.getLeaderboard('parking_basic');
      expect(leaderboard).toHaveLength(1); // Should only have one entry per player
      expect(leaderboard[0].score).toBe(1800); // Should have the better score
    });
  });

  describe('data persistence', () => {
    it('should save progress to localStorage', () => {
      const challenge = challengeManager.startChallenge('parking_basic', mockVehicle);
      
      const mockResult = {
        challengeId: 'parking_basic',
        playerId: 'current_player',
        score: 1500,
        completionTime: 45.5,
        attempts: 1,
        objectives: { 'park_in_spot': true },
        collisions: 0,
        damage: 0,
        timestamp: Date.now()
      };

      challenge.emit('challengeCompleted', mockResult);

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'challenge_progress',
        expect.any(String)
      );
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'challenge_leaderboards',
        expect.any(String)
      );
    });

    it('should export progress data', () => {
      const challenge = challengeManager.startChallenge('parking_basic', mockVehicle);
      
      const mockResult = {
        challengeId: 'parking_basic',
        playerId: 'current_player',
        score: 1500,
        completionTime: 45.5,
        attempts: 1,
        objectives: { 'park_in_spot': true },
        collisions: 0,
        damage: 0,
        timestamp: Date.now()
      };

      challenge.emit('challengeCompleted', mockResult);

      const exportData = challengeManager.exportProgress();
      const parsed = JSON.parse(exportData);
      
      expect(parsed.progress).toBeDefined();
      expect(parsed.leaderboards).toBeDefined();
      expect(parsed.timestamp).toBeDefined();
    });

    it('should import progress data', () => {
      const importData = {
        progress: [
          ['test_challenge', {
            challengeId: 'test_challenge',
            status: ChallengeStatus.COMPLETED,
            bestScore: 2000,
            bestTime: 30,
            attempts: 2,
            lastAttempt: Date.now()
          }]
        ],
        leaderboards: [
          ['test_challenge', [{
            playerId: 'imported_player',
            playerName: 'Imported Player',
            score: 2000,
            completionTime: 30,
            attempts: 2,
            timestamp: Date.now(),
            challengeId: 'test_challenge'
          }]]
        ],
        timestamp: Date.now()
      };

      const importSpy = jest.fn();
      challengeManager.on('progressImported', importSpy);

      challengeManager.importProgress(JSON.stringify(importData));

      expect(importSpy).toHaveBeenCalled();
      
      const progress = challengeManager.getProgress('test_challenge');
      expect(progress?.bestScore).toBe(2000);
      
      const leaderboard = challengeManager.getLeaderboard('test_challenge');
      expect(leaderboard[0]?.playerName).toBe('Imported Player');
    });

    it('should handle invalid import data', () => {
      expect(() => {
        challengeManager.importProgress('invalid json');
      }).toThrow('Invalid progress data format');
    });
  });

  describe('progress tracking', () => {
    it('should track all progress correctly', () => {
      const challenge1 = challengeManager.startChallenge('parking_basic', mockVehicle);
      
      const result1 = {
        challengeId: 'parking_basic',
        playerId: 'current_player',
        score: 1500,
        completionTime: 45.5,
        attempts: 1,
        objectives: { 'park_in_spot': true },
        collisions: 0,
        damage: 0,
        timestamp: Date.now()
      };

      challenge1.emit('challengeCompleted', result1);

      const allProgress = challengeManager.getAllProgress();
      expect(allProgress.length).toBeGreaterThan(0);
      
      const basicParkingProgress = allProgress.find(p => p.challengeId === 'parking_basic');
      expect(basicParkingProgress?.status).toBe(ChallengeStatus.COMPLETED);
    });

    it('should update best scores and times correctly', () => {
      const challenge = challengeManager.startChallenge('parking_basic', mockVehicle);
      
      // First completion
      const result1 = {
        challengeId: 'parking_basic',
        playerId: 'current_player',
        score: 1200,
        completionTime: 60,
        attempts: 1,
        objectives: { 'park_in_spot': true },
        collisions: 1,
        damage: 5,
        timestamp: Date.now()
      };

      challenge.emit('challengeCompleted', result1);

      let progress = challengeManager.getProgress('parking_basic');
      expect(progress?.bestScore).toBe(1200);
      expect(progress?.bestTime).toBe(60);

      // Better score, worse time
      const result2 = {
        challengeId: 'parking_basic',
        playerId: 'current_player',
        score: 1800,
        completionTime: 70,
        attempts: 2,
        objectives: { 'park_in_spot': true },
        collisions: 0,
        damage: 0,
        timestamp: Date.now() + 1000
      };

      challenge.emit('challengeCompleted', result2);

      progress = challengeManager.getProgress('parking_basic');
      expect(progress?.bestScore).toBe(1800); // Should update to better score
      expect(progress?.bestTime).toBe(60); // Should keep better time

      // Worse score, better time
      const result3 = {
        challengeId: 'parking_basic',
        playerId: 'current_player',
        score: 1000,
        completionTime: 40,
        attempts: 3,
        objectives: { 'park_in_spot': true },
        collisions: 3,
        damage: 15,
        timestamp: Date.now() + 2000
      };

      challenge.emit('challengeCompleted', result3);

      progress = challengeManager.getProgress('parking_basic');
      expect(progress?.bestScore).toBe(1800); // Should keep better score
      expect(progress?.bestTime).toBe(40); // Should update to better time
    });
  });
});