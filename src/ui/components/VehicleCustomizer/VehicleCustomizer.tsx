import React, { useState, useEffect, useCallback } from 'react';
import { Vector3, Quaternion } from 'three';
import { VehicleCustomizerProps, VehicleCustomizationConfig } from './types';
import { ColorPicker } from './ColorPicker';
import { PerformancePanel } from './PerformancePanel';
import { SensorConfigPanel } from './SensorConfigPanel';
import { PreviewPanel } from './PreviewPanel';
import { PresetManager } from './PresetManager';
import { BODY_TYPES } from './constants';
import './VehicleCustomizer.css';

export const VehicleCustomizer: React.FC<VehicleCustomizerProps> = ({
  initialConfig,
  onConfigChange,
  onPreview,
  onSave,
  onLoad,
  presets = [],
  className = ''
}) => {
  const [activeTab, setActiveTab] = useState<'appearance' | 'performance' | 'sensors' | 'presets'>('appearance');
  const [config, setConfig] = useState<VehicleCustomizationConfig>(() => {
    if (initialConfig) {
      return {
        appearance: {
          color: '#FF0000',
          scale: new Vector3(1, 1, 1),
          bodyType: 'sedan'
        },
        performance: {
          maxSpeed: initialConfig.physics.maxSpeed || 120,
          acceleration: initialConfig.physics.acceleration || 2.5,
          brakeForce: initialConfig.physics.brakeForce || 4000,
          steeringAngle: initialConfig.physics.steeringAngle || 30,
          mass: initialConfig.physics.mass || 1200
        },
        sensors: initialConfig.sensors?.sensors || []
      };
    }
    
    return {
      appearance: {
        color: '#FF0000',
        scale: new Vector3(1, 1, 1),
        bodyType: 'sedan'
      },
      performance: {
        maxSpeed: 120,
        acceleration: 2.5,
        brakeForce: 4000,
        steeringAngle: 30,
        mass: 1200
      },
      sensors: []
    };
  });

  const [previewMode, setPreviewMode] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Update parent component when config changes
  useEffect(() => {
    onConfigChange(config);
    setHasUnsavedChanges(true);
  }, [config, onConfigChange]);

  // Handle appearance changes
  const handleAppearanceChange = useCallback((updates: Partial<VehicleCustomizationConfig['appearance']>) => {
    setConfig(prev => ({
      ...prev,
      appearance: { ...prev.appearance, ...updates }
    }));
  }, []);

  // Handle performance changes
  const handlePerformanceChange = useCallback((updates: Partial<VehicleCustomizationConfig['performance']>) => {
    setConfig(prev => ({
      ...prev,
      performance: { ...prev.performance, ...updates }
    }));
  }, []);

  // Handle sensor changes
  const handleSensorChange = useCallback((sensors: VehicleCustomizationConfig['sensors']) => {
    setConfig(prev => ({
      ...prev,
      sensors
    }));
  }, []);

  // Handle preview toggle
  const handlePreviewToggle = useCallback(() => {
    setPreviewMode(prev => {
      const newPreviewMode = !prev;
      if (newPreviewMode) {
        onPreview(config);
      }
      return newPreviewMode;
    });
  }, [config, onPreview]);

  // Handle save
  const handleSave = useCallback((name: string) => {
    onSave(config, name);
    setHasUnsavedChanges(false);
  }, [config, onSave]);

  // Handle preset load
  const handlePresetLoad = useCallback((presetId: string) => {
    const preset = presets.find(p => p.id === presetId);
    if (preset) {
      setConfig(preset.config);
      onLoad(presetId);
      setHasUnsavedChanges(false);
    }
  }, [presets, onLoad]);

  // Handle reset to defaults
  const handleReset = useCallback(() => {
    setConfig({
      appearance: {
        color: '#FF0000',
        scale: new Vector3(1, 1, 1),
        bodyType: 'sedan'
      },
      performance: {
        maxSpeed: 120,
        acceleration: 2.5,
        brakeForce: 4000,
        steeringAngle: 30,
        mass: 1200
      },
      sensors: []
    });
    setHasUnsavedChanges(false);
  }, []);

  return (
    <div className={`vehicle-customizer ${className}`}>
      <div className="customizer-header">
        <h2>Vehicle Customizer</h2>
        <div className="header-actions">
          <button
            className={`preview-btn ${previewMode ? 'active' : ''}`}
            onClick={handlePreviewToggle}
            title="Toggle real-time preview"
          >
            {previewMode ? '👁️ Preview On' : '👁️ Preview Off'}
          </button>
          {hasUnsavedChanges && (
            <span className="unsaved-indicator">● Unsaved changes</span>
          )}
        </div>
      </div>

      <div className="customizer-tabs">
        <button
          className={`tab ${activeTab === 'appearance' ? 'active' : ''}`}
          onClick={() => setActiveTab('appearance')}
        >
          🎨 Appearance
        </button>
        <button
          className={`tab ${activeTab === 'performance' ? 'active' : ''}`}
          onClick={() => setActiveTab('performance')}
        >
          ⚡ Performance
        </button>
        <button
          className={`tab ${activeTab === 'sensors' ? 'active' : ''}`}
          onClick={() => setActiveTab('sensors')}
        >
          📡 Sensors
        </button>
        <button
          className={`tab ${activeTab === 'presets' ? 'active' : ''}`}
          onClick={() => setActiveTab('presets')}
        >
          💾 Presets
        </button>
      </div>

      <div className="customizer-content">
        {activeTab === 'appearance' && (
          <div className="appearance-panel">
            <div className="section">
              <h3>Body Type</h3>
              <div className="body-type-selector">
                {BODY_TYPES.map(bodyType => (
                  <div
                    key={bodyType.value}
                    className={`body-type-option ${config.appearance.bodyType === bodyType.value ? 'selected' : ''}`}
                    onClick={() => handleAppearanceChange({ bodyType: bodyType.value })}
                  >
                    <div className="body-type-label">{bodyType.label}</div>
                    <div className="body-type-description">{bodyType.description}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="section">
              <h3>Color</h3>
              <ColorPicker
                selectedColor={config.appearance.color}
                onColorChange={(color) => handleAppearanceChange({ color })}
              />
            </div>

            <div className="section">
              <h3>Scale</h3>
              <div className="scale-controls">
                <div className="scale-input">
                  <label>Length</label>
                  <input
                    type="range"
                    min="0.8"
                    max="1.5"
                    step="0.1"
                    value={config.appearance.scale.z}
                    onChange={(e) => {
                      const newScale = config.appearance.scale.clone();
                      newScale.z = parseFloat(e.target.value);
                      handleAppearanceChange({ scale: newScale });
                    }}
                  />
                  <span>{config.appearance.scale.z.toFixed(1)}</span>
                </div>
                <div className="scale-input">
                  <label>Width</label>
                  <input
                    type="range"
                    min="0.8"
                    max="1.3"
                    step="0.1"
                    value={config.appearance.scale.x}
                    onChange={(e) => {
                      const newScale = config.appearance.scale.clone();
                      newScale.x = parseFloat(e.target.value);
                      handleAppearanceChange({ scale: newScale });
                    }}
                  />
                  <span>{config.appearance.scale.x.toFixed(1)}</span>
                </div>
                <div className="scale-input">
                  <label>Height</label>
                  <input
                    type="range"
                    min="0.7"
                    max="1.4"
                    step="0.1"
                    value={config.appearance.scale.y}
                    onChange={(e) => {
                      const newScale = config.appearance.scale.clone();
                      newScale.y = parseFloat(e.target.value);
                      handleAppearanceChange({ scale: newScale });
                    }}
                  />
                  <span>{config.appearance.scale.y.toFixed(1)}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'performance' && (
          <PerformancePanel
            performance={config.performance}
            onChange={handlePerformanceChange}
          />
        )}

        {activeTab === 'sensors' && (
          <SensorConfigPanel
            sensors={config.sensors}
            onChange={handleSensorChange}
          />
        )}

        {activeTab === 'presets' && (
          <PresetManager
            presets={presets}
            currentConfig={config}
            onSave={handleSave}
            onLoad={handlePresetLoad}
            onReset={handleReset}
            hasUnsavedChanges={hasUnsavedChanges}
          />
        )}
      </div>

      {previewMode && (
        <PreviewPanel
          config={config}
          onClose={() => setPreviewMode(false)}
        />
      )}
    </div>
  );
};