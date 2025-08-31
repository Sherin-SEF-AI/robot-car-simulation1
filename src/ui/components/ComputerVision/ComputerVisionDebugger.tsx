import React, { useEffect, useRef, useState } from 'react';
import { ComputerVision, VisionProcessingResult, DebugVisualization } from '../../../ai/ComputerVision';
import './ComputerVisionDebugger.css';

interface ComputerVisionDebuggerProps {
  computerVision: ComputerVision;
  visionResult?: VisionProcessingResult;
  isVisible: boolean;
  onToggle: () => void;
}

export const ComputerVisionDebugger: React.FC<ComputerVisionDebuggerProps> = ({
  computerVision,
  visionResult,
  isVisible,
  onToggle
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selectedTab, setSelectedTab] = useState<'overview' | 'lanes' | 'objects' | 'signs' | 'performance'>('overview');
  const [stats, setStats] = useState(computerVision.getStats());

  useEffect(() => {
    const interval = setInterval(() => {
      setStats(computerVision.getStats());
    }, 100);

    return () => clearInterval(interval);
  }, [computerVision]);

  useEffect(() => {
    if (isVisible && canvasRef.current && visionResult?.debugVisualization) {
      renderDebugVisualization(visionResult.debugVisualization);
    }
  }, [isVisible, visionResult]);

  const renderDebugVisualization = (debug: DebugVisualization) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw lane overlay if available
    if (debug.laneOverlay) {
      ctx.putImageData(debug.laneOverlay, 0, 0);
    }

    // Draw object bounding boxes
    for (const bbox of debug.objectBoundingBoxes) {
      ctx.strokeStyle = getObjectColor(bbox.type);
      ctx.lineWidth = 2;
      ctx.strokeRect(bbox.box.x, bbox.box.y, bbox.box.width, bbox.box.height);

      // Draw label
      ctx.fillStyle = getObjectColor(bbox.type);
      ctx.font = '12px Arial';
      ctx.fillText(
        `${bbox.type} (${(bbox.confidence * 100).toFixed(1)}%)`,
        bbox.box.x,
        bbox.box.y - 5
      );
    }

    // Draw detection rays if available
    if (debug.detectionRays) {
      for (const ray of debug.detectionRays) {
        ctx.strokeStyle = ray.hit ? 'rgba(255, 0, 0, 0.3)' : 'rgba(0, 255, 0, 0.3)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const start = worldToCanvas(ray.start, canvas);
        const end = worldToCanvas(ray.end, canvas);
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
      }
    }
  };

  const getObjectColor = (type: string): string => {
    switch (type) {
      case 'vehicle': return '#ff0000';
      case 'pedestrian': return '#00ff00';
      case 'obstacle': return '#ffff00';
      case 'traffic_sign': return '#ff00ff';
      default: return '#ffffff';
    }
  };

  const worldToCanvas = (worldPoint: any, canvas: HTMLCanvasElement) => {
    // Simplified conversion for debug display
    return {
      x: (worldPoint.x + 50) * (canvas.width / 100),
      y: canvas.height - (worldPoint.z * (canvas.height / 100))
    };
  };

  const renderTabContent = () => {
    switch (selectedTab) {
      case 'overview':
        return (
          <div className="cv-debug-overview">
            <div className="cv-stats-grid">
              <div className="cv-stat">
                <label>Frame Rate</label>
                <span>{stats.frameRate} FPS</span>
              </div>
              <div className="cv-stat">
                <label>Processing Time</label>
                <span>{stats.lastProcessingTime.toFixed(2)} ms</span>
              </div>
              <div className="cv-stat">
                <label>Detection Range</label>
                <span>{stats.detectionRange} m</span>
              </div>
              <div className="cv-stat">
                <label>Tracked Objects</label>
                <span>{stats.trackedObjectCount}</span>
              </div>
            </div>
            
            {visionResult && (
              <div className="cv-current-frame">
                <h4>Current Frame</h4>
                <p>Objects: {visionResult.detectedObjects.length}</p>
                <p>Traffic Signs: {visionResult.trafficSigns.length}</p>
                <p>Lane Info: {visionResult.laneInfo ? 'Available' : 'None'}</p>
                {visionResult.behaviorAdaptations && (
                  <p>Adaptations: {visionResult.behaviorAdaptations.length}</p>
                )}
              </div>
            )}
          </div>
        );

      case 'lanes':
        return (
          <div className="cv-debug-lanes">
            {visionResult?.laneInfo ? (
              <div>
                <div className="cv-lane-info">
                  <h4>Lane Information</h4>
                  <p>Width: {visionResult.laneInfo.width.toFixed(2)} m</p>
                  <p>Position: {visionResult.laneInfo.lanePosition.toFixed(3)}</p>
                  <p>Left Boundary Points: {visionResult.laneInfo.leftBoundary.length}</p>
                  <p>Right Boundary Points: {visionResult.laneInfo.rightBoundary.length}</p>
                  <p>Center Line Points: {visionResult.laneInfo.centerLine.length}</p>
                </div>
                <div className="cv-lane-position">
                  <div className="lane-indicator">
                    <div className="lane-bounds">
                      <div className="lane-left"></div>
                      <div 
                        className="vehicle-position"
                        style={{ 
                          left: `${(visionResult.laneInfo.lanePosition + 1) * 50}%` 
                        }}
                      ></div>
                      <div className="lane-right"></div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p>No lane information available</p>
            )}
          </div>
        );

      case 'objects':
        return (
          <div className="cv-debug-objects">
            <h4>Detected Objects</h4>
            {visionResult?.detectedObjects.length ? (
              <div className="cv-objects-list">
                {visionResult.detectedObjects.map((obj, index) => (
                  <div key={obj.id || index} className="cv-object-item">
                    <div className="cv-object-header">
                      <span className={`cv-object-type ${obj.type}`}>{obj.type}</span>
                      <span className="cv-object-confidence">
                        {(obj.confidence * 100).toFixed(1)}%
                      </span>
                    </div>
                    <div className="cv-object-details">
                      <p>Position: ({obj.position.x.toFixed(1)}, {obj.position.y.toFixed(1)}, {obj.position.z.toFixed(1)})</p>
                      <p>Size: {obj.size.x.toFixed(1)} × {obj.size.y.toFixed(1)} × {obj.size.z.toFixed(1)} m</p>
                      {obj.velocity && (
                        <p>Velocity: {obj.velocity.length().toFixed(2)} m/s</p>
                      )}
                      {obj.trackingHistory && (
                        <p>Tracking: {obj.trackingHistory.length} points</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p>No objects detected</p>
            )}
          </div>
        );

      case 'signs':
        return (
          <div className="cv-debug-signs">
            <h4>Traffic Signs</h4>
            {visionResult?.trafficSigns.length ? (
              <div className="cv-signs-list">
                {visionResult.trafficSigns.map((sign, index) => (
                  <div key={index} className="cv-sign-item">
                    <div className="cv-sign-header">
                      <span className={`cv-sign-type ${sign.type}`}>{sign.type}</span>
                      <span className="cv-sign-distance">{sign.distance.toFixed(1)} m</span>
                    </div>
                    <div className="cv-sign-details">
                      <p>Position: ({sign.position.x.toFixed(1)}, {sign.position.y.toFixed(1)}, {sign.position.z.toFixed(1)})</p>
                      {sign.value && <p>Value: {sign.value}</p>}
                      {sign.state && <p>State: {sign.state}</p>}
                      {(sign as any).response && (
                        <div className="cv-sign-response">
                          <p>Response: {(sign as any).response.action}</p>
                          <p>Urgency: {(sign as any).response.urgency}</p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p>No traffic signs detected</p>
            )}
          </div>
        );

      case 'performance':
        return (
          <div className="cv-debug-performance">
            <h4>Performance Metrics</h4>
            {visionResult?.debugVisualization?.processingStats && (
              <div className="cv-performance-stats">
                <div className="cv-stat">
                  <label>Lane Detection</label>
                  <span>{visionResult.debugVisualization.processingStats.laneDetectionTime.toFixed(2)} ms</span>
                </div>
                <div className="cv-stat">
                  <label>Object Detection</label>
                  <span>{visionResult.debugVisualization.processingStats.objectDetectionTime.toFixed(2)} ms</span>
                </div>
                <div className="cv-stat">
                  <label>Sign Detection</label>
                  <span>{visionResult.debugVisualization.processingStats.signDetectionTime.toFixed(2)} ms</span>
                </div>
                <div className="cv-stat">
                  <label>Total Time</label>
                  <span>{visionResult.debugVisualization.processingStats.totalTime.toFixed(2)} ms</span>
                </div>
              </div>
            )}
            
            <div className="cv-behavior-adaptations">
              <h5>Behavior Adaptations</h5>
              {visionResult?.behaviorAdaptations?.length ? (
                <div className="cv-adaptations-list">
                  {visionResult.behaviorAdaptations.map((adaptation, index) => (
                    <div key={index} className="cv-adaptation-item">
                      <div className="cv-adaptation-header">
                        <span className="cv-adaptation-type">{adaptation.type}</span>
                        <span className="cv-adaptation-confidence">
                          {(adaptation.confidence * 100).toFixed(1)}%
                        </span>
                      </div>
                      <p className="cv-adaptation-reason">{adaptation.reason}</p>
                      <div className="cv-adaptation-params">
                        {Object.entries(adaptation.parameters).map(([key, value]) => (
                          <span key={key} className="cv-param">
                            {key}: {typeof value === 'number' ? value.toFixed(2) : value}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p>No behavior adaptations</p>
              )}
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  if (!isVisible) {
    return (
      <button className="cv-debug-toggle" onClick={onToggle}>
        CV Debug
      </button>
    );
  }

  return (
    <div className="cv-debugger">
      <div className="cv-debug-header">
        <h3>Computer Vision Debugger</h3>
        <button className="cv-debug-close" onClick={onToggle}>×</button>
      </div>

      <div className="cv-debug-tabs">
        {['overview', 'lanes', 'objects', 'signs', 'performance'].map(tab => (
          <button
            key={tab}
            className={`cv-tab ${selectedTab === tab ? 'active' : ''}`}
            onClick={() => setSelectedTab(tab as any)}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      <div className="cv-debug-content">
        <div className="cv-debug-visualization">
          <canvas
            ref={canvasRef}
            width={320}
            height={240}
            className="cv-debug-canvas"
          />
        </div>

        <div className="cv-debug-info">
          {renderTabContent()}
        </div>
      </div>
    </div>
  );
};