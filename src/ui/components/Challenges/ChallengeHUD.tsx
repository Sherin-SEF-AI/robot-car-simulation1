import React, { useState, useEffect } from 'react';
import { Challenge } from '../../../challenges/Challenge';
import { ChallengeObjective, ChallengeStatus } from '../../../challenges/types';
import './ChallengeHUD.css';

interface ChallengeHUDProps {
  challenge: Challenge | null;
  onPause?: () => void;
  onReset?: () => void;
  onExit?: () => void;
}

export const ChallengeHUD: React.FC<ChallengeHUDProps> = ({
  challenge,
  onPause,
  onReset,
  onExit
}) => {
  const [objectives, setObjectives] = useState<ChallengeObjective[]>([]);
  const [status, setStatus] = useState<ChallengeStatus>(ChallengeStatus.NOT_STARTED);
  const [progress, setProgress] = useState<number>(0);
  const [elapsedTime, setElapsedTime] = useState<number>(0);
  const [remainingTime, setRemainingTime] = useState<number>(0);
  const [collisions, setCollisions] = useState<number>(0);
  const [damage, setDamage] = useState<number>(0);

  useEffect(() => {
    if (!challenge) return;

    const updateHUD = () => {
      setObjectives(challenge.getObjectives());
      setStatus(challenge.getStatus());
      setProgress(challenge.getProgress());
      setElapsedTime(challenge.getElapsedTime());
      setRemainingTime(challenge.getRemainingTime());
    };

    // Initial update
    updateHUD();

    // Set up event listeners
    const handleObjectiveCompleted = () => updateHUD();
    const handleCollision = (data: any) => setCollisions(data.count);
    const handleDamage = (data: any) => setDamage(data.total);
    const handleChallengeCompleted = () => updateHUD();
    const handleChallengeFailed = () => updateHUD();

    challenge.on('objectiveCompleted', handleObjectiveCompleted);
    challenge.on('collision', handleCollision);
    challenge.on('damage', handleDamage);
    challenge.on('challengeCompleted', handleChallengeCompleted);
    challenge.on('challengeFailed', handleChallengeFailed);

    // Update timer every second
    const timer = setInterval(updateHUD, 1000);

    return () => {
      challenge.off('objectiveCompleted', handleObjectiveCompleted);
      challenge.off('collision', handleCollision);
      challenge.off('damage', handleDamage);
      challenge.off('challengeCompleted', handleChallengeCompleted);
      challenge.off('challengeFailed', handleChallengeFailed);
      clearInterval(timer);
    };
  }, [challenge]);

  if (!challenge) return null;

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getStatusColor = (): string => {
    switch (status) {
      case ChallengeStatus.IN_PROGRESS: return '#2196F3';
      case ChallengeStatus.COMPLETED: return '#4CAF50';
      case ChallengeStatus.FAILED: return '#F44336';
      default: return '#757575';
    }
  };

  const getProgressColor = (): string => {
    if (progress >= 1) return '#4CAF50';
    if (progress >= 0.5) return '#FF9800';
    return '#2196F3';
  };

  return (
    <div className="challenge-hud">
      <div className="challenge-hud__header">
        <div className="challenge-info">
          <h3 className="challenge-title">{challenge.getConfig().name}</h3>
          <div 
            className="challenge-status"
            style={{ color: getStatusColor() }}
          >
            {status.replace('_', ' ').toUpperCase()}
          </div>
        </div>
        
        <div className="challenge-controls">
          {status === ChallengeStatus.IN_PROGRESS && onPause && (
            <button className="control-btn pause-btn" onClick={onPause}>
              ⏸️
            </button>
          )}
          {onReset && (
            <button className="control-btn reset-btn" onClick={onReset}>
              🔄
            </button>
          )}
          {onExit && (
            <button className="control-btn exit-btn" onClick={onExit}>
              ❌
            </button>
          )}
        </div>
      </div>

      <div className="challenge-hud__progress">
        <div className="progress-bar">
          <div 
            className="progress-fill"
            style={{ 
              width: `${progress * 100}%`,
              backgroundColor: getProgressColor()
            }}
          />
        </div>
        <span className="progress-text">
          {Math.round(progress * 100)}% Complete
        </span>
      </div>

      <div className="challenge-hud__stats">
        <div className="stat-item">
          <span className="stat-label">Time</span>
          <span className="stat-value">{formatTime(elapsedTime)}</span>
        </div>
        
        {remainingTime > 0 && (
          <div className="stat-item">
            <span className="stat-label">Remaining</span>
            <span 
              className="stat-value"
              style={{ color: remainingTime < 30 ? '#F44336' : 'inherit' }}
            >
              {formatTime(remainingTime)}
            </span>
          </div>
        )}
        
        <div className="stat-item">
          <span className="stat-label">Collisions</span>
          <span 
            className="stat-value"
            style={{ color: collisions > 0 ? '#F44336' : '#4CAF50' }}
          >
            {collisions}
          </span>
        </div>
        
        <div className="stat-item">
          <span className="stat-label">Damage</span>
          <span 
            className="stat-value"
            style={{ color: damage > 0 ? '#F44336' : '#4CAF50' }}
          >
            {Math.round(damage)}%
          </span>
        </div>
      </div>

      <div className="challenge-hud__objectives">
        <h4>Objectives</h4>
        <div className="objectives-list">
          {objectives.map((objective, index) => (
            <div 
              key={objective.id}
              className={`objective-item ${objective.completed ? 'completed' : ''} ${objective.required ? 'required' : 'optional'}`}
            >
              <div className="objective-checkbox">
                {objective.completed ? '✅' : objective.required ? '🔲' : '⬜'}
              </div>
              <div className="objective-content">
                <span className="objective-description">
                  {objective.description}
                </span>
                {objective.timeLimit && (
                  <span className="objective-time-limit">
                    ⏰ {formatTime(objective.timeLimit)}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {status === ChallengeStatus.COMPLETED && (
        <div className="challenge-hud__completion">
          <div className="completion-message">
            🎉 Challenge Completed!
          </div>
        </div>
      )}

      {status === ChallengeStatus.FAILED && (
        <div className="challenge-hud__failure">
          <div className="failure-message">
            ❌ Challenge Failed
          </div>
        </div>
      )}
    </div>
  );
};