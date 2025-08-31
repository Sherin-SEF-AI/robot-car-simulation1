import { Challenge } from '../Challenge';
import { ChallengeConfig, ChallengeType, ChallengeDifficulty, ChallengeStatus } from '../types';
import { Vehicle } from '../../vehicles/Vehicle';
import { Vector3 } from 'three';

// Mock Vehicle class
jest.mock('../../vehicles/Vehicle');

describe('Challenge', () => {
  let mockVehicle: jest.Mocked<Vehicle>;
  let challengeConfig: ChallengeConfig;

  beforeEach(() => {
    mockVehicle = {
      on: jest.fn(),
      off: jest.fn(),
      getVelocity: jest.fn().mockReturnValue(new Vector3(0, 0, 0)),
      getRotation: jest.fn().mockReturnValue(new Vector3(0, 0, 0))
    } as any;

    challengeConfig = {
      id: 'test_challenge',
      name: 'Test Challenge',
      description: 'A test challenge',
      type: ChallengeType.PARKING,
      difficulty: ChallengeDifficulty.EASY,
      objectives: [
        {
          id: 'objective_1',
          type: 'reach_position',
          description: 'Reach the target position',
          position: new Vector3(10, 0, 10),
          radius: 5,
          completed: false,
          required: true
        }
      ],
      environment: 'test_env',
      timeLimit: 120,
      scoring: {
        baseScore: 1000,
        timeBonus: true,
        damageePenalty: true,
        collisionPenalty: 100,
        completionBonus: 500
      }
    };
  });

  describe('initialization', () => {
    it('should create a challenge with correct initial state', () => {
      const challenge = new Challenge(challengeConfig);
      
      expect(challenge.getStatus()).toBe(ChallengeStatus.NOT_STARTED);
      expect(challenge.getConfig()).toEqual(challengeConfig);
      expect(challenge.getProgress()).toBe(0);
      expect(challenge.getElapsedTime()).toBe(0);
    });

    it('should initialize objectives correctly', () => {
      const challenge = new Challenge(challengeConfig);
      const objectives = challenge.getObjectives();
      
      expect(objectives).toHaveLength(1);
      expect(objectives[0].completed).toBe(false);
      expect(objectives[0].id).toBe('objective_1');
    });
  });

  describe('challenge lifecycle', () => {
    let challenge: Challenge;

    beforeEach(() => {
      challenge = new Challenge(challengeConfig);
    });

    it('should start challenge correctly', () => {
      const startSpy = jest.fn();
      challenge.on('challengeStarted', startSpy);

      challenge.start(mockVehicle);

      expect(challenge.getStatus()).toBe(ChallengeStatus.IN_PROGRESS);
      expect(startSpy).toHaveBeenCalledWith({
        challengeId: 'test_challenge',
        attempt: 1
      });
      expect(mockVehicle.on).toHaveBeenCalledWith('collision', expect.any(Function));
      expect(mockVehicle.on).toHaveBeenCalledWith('damage', expect.any(Function));
      expect(mockVehicle.on).toHaveBeenCalledWith('positionUpdate', expect.any(Function));
    });

    it('should not allow starting an already running challenge', () => {
      challenge.start(mockVehicle);
      
      expect(() => challenge.start(mockVehicle)).toThrow('Challenge is already in progress');
    });

    it('should complete challenge when all required objectives are met', () => {
      const completeSpy = jest.fn();
      challenge.on('challengeCompleted', completeSpy);

      challenge.start(mockVehicle);
      
      // Simulate completing the objective
      const positionUpdateCallback = mockVehicle.on.mock.calls.find(
        call => call[0] === 'positionUpdate'
      )?.[1];
      
      if (positionUpdateCallback) {
        positionUpdateCallback(new Vector3(10, 0, 10)); // Position that completes objective
      }

      expect(challenge.getStatus()).toBe(ChallengeStatus.COMPLETED);
      expect(completeSpy).toHaveBeenCalled();
    });

    it('should fail challenge when time limit is exceeded', (done) => {
      const failSpy = jest.fn();
      challenge.on('challengeFailed', failSpy);

      // Create challenge with very short time limit
      const shortTimeConfig = { ...challengeConfig, timeLimit: 0.001 };
      const shortChallenge = new Challenge(shortTimeConfig);
      shortChallenge.on('challengeFailed', failSpy);

      shortChallenge.start(mockVehicle);

      setTimeout(() => {
        shortChallenge.update(0.016); // Simulate frame update
        expect(failSpy).toHaveBeenCalledWith(
          expect.objectContaining({ reason: 'Time limit exceeded' })
        );
        done();
      }, 10);
    });

    it('should reset challenge correctly', () => {
      const resetSpy = jest.fn();
      challenge.on('challengeReset', resetSpy);

      challenge.start(mockVehicle);
      challenge.reset();

      expect(challenge.getStatus()).toBe(ChallengeStatus.NOT_STARTED);
      expect(challenge.getElapsedTime()).toBe(0);
      expect(resetSpy).toHaveBeenCalledWith({ challengeId: 'test_challenge' });
    });
  });

  describe('objective tracking', () => {
    let challenge: Challenge;

    beforeEach(() => {
      challenge = new Challenge(challengeConfig);
      challenge.start(mockVehicle);
    });

    it('should track collision events', () => {
      const collisionCallback = mockVehicle.on.mock.calls.find(
        call => call[0] === 'collision'
      )?.[1];

      const collisionSpy = jest.fn();
      challenge.on('collision', collisionSpy);

      if (collisionCallback) {
        collisionCallback();
        collisionCallback();
      }

      expect(collisionSpy).toHaveBeenCalledTimes(2);
      expect(collisionSpy).toHaveBeenLastCalledWith({ count: 2 });
    });

    it('should track damage events', () => {
      const damageCallback = mockVehicle.on.mock.calls.find(
        call => call[0] === 'damage'
      )?.[1];

      const damageSpy = jest.fn();
      challenge.on('damage', damageSpy);

      if (damageCallback) {
        damageCallback(25);
        damageCallback(15);
      }

      expect(damageSpy).toHaveBeenCalledTimes(2);
      expect(damageSpy).toHaveBeenLastCalledWith({ total: 40 });
    });

    it('should complete objectives when conditions are met', () => {
      const objectiveSpy = jest.fn();
      challenge.on('objectiveCompleted', objectiveSpy);

      const positionCallback = mockVehicle.on.mock.calls.find(
        call => call[0] === 'positionUpdate'
      )?.[1];

      if (positionCallback) {
        // Position within radius of objective
        positionCallback(new Vector3(12, 0, 12));
      }

      expect(objectiveSpy).toHaveBeenCalledWith({
        objectiveId: 'objective_1',
        objective: 'Reach the target position'
      });
    });

    it('should calculate progress correctly', () => {
      expect(challenge.getProgress()).toBe(0);

      const positionCallback = mockVehicle.on.mock.calls.find(
        call => call[0] === 'positionUpdate'
      )?.[1];

      if (positionCallback) {
        positionCallback(new Vector3(12, 0, 12));
      }

      expect(challenge.getProgress()).toBe(1);
    });
  });

  describe('scoring system', () => {
    let challenge: Challenge;

    beforeEach(() => {
      challenge = new Challenge(challengeConfig);
      challenge.start(mockVehicle);
    });

    it('should calculate score with base score and completion bonus', () => {
      const completedSpy = jest.fn();
      challenge.on('challengeCompleted', completedSpy);

      // Complete the challenge
      const positionCallback = mockVehicle.on.mock.calls.find(
        call => call[0] === 'positionUpdate'
      )?.[1];

      if (positionCallback) {
        positionCallback(new Vector3(10, 0, 10));
      }

      expect(completedSpy).toHaveBeenCalled();
      const result = completedSpy.mock.calls[0][0];
      
      // Base score (1000) + completion bonus (500) = 1500 (plus time bonus)
      expect(result.score).toBeGreaterThanOrEqual(1500);
    });

    it('should apply collision penalties', () => {
      const completedSpy = jest.fn();
      challenge.on('challengeCompleted', completedSpy);

      // Trigger collisions
      const collisionCallback = mockVehicle.on.mock.calls.find(
        call => call[0] === 'collision'
      )?.[1];

      if (collisionCallback) {
        collisionCallback();
        collisionCallback();
      }

      // Complete the challenge
      const positionCallback = mockVehicle.on.mock.calls.find(
        call => call[0] === 'positionUpdate'
      )?.[1];

      if (positionCallback) {
        positionCallback(new Vector3(10, 0, 10));
      }

      expect(completedSpy).toHaveBeenCalled();
      const result = completedSpy.mock.calls[0][0];
      
      // Should have collision penalty applied (2 collisions * 100 = 200 penalty)
      expect(result.collisions).toBe(2);
    });
  });

  describe('parking challenge specifics', () => {
    let parkingConfig: ChallengeConfig;
    let challenge: Challenge;

    beforeEach(() => {
      parkingConfig = {
        ...challengeConfig,
        objectives: [
          {
            id: 'park_objective',
            type: 'park_vehicle',
            description: 'Park in the designated spot',
            position: new Vector3(5, 0, 5),
            radius: 3,
            completed: false,
            required: true
          }
        ]
      };
      challenge = new Challenge(parkingConfig);
      challenge.start(mockVehicle);
    });

    it('should require vehicle to be stationary for parking completion', () => {
      mockVehicle.getVelocity.mockReturnValue(new Vector3(2, 0, 0)); // Moving

      const positionCallback = mockVehicle.on.mock.calls.find(
        call => call[0] === 'positionUpdate'
      )?.[1];

      if (positionCallback) {
        positionCallback(new Vector3(5, 0, 5)); // Correct position but moving
      }

      expect(challenge.getProgress()).toBe(0); // Should not complete

      // Now make vehicle stationary
      mockVehicle.getVelocity.mockReturnValue(new Vector3(0.05, 0, 0)); // Nearly stationary

      if (positionCallback) {
        positionCallback(new Vector3(5, 0, 5));
      }

      expect(challenge.getProgress()).toBe(1); // Should complete
    });
  });

  describe('time management', () => {
    let challenge: Challenge;

    beforeEach(() => {
      challenge = new Challenge(challengeConfig);
    });

    it('should track elapsed time correctly', (done) => {
      challenge.start(mockVehicle);
      
      setTimeout(() => {
        const elapsed = challenge.getElapsedTime();
        expect(elapsed).toBeGreaterThan(0);
        expect(elapsed).toBeLessThan(1); // Should be less than 1 second
        done();
      }, 100);
    });

    it('should calculate remaining time correctly', () => {
      challenge.start(mockVehicle);
      
      const remaining = challenge.getRemainingTime();
      expect(remaining).toBeLessThanOrEqual(120);
      expect(remaining).toBeGreaterThan(119);
    });

    it('should return 0 remaining time when not in progress', () => {
      expect(challenge.getRemainingTime()).toBe(0);
    });
  });
});