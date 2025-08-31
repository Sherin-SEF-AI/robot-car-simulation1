import React, { useState, useEffect } from 'react';
import { PlaybackState, PlaybackControls } from '../../../core/ReplaySystem';
import { SessionManager, SessionMetadata, EXPORT_FORMATS } from '../../../core/SessionManager';
import { RecordingSession } from '../../../core/DataRecorder';
import { ReplayAnalyzer } from './ReplayAnalyzer';
import './ReplayControls.css';

interface ReplayControlsProps {
  replaySystem: PlaybackControls | null;
  onSessionLoad: (session: RecordingSession) => void;
  onClose: () => void;
}

export const ReplayControls: React.FC<ReplayControlsProps> = ({
  replaySystem,
  onSessionLoad,
  onClose
}) => {
  const [sessions, setSessions] = useState<SessionMetadata[]>([]);
  const [selectedSession, setSelectedSession] = useState<string>('');
  const [currentSession, setCurrentSession] = useState<RecordingSession | null>(null);
  const [playbackState, setPlaybackState] = useState<PlaybackState>(PlaybackState.STOPPED);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [showAnalyzer, setShowAnalyzer] = useState<boolean>(false);
  const [isImporting, setIsImporting] = useState<boolean>(false);

  useEffect(() => {
    loadSessions();
  }, []);

  useEffect(() => {
    if (replaySystem) {
      const interval = setInterval(() => {
        setPlaybackState(replaySystem.getState());
        setCurrentTime(replaySystem.getCurrentTime());
        setDuration(replaySystem.getDuration());
      }, 100);

      return () => clearInterval(interval);
    }
  }, [replaySystem]);

  const loadSessions = async () => {
    try {
      const sessionList = await SessionManager.getSessionMetadata();
      setSessions(sessionList);
    } catch (error) {
      console.error('Failed to load sessions:', error);
    }
  };

  const handleSessionSelect = async (sessionId: string) => {
    if (!sessionId) return;

    try {
      const session = await SessionManager.loadSession(sessionId);
      if (session) {
        setCurrentSession(session);
        setSelectedSession(sessionId);
        onSessionLoad(session);
      }
    } catch (error) {
      console.error('Failed to load session:', error);
    }
  };

  const handlePlay = () => {
    if (replaySystem) {
      replaySystem.play();
    }
  };

  const handlePause = () => {
    if (replaySystem) {
      replaySystem.pause();
    }
  };

  const handleStop = () => {
    if (replaySystem) {
      replaySystem.stop();
    }
  };

  const handleSeek = (time: number) => {
    if (replaySystem) {
      replaySystem.seek(time);
    }
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    if (replaySystem) {
      replaySystem.setSpeed(speed);
    }
  };

  const handleExport = (sessionId: string, format: keyof typeof EXPORT_FORMATS) => {
    SessionManager.downloadSession(sessionId, format);
  };

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    try {
      const session = await SessionManager.importSession(file);
      await loadSessions();
      setSelectedSession(session.id);
      await handleSessionSelect(session.id);
    } catch (error) {
      console.error('Failed to import session:', error);
      alert('Failed to import session. Please check the file format.');
    } finally {
      setIsImporting(false);
      // Reset the input
      event.target.value = '';
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (confirm('Are you sure you want to delete this session?')) {
      try {
        await SessionManager.deleteSession(sessionId);
        await loadSessions();
        if (selectedSession === sessionId) {
          setSelectedSession('');
          setCurrentSession(null);
        }
      } catch (error) {
        console.error('Failed to delete session:', error);
      }
    }
  };

  const formatTime = (milliseconds: number): string => {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const formatFileSize = (bytes: number): string => {
    const kb = bytes / 1024;
    if (kb < 1024) {
      return `${kb.toFixed(1)} KB`;
    }
    const mb = kb / 1024;
    return `${mb.toFixed(1)} MB`;
  };

  return (
    <div className="replay-controls">
      <div className="controls-header">
        <h3>Replay System</h3>
        <button onClick={onClose} className="close-button">×</button>
      </div>

      <div className="controls-content">
        <div className="session-management">
          <div className="session-selector">
            <label>Select Session:</label>
            <select
              value={selectedSession}
              onChange={(e) => handleSessionSelect(e.target.value)}
            >
              <option value="">-- Select a session --</option>
              {sessions.map(session => (
                <option key={session.id} value={session.id}>
                  {session.name} ({formatTime(session.duration)})
                </option>
              ))}
            </select>
          </div>

          <div className="session-actions">
            <label htmlFor="import-file" className="import-button">
              {isImporting ? 'Importing...' : 'Import Session'}
            </label>
            <input
              id="import-file"
              type="file"
              accept=".json,.csv"
              onChange={handleImport}
              style={{ display: 'none' }}
              disabled={isImporting}
            />
          </div>
        </div>

        {sessions.length > 0 && (
          <div className="session-list">
            <h4>Available Sessions</h4>
            <div className="session-items">
              {sessions.map(session => (
                <div key={session.id} className="session-item">
                  <div className="session-info">
                    <div className="session-name">{session.name}</div>
                    <div className="session-details">
                      {formatTime(session.duration)} • {session.vehicleCount} vehicles • {formatFileSize(session.size)}
                    </div>
                  </div>
                  <div className="session-actions">
                    <button
                      onClick={() => handleSessionSelect(session.id)}
                      className="load-button"
                    >
                      Load
                    </button>
                    <div className="export-dropdown">
                      <button className="export-button">Export ▼</button>
                      <div className="export-menu">
                        {Object.entries(EXPORT_FORMATS).map(([key, format]) => (
                          <button
                            key={key}
                            onClick={() => handleExport(session.id, key as keyof typeof EXPORT_FORMATS)}
                          >
                            {format.name}
                          </button>
                        ))}
                      </div>
                    </div>
                    <button
                      onClick={() => handleDeleteSession(session.id)}
                      className="delete-button"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {currentSession && (
          <div className="playback-controls">
            <h4>Playback Controls</h4>
            
            <div className="timeline">
              <div className="time-display">
                {formatTime(currentTime)} / {formatTime(duration)}
              </div>
              <input
                type="range"
                min="0"
                max={duration}
                value={currentTime}
                onChange={(e) => handleSeek(Number(e.target.value))}
                className="timeline-slider"
              />
            </div>

            <div className="control-buttons">
              <button
                onClick={handlePlay}
                disabled={playbackState === PlaybackState.PLAYING}
                className="play-button"
              >
                ▶ Play
              </button>
              <button
                onClick={handlePause}
                disabled={playbackState !== PlaybackState.PLAYING}
                className="pause-button"
              >
                ⏸ Pause
              </button>
              <button
                onClick={handleStop}
                disabled={playbackState === PlaybackState.STOPPED}
                className="stop-button"
              >
                ⏹ Stop
              </button>
            </div>

            <div className="speed-control">
              <label>Playback Speed:</label>
              <select
                value={playbackSpeed}
                onChange={(e) => handleSpeedChange(Number(e.target.value))}
              >
                <option value={0.25}>0.25x</option>
                <option value={0.5}>0.5x</option>
                <option value={1}>1x</option>
                <option value={1.5}>1.5x</option>
                <option value={2}>2x</option>
                <option value={3}>3x</option>
                <option value={5}>5x</option>
              </select>
            </div>

            <div className="analysis-controls">
              <button
                onClick={() => setShowAnalyzer(true)}
                className="analyze-button"
              >
                Analyze Session
              </button>
            </div>
          </div>
        )}
      </div>

      {showAnalyzer && (
        <ReplayAnalyzer
          session={currentSession}
          analytics={replaySystem?.getAnalytics?.() || null}
          onClose={() => setShowAnalyzer(false)}
        />
      )}
    </div>
  );
};