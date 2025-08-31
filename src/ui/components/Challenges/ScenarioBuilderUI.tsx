import React, { useState, useEffect, useRef } from 'react';
import { ScenarioBuilder } from '../../../challenges/ScenarioBuilder';
import { ScenarioElement, ChallengeType, ChallengeDifficulty } from '../../../challenges/types';
import { Vector3 } from 'three';
import './ScenarioBuilderUI.css';

interface ScenarioBuilderUIProps {
  scenarioBuilder: ScenarioBuilder;
  onSave: (scenario: any) => void;
  onCancel: () => void;
}

export const ScenarioBuilderUI: React.FC<ScenarioBuilderUIProps> = ({
  scenarioBuilder,
  onSave,
  onCancel
}) => {
  const [scenarioName, setScenarioName] = useState('');
  const [scenarioDescription, setScenarioDescription] = useState('');
  const [selectedEnvironment, setSelectedEnvironment] = useState('default');
  const [elements, setElements] = useState<ScenarioElement[]>([]);
  const [selectedElement, setSelectedElement] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'elements' | 'properties' | 'preview'>('elements');
  const [challengeType, setChallengeType] = useState<ChallengeType>(ChallengeType.OBSTACLE_COURSE);
  const [challengeDifficulty, setChallengeDifficulty] = useState<ChallengeDifficulty>(ChallengeDifficulty.MEDIUM);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const environments = [
    { id: 'default', name: 'Default Environment' },
    { id: 'city', name: 'City Streets' },
    { id: 'parking_lot', name: 'Parking Lot' },
    { id: 'racing_track', name: 'Racing Track' },
    { id: 'obstacle_course', name: 'Obstacle Course' },
    { id: 'off_road', name: 'Off-Road Terrain' }
  ];

  const elementTypes = [
    { type: 'obstacle', name: 'Obstacle', icon: '🚧' },
    { type: 'checkpoint', name: 'Checkpoint', icon: '🏁' },
    { type: 'parking_spot', name: 'Parking Spot', icon: '🅿️' },
    { type: 'traffic_light', name: 'Traffic Light', icon: '🚦' },
    { type: 'npc_vehicle', name: 'NPC Vehicle', icon: '🚗' }
  ];

  useEffect(() => {
    const updateElements = () => {
      setElements(scenarioBuilder.getElements());
    };

    scenarioBuilder.on('elementAdded', updateElements);
    scenarioBuilder.on('elementUpdated', updateElements);
    scenarioBuilder.on('elementRemoved', updateElements);
    scenarioBuilder.on('scenarioCleared', updateElements);

    return () => {
      scenarioBuilder.off('elementAdded', updateElements);
      scenarioBuilder.off('elementUpdated', updateElements);
      scenarioBuilder.off('elementRemoved', updateElements);
      scenarioBuilder.off('scenarioCleared', updateElements);
    };
  }, [scenarioBuilder]);

  useEffect(() => {
    // Initialize canvas for 2D preview
    if (canvasRef.current) {
      drawPreview();
    }
  }, [elements, selectedElement]);

  const drawPreview = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Set up coordinate system (center origin)
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(1, -1); // Flip Y axis to match 3D coordinates

    // Draw grid
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1;
    const gridSize = 20;
    const gridCount = 20;
    
    for (let i = -gridCount; i <= gridCount; i++) {
      ctx.beginPath();
      ctx.moveTo(i * gridSize, -gridCount * gridSize);
      ctx.lineTo(i * gridSize, gridCount * gridSize);
      ctx.stroke();
      
      ctx.beginPath();
      ctx.moveTo(-gridCount * gridSize, i * gridSize);
      ctx.lineTo(gridCount * gridSize, i * gridSize);
      ctx.stroke();
    }

    // Draw elements
    elements.forEach(element => {
      const x = element.position.x * 5; // Scale for visibility
      const z = element.position.z * 5;
      const isSelected = element.id === selectedElement;

      ctx.save();
      ctx.translate(x, z);

      // Draw element based on type
      switch (element.type) {
        case 'obstacle':
          ctx.fillStyle = isSelected ? '#ff6b6b' : '#e74c3c';
          ctx.fillRect(-10, -10, 20, 20);
          break;
        case 'checkpoint':
          ctx.strokeStyle = isSelected ? '#4ecdc4' : '#1abc9c';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, 15, 0, Math.PI * 2);
          ctx.stroke();
          break;
        case 'parking_spot':
          ctx.strokeStyle = isSelected ? '#f39c12' : '#e67e22';
          ctx.lineWidth = 2;
          ctx.strokeRect(-15, -25, 30, 50);
          break;
        case 'traffic_light':
          ctx.fillStyle = isSelected ? '#9b59b6' : '#8e44ad';
          ctx.fillRect(-5, -15, 10, 30);
          break;
        case 'npc_vehicle':
          ctx.fillStyle = isSelected ? '#3498db' : '#2980b9';
          ctx.fillRect(-12, -6, 24, 12);
          break;
      }

      ctx.restore();
    });

    // Draw spawn points
    const spawnPoints = scenarioBuilder.getScenario().spawnPoints;
    spawnPoints.forEach((spawn, index) => {
      const x = spawn.x * 5;
      const z = spawn.z * 5;
      
      ctx.fillStyle = '#2ecc71';
      ctx.beginPath();
      ctx.arc(x, z, 8, 0, Math.PI * 2);
      ctx.fill();
      
      // Draw spawn number
      ctx.fillStyle = 'white';
      ctx.font = '12px Arial';
      ctx.textAlign = 'center';
      ctx.scale(1, -1); // Flip text back
      ctx.fillText((index + 1).toString(), x, -z + 4);
      ctx.scale(1, -1);
    });

    ctx.restore();
  };

  const handleAddElement = (type: ScenarioElement['type']) => {
    const position = new Vector3(
      (Math.random() - 0.5) * 40,
      0,
      (Math.random() - 0.5) * 40
    );
    
    const elementId = scenarioBuilder.addElement(type, position);
    setSelectedElement(elementId);
    setActiveTab('properties');
  };

  const handleElementSelect = (elementId: string) => {
    setSelectedElement(elementId);
    setActiveTab('properties');
  };

  const handleElementUpdate = (property: string, value: any) => {
    if (!selectedElement) return;

    const element = scenarioBuilder.getElementById(selectedElement);
    if (!element) return;

    const updates: any = {};
    
    if (property.startsWith('position.')) {
      const axis = property.split('.')[1];
      const newPosition = element.position.clone();
      (newPosition as any)[axis] = parseFloat(value) || 0;
      updates.position = newPosition;
    } else if (property.startsWith('rotation.')) {
      const axis = property.split('.')[1];
      const newRotation = element.rotation.clone();
      (newRotation as any)[axis] = parseFloat(value) || 0;
      updates.rotation = newRotation;
    } else if (property.startsWith('scale.')) {
      const axis = property.split('.')[1];
      const newScale = element.scale.clone();
      (newScale as any)[axis] = parseFloat(value) || 1;
      updates.scale = newScale;
    } else if (property.startsWith('properties.')) {
      const propName = property.split('.')[1];
      updates.properties = { [propName]: value };
    }

    scenarioBuilder.updateElement(selectedElement, updates);
  };

  const handleSave = () => {
    scenarioBuilder.setName(scenarioName);
    scenarioBuilder.setDescription(scenarioDescription);
    scenarioBuilder.setEnvironment(selectedEnvironment);

    const validation = scenarioBuilder.validate();
    if (!validation.valid) {
      alert('Scenario validation failed:\n' + validation.errors.join('\n'));
      return;
    }

    const challenge = scenarioBuilder.createChallengeFromScenario(
      challengeType,
      challengeDifficulty,
      300 // 5 minute default time limit
    );

    onSave({
      scenario: scenarioBuilder.getScenario(),
      challenge
    });
  };

  const selectedElementData = selectedElement ? scenarioBuilder.getElementById(selectedElement) : null;

  return (
    <div className="scenario-builder">
      <div className="scenario-builder__header">
        <h2>Scenario Builder</h2>
        <div className="header-controls">
          <button onClick={onCancel} className="btn btn-secondary">
            Cancel
          </button>
          <button onClick={handleSave} className="btn btn-primary">
            Save Scenario
          </button>
        </div>
      </div>

      <div className="scenario-builder__content">
        <div className="scenario-builder__sidebar">
          <div className="sidebar-section">
            <h3>Scenario Settings</h3>
            <div className="form-group">
              <label>Name:</label>
              <input
                type="text"
                value={scenarioName}
                onChange={(e) => setScenarioName(e.target.value)}
                placeholder="Enter scenario name"
              />
            </div>
            <div className="form-group">
              <label>Description:</label>
              <textarea
                value={scenarioDescription}
                onChange={(e) => setScenarioDescription(e.target.value)}
                placeholder="Enter scenario description"
                rows={3}
              />
            </div>
            <div className="form-group">
              <label>Environment:</label>
              <select
                value={selectedEnvironment}
                onChange={(e) => setSelectedEnvironment(e.target.value)}
              >
                {environments.map(env => (
                  <option key={env.id} value={env.id}>
                    {env.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="sidebar-section">
            <h3>Challenge Settings</h3>
            <div className="form-group">
              <label>Type:</label>
              <select
                value={challengeType}
                onChange={(e) => setChallengeType(e.target.value as ChallengeType)}
              >
                <option value={ChallengeType.PARKING}>Parking</option>
                <option value={ChallengeType.TIME_TRIAL}>Time Trial</option>
                <option value={ChallengeType.OBSTACLE_COURSE}>Obstacle Course</option>
              </select>
            </div>
            <div className="form-group">
              <label>Difficulty:</label>
              <select
                value={challengeDifficulty}
                onChange={(e) => setChallengeDifficulty(e.target.value as ChallengeDifficulty)}
              >
                <option value={ChallengeDifficulty.EASY}>Easy</option>
                <option value={ChallengeDifficulty.MEDIUM}>Medium</option>
                <option value={ChallengeDifficulty.HARD}>Hard</option>
                <option value={ChallengeDifficulty.EXPERT}>Expert</option>
              </select>
            </div>
          </div>
        </div>

        <div className="scenario-builder__main">
          <div className="tab-bar">
            <button
              className={`tab ${activeTab === 'elements' ? 'active' : ''}`}
              onClick={() => setActiveTab('elements')}
            >
              Elements
            </button>
            <button
              className={`tab ${activeTab === 'properties' ? 'active' : ''}`}
              onClick={() => setActiveTab('properties')}
            >
              Properties
            </button>
            <button
              className={`tab ${activeTab === 'preview' ? 'active' : ''}`}
              onClick={() => setActiveTab('preview')}
            >
              Preview
            </button>
          </div>

          <div className="tab-content">
            {activeTab === 'elements' && (
              <div className="elements-tab">
                <div className="element-palette">
                  <h4>Add Elements</h4>
                  <div className="element-buttons">
                    {elementTypes.map(type => (
                      <button
                        key={type.type}
                        className="element-btn"
                        onClick={() => handleAddElement(type.type as any)}
                      >
                        <span className="element-icon">{type.icon}</span>
                        <span className="element-name">{type.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="elements-list">
                  <h4>Scene Elements ({elements.length})</h4>
                  <div className="elements-grid">
                    {elements.map(element => (
                      <div
                        key={element.id}
                        className={`element-item ${selectedElement === element.id ? 'selected' : ''}`}
                        onClick={() => handleElementSelect(element.id)}
                      >
                        <span className="element-type">
                          {elementTypes.find(t => t.type === element.type)?.icon || '📦'}
                        </span>
                        <span className="element-info">
                          <div className="element-type-name">
                            {elementTypes.find(t => t.type === element.type)?.name || element.type}
                          </div>
                          <div className="element-position">
                            ({Math.round(element.position.x)}, {Math.round(element.position.z)})
                          </div>
                        </span>
                        <button
                          className="element-delete"
                          onClick={(e) => {
                            e.stopPropagation();
                            scenarioBuilder.removeElement(element.id);
                            if (selectedElement === element.id) {
                              setSelectedElement(null);
                            }
                          }}
                        >
                          ❌
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'properties' && (
              <div className="properties-tab">
                {selectedElementData ? (
                  <div className="property-editor">
                    <h4>Edit {elementTypes.find(t => t.type === selectedElementData.type)?.name}</h4>
                    
                    <div className="property-group">
                      <h5>Position</h5>
                      <div className="property-row">
                        <label>X:</label>
                        <input
                          type="number"
                          step="0.1"
                          value={selectedElementData.position.x}
                          onChange={(e) => handleElementUpdate('position.x', e.target.value)}
                        />
                      </div>
                      <div className="property-row">
                        <label>Y:</label>
                        <input
                          type="number"
                          step="0.1"
                          value={selectedElementData.position.y}
                          onChange={(e) => handleElementUpdate('position.y', e.target.value)}
                        />
                      </div>
                      <div className="property-row">
                        <label>Z:</label>
                        <input
                          type="number"
                          step="0.1"
                          value={selectedElementData.position.z}
                          onChange={(e) => handleElementUpdate('position.z', e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="property-group">
                      <h5>Rotation</h5>
                      <div className="property-row">
                        <label>X:</label>
                        <input
                          type="number"
                          step="0.1"
                          value={selectedElementData.rotation.x}
                          onChange={(e) => handleElementUpdate('rotation.x', e.target.value)}
                        />
                      </div>
                      <div className="property-row">
                        <label>Y:</label>
                        <input
                          type="number"
                          step="0.1"
                          value={selectedElementData.rotation.y}
                          onChange={(e) => handleElementUpdate('rotation.y', e.target.value)}
                        />
                      </div>
                      <div className="property-row">
                        <label>Z:</label>
                        <input
                          type="number"
                          step="0.1"
                          value={selectedElementData.rotation.z}
                          onChange={(e) => handleElementUpdate('rotation.z', e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="property-group">
                      <h5>Scale</h5>
                      <div className="property-row">
                        <label>X:</label>
                        <input
                          type="number"
                          step="0.1"
                          min="0.1"
                          value={selectedElementData.scale.x}
                          onChange={(e) => handleElementUpdate('scale.x', e.target.value)}
                        />
                      </div>
                      <div className="property-row">
                        <label>Y:</label>
                        <input
                          type="number"
                          step="0.1"
                          min="0.1"
                          value={selectedElementData.scale.y}
                          onChange={(e) => handleElementUpdate('scale.y', e.target.value)}
                        />
                      </div>
                      <div className="property-row">
                        <label>Z:</label>
                        <input
                          type="number"
                          step="0.1"
                          min="0.1"
                          value={selectedElementData.scale.z}
                          onChange={(e) => handleElementUpdate('scale.z', e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="no-selection">
                    <p>Select an element to edit its properties</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'preview' && (
              <div className="preview-tab">
                <canvas
                  ref={canvasRef}
                  width={600}
                  height={400}
                  className="preview-canvas"
                />
                <div className="preview-info">
                  <p>2D top-down view of your scenario</p>
                  <p>Green circles: Spawn points</p>
                  <p>Click elements in the preview to select them</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};