import { EventEmitter } from 'events';
import { Vector3 } from 'three';
import { 
  ChallengeConfig, 
  ChallengeObjective, 
  ChallengeResult, 
  ChallengeStatus,
  ChallengeType,
  ScoringConfig 
} from './types';
import { Vehicle } from '../vehicles/Vehicle';

export class Challenge extends EventEmitter {
  private config: ChallengeConfig;
  private status: ChallengeStatus = ChallengeStatus.NOT_STARTED;
  private startTime: number = 0;
  private endTime: number = 0;
  private currentAttempt: number = 0;
  private objectives: Map<string, ChallengeObjective> = new Map();
  private collisionCount: number = 0;
  private damageAccumulated: number = 0;
  private vehicle: Vehicle | null = null;

  constructor(config: ChallengeConfig) {
    super();
    this.config = { ...config };
    this.initializeObjectives();
  }

  private initializeObjectives(): void {
    this.objectives.clear();
    this.config.objectives.forEach(objective => {
      this.objectives.set(objective.id, { ...objective, completed: false });
    });
  }

  public start(vehicle: Vehicle): void {
    if (this.status === ChallengeStatus.IN_PROGRESS) {
      throw new Error('Challenge is already in progress');
    }

    this.vehicle = vehicle;
    this.status = ChallengeStatus.IN_PROGRESS;
    this.startTime = Date.now();
    this.currentAttempt++;
    this.collisionCount = 0;
    this.damageAccumulated = 0;
    this.initializeObjectives();

    // Set up vehicle event listeners
    this.setupVehicleListeners();

    this.emit('challengeStarted', {
      challengeId: this.config.id,
      attempt: this.currentAttempt
    });
  }

  private setupVehicleListeners(): void {
    if (!this.vehicle) return;

    this.vehicle.on('collision', () => {
      this.collisionCount++;
      this.emit('collision', { count: this.collisionCount });
    });

    this.vehicle.on('damage', (damage: number) => {
      this.damageAccumulated += damage;
      this.emit('damage', { total: this.damageAccumulated });
    });

    this.vehicle.on('positionUpdate', (position: Vector3) => {
      this.checkObjectives(position);
    });
  }

  private checkObjectives(vehiclePosition: Vector3): void {
    this.objectives.forEach((objective, id) => {
      if (objective.completed) return;

      switch (objective.type) {
        case 'reach_position':
          if (objective.position && this.isWithinRadius(vehiclePosition, objective.position, objective.radius || 2)) {
            this.completeObjective(id);
          }
          break;
        case 'park_vehicle':
          if (this.isParkingComplete(vehiclePosition, objective)) {
            this.completeObjective(id);
          }
          break;
        case 'complete_time':
          // Time-based objectives are checked in update loop
          break;
      }
    });

    this.checkChallengeCompletion();
  }

  private isWithinRadius(pos1: Vector3, pos2: Vector3, radius: number): boolean {
    return pos1.distanceTo(pos2) <= radius;
  }

  private isParkingComplete(vehiclePosition: Vector3, objective: ChallengeObjective): boolean {
    if (!objective.position || !this.vehicle) return false;

    const isInPosition = this.isWithinRadius(vehiclePosition, objective.position, objective.radius || 3);
    const isStationary = this.vehicle.getVelocity().length() < 0.1;
    const isAligned = Math.abs(this.vehicle.getRotation().y - (objective as any).targetRotation || 0) < 0.2;

    return isInPosition && isStationary && isAligned;
  }

  private completeObjective(objectiveId: string): void {
    const objective = this.objectives.get(objectiveId);
    if (!objective) return;

    objective.completed = true;
    this.objectives.set(objectiveId, objective);

    this.emit('objectiveCompleted', {
      objectiveId,
      objective: objective.description
    });
  }

  private checkChallengeCompletion(): void {
    const requiredObjectives = Array.from(this.objectives.values()).filter(obj => obj.required);
    const completedRequired = requiredObjectives.filter(obj => obj.completed);

    if (completedRequired.length === requiredObjectives.length) {
      this.complete();
    }
  }

  public update(deltaTime: number): void {
    if (this.status !== ChallengeStatus.IN_PROGRESS) return;

    // Check time limit
    if (this.config.timeLimit) {
      const elapsed = (Date.now() - this.startTime) / 1000;
      if (elapsed >= this.config.timeLimit) {
        this.fail('Time limit exceeded');
        return;
      }
    }

    // Check time-based objectives
    this.objectives.forEach((objective, id) => {
      if (objective.type === 'complete_time' && !objective.completed) {
        const elapsed = (Date.now() - this.startTime) / 1000;
        if (objective.timeLimit && elapsed <= objective.timeLimit) {
          this.completeObjective(id);
        }
      }
    });
  }

  public complete(): void {
    if (this.status !== ChallengeStatus.IN_PROGRESS) return;

    this.status = ChallengeStatus.COMPLETED;
    this.endTime = Date.now();

    const result = this.calculateResult();
    this.emit('challengeCompleted', result);
  }

  public fail(reason: string): void {
    if (this.status !== ChallengeStatus.IN_PROGRESS) return;

    this.status = ChallengeStatus.FAILED;
    this.endTime = Date.now();

    this.emit('challengeFailed', {
      challengeId: this.config.id,
      reason,
      attempt: this.currentAttempt
    });
  }

  public reset(): void {
    this.status = ChallengeStatus.NOT_STARTED;
    this.startTime = 0;
    this.endTime = 0;
    this.collisionCount = 0;
    this.damageAccumulated = 0;
    this.vehicle = null;
    this.initializeObjectives();

    this.emit('challengeReset', { challengeId: this.config.id });
  }

  private calculateResult(): ChallengeResult {
    const completionTime = (this.endTime - this.startTime) / 1000;
    const score = this.calculateScore(completionTime);

    const objectiveResults: { [key: string]: boolean } = {};
    this.objectives.forEach((objective, id) => {
      objectiveResults[id] = objective.completed;
    });

    return {
      challengeId: this.config.id,
      playerId: 'current_player', // TODO: Get from user system
      score,
      completionTime,
      attempts: this.currentAttempt,
      objectives: objectiveResults,
      collisions: this.collisionCount,
      damage: this.damageAccumulated,
      timestamp: Date.now()
    };
  }

  private calculateScore(completionTime: number): number {
    const scoring = this.config.scoring;
    let score = scoring.baseScore;

    // Time bonus
    if (scoring.timeBonus && this.config.timeLimit) {
      const timeRatio = 1 - (completionTime / this.config.timeLimit);
      score += Math.max(0, timeRatio * 1000);
    }

    // Collision penalty
    score -= this.collisionCount * scoring.collisionPenalty;

    // Damage penalty
    if (scoring.damageePenalty) {
      score -= this.damageAccumulated * 10;
    }

    // Completion bonus
    score += scoring.completionBonus;

    // Perfect run bonus
    if (scoring.perfectRunBonus && this.collisionCount === 0 && this.damageAccumulated === 0) {
      score += scoring.perfectRunBonus;
    }

    return Math.max(0, Math.round(score));
  }

  // Getters
  public getConfig(): ChallengeConfig {
    return { ...this.config };
  }

  public getStatus(): ChallengeStatus {
    return this.status;
  }

  public getObjectives(): ChallengeObjective[] {
    return Array.from(this.objectives.values());
  }

  public getProgress(): number {
    const total = this.objectives.size;
    const completed = Array.from(this.objectives.values()).filter(obj => obj.completed).length;
    return total > 0 ? completed / total : 0;
  }

  public getElapsedTime(): number {
    if (this.status === ChallengeStatus.NOT_STARTED) return 0;
    const endTime = this.endTime || Date.now();
    return (endTime - this.startTime) / 1000;
  }

  public getRemainingTime(): number {
    if (!this.config.timeLimit || this.status !== ChallengeStatus.IN_PROGRESS) return 0;
    return Math.max(0, this.config.timeLimit - this.getElapsedTime());
  }
}