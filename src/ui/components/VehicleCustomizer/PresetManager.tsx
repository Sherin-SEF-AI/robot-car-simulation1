import React, { useState } from 'react';
import { VehicleCustomizationConfig, CustomizationPreset } from './types';

interface PresetManagerProps {
  presets: CustomizationPreset[];
  currentConfig: VehicleCustomizationConfig;
  onSave: (name: string) => void;
  onLoad: (presetId: string) => void;
  onReset: () => void;
  hasUnsavedChanges: boolean;
}

export const PresetManager: React.FC<PresetManagerProps> = ({
  presets,
  currentConfig,
  onSave,
  onLoad,
  onReset,
  hasUnsavedChanges
}) => {
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);

  const handleSave = () => {
    if (presetName.trim()) {
      onSave(presetName.trim());
      setPresetName('');
      setShowSaveDialog(false);
    }
  };

  const handleLoad = (presetId: string) => {
    if (hasUnsavedChanges) {
      const confirmed = window.confirm(
        'You have unsaved changes. Loading a preset will discard them. Continue?'
      );
      if (!confirmed) return;
    }
    
    onLoad(presetId);
    setSelectedPresetId(presetId);
  };

  const handleReset = () => {
    if (hasUnsavedChanges) {
      const confirmed = window.confirm(
        'You have unsaved changes. Resetting will discard them. Continue?'
      );
      if (!confirmed) return;
    }
    
    onReset();
    setSelectedPresetId(null);
  };

  const getPresetPreview = (preset: CustomizationPreset) => {
    const { appearance, performance, sensors } = preset.config;
    return {
      color: appearance.color,
      bodyType: appearance.bodyType,
      performanceRating: Math.round(
        ((performance.maxSpeed - 50) / 250 + 
         (performance.acceleration - 0.5) / 4.5 + 
         (performance.brakeForce - 1000) / 7000) / 3 * 100
      ),
      sensorCount: sensors.length
    };
  };

  return (
    <div className="preset-manager">
      <div className="preset-actions">
        <button
          className="action-btn save-btn"
          onClick={() => setShowSaveDialog(true)}
          disabled={!hasUnsavedChanges}
        >
          💾 Save Current Configuration
        </button>
        
        <button
          className="action-btn reset-btn"
          onClick={handleReset}
        >
          🔄 Reset to Defaults
        </button>
      </div>

      {showSaveDialog && (
        <div className="save-dialog">
          <div className="dialog-content">
            <h4>Save Configuration</h4>
            <input
              type="text"
              placeholder="Enter preset name..."
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSave()}
              autoFocus
            />
            <div className="dialog-actions">
              <button onClick={handleSave} disabled={!presetName.trim()}>
                Save
              </button>
              <button onClick={() => setShowSaveDialog(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="preset-list">
        <h3>Saved Presets</h3>
        
        {presets.length === 0 ? (
          <div className="no-presets">
            <p>No saved presets yet.</p>
            <p>Save your current configuration to create your first preset!</p>
          </div>
        ) : (
          <div className="preset-grid">
            {presets.map((preset) => {
              const preview = getPresetPreview(preset);
              const isSelected = selectedPresetId === preset.id;
              
              return (
                <div
                  key={preset.id}
                  className={`preset-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => handleLoad(preset.id)}
                >
                  <div className="preset-thumbnail">
                    {preset.thumbnail ? (
                      <img src={preset.thumbnail} alt={preset.name} />
                    ) : (
                      <div 
                        className="preset-color-preview"
                        style={{ backgroundColor: preview.color }}
                      >
                        <span className="body-type-label">
                          {preview.bodyType.toUpperCase()}
                        </span>
                      </div>
                    )}
                  </div>
                  
                  <div className="preset-info">
                    <h4 className="preset-name">{preset.name}</h4>
                    <p className="preset-description">{preset.description}</p>
                    
                    <div className="preset-stats">
                      <div className="stat">
                        <span className="stat-icon">⚡</span>
                        <span className="stat-value">{preview.performanceRating}%</span>
                      </div>
                      <div className="stat">
                        <span className="stat-icon">📡</span>
                        <span className="stat-value">{preview.sensorCount}</span>
                      </div>
                      <div className="stat">
                        <span className="stat-icon">🎨</span>
                        <div 
                          className="color-indicator"
                          style={{ backgroundColor: preview.color }}
                        />
                      </div>
                    </div>
                  </div>
                  
                  {isSelected && (
                    <div className="selected-indicator">
                      ✓ Current
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="preset-import-export">
        <h4>Import/Export</h4>
        <div className="import-export-actions">
          <button className="action-btn">
            📁 Import Preset
          </button>
          <button 
            className="action-btn"
            disabled={presets.length === 0}
          >
            📤 Export All Presets
          </button>
          <button 
            className="action-btn"
            disabled={!selectedPresetId}
          >
            🔗 Share Preset
          </button>
        </div>
      </div>

      <div className="current-config-info">
        <h4>Current Configuration</h4>
        <div className="config-stats">
          <div className="stat-row">
            <span>Body Type:</span>
            <span>{currentConfig.appearance.bodyType}</span>
          </div>
          <div className="stat-row">
            <span>Color:</span>
            <div className="color-indicator" style={{ backgroundColor: currentConfig.appearance.color }} />
          </div>
          <div className="stat-row">
            <span>Max Speed:</span>
            <span>{currentConfig.performance.maxSpeed} km/h</span>
          </div>
          <div className="stat-row">
            <span>Sensors:</span>
            <span>{currentConfig.sensors.length} total, {currentConfig.sensors.filter(s => s.enabled).length} active</span>
          </div>
        </div>
        
        {hasUnsavedChanges && (
          <div className="unsaved-warning">
            ⚠️ You have unsaved changes
          </div>
        )}
      </div>
    </div>
  );
};