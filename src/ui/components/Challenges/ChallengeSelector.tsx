import React, { useState, useEffect } from 'react';
import { ChallengeManager } from '../../../challenges/ChallengeManager';
import { ChallengeConfig, ChallengeDifficulty, ChallengeProgress, ChallengeType } from '../../../challenges/types';
import './ChallengeSelector.css';

interface ChallengeSelectorProps {
  challengeManager: ChallengeManager;
  onChallengeSelect: (challengeId: string) => void;
  onCreateCustom: () => void;
}

export const ChallengeSelector: React.FC<ChallengeSelectorProps> = ({
  challengeManager,
  onChallengeSelect,
  onCreateCustom
}) => {
  const [challenges, setChallenges] = useState<ChallengeConfig[]>([]);
  const [progress, setProgress] = useState<Map<string, ChallengeProgress>>(new Map());
  const [selectedDifficulty, setSelectedDifficulty] = useState<ChallengeDifficulty | 'all'>('all');
  const [selectedType, setSelectedType] = useState<ChallengeType | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const updateChallenges = () => {
      const unlockedChallenges = challengeManager.getUnlockedChallenges();
      setChallenges(unlockedChallenges);
      
      const progressMap = new Map();
      unlockedChallenges.forEach(challenge => {
        const prog = challengeManager.getProgress(challenge.id);
        if (prog) {
          progressMap.set(challenge.id, prog);
        }
      });
      setProgress(progressMap);
    };

    updateChallenges();

    const handleChallengeUnlocked = () => updateChallenges();
    const handleChallengeCompleted = () => updateChallenges();

    challengeManager.on('challengeUnlocked', handleChallengeUnlocked);
    challengeManager.on('challengeCompleted', handleChallengeCompleted);

    return () => {
      challengeManager.off('challengeUnlocked', handleChallengeUnlocked);
      challengeManager.off('challengeCompleted', handleChallengeCompleted);
    };
  }, [challengeManager]);

  const filteredChallenges = challenges.filter(challenge => {
    const matchesDifficulty = selectedDifficulty === 'all' || challenge.difficulty === selectedDifficulty;
    const matchesType = selectedType === 'all' || challenge.type === selectedType;
    const matchesSearch = challenge.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         challenge.description.toLowerCase().includes(searchTerm.toLowerCase());
    
    return matchesDifficulty && matchesType && matchesSearch;
  });

  const getDifficultyColor = (difficulty: ChallengeDifficulty): string => {
    switch (difficulty) {
      case ChallengeDifficulty.EASY: return '#4CAF50';
      case ChallengeDifficulty.MEDIUM: return '#FF9800';
      case ChallengeDifficulty.HARD: return '#F44336';
      case ChallengeDifficulty.EXPERT: return '#9C27B0';
      default: return '#757575';
    }
  };

  const getTypeIcon = (type: ChallengeType): string => {
    switch (type) {
      case ChallengeType.PARKING: return '🅿️';
      case ChallengeType.TIME_TRIAL: return '⏱️';
      case ChallengeType.OBSTACLE_COURSE: return '🚧';
      default: return '🎯';
    }
  };

  const formatTime = (seconds: number): string => {
    if (seconds === Infinity) return '--:--';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="challenge-selector">
      <div className="challenge-selector__header">
        <h2>Select Challenge</h2>
        <button 
          className="challenge-selector__create-btn"
          onClick={onCreateCustom}
        >
          Create Custom Challenge
        </button>
      </div>

      <div className="challenge-selector__filters">
        <div className="filter-group">
          <label>Difficulty:</label>
          <select 
            value={selectedDifficulty} 
            onChange={(e) => setSelectedDifficulty(e.target.value as ChallengeDifficulty | 'all')}
          >
            <option value="all">All Difficulties</option>
            <option value={ChallengeDifficulty.EASY}>Easy</option>
            <option value={ChallengeDifficulty.MEDIUM}>Medium</option>
            <option value={ChallengeDifficulty.HARD}>Hard</option>
            <option value={ChallengeDifficulty.EXPERT}>Expert</option>
          </select>
        </div>

        <div className="filter-group">
          <label>Type:</label>
          <select 
            value={selectedType} 
            onChange={(e) => setSelectedType(e.target.value as ChallengeType | 'all')}
          >
            <option value="all">All Types</option>
            <option value={ChallengeType.PARKING}>Parking</option>
            <option value={ChallengeType.TIME_TRIAL}>Time Trial</option>
            <option value={ChallengeType.OBSTACLE_COURSE}>Obstacle Course</option>
          </select>
        </div>

        <div className="filter-group">
          <label>Search:</label>
          <input
            type="text"
            placeholder="Search challenges..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="challenge-selector__grid">
        {filteredChallenges.map(challenge => {
          const challengeProgress = progress.get(challenge.id);
          const isCompleted = challengeProgress?.bestScore > 0;
          
          return (
            <div 
              key={challenge.id} 
              className={`challenge-card ${isCompleted ? 'completed' : ''}`}
              onClick={() => onChallengeSelect(challenge.id)}
            >
              <div className="challenge-card__header">
                <div className="challenge-card__icon">
                  {getTypeIcon(challenge.type)}
                </div>
                <div 
                  className="challenge-card__difficulty"
                  style={{ backgroundColor: getDifficultyColor(challenge.difficulty) }}
                >
                  {challenge.difficulty}
                </div>
              </div>

              <div className="challenge-card__content">
                <h3 className="challenge-card__title">{challenge.name}</h3>
                <p className="challenge-card__description">{challenge.description}</p>
                
                <div className="challenge-card__objectives">
                  <span className="objectives-count">
                    {challenge.objectives.length} objective{challenge.objectives.length !== 1 ? 's' : ''}
                  </span>
                  {challenge.timeLimit && (
                    <span className="time-limit">
                      ⏰ {formatTime(challenge.timeLimit)}
                    </span>
                  )}
                </div>
              </div>

              {challengeProgress && (
                <div className="challenge-card__stats">
                  <div className="stat">
                    <span className="stat-label">Best Score:</span>
                    <span className="stat-value">{challengeProgress.bestScore.toLocaleString()}</span>
                  </div>
                  <div className="stat">
                    <span className="stat-label">Best Time:</span>
                    <span className="stat-value">{formatTime(challengeProgress.bestTime)}</span>
                  </div>
                  <div className="stat">
                    <span className="stat-label">Attempts:</span>
                    <span className="stat-value">{challengeProgress.attempts}</span>
                  </div>
                </div>
              )}

              {isCompleted && (
                <div className="challenge-card__completed">
                  ✅ Completed
                </div>
              )}
            </div>
          );
        })}
      </div>

      {filteredChallenges.length === 0 && (
        <div className="challenge-selector__empty">
          <p>No challenges found matching your criteria.</p>
          {searchTerm && (
            <button onClick={() => setSearchTerm('')}>
              Clear search
            </button>
          )}
        </div>
      )}
    </div>
  );
};