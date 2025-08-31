import { EventEmitter } from 'events';
import { Challenge } from './Challenge';
import { 
  ChallengeConfig, 
  ChallengeProgress, 
  ChallengeResult, 
  ChallengeStatus,
  ChallengeDifficulty,
  LeaderboardEntry 
} from './types';
import { Vehicle } from '../vehicles/Vehicle';

export class ChallengeManager extends EventEmitter {
  private challenges: Map<string, Challenge> = new Map();
  private challengeConfigs: Map<string, ChallengeConfig> = new Map();
  private progress: Map<string, ChallengeProgress> = new Map();
  private leaderboards: Map<string, LeaderboardEntry[]> = new Map();
  private currentChallenge: Challenge | null = null;

  constructor() {
    super();
    this.loadProgress();
    this.initializeBuiltInChallenges();
  }

  private initializeBuiltInChallenges(): void {
    // Parking challenges
    this.addChallengeConfig({
      id: 'parking_basic',
      name: 'Basic Parking',
      description: 'Park your vehicle in the designated spot',
      type: 'parking' as any,
      difficulty: ChallengeDifficulty.EASY,
      environment: 'parking_lot',
      timeLimit: 120,
      objectives: [
        {
          id: 'park_in_spot',
          type: 'park_vehicle',
          description: 'Park in the designated parking spot',
          position: { x: 10, y: 0, z: 5 } as any,
          radius: 2,
          completed: false,
          required: true
        }
      ],
      scoring: {
        baseScore: 1000,
        timeBonus: true,
        damageePenalty: true,
        collisionPenalty: 100,
        completionBonus: 500,
        perfectRunBonus: 1000
      }
    });

    this.addChallengeConfig({
      id: 'parking_parallel',
      name: 'Parallel Parking',
      description: 'Master the art of parallel parking',
      type: 'parking' as any,
      difficulty: ChallengeDifficulty.MEDIUM,
      environment: 'city_street',
      timeLimit: 180,
      unlockRequirements: ['parking_basic'],
      objectives: [
        {
          id: 'parallel_park',
          type: 'park_vehicle',
          description: 'Parallel park between two vehicles',
          position: { x: 15, y: 0, z: 8 } as any,
          radius: 1.5,
          completed: false,
          required: true
        }
      ],
      scoring: {
        baseScore: 1500,
        timeBonus: true,
        damageePenalty: true,
        collisionPenalty: 150,
        completionBonus: 750,
        perfectRunBonus: 1500
      }
    });

    // Time trial challenges
    this.addChallengeConfig({
      id: 'time_trial_circuit',
      name: 'Circuit Time Trial',
      description: 'Complete the circuit as fast as possible',
      type: 'time_trial' as any,
      difficulty: ChallengeDifficulty.EASY,
      environment: 'racing_track',
      timeLimit: 300,
      objectives: [
        {
          id: 'complete_lap',
          type: 'reach_position',
          description: 'Complete one full lap',
          position: { x: 0, y: 0, z: 0 } as any,
          radius: 5,
          completed: false,
          required: true
        }
      ],
      scoring: {
        baseScore: 2000,
        timeBonus: true,
        damageePenalty: true,
        collisionPenalty: 200,
        completionBonus: 1000
      }
    });

    // Obstacle course challenges
    this.addChallengeConfig({
      id: 'obstacle_course_basic',
      name: 'Basic Obstacle Course',
      description: 'Navigate through the obstacle course without hitting anything',
      type: 'obstacle_course' as any,
      difficulty: ChallengeDifficulty.EASY,
      environment: 'obstacle_course',
      timeLimit: 240,
      objectives: [
        {
          id: 'checkpoint_1',
          type: 'reach_position',
          description: 'Reach checkpoint 1',
          position: { x: 20, y: 0, z: 10 } as any,
          radius: 3,
          completed: false,
          required: true
        },
        {
          id: 'checkpoint_2',
          type: 'reach_position',
          description: 'Reach checkpoint 2',
          position: { x: 40, y: 0, z: -10 } as any,
          radius: 3,
          completed: false,
          required: true
        },
        {
          id: 'finish_line',
          type: 'reach_position',
          description: 'Cross the finish line',
          position: { x: 60, y: 0, z: 0 } as any,
          radius: 5,
          completed: false,
          required: true
        }
      ],
      scoring: {
        baseScore: 1800,
        timeBonus: true,
        damageePenalty: true,
        collisionPenalty: 300,
        completionBonus: 800,
        perfectRunBonus: 2000
      }
    });
  }

  public addChallengeConfig(config: ChallengeConfig): void {
    this.challengeConfigs.set(config.id, config);
    
    // Initialize progress if not exists
    if (!this.progress.has(config.id)) {
      this.progress.set(config.id, {
        challengeId: config.id,
        status: ChallengeStatus.NOT_STARTED,
        bestScore: 0,
        bestTime: Infinity,
        attempts: 0,
        lastAttempt: 0
      });
    }

    this.emit('challengeAdded', config);
  }

  public startChallenge(challengeId: string, vehicle: Vehicle): Challenge {
    const config = this.challengeConfigs.get(challengeId);
    if (!config) {
      throw new Error(`Challenge ${challengeId} not found`);
    }

    // Check unlock requirements
    if (!this.isChallengeUnlocked(challengeId)) {
      throw new Error(`Challenge ${challengeId} is not unlocked`);
    }

    // Stop current challenge if running
    if (this.currentChallenge) {
      this.currentChallenge.removeAllListeners();
    }

    // Create and start new challenge
    const challenge = new Challenge(config);
    this.challenges.set(challengeId, challenge);
    this.currentChallenge = challenge;

    // Set up event listeners
    this.setupChallengeListeners(challenge);

    challenge.start(vehicle);
    return challenge;
  }

  private setupChallengeListeners(challenge: Challenge): void {
    challenge.on('challengeCompleted', (result: ChallengeResult) => {
      this.handleChallengeCompletion(result);
    });

    challenge.on('challengeFailed', (data: any) => {
      this.handleChallengeFailed(data);
    });

    challenge.on('objectiveCompleted', (data: any) => {
      this.emit('objectiveCompleted', data);
    });
  }

  private handleChallengeCompletion(result: ChallengeResult): void {
    const progress = this.progress.get(result.challengeId);
    if (!progress) return;

    // Update progress
    progress.status = ChallengeStatus.COMPLETED;
    progress.attempts = result.attempts;
    progress.lastAttempt = result.timestamp;

    if (result.score > progress.bestScore) {
      progress.bestScore = result.score;
    }

    if (result.completionTime < progress.bestTime) {
      progress.bestTime = result.completionTime;
    }

    this.progress.set(result.challengeId, progress);

    // Update leaderboard
    this.updateLeaderboard(result);

    // Check for newly unlocked challenges
    this.checkUnlockedChallenges();

    // Save progress
    this.saveProgress();

    this.emit('challengeCompleted', result);
  }

  private handleChallengeFailed(data: any): void {
    const progress = this.progress.get(data.challengeId);
    if (!progress) return;

    progress.status = ChallengeStatus.FAILED;
    progress.attempts = data.attempt;
    progress.lastAttempt = Date.now();

    this.progress.set(data.challengeId, progress);
    this.saveProgress();

    this.emit('challengeFailed', data);
  }

  private updateLeaderboard(result: ChallengeResult): void {
    let leaderboard = this.leaderboards.get(result.challengeId) || [];
    
    const entry: LeaderboardEntry = {
      playerId: result.playerId,
      playerName: 'Player', // TODO: Get from user system
      score: result.score,
      completionTime: result.completionTime,
      attempts: result.attempts,
      timestamp: result.timestamp,
      challengeId: result.challengeId
    };

    // Remove existing entry for this player
    leaderboard = leaderboard.filter(e => e.playerId !== result.playerId);
    
    // Add new entry
    leaderboard.push(entry);
    
    // Sort by score (descending) then by time (ascending)
    leaderboard.sort((a, b) => {
      if (a.score !== b.score) return b.score - a.score;
      return a.completionTime - b.completionTime;
    });

    // Keep top 100 entries
    leaderboard = leaderboard.slice(0, 100);

    this.leaderboards.set(result.challengeId, leaderboard);
  }

  private checkUnlockedChallenges(): void {
    this.challengeConfigs.forEach((config, challengeId) => {
      if (this.isChallengeUnlocked(challengeId)) {
        const progress = this.progress.get(challengeId);
        if (progress && !progress.unlockedAt) {
          progress.unlockedAt = Date.now();
          this.progress.set(challengeId, progress);
          this.emit('challengeUnlocked', config);
        }
      }
    });
  }

  public isChallengeUnlocked(challengeId: string): boolean {
    const config = this.challengeConfigs.get(challengeId);
    if (!config || !config.unlockRequirements) return true;

    return config.unlockRequirements.every(reqId => {
      const reqProgress = this.progress.get(reqId);
      return reqProgress && reqProgress.status === ChallengeStatus.COMPLETED;
    });
  }

  public getChallengeConfigs(): ChallengeConfig[] {
    return Array.from(this.challengeConfigs.values());
  }

  public getUnlockedChallenges(): ChallengeConfig[] {
    return this.getChallengeConfigs().filter(config => this.isChallengeUnlocked(config.id));
  }

  public getChallengesByDifficulty(difficulty: ChallengeDifficulty): ChallengeConfig[] {
    return this.getChallengeConfigs().filter(config => config.difficulty === difficulty);
  }

  public getProgress(challengeId: string): ChallengeProgress | undefined {
    return this.progress.get(challengeId);
  }

  public getAllProgress(): ChallengeProgress[] {
    return Array.from(this.progress.values());
  }

  public getLeaderboard(challengeId: string): LeaderboardEntry[] {
    return this.leaderboards.get(challengeId) || [];
  }

  public getCurrentChallenge(): Challenge | null {
    return this.currentChallenge;
  }

  private saveProgress(): void {
    try {
      const progressData = Array.from(this.progress.entries());
      const leaderboardData = Array.from(this.leaderboards.entries());
      
      localStorage.setItem('challenge_progress', JSON.stringify(progressData));
      localStorage.setItem('challenge_leaderboards', JSON.stringify(leaderboardData));
    } catch (error) {
      console.error('Failed to save challenge progress:', error);
    }
  }

  private loadProgress(): void {
    try {
      const progressData = localStorage.getItem('challenge_progress');
      if (progressData) {
        const entries = JSON.parse(progressData);
        this.progress = new Map(entries);
      }

      const leaderboardData = localStorage.getItem('challenge_leaderboards');
      if (leaderboardData) {
        const entries = JSON.parse(leaderboardData);
        this.leaderboards = new Map(entries);
      }
    } catch (error) {
      console.error('Failed to load challenge progress:', error);
    }
  }

  public exportProgress(): string {
    const data = {
      progress: Array.from(this.progress.entries()),
      leaderboards: Array.from(this.leaderboards.entries()),
      timestamp: Date.now()
    };
    return JSON.stringify(data, null, 2);
  }

  public importProgress(data: string): void {
    try {
      const parsed = JSON.parse(data);
      
      if (parsed.progress) {
        this.progress = new Map(parsed.progress);
      }
      
      if (parsed.leaderboards) {
        this.leaderboards = new Map(parsed.leaderboards);
      }

      this.saveProgress();
      this.emit('progressImported');
    } catch (error) {
      throw new Error('Invalid progress data format');
    }
  }
}