/**
 * Performance settings UI component for user customization
 */

import React, { useState, useEffect } from 'react';
import { PerformanceMonitor, QualitySettings, PerformanceThresholds } from '../../../core/PerformanceMonitor';
import './PerformanceSettings.css';

interface PerformanceSettingsProps {
  performanceMonitor: PerformanceMonitor;
  onSettingsChange?: (settings: QualitySettings) => void;
  onThresholdsChange?: (thresholds: PerformanceThresholds) => void;
}

export const PerformanceSettings: React.FC<PerformanceSettingsProps> = ({
  performanceMonitor,
  onSettingsChange,
  onThresholdsChange
}) => {
  const [qualitySettings, setQualitySettings] = useState<QualitySettings>(
    performanceMonitor.getQualitySettings()
  );
  const [thresholds, setThresholds] = useState<PerformanceThresholds>(
    performanceMonitor.getThresholds()
  );
  const [autoOptimize, setAutoOptimize] = useState(true);
  const [activeTab, setActiveTab] = useState<'quality' | 'thresholds' | 'advanced'>('quality');

  useEffect(() => {
    performanceMonitor.setAutoOptimize(autoOptimize);
  }, [autoOptimize, performanceMonitor]);

  const handleQualityChange = (key: keyof QualitySettings, value: any) => {
    const newSettings = { ...qualitySettings, [key]: value };
    setQualitySettings(newSettings);
    performanceMonitor.setQualitySettings(newSettings);
    onSettingsChange?.(newSettings);
  };

  const handleThresholdChange = (key: keyof PerformanceThresholds, value: number) => {
    const newThresholds = { ...thresholds, [key]: value };
    setThresholds(newThresholds);
    performanceMonitor.setThresholds(newThresholds);
    onThresholdsChange?.(newThresholds);
  };

  const resetToDefaults = () => {
    const defaultSettings: QualitySettings = {
      renderScale: 1.0,
      shadowQuality: 'high',
      textureQuality: 'high',
      particleCount: 1000,
      lodBias: 1.0,
      antiAliasing: true,
      postProcessing: true
    };

    const defaultThresholds: PerformanceThresholds = {
      minFPS: 30,
      maxMemoryUsage: 80,
      maxFrameTime: 33.33,
      maxRenderTime: 16.67
    };

    setQualitySettings(defaultSettings);
    setThresholds(defaultThresholds);
    performanceMonitor.setQualitySettings(defaultSettings);
    performanceMonitor.setThresholds(defaultThresholds);
    onSettingsChange?.(defaultSettings);
    onThresholdsChange?.(defaultThresholds);
  };

  const applyPreset = (preset: 'low' | 'medium' | 'high' | 'ultra') => {
    const presets: { [key: string]: Partial<QualitySettings> } = {
      low: {
        renderScale: 0.7,
        shadowQuality: 'low',
        textureQuality: 'low',
        particleCount: 200,
        lodBias: 1.5,
        antiAliasing: false,
        postProcessing: false
      },
      medium: {
        renderScale: 0.85,
        shadowQuality: 'medium',
        textureQuality: 'medium',
        particleCount: 500,
        lodBias: 1.2,
        antiAliasing: false,
        postProcessing: true
      },
      high: {
        renderScale: 1.0,
        shadowQuality: 'high',
        textureQuality: 'high',
        particleCount: 1000,
        lodBias: 1.0,
        antiAliasing: true,
        postProcessing: true
      },
      ultra: {
        renderScale: 1.0,
        shadowQuality: 'ultra',
        textureQuality: 'ultra',
        particleCount: 2000,
        lodBias: 0.8,
        antiAliasing: true,
        postProcessing: true
      }
    };

    const newSettings = { ...qualitySettings, ...presets[preset] };
    setQualitySettings(newSettings);
    performanceMonitor.setQualitySettings(newSettings);
    onSettingsChange?.(newSettings);
  };

  return (
    <div className="performance-settings">
      <div className="performance-settings__header">
        <h3>Performance Settings</h3>
        <div className="performance-settings__auto-optimize">
          <label>
            <input
              type="checkbox"
              checked={autoOptimize}
              onChange={(e) => setAutoOptimize(e.target.checked)}
            />
            Auto-optimize performance
          </label>
        </div>
      </div>

      <div className="performance-settings__tabs">
        <button
          className={`tab ${activeTab === 'quality' ? 'active' : ''}`}
          onClick={() => setActiveTab('quality')}
        >
          Quality Settings
        </button>
        <button
          className={`tab ${activeTab === 'thresholds' ? 'active' : ''}`}
          onClick={() => setActiveTab('thresholds')}
        >
          Performance Thresholds
        </button>
        <button
          className={`tab ${activeTab === 'advanced' ? 'active' : ''}`}
          onClick={() => setActiveTab('advanced')}
        >
          Advanced
        </button>
      </div>

      <div className="performance-settings__content">
        {activeTab === 'quality' && (
          <div className="quality-settings">
            <div className="preset-buttons">
              <button onClick={() => applyPreset('low')}>Low</button>
              <button onClick={() => applyPreset('medium')}>Medium</button>
              <button onClick={() => applyPreset('high')}>High</button>
              <button onClick={() => applyPreset('ultra')}>Ultra</button>
            </div>

            <div className="setting-group">
              <label>
                Render Scale: {(qualitySettings.renderScale * 100).toFixed(0)}%
                <input
                  type="range"
                  min="0.5"
                  max="1.0"
                  step="0.05"
                  value={qualitySettings.renderScale}
                  onChange={(e) => handleQualityChange('renderScale', parseFloat(e.target.value))}
                />
              </label>
            </div>

            <div className="setting-group">
              <label>
                Shadow Quality:
                <select
                  value={qualitySettings.shadowQuality}
                  onChange={(e) => handleQualityChange('shadowQuality', e.target.value)}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="ultra">Ultra</option>
                </select>
              </label>
            </div>

            <div className="setting-group">
              <label>
                Texture Quality:
                <select
                  value={qualitySettings.textureQuality}
                  onChange={(e) => handleQualityChange('textureQuality', e.target.value)}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="ultra">Ultra</option>
                </select>
              </label>
            </div>

            <div className="setting-group">
              <label>
                Particle Count: {qualitySettings.particleCount}
                <input
                  type="range"
                  min="100"
                  max="2000"
                  step="100"
                  value={qualitySettings.particleCount}
                  onChange={(e) => handleQualityChange('particleCount', parseInt(e.target.value))}
                />
              </label>
            </div>

            <div className="setting-group">
              <label>
                LOD Bias: {qualitySettings.lodBias.toFixed(1)}
                <input
                  type="range"
                  min="0.5"
                  max="2.0"
                  step="0.1"
                  value={qualitySettings.lodBias}
                  onChange={(e) => handleQualityChange('lodBias', parseFloat(e.target.value))}
                />
              </label>
            </div>

            <div className="setting-group">
              <label>
                <input
                  type="checkbox"
                  checked={qualitySettings.antiAliasing}
                  onChange={(e) => handleQualityChange('antiAliasing', e.target.checked)}
                />
                Anti-aliasing
              </label>
            </div>

            <div className="setting-group">
              <label>
                <input
                  type="checkbox"
                  checked={qualitySettings.postProcessing}
                  onChange={(e) => handleQualityChange('postProcessing', e.target.checked)}
                />
                Post-processing Effects
              </label>
            </div>
          </div>
        )}

        {activeTab === 'thresholds' && (
          <div className="threshold-settings">
            <div className="setting-group">
              <label>
                Minimum FPS: {thresholds.minFPS}
                <input
                  type="range"
                  min="15"
                  max="60"
                  step="5"
                  value={thresholds.minFPS}
                  onChange={(e) => handleThresholdChange('minFPS', parseInt(e.target.value))}
                />
              </label>
              <small>Auto-optimization triggers when FPS drops below this value</small>
            </div>

            <div className="setting-group">
              <label>
                Max Memory Usage: {thresholds.maxMemoryUsage}%
                <input
                  type="range"
                  min="50"
                  max="95"
                  step="5"
                  value={thresholds.maxMemoryUsage}
                  onChange={(e) => handleThresholdChange('maxMemoryUsage', parseInt(e.target.value))}
                />
              </label>
              <small>Auto-optimization triggers when memory usage exceeds this percentage</small>
            </div>

            <div className="setting-group">
              <label>
                Max Frame Time: {thresholds.maxFrameTime.toFixed(1)}ms
                <input
                  type="range"
                  min="16.67"
                  max="66.67"
                  step="1"
                  value={thresholds.maxFrameTime}
                  onChange={(e) => handleThresholdChange('maxFrameTime', parseFloat(e.target.value))}
                />
              </label>
              <small>Auto-optimization triggers when frame time exceeds this value</small>
            </div>

            <div className="setting-group">
              <label>
                Max Render Time: {thresholds.maxRenderTime.toFixed(1)}ms
                <input
                  type="range"
                  min="8"
                  max="33"
                  step="1"
                  value={thresholds.maxRenderTime}
                  onChange={(e) => handleThresholdChange('maxRenderTime', parseFloat(e.target.value))}
                />
              </label>
              <small>Auto-optimization triggers when render time exceeds this value</small>
            </div>
          </div>
        )}

        {activeTab === 'advanced' && (
          <div className="advanced-settings">
            <div className="setting-group">
              <h4>Performance Monitoring</h4>
              <p>Monitor system performance and automatically adjust quality settings based on performance metrics.</p>
              
              <div className="info-grid">
                <div className="info-item">
                  <span className="label">Current Grade:</span>
                  <span className={`value grade-${performanceMonitor.getPerformanceGrade()}`}>
                    {performanceMonitor.getPerformanceGrade().toUpperCase()}
                  </span>
                </div>
              </div>
            </div>

            <div className="setting-group">
              <h4>Recommendations</h4>
              <ul className="recommendations">
                {performanceMonitor.getRecommendations().map((recommendation, index) => (
                  <li key={index}>{recommendation}</li>
                ))}
              </ul>
            </div>

            <div className="setting-group">
              <h4>Actions</h4>
              <div className="action-buttons">
                <button onClick={resetToDefaults}>Reset to Defaults</button>
                <button onClick={() => performanceMonitor.reset()}>Reset Performance History</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};