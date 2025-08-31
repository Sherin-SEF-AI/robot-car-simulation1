import React from 'react';
import { VehicleCustomizationConfig } from './types';
import { PERFORMANCE_PARAMETERS } from './constants';

interface PerformancePanelProps {
  performance: VehicleCustomizationConfig['performance'];
  onChange: (updates: Partial<VehicleCustomizationConfig['performance']>) => void;
}

export const PerformancePanel: React.FC<PerformancePanelProps> = ({
  performance,
  onChange
}) => {
  const handleParameterChange = (key: keyof VehicleCustomizationConfig['performance'], value: number) => {
    onChange({ [key]: value });
  };

  const calculatePerformanceRating = () => {
    // Calculate overall performance rating based on parameters
    const maxSpeedRating = (performance.maxSpeed - 50) / (300 - 50);
    const accelerationRating = (performance.acceleration - 0.5) / (5.0 - 0.5);
    const brakeRating = (performance.brakeForce - 1000) / (8000 - 1000);
    const steeringRating = (performance.steeringAngle - 15) / (45 - 15);
    const massRating = 1 - ((performance.mass - 800) / (3000 - 800)); // Lower mass is better

    const overallRating = (maxSpeedRating + accelerationRating + brakeRating + steeringRating + massRating) / 5;
    return Math.round(overallRating * 100);
  };

  const getPerformanceCategory = (rating: number) => {
    if (rating >= 80) return { label: 'High Performance', color: '#4CAF50' };
    if (rating >= 60) return { label: 'Sport', color: '#FF9800' };
    if (rating >= 40) return { label: 'Balanced', color: '#2196F3' };
    return { label: 'Economy', color: '#9E9E9E' };
  };

  const performanceRating = calculatePerformanceRating();
  const category = getPerformanceCategory(performanceRating);

  return (
    <div className="performance-panel">
      <div className="performance-overview">
        <div className="performance-rating">
          <div className="rating-circle" style={{ borderColor: category.color }}>
            <span className="rating-value">{performanceRating}</span>
            <span className="rating-label">Rating</span>
          </div>
          <div className="performance-category" style={{ color: category.color }}>
            {category.label}
          </div>
        </div>

        <div className="performance-stats">
          <div className="stat">
            <span className="stat-label">Power-to-Weight</span>
            <span className="stat-value">
              {(performance.acceleration * 1000 / performance.mass).toFixed(2)} m/s²/kg
            </span>
          </div>
          <div className="stat">
            <span className="stat-label">Brake Distance (100-0)</span>
            <span className="stat-value">
              {Math.round(100 * 100 / (2 * performance.brakeForce / performance.mass))}m
            </span>
          </div>
          <div className="stat">
            <span className="stat-label">Turning Radius</span>
            <span className="stat-value">
              {(2.5 / Math.tan(performance.steeringAngle * Math.PI / 180)).toFixed(1)}m
            </span>
          </div>
        </div>
      </div>

      <div className="performance-parameters">
        {PERFORMANCE_PARAMETERS.map((param) => {
          const currentValue = performance[param.key];
          const percentage = ((currentValue - param.min) / (param.max - param.min)) * 100;

          return (
            <div key={param.key} className="parameter-control">
              <div className="parameter-header">
                <label className="parameter-label">{param.label}</label>
                <span className="parameter-value">
                  {currentValue} {param.unit}
                </span>
              </div>
              
              <div className="parameter-slider-container">
                <input
                  type="range"
                  min={param.min}
                  max={param.max}
                  step={param.step}
                  value={currentValue}
                  onChange={(e) => handleParameterChange(param.key, parseFloat(e.target.value))}
                  className="parameter-slider"
                  style={{
                    background: `linear-gradient(to right, #4CAF50 0%, #4CAF50 ${percentage}%, #ddd ${percentage}%, #ddd 100%)`
                  }}
                />
                <div className="slider-track">
                  <span className="track-min">{param.min}</span>
                  <span className="track-max">{param.max}</span>
                </div>
              </div>

              <div className="parameter-description">
                {param.description}
              </div>

              <div className="parameter-presets">
                <button
                  className="preset-btn"
                  onClick={() => handleParameterChange(param.key, param.min + (param.max - param.min) * 0.2)}
                  title="Economy setting"
                >
                  Eco
                </button>
                <button
                  className="preset-btn"
                  onClick={() => handleParameterChange(param.key, param.min + (param.max - param.min) * 0.5)}
                  title="Balanced setting"
                >
                  Balanced
                </button>
                <button
                  className="preset-btn"
                  onClick={() => handleParameterChange(param.key, param.min + (param.max - param.min) * 0.8)}
                  title="Performance setting"
                >
                  Sport
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="performance-warnings">
        {performance.maxSpeed > 200 && (
          <div className="warning">
            ⚠️ High speed may affect vehicle stability
          </div>
        )}
        {performance.acceleration > 4.0 && (
          <div className="warning">
            ⚠️ High acceleration may cause wheel spin
          </div>
        )}
        {performance.mass < 1000 && (
          <div className="warning">
            ⚠️ Low mass may reduce stability in turns
          </div>
        )}
        {performance.steeringAngle > 40 && (
          <div className="warning">
            ⚠️ Sharp steering may cause instability at speed
          </div>
        )}
      </div>
    </div>
  );
};