import React, { useState, useEffect } from 'react';
import { ChallengeManager } from '../../../challenges/ChallengeManager';
import { LeaderboardEntry, ChallengeConfig } from '../../../challenges/types';
import './Leaderboard.css';

interface LeaderboardProps {
  challengeManager: ChallengeManager;
  challengeId?: string;
}

export const Leaderboard: React.FC<LeaderboardProps> = ({
  challengeManager,
  challengeId
}) => {
  const [selectedChallengeId, setSelectedChallengeId] = useState<string>(challengeId || '');
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [challenges, setChallenges] = useState<ChallengeConfig[]>([]);
  const [sortBy, setSortBy] = useState<'score' | 'time' | 'attempts'>('score');
  const [filterPeriod, setFilterPeriod] = useState<'all' | 'week' | 'month'>('all');

  useEffect(() => {
    const availableChallenges = challengeManager.getChallengeConfigs();
    setChallenges(availableChallenges);
    
    if (!selectedChallengeId && availableChallenges.length > 0) {
      setSelectedChallengeId(availableChallenges[0].id);
    }
  }, [challengeManager, selectedChallengeId]);

  useEffect(() => {
    if (selectedChallengeId) {
      updateLeaderboard();
    }
  }, [selectedChallengeId, sortBy, filterPeriod, challengeManager]);

  const updateLeaderboard = () => {
    let entries = challengeManager.getLeaderboard(selectedChallengeId);
    
    // Apply time filter
    if (filterPeriod !== 'all') {
      const now = Date.now();
      const periodMs = filterPeriod === 'week' ? 7 * 24 * 60 * 60 * 1000 : 30 * 24 * 60 * 60 * 1000;
      entries = entries.filter(entry => now - entry.timestamp <= periodMs);
    }

    // Apply sorting
    entries.sort((a, b) => {
      switch (sortBy) {
        case 'score':
          return b.score - a.score;
        case 'time':
          return a.completionTime - b.completionTime;
        case 'attempts':
          return a.attempts - b.attempts;
        default:
          return b.score - a.score;
      }
    });

    setLeaderboard(entries);
  };

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 1000);
    return `${mins}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(3, '0')}`;
  };

  const formatDate = (timestamp: number): string => {
    return new Date(timestamp).toLocaleDateString();
  };

  const getRankIcon = (rank: number): string => {
    switch (rank) {
      case 1: return '🥇';
      case 2: return '🥈';
      case 3: return '🥉';
      default: return `#${rank}`;
    }
  };

  const getRankClass = (rank: number): string => {
    switch (rank) {
      case 1: return 'rank-gold';
      case 2: return 'rank-silver';
      case 3: return 'rank-bronze';
      default: return '';
    }
  };

  const selectedChallenge = challenges.find(c => c.id === selectedChallengeId);

  return (
    <div className="leaderboard">
      <div className="leaderboard__header">
        <h2>Leaderboard</h2>
        <div className="leaderboard__controls">
          <div className="control-group">
            <label>Challenge:</label>
            <select
              value={selectedChallengeId}
              onChange={(e) => setSelectedChallengeId(e.target.value)}
            >
              {challenges.map(challenge => (
                <option key={challenge.id} value={challenge.id}>
                  {challenge.name}
                </option>
              ))}
            </select>
          </div>
          
          <div className="control-group">
            <label>Sort by:</label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
            >
              <option value="score">Score</option>
              <option value="time">Time</option>
              <option value="attempts">Attempts</option>
            </select>
          </div>
          
          <div className="control-group">
            <label>Period:</label>
            <select
              value={filterPeriod}
              onChange={(e) => setFilterPeriod(e.target.value as any)}
            >
              <option value="all">All Time</option>
              <option value="month">This Month</option>
              <option value="week">This Week</option>
            </select>
          </div>
        </div>
      </div>

      {selectedChallenge && (
        <div className="leaderboard__challenge-info">
          <h3>{selectedChallenge.name}</h3>
          <p>{selectedChallenge.description}</p>
          <div className="challenge-meta">
            <span className="challenge-type">{selectedChallenge.type}</span>
            <span className="challenge-difficulty">{selectedChallenge.difficulty}</span>
            {selectedChallenge.timeLimit && (
              <span className="challenge-time-limit">
                ⏰ {formatTime(selectedChallenge.timeLimit)}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="leaderboard__content">
        {leaderboard.length > 0 ? (
          <div className="leaderboard__table">
            <div className="table-header">
              <div className="col-rank">Rank</div>
              <div className="col-player">Player</div>
              <div className="col-score">Score</div>
              <div className="col-time">Time</div>
              <div className="col-attempts">Attempts</div>
              <div className="col-date">Date</div>
            </div>
            
            <div className="table-body">
              {leaderboard.map((entry, index) => {
                const rank = index + 1;
                return (
                  <div 
                    key={`${entry.playerId}-${entry.timestamp}`}
                    className={`table-row ${getRankClass(rank)}`}
                  >
                    <div className="col-rank">
                      <span className="rank-icon">{getRankIcon(rank)}</span>
                    </div>
                    <div className="col-player">
                      <span className="player-name">{entry.playerName}</span>
                    </div>
                    <div className="col-score">
                      <span className="score-value">{entry.score.toLocaleString()}</span>
                    </div>
                    <div className="col-time">
                      <span className="time-value">{formatTime(entry.completionTime)}</span>
                    </div>
                    <div className="col-attempts">
                      <span className="attempts-value">{entry.attempts}</span>
                    </div>
                    <div className="col-date">
                      <span className="date-value">{formatDate(entry.timestamp)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="leaderboard__empty">
            <div className="empty-icon">🏆</div>
            <h3>No Records Yet</h3>
            <p>Be the first to complete this challenge and claim the top spot!</p>
          </div>
        )}
      </div>

      {leaderboard.length > 0 && (
        <div className="leaderboard__stats">
          <div className="stat-item">
            <span className="stat-label">Total Players:</span>
            <span className="stat-value">{leaderboard.length}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Best Score:</span>
            <span className="stat-value">{leaderboard[0]?.score.toLocaleString() || 'N/A'}</span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Best Time:</span>
            <span className="stat-value">
              {leaderboard.length > 0 
                ? formatTime(Math.min(...leaderboard.map(e => e.completionTime)))
                : 'N/A'
              }
            </span>
          </div>
          <div className="stat-item">
            <span className="stat-label">Average Score:</span>
            <span className="stat-value">
              {leaderboard.length > 0
                ? Math.round(leaderboard.reduce((sum, e) => sum + e.score, 0) / leaderboard.length).toLocaleString()
                : 'N/A'
              }
            </span>
          </div>
        </div>
      )}
    </div>
  );
};