import React, { useEffect, useState, useRef } from 'react';
import { TelemetryData, HUDConfig, MiniMapData } from './types';
import './HUD.css';

interface HUDProps {
  telemetryData: TelemetryData | null;
  miniMapData: MiniMapData | null;
  config: HUDConfig;
  onConfigChange?: (config: HUDConfig) => void;
}

export const HUD: React.FC<HUDProps> = ({
  telemetryData,
  miniMapData,
  config,
  onConfigChange
}) => {
  const [isVisible, setIsVisible] = useState(true);
  const hudRef = useRef<HTMLDivElement>(null);

  // Toggle HUD visibility with 'H' key
  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'h' && !event.ctrlKey && !event.altKey) {
        setIsVisible(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, []);

  if (!isVisible || !telemetryData) {
    return null;
  }

  const hudStyle = {
    opacity: config.opacity,
    transform: `scale(${config.scale})`,
    transformOrigin: getTransformOrigin(config.position)
  };

  return (
    <div 
      ref={hudRef}
      className={`hud hud--${config.position}`}
      style={hudStyle}
    >
      {config.showSpeedometer && (
        <Speedometer 
          speed={telemetryData.speed}
          rpm={telemetryData.rpm}
          gear={telemetryData.gear}
          fuelLevel={telemetryData.fuelLevel}
        />
      )}

      {config.showTelemetry && (
        <TelemetryPanel telemetryData={telemetryData} />
      )}

      {config.showMiniMap && miniMapData && (
        <MiniMap data={miniMapData} />
      )}

      {config.showPerformance && (
        <PerformancePanel performance={telemetryData.performance} />
      )}

      {config.showDamage && (
        <DamagePanel damage={telemetryData.damage} />
      )}

      {config.showSensors && telemetryData.sensors && (
        <SensorPanel sensors={telemetryData.sensors} />
      )}
    </div>
  );
};

const Speedometer: React.FC<{
  speed: number;
  rpm: number;
  gear: number;
  fuelLevel: number;
}> = ({ speed, rpm, gear, fuelLevel }) => {
  const speedAngle = Math.min(speed / 200 * 270, 270); // 0-200 km/h mapped to 0-270 degrees
  const rpmAngle = Math.min(rpm / 8000 * 270, 270); // 0-8000 RPM mapped to 0-270 degrees

  return (
    <div className="speedometer">
      <div className="speedometer__gauge speedometer__gauge--speed">
        <div className="speedometer__label">Speed</div>
        <div className="speedometer__value">{Math.round(speed)} km/h</div>
        <div 
          className="speedometer__needle"
          style={{ transform: `rotate(${speedAngle - 135}deg)` }}
        />
        <div className="speedometer__scale">
          {[0, 50, 100, 150, 200].map(mark => (
            <div 
              key={mark}
              className="speedometer__mark"
              style={{ transform: `rotate(${(mark / 200 * 270) - 135}deg)` }}
            >
              <span>{mark}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="speedometer__gauge speedometer__gauge--rpm">
        <div className="speedometer__label">RPM</div>
        <div className="speedometer__value">{Math.round(rpm)}</div>
        <div 
          className="speedometer__needle"
          style={{ transform: `rotate(${rpmAngle - 135}deg)` }}
        />
        <div className="speedometer__scale">
          {[0, 2000, 4000, 6000, 8000].map(mark => (
            <div 
              key={mark}
              className="speedometer__mark"
              style={{ transform: `rotate(${(mark / 8000 * 270) - 135}deg)` }}
            >
              <span>{mark / 1000}k</span>
            </div>
          ))}
        </div>
      </div>

      <div className="speedometer__info">
        <div className="speedometer__gear">
          <span className="speedometer__gear-label">Gear</span>
          <span className="speedometer__gear-value">
            {gear === 0 ? 'N' : gear === -1 ? 'R' : gear}
          </span>
        </div>
        <div className="speedometer__fuel">
          <span className="speedometer__fuel-label">Fuel</span>
          <div className="speedometer__fuel-bar">
            <div 
              className="speedometer__fuel-fill"
              style={{ width: `${fuelLevel * 100}%` }}
            />
          </div>
          <span className="speedometer__fuel-value">{Math.round(fuelLevel * 100)}%</span>
        </div>
      </div>
    </div>
  );
};

const TelemetryPanel: React.FC<{ telemetryData: TelemetryData }> = ({ telemetryData }) => {
  return (
    <div className="telemetry-panel">
      <div className="telemetry-panel__header">Telemetry</div>
      <div className="telemetry-panel__content">
        <div className="telemetry-panel__row">
          <span className="telemetry-panel__label">Position:</span>
          <span className="telemetry-panel__value">
            {telemetryData.position.x.toFixed(1)}, {telemetryData.position.y.toFixed(1)}, {telemetryData.position.z.toFixed(1)}
          </span>
        </div>
        <div className="telemetry-panel__row">
          <span className="telemetry-panel__label">Velocity:</span>
          <span className="telemetry-panel__value">
            {telemetryData.velocity.length().toFixed(1)} m/s
          </span>
        </div>
        <div className="telemetry-panel__row">
          <span className="telemetry-panel__label">Acceleration:</span>
          <span className="telemetry-panel__value">
            {telemetryData.acceleration.length().toFixed(1)} m/s²
          </span>
        </div>
        <div className="telemetry-panel__row">
          <span className="telemetry-panel__label">Steering:</span>
          <span className="telemetry-panel__value">
            {(telemetryData.steering * 100).toFixed(0)}%
          </span>
        </div>
        <div className="telemetry-panel__row">
          <span className="telemetry-panel__label">Throttle:</span>
          <span className="telemetry-panel__value">
            {(telemetryData.throttle * 100).toFixed(0)}%
          </span>
        </div>
        <div className="telemetry-panel__row">
          <span className="telemetry-panel__label">Brake:</span>
          <span className="telemetry-panel__value">
            {(telemetryData.brake * 100).toFixed(0)}%
          </span>
        </div>
        <div className="telemetry-panel__row">
          <span className="telemetry-panel__label">Engine Temp:</span>
          <span className="telemetry-panel__value">
            {telemetryData.engineTemperature.toFixed(0)}°C
          </span>
        </div>
      </div>
    </div>
  );
};

const MiniMap: React.FC<{ data: MiniMapData }> = ({ data }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Calculate scale and offset
    const mapSize = Math.max(
      data.mapBounds.max.x - data.mapBounds.min.x,
      data.mapBounds.max.z - data.mapBounds.min.z
    );
    const scale = Math.min(canvas.width, canvas.height) / mapSize * 0.8;
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;

    // Transform world coordinates to canvas coordinates
    const worldToCanvas = (worldPos: { x: number; z: number }) => ({
      x: centerX + (worldPos.x - data.vehiclePosition.x) * scale,
      y: centerY + (worldPos.z - data.vehiclePosition.z) * scale
    });

    // Draw obstacles
    ctx.fillStyle = '#ff4444';
    data.obstacles.forEach(obstacle => {
      const pos = worldToCanvas({ x: obstacle.position.x, z: obstacle.position.z });
      const size = obstacle.size.x * scale;
      ctx.fillRect(pos.x - size/2, pos.y - size/2, size, size);
    });

    // Draw waypoints
    data.waypoints.forEach(waypoint => {
      const pos = worldToCanvas({ x: waypoint.position.x, z: waypoint.position.z });
      ctx.fillStyle = waypoint.reached ? '#44ff44' : '#ffff44';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 4, 0, Math.PI * 2);
      ctx.fill();
    });

    // Draw vehicle
    const vehiclePos = worldToCanvas({ x: 0, z: 0 }); // Vehicle is always at center
    ctx.save();
    ctx.translate(vehiclePos.x, vehiclePos.y);
    ctx.rotate(data.vehicleRotation);
    ctx.fillStyle = '#4444ff';
    ctx.fillRect(-6, -3, 12, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-6, -1, 3, 2);
    ctx.restore();

    // Draw compass
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(canvas.width - 25, 25, 15, 0, Math.PI * 2);
    ctx.stroke();
    
    // North indicator
    ctx.save();
    ctx.translate(canvas.width - 25, 25);
    ctx.rotate(-data.vehicleRotation);
    ctx.fillStyle = '#ff4444';
    ctx.fillRect(-1, -12, 2, 8);
    ctx.restore();

  }, [data]);

  return (
    <div className="mini-map">
      <div className="mini-map__header">Mini Map</div>
      <canvas 
        ref={canvasRef}
        className="mini-map__canvas"
        width={150}
        height={150}
      />
    </div>
  );
};

const PerformancePanel: React.FC<{ performance: TelemetryData['performance'] }> = ({ performance }) => {
  return (
    <div className="performance-panel">
      <div className="performance-panel__header">Performance</div>
      <div className="performance-panel__content">
        <div className="performance-panel__row">
          <span className="performance-panel__label">FPS:</span>
          <span className={`performance-panel__value ${performance.fps < 30 ? 'performance-panel__value--warning' : ''}`}>
            {performance.fps}
          </span>
        </div>
        <div className="performance-panel__row">
          <span className="performance-panel__label">Frame Time:</span>
          <span className={`performance-panel__value ${performance.frameTime > 33 ? 'performance-panel__value--warning' : ''}`}>
            {performance.frameTime.toFixed(1)}ms
          </span>
        </div>
        <div className="performance-panel__row">
          <span className="performance-panel__label">Memory:</span>
          <span className="performance-panel__value">
            {performance.memoryUsage}MB
          </span>
        </div>
      </div>
    </div>
  );
};

const DamagePanel: React.FC<{ damage: TelemetryData['damage'] }> = ({ damage }) => {
  const getDamageColor = (level: number) => {
    if (level < 0.3) return '#44ff44';
    if (level < 0.6) return '#ffff44';
    return '#ff4444';
  };

  return (
    <div className="damage-panel">
      <div className="damage-panel__header">Vehicle Status</div>
      <div className="damage-panel__content">
        <div className="damage-panel__row">
          <span className="damage-panel__label">Engine:</span>
          <div className="damage-panel__bar">
            <div 
              className="damage-panel__fill"
              style={{ 
                width: `${damage.engine * 100}%`,
                backgroundColor: getDamageColor(damage.engine)
              }}
            />
          </div>
          <span className="damage-panel__value">{(damage.engine * 100).toFixed(0)}%</span>
        </div>
        <div className="damage-panel__row">
          <span className="damage-panel__label">Tires:</span>
          <div className="damage-panel__bar">
            <div 
              className="damage-panel__fill"
              style={{ 
                width: `${damage.tires * 100}%`,
                backgroundColor: getDamageColor(damage.tires)
              }}
            />
          </div>
          <span className="damage-panel__value">{(damage.tires * 100).toFixed(0)}%</span>
        </div>
        <div className="damage-panel__row">
          <span className="damage-panel__label">Suspension:</span>
          <div className="damage-panel__bar">
            <div 
              className="damage-panel__fill"
              style={{ 
                width: `${damage.suspension * 100}%`,
                backgroundColor: getDamageColor(damage.suspension)
              }}
            />
          </div>
          <span className="damage-panel__value">{(damage.suspension * 100).toFixed(0)}%</span>
        </div>
        <div className="damage-panel__row">
          <span className="damage-panel__label">Body:</span>
          <div className="damage-panel__bar">
            <div 
              className="damage-panel__fill"
              style={{ 
                width: `${damage.body * 100}%`,
                backgroundColor: getDamageColor(damage.body)
              }}
            />
          </div>
          <span className="damage-panel__value">{(damage.body * 100).toFixed(0)}%</span>
        </div>
      </div>
    </div>
  );
};

const SensorPanel: React.FC<{ sensors: NonNullable<TelemetryData['sensors']> }> = ({ sensors }) => {
  return (
    <div className="sensor-panel">
      <div className="sensor-panel__header">Sensors</div>
      <div className="sensor-panel__content">
        {sensors.gps && (
          <div className="sensor-panel__section">
            <div className="sensor-panel__section-title">GPS</div>
            <div className="sensor-panel__row">
              <span className="sensor-panel__label">Lat:</span>
              <span className="sensor-panel__value">{sensors.gps.latitude.toFixed(6)}</span>
            </div>
            <div className="sensor-panel__row">
              <span className="sensor-panel__label">Lng:</span>
              <span className="sensor-panel__value">{sensors.gps.longitude.toFixed(6)}</span>
            </div>
            <div className="sensor-panel__row">
              <span className="sensor-panel__label">Accuracy:</span>
              <span className="sensor-panel__value">{sensors.gps.accuracy.toFixed(1)}m</span>
            </div>
          </div>
        )}

        {sensors.ultrasonic && (
          <div className="sensor-panel__section">
            <div className="sensor-panel__section-title">Ultrasonic</div>
            <div className="sensor-panel__row">
              <span className="sensor-panel__label">Front:</span>
              <span className="sensor-panel__value">{sensors.ultrasonic.front.toFixed(1)}m</span>
            </div>
            <div className="sensor-panel__row">
              <span className="sensor-panel__label">Rear:</span>
              <span className="sensor-panel__value">{sensors.ultrasonic.rear.toFixed(1)}m</span>
            </div>
            <div className="sensor-panel__row">
              <span className="sensor-panel__label">Left:</span>
              <span className="sensor-panel__value">{sensors.ultrasonic.left.toFixed(1)}m</span>
            </div>
            <div className="sensor-panel__row">
              <span className="sensor-panel__label">Right:</span>
              <span className="sensor-panel__value">{sensors.ultrasonic.right.toFixed(1)}m</span>
            </div>
          </div>
        )}

        {sensors.camera && (
          <div className="sensor-panel__section">
            <div className="sensor-panel__section-title">Camera</div>
            <div className="sensor-panel__row">
              <span className="sensor-panel__label">Lanes:</span>
              <span className={`sensor-panel__value ${sensors.camera.lanesDetected ? 'sensor-panel__value--success' : ''}`}>
                {sensors.camera.lanesDetected ? 'Detected' : 'None'}
              </span>
            </div>
            <div className="sensor-panel__row">
              <span className="sensor-panel__label">Objects:</span>
              <span className="sensor-panel__value">{sensors.camera.objectsDetected.length}</span>
            </div>
            {sensors.camera.objectsDetected.length > 0 && (
              <div className="sensor-panel__objects">
                {sensors.camera.objectsDetected.slice(0, 3).map((obj, index) => (
                  <div key={index} className="sensor-panel__object">{obj}</div>
                ))}
                {sensors.camera.objectsDetected.length > 3 && (
                  <div className="sensor-panel__object">+{sensors.camera.objectsDetected.length - 3} more</div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const getTransformOrigin = (position: HUDConfig['position']): string => {
  switch (position) {
    case 'top-left': return 'top left';
    case 'top-right': return 'top right';
    case 'bottom-left': return 'bottom left';
    case 'bottom-right': return 'bottom right';
    default: return 'center';
  }
};

export default HUD;