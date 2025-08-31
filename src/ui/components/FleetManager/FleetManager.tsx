import React, { useState, useEffect, useCallback } from 'react';
import { Vehicle, VehicleConfig } from '../../../vehicles/Vehicle';
import { SimulationEngine } from '../../../core/SimulationEngine';
import { VehicleCollisionSystem } from '../../../vehicles/VehicleCollisionSystem';
import './FleetManager.css';

export interface FleetManagerProps {
  simulationEngine: SimulationEngine;
  collisionSystem: VehicleCollisionSystem;
  onVehicleSelect?: (vehicleId: string | null) => void;
  selectedVehicleId?: string | null;
}

interface VehicleInfo {
  id: string;
  name: string;
  position: { x: number; y: number; z: number };
  speed: number;
  health: number;
  status: 'active' | 'damaged' | 'stopped';
}

interface FleetStats {
  totalVehicles: number;
  activeVehicles: number;
  averageSpeed: number;
  totalDistance: number;
  collisionCount: number;
}

export const FleetManager: React.FC<FleetManagerProps> = ({
  simulationEngine,
  collisionSystem,
  onVehicleSelect,
  selectedVehicleId
}) => {
  const [vehicles, setVehicles] = useState<VehicleInfo[]>([]);
  const [fleetStats, setFleetStats] = useState<FleetStats>({
    totalVehicles: 0,
    activeVehicles: 0,
    averageSpeed: 0,
    totalDistance: 0,
    collisionCount: 0
  });
  const [showAddVehicleDialog, setShowAddVehicleDialog] = useState(false);
  const [collisionAvoidanceEnabled, setCollisionAvoidanceEnabled] = useState(true);

  // Update vehicle information
  const updateVehicleInfo = useCallback(() => {
    const engineVehicles = simulationEngine.getVehicles();
    const vehicleInfos: VehicleInfo[] = engineVehicles.map(vehicle => {
      const telemetry = vehicle.getTelemetry();
      const position = vehicle.getPosition();
      const damage = vehicle.getDamageState();
      
      let status: 'active' | 'damaged' | 'stopped' = 'active';
      if (damage.totalDamage > 0.5) {
        status = 'damaged';
      } else if (vehicle.getSpeed() < 0.1) {
        status = 'stopped';
      }

      return {
        id: vehicle.getId(),
        name: vehicle.getName(),
        position: { x: position.x, y: position.y, z: position.z },
        speed: vehicle.getSpeed(),
        health: 1 - damage.totalDamage,
        status
      };
    });

    setVehicles(vehicleInfos);

    // Update fleet statistics
    const totalSpeed = vehicleInfos.reduce((sum, v) => sum + v.speed, 0);
    const activeCount = vehicleInfos.filter(v => v.status === 'active').length;
    
    setFleetStats({
      totalVehicles: vehicleInfos.length,
      activeVehicles: activeCount,
      averageSpeed: vehicleInfos.length > 0 ? totalSpeed / vehicleInfos.length : 0,
      totalDistance: 0, // Would need to track this over time
      collisionCount: 0 // Would need to track this from collision system
    });
  }, [simulationEngine]);

  // Set up periodic updates
  useEffect(() => {
    const interval = setInterval(updateVehicleInfo, 100); // Update 10 times per second
    return () => clearInterval(interval);
  }, [updateVehicleInfo]);

  // Handle collision avoidance toggle
  const handleCollisionAvoidanceToggle = useCallback(() => {
    const newEnabled = !collisionAvoidanceEnabled;
    setCollisionAvoidanceEnabled(newEnabled);
    collisionSystem.setAvoidanceEnabled(newEnabled);
  }, [collisionAvoidanceEnabled, collisionSystem]);

  // Add a new vehicle
  const handleAddVehicle = useCallback((config: Partial<VehicleConfig>) => {
    try {
      const vehicleConfig: VehicleConfig = {
        id: `vehicle_${Date.now()}`,
        name: config.name || `Vehicle ${vehicles.length + 1}`,
        physics: {
          mass: 1200,
          maxSpeed: 30,
          acceleration: 8,
          brakeForce: 12,
          dragCoefficient: 0.3,
          downforce: 0.1,
          centerOfMass: { x: 0, y: -0.2, z: 0.2 }
        },
        tires: {
          frontTires: {
            radius: 0.3,
            width: 0.2,
            friction: 0.8,
            grip: 0.9,
            maxSteerAngle: Math.PI / 6
          },
          rearTires: {
            radius: 0.3,
            width: 0.2,
            friction: 0.8,
            grip: 0.9,
            maxSteerAngle: 0
          }
        },
        suspension: {
          stiffness: 100,
          damping: 10,
          restLength: 0.4,
          maxTravel: 0.2
        },
        constraints: {
          maxSpeed: 50,
          maxAcceleration: 15,
          maxBrakeForce: 20,
          maxSteerAngle: Math.PI / 4,
          stabilityControl: true,
          tractionControl: true,
          abs: true
        },
        initialPosition: {
          x: Math.random() * 20 - 10,
          y: 1,
          z: Math.random() * 20 - 10
        },
        ...config
      };

      const vehicle = simulationEngine.addVehicle(vehicleConfig);
      collisionSystem.addVehicle(vehicle);
      setShowAddVehicleDialog(false);
    } catch (error) {
      console.error('Failed to add vehicle:', error);
      alert('Failed to add vehicle: ' + error);
    }
  }, [simulationEngine, collisionSystem, vehicles.length]);

  // Remove a vehicle
  const handleRemoveVehicle = useCallback((vehicleId: string) => {
    collisionSystem.removeVehicle(vehicleId);
    simulationEngine.removeVehicle(vehicleId);
    
    if (selectedVehicleId === vehicleId && onVehicleSelect) {
      onVehicleSelect(null);
    }
  }, [simulationEngine, collisionSystem, selectedVehicleId, onVehicleSelect]);

  // Select a vehicle
  const handleVehicleSelect = useCallback((vehicleId: string) => {
    if (onVehicleSelect) {
      onVehicleSelect(selectedVehicleId === vehicleId ? null : vehicleId);
    }
  }, [onVehicleSelect, selectedVehicleId]);

  // Clear all vehicles
  const handleClearAll = useCallback(() => {
    if (confirm('Are you sure you want to remove all vehicles?')) {
      simulationEngine.clearVehicles();
      collisionSystem.clear();
      if (onVehicleSelect) {
        onVehicleSelect(null);
      }
    }
  }, [simulationEngine, collisionSystem, onVehicleSelect]);

  return (
    <div className="fleet-manager">
      <div className="fleet-header">
        <h3>Fleet Manager</h3>
        <div className="fleet-controls">
          <button 
            className="btn btn-primary"
            onClick={() => setShowAddVehicleDialog(true)}
            disabled={fleetStats.totalVehicles >= 10}
          >
            Add Vehicle
          </button>
          <button 
            className="btn btn-secondary"
            onClick={handleClearAll}
            disabled={fleetStats.totalVehicles === 0}
          >
            Clear All
          </button>
        </div>
      </div>

      <div className="fleet-stats">
        <div className="stat-item">
          <span className="stat-label">Total Vehicles:</span>
          <span className="stat-value">{fleetStats.totalVehicles}</span>
        </div>
        <div className="stat-item">
          <span className="stat-label">Active:</span>
          <span className="stat-value">{fleetStats.activeVehicles}</span>
        </div>
        <div className="stat-item">
          <span className="stat-label">Avg Speed:</span>
          <span className="stat-value">{fleetStats.averageSpeed.toFixed(1)} m/s</span>
        </div>
      </div>

      <div className="collision-settings">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={collisionAvoidanceEnabled}
            onChange={handleCollisionAvoidanceToggle}
          />
          Collision Avoidance
        </label>
      </div>

      <div className="vehicle-list">
        {vehicles.map(vehicle => (
          <div 
            key={vehicle.id}
            className={`vehicle-item ${selectedVehicleId === vehicle.id ? 'selected' : ''} ${vehicle.status}`}
            onClick={() => handleVehicleSelect(vehicle.id)}
          >
            <div className="vehicle-info">
              <div className="vehicle-name">{vehicle.name}</div>
              <div className="vehicle-details">
                <span className="speed">Speed: {vehicle.speed.toFixed(1)} m/s</span>
                <span className="health">Health: {(vehicle.health * 100).toFixed(0)}%</span>
                <span className={`status ${vehicle.status}`}>{vehicle.status}</span>
              </div>
              <div className="vehicle-position">
                Position: ({vehicle.position.x.toFixed(1)}, {vehicle.position.z.toFixed(1)})
              </div>
            </div>
            <button 
              className="remove-btn"
              onClick={(e) => {
                e.stopPropagation();
                handleRemoveVehicle(vehicle.id);
              }}
            >
              ×
            </button>
          </div>
        ))}
        
        {vehicles.length === 0 && (
          <div className="empty-state">
            No vehicles in the fleet. Click "Add Vehicle" to get started.
          </div>
        )}
      </div>

      {showAddVehicleDialog && (
        <AddVehicleDialog
          onAdd={handleAddVehicle}
          onCancel={() => setShowAddVehicleDialog(false)}
        />
      )}
    </div>
  );
};

interface AddVehicleDialogProps {
  onAdd: (config: Partial<VehicleConfig>) => void;
  onCancel: () => void;
}

const AddVehicleDialog: React.FC<AddVehicleDialogProps> = ({ onAdd, onCancel }) => {
  const [vehicleName, setVehicleName] = useState('');
  const [vehicleType, setVehicleType] = useState('standard');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    const config: Partial<VehicleConfig> = {
      name: vehicleName || `Vehicle ${Date.now()}`,
    };

    // Apply different configurations based on vehicle type
    switch (vehicleType) {
      case 'sports':
        config.physics = {
          mass: 1000,
          maxSpeed: 50,
          acceleration: 12,
          brakeForce: 15,
          dragCoefficient: 0.25,
          downforce: 0.2,
          centerOfMass: { x: 0, y: -0.3, z: 0.1 }
        };
        break;
      case 'truck':
        config.physics = {
          mass: 2500,
          maxSpeed: 20,
          acceleration: 4,
          brakeForce: 20,
          dragCoefficient: 0.4,
          downforce: 0.05,
          centerOfMass: { x: 0, y: 0.2, z: 0.3 }
        };
        break;
      default: // standard
        // Use default configuration
        break;
    }

    onAdd(config);
  };

  return (
    <div className="dialog-overlay">
      <div className="dialog">
        <h4>Add New Vehicle</h4>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="vehicleName">Vehicle Name:</label>
            <input
              id="vehicleName"
              type="text"
              value={vehicleName}
              onChange={(e) => setVehicleName(e.target.value)}
              placeholder="Enter vehicle name"
            />
          </div>
          
          <div className="form-group">
            <label htmlFor="vehicleType">Vehicle Type:</label>
            <select
              id="vehicleType"
              value={vehicleType}
              onChange={(e) => setVehicleType(e.target.value)}
            >
              <option value="standard">Standard Car</option>
              <option value="sports">Sports Car</option>
              <option value="truck">Truck</option>
            </select>
          </div>

          <div className="dialog-buttons">
            <button type="button" onClick={onCancel} className="btn btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Add Vehicle
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default FleetManager;