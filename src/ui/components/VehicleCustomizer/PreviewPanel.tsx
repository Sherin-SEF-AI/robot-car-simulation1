import React from 'react';
import { VehicleCustomizationConfig } from './types';

interface PreviewPanelProps {
  config: VehicleCustomizationConfig;
  onClose: () => void;
}

export const PreviewPanel: React.FC<PreviewPanelProps> = ({
  config,
  onClose
}) => {
  return (
    <div className="preview-panel">
      <div className="preview-header">
        <h3>Real-time Preview</h3>
        <button className="close-btn" onClick={onClose}>×</button>
      </div>
      
      <div className="preview-content">
        <div className="preview-viewport">
          {/* This would contain the actual 3D preview */}
          <div className="preview-placeholder">
            <div 
              className="vehicle-preview"
              style={{ 
                backgroundColor: config.appearance.color,
                transform: `scale(${config.appearance.scale.x}, ${config.appearance.scale.y})`
              }}
            >
              <div className="vehicle-body">
                {config.appearance.bodyType.toUpperCase()}
              </div>
              
              {/* Show sensor positions */}
              {config.sensors.map((sensor, index) => (
                <div
                  key={sensor.id}
                  className={`sensor-indicator ${sensor.type}`}
                  style={{
                    left: `${50 + (sensor.position.x / 4) * 40}%`,
                    top: `${50 + (sensor.position.z / 6) * 40}%`,
                    opacity: sensor.enabled ? 1 : 0.3
                  }}
                  title={`${sensor.type} sensor`}
                >
                  📡
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="preview-info">
          <div className="config-summary">
            <h4>Configuration Summary</h4>
            
            <div className="summary-section">
              <h5>Appearance</h5>
              <div className="summary-item">
                <span>Body Type:</span>
                <span>{config.appearance.bodyType}</span>
              </div>
              <div className="summary-item">
                <span>Color:</span>
                <div className="color-swatch" style={{ backgroundColor: config.appearance.color }}>
                  {config.appearance.color}
                </div>
              </div>
              <div className="summary-item">
                <span>Scale:</span>
                <span>
                  {config.appearance.scale.x.toFixed(1)} × {config.appearance.scale.y.toFixed(1)} × {config.appearance.scale.z.toFixed(1)}
                </span>
              </div>
            </div>

            <div className="summary-section">
              <h5>Performance</h5>
              <div className="summary-item">
                <span>Max Speed:</span>
                <span>{config.performance.maxSpeed} km/h</span>
              </div>
              <div className="summary-item">
                <span>Acceleration:</span>
                <span>{config.performance.acceleration} m/s²</span>
              </div>
              <div className="summary-item">
                <span>Mass:</span>
                <span>{config.performance.mass} kg</span>
              </div>
            </div>

            <div className="summary-section">
              <h5>Sensors</h5>
              <div className="summary-item">
                <span>Total:</span>
                <span>{config.sensors.length}</span>
              </div>
              <div className="summary-item">
                <span>Active:</span>
                <span>{config.sensors.filter(s => s.enabled).length}</span>
              </div>
              <div className="sensor-breakdown">
                {['ultrasonic', 'camera', 'gps'].map(type => {
                  const count = config.sensors.filter(s => s.type === type).length;
                  return count > 0 ? (
                    <div key={type} className="sensor-count">
                      <span>{type}:</span>
                      <span>{count}</span>
                    </div>
                  ) : null;
                })}
              </div>
            </div>
          </div>

          <div className="preview-controls">
            <button className="preview-btn">🔄 Rotate View</button>
            <button className="preview-btn">🔍 Zoom In</button>
            <button className="preview-btn">🔍 Zoom Out</button>
            <button className="preview-btn">📷 Screenshot</button>
          </div>
        </div>
      </div>
    </div>
  );
};