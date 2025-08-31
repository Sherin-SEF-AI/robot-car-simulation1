import React, { useState, useEffect, useMemo } from 'react';
import { RecordingSession } from '../../../core/DataRecorder';
import { ReplayAnalytics } from '../../../core/ReplaySystem';
import './ReplayAnalyzer.css';

interface ReplayAnalyzerProps {
  session: RecordingSession | null;
  analytics: ReplayAnalytics | null;
  onClose: () => void;
}

interface ChartData {
  time: number[];
  speed: number[];
  acceleration: number[];
  steering: number[];
  throttle: number[];
  brake: number[];
}

export const ReplayAnalyzer: React.FC<ReplayAnalyzerProps> = ({
  session,
  analytics,
  onClose
}) => {
  const [selectedVehicle, setSelectedVehicle] = useState<string>('');
  const [chartData, setChartData] = useState<ChartData | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'charts' | 'path'>('overview');

  const vehicleIds = useMemo(() => {
    if (!session || session.frames.length === 0) return [];
    return [...new Set(session.frames[0].vehicles.map(v => v.id))];
  }, [session]);

  useEffect(() => {
    if (vehicleIds.length > 0 && !selectedVehicle) {
      setSelectedVehicle(vehicleIds[0]);
    }
  }, [vehicleIds, selectedVehicle]);

  useEffect(() => {
    if (session && selectedVehicle) {
      generateChartData();
    }
  }, [session, selectedVehicle]);

  const generateChartData = () => {
    if (!session) return;

    const data: ChartData = {
      time: [],
      speed: [],
      acceleration: [],
      steering: [],
      throttle: [],
      brake: []
    };

    session.frames.forEach(frame => {
      const vehicleData = frame.vehicles.find(v => v.id === selectedVehicle);
      if (vehicleData) {
        data.time.push(frame.timestamp / 1000); // Convert to seconds
        data.speed.push(vehicleData.velocity.length());
        data.acceleration.push(vehicleData.acceleration.length());
        data.steering.push(vehicleData.steering);
        data.throttle.push(vehicleData.throttle);
        data.brake.push(vehicleData.brake);
      }
    });

    setChartData(data);
  };

  const formatTime = (milliseconds: number): string => {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const formatDistance = (distance: number): string => {
    return `${distance.toFixed(2)} m`;
  };

  const formatSpeed = (speed: number): string => {
    return `${speed.toFixed(2)} m/s`;
  };

  if (!session) {
    return (
      <div className="replay-analyzer">
        <div className="analyzer-header">
          <h3>Replay Analyzer</h3>
          <button onClick={onClose} className="close-button">×</button>
        </div>
        <div className="analyzer-content">
          <p>No session loaded</p>
        </div>
      </div>
    );
  }

  return (
    <div className="replay-analyzer">
      <div className="analyzer-header">
        <h3>Replay Analyzer - {session.name}</h3>
        <button onClick={onClose} className="close-button">×</button>
      </div>

      <div className="analyzer-tabs">
        <button
          className={`tab ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          Overview
        </button>
        <button
          className={`tab ${activeTab === 'charts' ? 'active' : ''}`}
          onClick={() => setActiveTab('charts')}
        >
          Charts
        </button>
        <button
          className={`tab ${activeTab === 'path' ? 'active' : ''}`}
          onClick={() => setActiveTab('path')}
        >
          Path Analysis
        </button>
      </div>

      <div className="analyzer-content">
        {activeTab === 'overview' && (
          <div className="overview-tab">
            <div className="session-info">
              <h4>Session Information</h4>
              <div className="info-grid">
                <div className="info-item">
                  <label>Duration:</label>
                  <span>{formatTime(session.duration)}</span>
                </div>
                <div className="info-item">
                  <label>Vehicles:</label>
                  <span>{session.metadata.vehicleCount}</span>
                </div>
                <div className="info-item">
                  <label>Total Frames:</label>
                  <span>{session.metadata.totalFrames}</span>
                </div>
                <div className="info-item">
                  <label>Frame Rate:</label>
                  <span>{session.metadata.frameRate} FPS</span>
                </div>
              </div>
            </div>

            {analytics && (
              <div className="analytics-info">
                <h4>Performance Analytics</h4>
                <div className="analytics-grid">
                  <div className="metric">
                    <label>Average Speed:</label>
                    <span className="value">{formatSpeed(analytics.averageSpeed)}</span>
                  </div>
                  <div className="metric">
                    <label>Max Speed:</label>
                    <span className="value">{formatSpeed(analytics.maxSpeed)}</span>
                  </div>
                  <div className="metric">
                    <label>Total Distance:</label>
                    <span className="value">{formatDistance(analytics.totalDistance)}</span>
                  </div>
                  <div className="metric">
                    <label>Collisions:</label>
                    <span className="value">{analytics.collisionCount}</span>
                  </div>
                  <div className="metric">
                    <label>Path Efficiency:</label>
                    <span className="value">{(analytics.pathEfficiency * 100).toFixed(1)}%</span>
                  </div>
                  <div className="metric">
                    <label>Sensor Accuracy:</label>
                    <span className="value">{(analytics.sensorAccuracy * 100).toFixed(1)}%</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'charts' && (
          <div className="charts-tab">
            <div className="vehicle-selector">
              <label>Vehicle:</label>
              <select
                value={selectedVehicle}
                onChange={(e) => setSelectedVehicle(e.target.value)}
              >
                {vehicleIds.map(id => (
                  <option key={id} value={id}>{id}</option>
                ))}
              </select>
            </div>

            {chartData && (
              <div className="charts-container">
                <div className="chart">
                  <h5>Speed Over Time</h5>
                  <div className="chart-placeholder">
                    <svg width="100%" height="200" viewBox="0 0 400 200">
                      <polyline
                        points={chartData.time.map((t, i) => 
                          `${(t / Math.max(...chartData.time)) * 380 + 10},${190 - (chartData.speed[i] / Math.max(...chartData.speed)) * 180}`
                        ).join(' ')}
                        fill="none"
                        stroke="#3498db"
                        strokeWidth="2"
                      />
                    </svg>
                  </div>
                </div>

                <div className="chart">
                  <h5>Control Inputs</h5>
                  <div className="chart-placeholder">
                    <svg width="100%" height="200" viewBox="0 0 400 200">
                      <polyline
                        points={chartData.time.map((t, i) => 
                          `${(t / Math.max(...chartData.time)) * 380 + 10},${190 - chartData.throttle[i] * 180}`
                        ).join(' ')}
                        fill="none"
                        stroke="#2ecc71"
                        strokeWidth="2"
                      />
                      <polyline
                        points={chartData.time.map((t, i) => 
                          `${(t / Math.max(...chartData.time)) * 380 + 10},${190 - chartData.brake[i] * 180}`
                        ).join(' ')}
                        fill="none"
                        stroke="#e74c3c"
                        strokeWidth="2"
                      />
                    </svg>
                    <div className="chart-legend">
                      <span className="legend-item">
                        <span className="legend-color" style={{ backgroundColor: '#2ecc71' }}></span>
                        Throttle
                      </span>
                      <span className="legend-item">
                        <span className="legend-color" style={{ backgroundColor: '#e74c3c' }}></span>
                        Brake
                      </span>
                    </div>
                  </div>
                </div>

                <div className="chart">
                  <h5>Steering Input</h5>
                  <div className="chart-placeholder">
                    <svg width="100%" height="200" viewBox="0 0 400 200">
                      <polyline
                        points={chartData.time.map((t, i) => 
                          `${(t / Math.max(...chartData.time)) * 380 + 10},${100 + chartData.steering[i] * 90}`
                        ).join(' ')}
                        fill="none"
                        stroke="#9b59b6"
                        strokeWidth="2"
                      />
                      <line x1="10" y1="100" x2="390" y2="100" stroke="#ddd" strokeWidth="1" />
                    </svg>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'path' && (
          <div className="path-tab">
            <div className="path-visualization">
              <h4>Vehicle Path</h4>
              <div className="path-canvas">
                <svg width="100%" height="400" viewBox="0 0 400 400">
                  {session.frames.length > 0 && selectedVehicle && (
                    <polyline
                      points={session.frames
                        .map(frame => frame.vehicles.find(v => v.id === selectedVehicle))
                        .filter(Boolean)
                        .map((vehicle, i, arr) => {
                          const minX = Math.min(...arr.map(v => v!.position.x));
                          const maxX = Math.max(...arr.map(v => v!.position.x));
                          const minZ = Math.min(...arr.map(v => v!.position.z));
                          const maxZ = Math.max(...arr.map(v => v!.position.z));
                          
                          const x = ((vehicle!.position.x - minX) / (maxX - minX)) * 380 + 10;
                          const y = ((vehicle!.position.z - minZ) / (maxZ - minZ)) * 380 + 10;
                          
                          return `${x},${y}`;
                        })
                        .join(' ')}
                      fill="none"
                      stroke="#3498db"
                      strokeWidth="3"
                    />
                  )}
                </svg>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};