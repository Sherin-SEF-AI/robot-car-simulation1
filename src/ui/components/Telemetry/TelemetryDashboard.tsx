import React, { useState, useEffect, useRef } from 'react';
import { TelemetryData, TelemetryRecording, PerformanceMetrics } from './types';
import { TelemetryRecorder } from './TelemetryRecorder';
import './TelemetryDashboard.css';

interface TelemetryDashboardProps {
  telemetryData: TelemetryData | null;
  recorder: TelemetryRecorder;
  onExport?: (recordingId: string, format: string) => void;
}

export const TelemetryDashboard: React.FC<TelemetryDashboardProps> = ({
  telemetryData,
  recorder,
  onExport
}) => {
  const [activeTab, setActiveTab] = useState<'live' | 'recordings' | 'charts'>('live');
  const [recordings, setRecordings] = useState<TelemetryRecording[]>([]);
  const [selectedRecording, setSelectedRecording] = useState<string | null>(null);
  const [recordingStatus, setRecordingStatus] = useState(recorder.getRecordingStatus());
  const [chartData, setChartData] = useState<TelemetryData[]>([]);
  const chartCanvasRef = useRef<HTMLCanvasElement>(null);

  // Update recordings list
  useEffect(() => {
    const updateRecordings = () => {
      setRecordings(recorder.getRecordings());
      setRecordingStatus(recorder.getRecordingStatus());
    };

    const interval = setInterval(updateRecordings, 1000);
    updateRecordings();

    return () => clearInterval(interval);
  }, [recorder]);

  // Update chart data for live view
  useEffect(() => {
    if (activeTab === 'charts' && telemetryData) {
      setChartData(prev => {
        const newData = [...prev, telemetryData];
        // Keep only last 100 data points for performance
        return newData.slice(-100);
      });
    }
  }, [telemetryData, activeTab]);

  // Draw charts
  useEffect(() => {
    if (activeTab === 'charts' && chartData.length > 0) {
      drawCharts();
    }
  }, [chartData, activeTab]);

  const handleStartRecording = () => {
    if (telemetryData) {
      recorder.startRecording(telemetryData.vehicleId, `Recording ${new Date().toLocaleString()}`);
    }
  };

  const handleStopRecording = () => {
    recorder.stopRecording();
  };

  const handleDeleteRecording = (id: string) => {
    recorder.deleteRecording(id);
    setRecordings(recorder.getRecordings());
    if (selectedRecording === id) {
      setSelectedRecording(null);
    }
  };

  const handleExportRecording = (id: string, format: 'json' | 'csv') => {
    const exportData = recorder.exportRecording(id, {
      format,
      includeMetadata: true,
      includePerformance: true,
      includeSensors: true
    });

    if (exportData) {
      const blob = new Blob([exportData], { 
        type: format === 'json' ? 'application/json' : 'text/csv' 
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `telemetry_${id}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }

    if (onExport) {
      onExport(id, format);
    }
  };

  const drawCharts = () => {
    const canvas = chartCanvasRef.current;
    if (!canvas || chartData.length === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const padding = 40;
    const chartWidth = width - padding * 2;
    const chartHeight = height - padding * 2;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Draw background
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, width, height);

    // Draw grid
    ctx.strokeStyle = '#333333';
    ctx.lineWidth = 1;
    
    // Vertical grid lines
    for (let i = 0; i <= 10; i++) {
      const x = padding + (i * chartWidth / 10);
      ctx.beginPath();
      ctx.moveTo(x, padding);
      ctx.lineTo(x, height - padding);
      ctx.stroke();
    }

    // Horizontal grid lines
    for (let i = 0; i <= 5; i++) {
      const y = padding + (i * chartHeight / 5);
      ctx.beginPath();
      ctx.moveTo(padding, y);
      ctx.lineTo(width - padding, y);
      ctx.stroke();
    }

    // Draw speed chart
    if (chartData.length > 1) {
      const maxSpeed = Math.max(...chartData.map(d => d.speed));
      const minSpeed = Math.min(...chartData.map(d => d.speed));
      const speedRange = maxSpeed - minSpeed || 1;

      ctx.strokeStyle = '#00ff00';
      ctx.lineWidth = 2;
      ctx.beginPath();

      chartData.forEach((data, index) => {
        const x = padding + (index / (chartData.length - 1)) * chartWidth;
        const y = height - padding - ((data.speed - minSpeed) / speedRange) * chartHeight;
        
        if (index === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });

      ctx.stroke();

      // Draw RPM chart
      const maxRPM = Math.max(...chartData.map(d => d.rpm));
      const minRPM = Math.min(...chartData.map(d => d.rpm));
      const rpmRange = maxRPM - minRPM || 1;

      ctx.strokeStyle = '#ff8800';
      ctx.lineWidth = 2;
      ctx.beginPath();

      chartData.forEach((data, index) => {
        const x = padding + (index / (chartData.length - 1)) * chartWidth;
        const y = height - padding - ((data.rpm - minRPM) / rpmRange) * chartHeight;
        
        if (index === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });

      ctx.stroke();
    }

    // Draw labels
    ctx.fillStyle = '#ffffff';
    ctx.font = '12px Arial';
    ctx.textAlign = 'left';
    ctx.fillText('Speed (km/h)', padding, 20);
    ctx.fillStyle = '#00ff00';
    ctx.fillRect(padding + 80, 12, 15, 3);
    
    ctx.fillStyle = '#ffffff';
    ctx.fillText('RPM', padding + 120, 20);
    ctx.fillStyle = '#ff8800';
    ctx.fillRect(padding + 150, 12, 15, 3);
  };

  const formatDuration = (ms: number): string => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    
    if (hours > 0) {
      return `${hours}:${(minutes % 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
    }
    return `${minutes}:${(seconds % 60).toString().padStart(2, '0')}`;
  };

  return (
    <div className="telemetry-dashboard">
      <div className="telemetry-dashboard__header">
        <h2>Telemetry Dashboard</h2>
        <div className="telemetry-dashboard__tabs">
          <button 
            className={`telemetry-dashboard__tab ${activeTab === 'live' ? 'active' : ''}`}
            onClick={() => setActiveTab('live')}
          >
            Live Data
          </button>
          <button 
            className={`telemetry-dashboard__tab ${activeTab === 'recordings' ? 'active' : ''}`}
            onClick={() => setActiveTab('recordings')}
          >
            Recordings
          </button>
          <button 
            className={`telemetry-dashboard__tab ${activeTab === 'charts' ? 'active' : ''}`}
            onClick={() => setActiveTab('charts')}
          >
            Charts
          </button>
        </div>
      </div>

      <div className="telemetry-dashboard__content">
        {activeTab === 'live' && (
          <div className="telemetry-dashboard__live">
            <div className="telemetry-dashboard__recording-controls">
              <div className="recording-status">
                <span className={`recording-indicator ${recordingStatus.isRecording ? 'recording' : ''}`} />
                <span className="recording-text">
                  {recordingStatus.isRecording 
                    ? `Recording: ${formatDuration(recordingStatus.duration)} (${recordingStatus.dataPoints} points)`
                    : 'Not Recording'
                  }
                </span>
              </div>
              <div className="recording-buttons">
                {recordingStatus.isRecording ? (
                  <button 
                    className="btn btn--danger"
                    onClick={handleStopRecording}
                  >
                    Stop Recording
                  </button>
                ) : (
                  <button 
                    className="btn btn--primary"
                    onClick={handleStartRecording}
                    disabled={!telemetryData}
                  >
                    Start Recording
                  </button>
                )}
              </div>
            </div>

            {telemetryData && (
              <div className="telemetry-dashboard__live-data">
                <div className="telemetry-grid">
                  <div className="telemetry-card">
                    <h3>Vehicle Status</h3>
                    <div className="telemetry-row">
                      <span>Speed:</span>
                      <span>{telemetryData.speed.toFixed(1)} km/h</span>
                    </div>
                    <div className="telemetry-row">
                      <span>RPM:</span>
                      <span>{telemetryData.rpm.toFixed(0)}</span>
                    </div>
                    <div className="telemetry-row">
                      <span>Gear:</span>
                      <span>{telemetryData.gear === 0 ? 'N' : telemetryData.gear === -1 ? 'R' : telemetryData.gear}</span>
                    </div>
                    <div className="telemetry-row">
                      <span>Fuel:</span>
                      <span>{(telemetryData.fuelLevel * 100).toFixed(0)}%</span>
                    </div>
                  </div>

                  <div className="telemetry-card">
                    <h3>Controls</h3>
                    <div className="telemetry-row">
                      <span>Throttle:</span>
                      <span>{(telemetryData.throttle * 100).toFixed(0)}%</span>
                    </div>
                    <div className="telemetry-row">
                      <span>Brake:</span>
                      <span>{(telemetryData.brake * 100).toFixed(0)}%</span>
                    </div>
                    <div className="telemetry-row">
                      <span>Steering:</span>
                      <span>{(telemetryData.steering * 100).toFixed(0)}%</span>
                    </div>
                  </div>

                  <div className="telemetry-card">
                    <h3>Temperatures</h3>
                    <div className="telemetry-row">
                      <span>Engine:</span>
                      <span>{telemetryData.engineTemperature.toFixed(0)}°C</span>
                    </div>
                    <div className="telemetry-row">
                      <span>Tires:</span>
                      <span>{telemetryData.tireTemperatures.map(t => t.toFixed(0)).join('°C, ')}°C</span>
                    </div>
                    <div className="telemetry-row">
                      <span>Brakes:</span>
                      <span>{telemetryData.brakeTemperatures.map(t => t.toFixed(0)).join('°C, ')}°C</span>
                    </div>
                  </div>

                  <div className="telemetry-card">
                    <h3>Performance</h3>
                    <div className="telemetry-row">
                      <span>FPS:</span>
                      <span className={telemetryData.performance.fps < 30 ? 'warning' : ''}>
                        {telemetryData.performance.fps}
                      </span>
                    </div>
                    <div className="telemetry-row">
                      <span>Frame Time:</span>
                      <span className={telemetryData.performance.frameTime > 33 ? 'warning' : ''}>
                        {telemetryData.performance.frameTime.toFixed(1)}ms
                      </span>
                    </div>
                    <div className="telemetry-row">
                      <span>Memory:</span>
                      <span>{telemetryData.performance.memoryUsage}MB</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'recordings' && (
          <div className="telemetry-dashboard__recordings">
            <div className="recordings-header">
              <h3>Recorded Sessions</h3>
              <button 
                className="btn btn--secondary"
                onClick={() => setRecordings(recorder.getRecordings())}
              >
                Refresh
              </button>
            </div>

            {recordings.length === 0 ? (
              <div className="no-recordings">
                <p>No recordings available. Start a recording session to capture telemetry data.</p>
              </div>
            ) : (
              <div className="recordings-list">
                {recordings.map(recording => {
                  const stats = recorder.getRecordingStats(recording.id);
                  return (
                    <div 
                      key={recording.id}
                      className={`recording-item ${selectedRecording === recording.id ? 'selected' : ''}`}
                      onClick={() => setSelectedRecording(recording.id)}
                    >
                      <div className="recording-info">
                        <h4>{recording.name}</h4>
                        <div className="recording-details">
                          <span>Duration: {formatDuration(recording.duration)}</span>
                          <span>Data Points: {recording.data.length}</span>
                          <span>Vehicle: {recording.vehicleId}</span>
                          {stats && (
                            <>
                              <span>Max Speed: {stats.maxSpeed.toFixed(1)} km/h</span>
                              <span>Distance: {stats.totalDistance.toFixed(1)} m</span>
                            </>
                          )}
                        </div>
                        <div className="recording-metadata">
                          <span>Environment: {recording.metadata.environment}</span>
                          <span>Weather: {recording.metadata.weather}</span>
                          <span>Control: {recording.metadata.controlMode}</span>
                        </div>
                      </div>
                      <div className="recording-actions">
                        <button 
                          className="btn btn--small btn--primary"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleExportRecording(recording.id, 'json');
                          }}
                        >
                          Export JSON
                        </button>
                        <button 
                          className="btn btn--small btn--secondary"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleExportRecording(recording.id, 'csv');
                          }}
                        >
                          Export CSV
                        </button>
                        <button 
                          className="btn btn--small btn--danger"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm('Are you sure you want to delete this recording?')) {
                              handleDeleteRecording(recording.id);
                            }
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'charts' && (
          <div className="telemetry-dashboard__charts">
            <div className="charts-header">
              <h3>Live Performance Charts</h3>
              <div className="chart-controls">
                <button 
                  className="btn btn--secondary"
                  onClick={() => setChartData([])}
                >
                  Clear Data
                </button>
              </div>
            </div>
            
            <div className="chart-container">
              <canvas 
                ref={chartCanvasRef}
                className="performance-chart"
                width={800}
                height={400}
              />
            </div>

            {chartData.length === 0 && (
              <div className="no-chart-data">
                <p>No chart data available. Switch to this tab while the simulation is running to see live performance charts.</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default TelemetryDashboard;