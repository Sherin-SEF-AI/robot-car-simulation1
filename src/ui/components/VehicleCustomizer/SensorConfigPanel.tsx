import React, { useState, useCallback } from 'react';
import { Vector3, Quaternion } from 'three';
import { SensorConfig } from '../../../vehicles/sensors/types';
import { VehicleCustomizationConfig } from './types';
import { SENSOR_TEMPLATES, DEFAULT_SENSOR_POSITIONS } from './constants';

interface SensorConfigPanelProps {
  sensors: VehicleCustomizationConfig['sensors'];
  onChange: (sensors: VehicleCustomizationConfig['sensors']) => void;
}

interface DraggedSensor {
  template: typeof SENSOR_TEMPLATES[0];
  dragOffset: { x: number; y: number };
}

export const SensorConfigPanel: React.FC<SensorConfigPanelProps> = ({
  sensors,
  onChange
}) => {
  const [selectedSensorId, setSelectedSensorId] = useState<string | null>(null);
  const [draggedSensor, setDraggedSensor] = useState<DraggedSensor | null>(null);
  const [dragPosition, setDragPosition] = useState({ x: 0, y: 0 });

  // Handle sensor template drag start
  const handleDragStart = useCallback((e: React.DragEvent, template: typeof SENSOR_TEMPLATES[0]) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const dragOffset = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
    
    setDraggedSensor({ template, dragOffset });
    e.dataTransfer.effectAllowed = 'copy';
  }, []);

  // Handle drag over vehicle diagram
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    
    if (draggedSensor) {
      const rect = e.currentTarget.getBoundingClientRect();
      setDragPosition({
        x: e.clientX - rect.left - draggedSensor.dragOffset.x,
        y: e.clientY - rect.top - draggedSensor.dragOffset.y
      });
    }
  }, [draggedSensor]);

  // Handle drop on vehicle diagram
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    
    if (!draggedSensor) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const dropX = e.clientX - rect.left;
    const dropY = e.clientY - rect.top;
    
    // Convert drop position to 3D coordinates relative to vehicle
    const vehicleWidth = rect.width;
    const vehicleHeight = rect.height;
    
    // Map 2D drop position to 3D vehicle coordinates
    const x = ((dropX / vehicleWidth) - 0.5) * 4; // Vehicle width ~4 units
    const z = ((dropY / vehicleHeight) - 0.5) * 6; // Vehicle length ~6 units
    const y = 0.5; // Default height
    
    // Create new sensor configuration
    const newSensor: SensorConfig = {
      id: `${draggedSensor.template.type}_${Date.now()}`,
      type: draggedSensor.template.type,
      enabled: true,
      updateRate: 20,
      position: new Vector3(x, y, z),
      rotation: new Quaternion(0, 0, 0, 1),
      ...draggedSensor.template.defaultConfig
    };

    onChange([...sensors, newSensor]);
    setDraggedSensor(null);
  }, [draggedSensor, sensors, onChange]);

  // Handle sensor selection
  const handleSensorSelect = useCallback((sensorId: string) => {
    setSelectedSensorId(sensorId);
  }, []);

  // Handle sensor deletion
  const handleSensorDelete = useCallback((sensorId: string) => {
    onChange(sensors.filter(s => s.id !== sensorId));
    if (selectedSensorId === sensorId) {
      setSelectedSensorId(null);
    }
  }, [sensors, selectedSensorId, onChange]);

  // Handle sensor property update
  const handleSensorUpdate = useCallback((sensorId: string, updates: Partial<SensorConfig>) => {
    onChange(sensors.map(sensor => 
      sensor.id === sensorId ? { ...sensor, ...updates } : sensor
    ));
  }, [sensors, onChange]);

  // Handle quick placement
  const handleQuickPlace = useCallback((template: typeof SENSOR_TEMPLATES[0], position: string) => {
    const positions = DEFAULT_SENSOR_POSITIONS[template.type as keyof typeof DEFAULT_SENSOR_POSITIONS];
    const pos = positions?.[position as keyof typeof positions];
    
    if (pos) {
      const newSensor: SensorConfig = {
        id: `${template.type}_${position}_${Date.now()}`,
        type: template.type,
        enabled: true,
        updateRate: 20,
        position: new Vector3(pos.x, pos.y, pos.z),
        rotation: new Quaternion(0, 0, 0, 1),
        ...template.defaultConfig
      };

      onChange([...sensors, newSensor]);
    }
  }, [sensors, onChange]);

  const selectedSensor = selectedSensorId ? sensors.find(s => s.id === selectedSensorId) : null;

  return (
    <div className="sensor-config-panel">
      <div className="sensor-templates">
        <h3>Available Sensors</h3>
        <div className="template-list">
          {SENSOR_TEMPLATES.map((template) => (
            <div
              key={template.type}
              className="sensor-template"
              draggable
              onDragStart={(e) => handleDragStart(e, template)}
            >
              <div className="template-icon">{template.icon}</div>
              <div className="template-info">
                <div className="template-name">{template.name}</div>
                <div className="template-description">{template.description}</div>
              </div>
              <div className="quick-place-buttons">
                {Object.keys(DEFAULT_SENSOR_POSITIONS[template.type as keyof typeof DEFAULT_SENSOR_POSITIONS] || {}).map(position => (
                  <button
                    key={position}
                    className="quick-place-btn"
                    onClick={() => handleQuickPlace(template, position)}
                    title={`Place on ${position}`}
                  >
                    {position}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="vehicle-diagram-container">
        <h3>Vehicle Layout</h3>
        <div
          className="vehicle-diagram"
          onDragOver={handleDragOver}
          onDrop={handleDrop}
        >
          {/* Vehicle outline */}
          <div className="vehicle-outline">
            <div className="vehicle-front"></div>
            <div className="vehicle-body"></div>
            <div className="vehicle-rear"></div>
          </div>

          {/* Placed sensors */}
          {sensors.map((sensor) => {
            // Convert 3D position to 2D diagram position
            const x = ((sensor.position.x / 4) + 0.5) * 100; // Convert to percentage
            const y = ((sensor.position.z / 6) + 0.5) * 100; // Convert to percentage
            
            return (
              <div
                key={sensor.id}
                className={`placed-sensor ${selectedSensorId === sensor.id ? 'selected' : ''} ${!sensor.enabled ? 'disabled' : ''}`}
                style={{
                  left: `${x}%`,
                  top: `${y}%`
                }}
                onClick={() => handleSensorSelect(sensor.id)}
                title={`${sensor.type} sensor`}
              >
                <div className="sensor-icon">
                  {SENSOR_TEMPLATES.find(t => t.type === sensor.type)?.icon || '📡'}
                </div>
                <button
                  className="sensor-delete"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSensorDelete(sensor.id);
                  }}
                >
                  ×
                </button>
              </div>
            );
          })}

          {/* Drag preview */}
          {draggedSensor && (
            <div
              className="drag-preview"
              style={{
                left: dragPosition.x,
                top: dragPosition.y
              }}
            >
              {draggedSensor.template.icon}
            </div>
          )}

          <div className="diagram-instructions">
            Drag sensors from the left panel onto the vehicle diagram
          </div>
        </div>
      </div>

      <div className="sensor-properties">
        <h3>Sensor Properties</h3>
        {selectedSensor ? (
          <div className="property-editor">
            <div className="property-header">
              <span className="sensor-type">
                {SENSOR_TEMPLATES.find(t => t.type === selectedSensor.type)?.icon} {selectedSensor.type}
              </span>
              <label className="enabled-toggle">
                <input
                  type="checkbox"
                  checked={selectedSensor.enabled}
                  onChange={(e) => handleSensorUpdate(selectedSensor.id, { enabled: e.target.checked })}
                />
                Enabled
              </label>
            </div>

            <div className="property-group">
              <label>Update Rate (Hz)</label>
              <input
                type="number"
                min="1"
                max="100"
                value={selectedSensor.updateRate}
                onChange={(e) => handleSensorUpdate(selectedSensor.id, { updateRate: parseInt(e.target.value) })}
              />
            </div>

            <div className="property-group">
              <label>Position</label>
              <div className="position-inputs">
                <input
                  type="number"
                  step="0.1"
                  value={selectedSensor.position.x.toFixed(1)}
                  onChange={(e) => {
                    const newPos = selectedSensor.position.clone();
                    newPos.x = parseFloat(e.target.value);
                    handleSensorUpdate(selectedSensor.id, { position: newPos });
                  }}
                  placeholder="X"
                />
                <input
                  type="number"
                  step="0.1"
                  value={selectedSensor.position.y.toFixed(1)}
                  onChange={(e) => {
                    const newPos = selectedSensor.position.clone();
                    newPos.y = parseFloat(e.target.value);
                    handleSensorUpdate(selectedSensor.id, { position: newPos });
                  }}
                  placeholder="Y"
                />
                <input
                  type="number"
                  step="0.1"
                  value={selectedSensor.position.z.toFixed(1)}
                  onChange={(e) => {
                    const newPos = selectedSensor.position.clone();
                    newPos.z = parseFloat(e.target.value);
                    handleSensorUpdate(selectedSensor.id, { position: newPos });
                  }}
                  placeholder="Z"
                />
              </div>
            </div>

            {/* Type-specific properties */}
            {selectedSensor.type === 'ultrasonic' && (
              <>
                <div className="property-group">
                  <label>Max Range (m)</label>
                  <input
                    type="number"
                    min="0.1"
                    max="20"
                    step="0.1"
                    value={(selectedSensor as any).maxRange || 5}
                    onChange={(e) => handleSensorUpdate(selectedSensor.id, { maxRange: parseFloat(e.target.value) })}
                  />
                </div>
                <div className="property-group">
                  <label>Beam Angle (degrees)</label>
                  <input
                    type="number"
                    min="5"
                    max="60"
                    step="1"
                    value={Math.round(((selectedSensor as any).beamAngle || 0.26) * 180 / Math.PI)}
                    onChange={(e) => handleSensorUpdate(selectedSensor.id, { beamAngle: parseFloat(e.target.value) * Math.PI / 180 })}
                  />
                </div>
              </>
            )}

            {selectedSensor.type === 'camera' && (
              <>
                <div className="property-group">
                  <label>Field of View (degrees)</label>
                  <input
                    type="number"
                    min="30"
                    max="120"
                    step="5"
                    value={Math.round(((selectedSensor as any).fieldOfView || 1.047) * 180 / Math.PI)}
                    onChange={(e) => handleSensorUpdate(selectedSensor.id, { fieldOfView: parseFloat(e.target.value) * Math.PI / 180 })}
                  />
                </div>
                <div className="property-group">
                  <label>Max Range (m)</label>
                  <input
                    type="number"
                    min="10"
                    max="200"
                    step="10"
                    value={(selectedSensor as any).maxRange || 100}
                    onChange={(e) => handleSensorUpdate(selectedSensor.id, { maxRange: parseFloat(e.target.value) })}
                  />
                </div>
              </>
            )}

            {selectedSensor.type === 'gps' && (
              <>
                <div className="property-group">
                  <label>Accuracy (m)</label>
                  <input
                    type="number"
                    min="0.1"
                    max="10"
                    step="0.1"
                    value={(selectedSensor as any).accuracy || 2.0}
                    onChange={(e) => handleSensorUpdate(selectedSensor.id, { accuracy: parseFloat(e.target.value) })}
                  />
                </div>
                <div className="property-group">
                  <label className="enabled-toggle">
                    <input
                      type="checkbox"
                      checked={(selectedSensor as any).enableNoise || false}
                      onChange={(e) => handleSensorUpdate(selectedSensor.id, { enableNoise: e.target.checked })}
                    />
                    Enable Noise
                  </label>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="no-selection">
            Select a sensor to edit its properties
          </div>
        )}
      </div>

      <div className="sensor-summary">
        <h4>Sensor Summary</h4>
        <div className="summary-stats">
          <div className="stat">
            <span className="stat-label">Total Sensors:</span>
            <span className="stat-value">{sensors.length}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Active:</span>
            <span className="stat-value">{sensors.filter(s => s.enabled).length}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Update Rate:</span>
            <span className="stat-value">{sensors.reduce((sum, s) => sum + (s.enabled ? s.updateRate : 0), 0)} Hz</span>
          </div>
        </div>
      </div>
    </div>
  );
};