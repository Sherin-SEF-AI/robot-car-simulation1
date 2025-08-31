import React, { useState } from 'react';
import { VisualProgram } from './types';
import { BehaviorTester, TestResult, MockSensorData } from './BehaviorTester';

interface BehaviorTestPanelProps {
  program: VisualProgram;
  onTestComplete?: (result: TestResult) => void;
}

export const BehaviorTestPanel: React.FC<BehaviorTestPanelProps> = ({
  program,
  onTestComplete
}) => {
  const [isRunning, setIsRunning] = useState(false);
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [mockSensorData, setMockSensorData] = useState<MockSensorData>({
    ultrasonic: { front: 5.0, rear: 3.0, left: 2.5, right: 4.0 },
    camera: {
      detectedObjects: [],
      lanesDetected: true
    },
    gps: { x: 0, y: 0, z: 0 }
  });

  const handleRunTest = async () => {
    setIsRunning(true);
    setTestResult(null);

    try {
      const tester = new BehaviorTester(mockSensorData);
      const result = await tester.testBehavior(program, 1000);
      
      setTestResult(result);
      onTestComplete?.(result);
    } catch (error) {
      setTestResult({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        executionTime: 0,
        logs: [],
        sensorReadings: [],
        vehicleCommands: []
      });
    } finally {
      setIsRunning(false);
    }
  };

  const handleSensorDataChange = (sensorType: string, field: string, value: any) => {
    setMockSensorData(prev => ({
      ...prev,
      [sensorType]: {
        ...prev[sensorType as keyof MockSensorData],
        [field]: value
      }
    }));
  };

  const handleUltrasonicChange = (sensorId: string, value: number) => {
    setMockSensorData(prev => ({
      ...prev,
      ultrasonic: {
        ...prev.ultrasonic,
        [sensorId]: value
      }
    }));
  };

  return (
    <div className="behavior-test-panel">
      <div className="behavior-test-panel__header">
        <h3>Behavior Testing</h3>
        <button
          onClick={handleRunTest}
          disabled={isRunning || program.blocks.length === 0}
          className={`toolbar__button ${isRunning ? '' : 'toolbar__button--primary'}`}
        >
          {isRunning ? 'Running...' : 'Run Test'}
        </button>
      </div>

      <div className="behavior-test-panel__content">
        <div className="behavior-test-panel__section">
          <h4>Mock Sensor Data</h4>
          
          <div className="sensor-config">
            <div className="sensor-config__group">
              <label>Ultrasonic Sensors (meters)</label>
              <div className="sensor-config__inputs">
                {Object.entries(mockSensorData.ultrasonic).map(([sensorId, value]) => (
                  <div key={sensorId} className="sensor-config__input">
                    <span>{sensorId}:</span>
                    <input
                      type="number"
                      value={value}
                      onChange={(e) => handleUltrasonicChange(sensorId, parseFloat(e.target.value) || 0)}
                      step="0.1"
                      min="0"
                      max="10"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="sensor-config__group">
              <label>Camera Sensor</label>
              <div className="sensor-config__inputs">
                <div className="sensor-config__input">
                  <span>Lanes Detected:</span>
                  <input
                    type="checkbox"
                    checked={mockSensorData.camera.lanesDetected}
                    onChange={(e) => handleSensorDataChange('camera', 'lanesDetected', e.target.checked)}
                  />
                </div>
                <div className="sensor-config__input">
                  <span>Detected Objects:</span>
                  <input
                    type="text"
                    value={mockSensorData.camera.detectedObjects.join(', ')}
                    onChange={(e) => handleSensorDataChange('camera', 'detectedObjects', 
                      e.target.value.split(',').map(s => s.trim()).filter(s => s))}
                    placeholder="car, pedestrian, obstacle"
                  />
                </div>
              </div>
            </div>

            <div className="sensor-config__group">
              <label>GPS Position</label>
              <div className="sensor-config__inputs">
                <div className="sensor-config__input">
                  <span>X:</span>
                  <input
                    type="number"
                    value={mockSensorData.gps.x}
                    onChange={(e) => handleSensorDataChange('gps', 'x', parseFloat(e.target.value) || 0)}
                    step="0.1"
                  />
                </div>
                <div className="sensor-config__input">
                  <span>Y:</span>
                  <input
                    type="number"
                    value={mockSensorData.gps.y}
                    onChange={(e) => handleSensorDataChange('gps', 'y', parseFloat(e.target.value) || 0)}
                    step="0.1"
                  />
                </div>
                <div className="sensor-config__input">
                  <span>Z:</span>
                  <input
                    type="number"
                    value={mockSensorData.gps.z}
                    onChange={(e) => handleSensorDataChange('gps', 'z', parseFloat(e.target.value) || 0)}
                    step="0.1"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {testResult && (
          <div className="behavior-test-panel__section">
            <h4>Test Results</h4>
            <div className={`test-result ${testResult.success ? 'test-result--success' : 'test-result--error'}`}>
              <div className="test-result__status">
                Status: {testResult.success ? 'Success' : 'Failed'}
                {testResult.error && <span className="test-result__error"> - {testResult.error}</span>}
              </div>
              <div className="test-result__timing">
                Execution Time: {testResult.executionTime}ms
              </div>
            </div>

            {testResult.vehicleCommands.length > 0 && (
              <div className="test-result__section">
                <h5>Vehicle Commands</h5>
                <div className="command-log">
                  {testResult.vehicleCommands.map((cmd, index) => (
                    <div key={index} className="command-log__item">
                      <span className="command-log__command">{cmd.command}</span>
                      <span className="command-log__value">({cmd.value})</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {testResult.logs.length > 0 && (
              <div className="test-result__section">
                <h5>Execution Log</h5>
                <div className="execution-log">
                  {testResult.logs.map((log, index) => (
                    <div key={index} className="execution-log__item">
                      {log}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {testResult.sensorReadings.length > 0 && (
              <div className="test-result__section">
                <h5>Sensor Readings</h5>
                <div className="sensor-readings">
                  {testResult.sensorReadings.map((reading, index) => (
                    <div key={index} className="sensor-readings__item">
                      <span className="sensor-readings__type">{reading.type}:</span>
                      <span className="sensor-readings__value">
                        {typeof reading.value === 'object' 
                          ? JSON.stringify(reading.value) 
                          : reading.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};