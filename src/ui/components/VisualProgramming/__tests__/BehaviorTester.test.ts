import { BehaviorTester, MockSensorData } from '../BehaviorTester';
import { VisualProgram } from '../types';

describe('BehaviorTester', () => {
  let tester: BehaviorTester;
  let mockSensorData: MockSensorData;

  beforeEach(() => {
    mockSensorData = {
      ultrasonic: { front: 3.0, rear: 2.0 },
      camera: {
        detectedObjects: ['car', 'pedestrian'],
        lanesDetected: true
      },
      gps: { x: 10, y: 20, z: 0 }
    };
    tester = new BehaviorTester(mockSensorData);
  });

  const createSimpleProgram = (): VisualProgram => ({
    id: 'test_program',
    name: 'Test Program',
    description: 'Simple test program',
    blocks: [
      {
        id: 'move_block',
        type: 'move_forward',
        category: 'action',
        name: 'Move Forward',
        description: 'Move vehicle forward',
        position: { x: 100, y: 100 },
        inputs: [
          { id: 'speed_input', name: 'speed', type: 'number', value: 0.5 }
        ],
        outputs: []
      }
    ],
    connections: [],
    createdAt: new Date(),
    modifiedAt: new Date()
  });

  const createSensorProgram = (): VisualProgram => ({
    id: 'sensor_program',
    name: 'Sensor Program',
    description: 'Program using sensors',
    blocks: [
      {
        id: 'sensor_block',
        type: 'ultrasonic_sensor',
        category: 'sensor',
        name: 'Front Sensor',
        description: 'Front ultrasonic sensor',
        position: { x: 100, y: 100 },
        inputs: [
          { id: 'sensor_id', name: 'sensor_id', type: 'string', value: 'front' }
        ],
        outputs: [
          { id: 'distance_out', name: 'distance', type: 'number', connections: [] }
        ]
      }
    ],
    connections: [],
    createdAt: new Date(),
    modifiedAt: new Date()
  });

  describe('testBehavior', () => {
    it('should successfully test a simple behavior', async () => {
      const program = createSimpleProgram();
      const result = await tester.testBehavior(program);

      expect(result.success).toBe(true);
      expect(result.error).toBeUndefined();
      expect(result.executionTime).toBeGreaterThanOrEqual(0);
      expect(result.vehicleCommands).toHaveLength(1);
      expect(result.vehicleCommands[0].command).toBe('setThrottle');
      expect(result.vehicleCommands[0].value).toBe(0.5);
    });

    it('should test sensor-based behavior', async () => {
      const program = createSensorProgram();
      const result = await tester.testBehavior(program);

      expect(result.success).toBe(true);
      expect(result.sensorReadings).toHaveLength(1);
      expect(result.sensorReadings[0].type).toBe('ultrasonic');
      expect(result.sensorReadings[0].value).toBe(3.0);
      expect(result.logs).toContain('Ultrasonic sensor front: 3m');
    });

    it('should handle empty programs', async () => {
      const emptyProgram: VisualProgram = {
        id: 'empty',
        name: 'Empty Program',
        description: 'Empty program',
        blocks: [],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      const result = await tester.testBehavior(emptyProgram);

      expect(result.success).toBe(true);
      expect(result.vehicleCommands).toHaveLength(0);
      expect(result.sensorReadings).toHaveLength(0);
    });

    it('should handle invalid programs', async () => {
      const invalidProgram: VisualProgram = {
        id: 'invalid',
        name: 'Invalid Program',
        description: 'Invalid program',
        blocks: [
          {
            id: 'invalid_block',
            type: 'invalid_type',
            category: 'action',
            name: 'Invalid Block',
            description: 'Invalid block',
            position: { x: 100, y: 100 },
            inputs: [],
            outputs: []
          }
        ],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      const result = await tester.testBehavior(invalidProgram);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Unknown block type');
    });

    it('should handle programs with validation errors', async () => {
      const programWithErrors: VisualProgram = {
        id: 'error_program',
        name: 'Error Program',
        description: 'Program with validation errors',
        blocks: [
          {
            id: 'compare_block',
            type: 'compare',
            category: 'logic',
            name: 'Compare',
            description: 'Compare with missing input',
            position: { x: 100, y: 100 },
            inputs: [
              { id: 'a_input', name: 'a', type: 'number' }, // Missing value and connection
              { id: 'b_input', name: 'b', type: 'number', value: 5 },
              { id: 'op_input', name: 'operator', type: 'string', value: '>' }
            ],
            outputs: [
              { id: 'result_out', name: 'result', type: 'boolean', connections: [] }
            ]
          }
        ],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      const result = await tester.testBehavior(programWithErrors);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Validation failed');
    });
  });

  describe('mock sensor functionality', () => {
    it('should provide ultrasonic sensor data', async () => {
      const program: VisualProgram = {
        id: 'ultrasonic_test',
        name: 'Ultrasonic Test',
        description: 'Test ultrasonic sensor',
        blocks: [
          {
            id: 'sensor_block',
            type: 'ultrasonic_sensor',
            category: 'sensor',
            name: 'Front Sensor',
            description: 'Front ultrasonic sensor',
            position: { x: 100, y: 100 },
            inputs: [
              { id: 'sensor_id', name: 'sensor_id', type: 'string', value: 'front' }
            ],
            outputs: [
              { id: 'distance_out', name: 'distance', type: 'number', connections: [] }
            ]
          }
        ],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      const result = await tester.testBehavior(program);

      expect(result.success).toBe(true);
      expect(result.sensorReadings).toHaveLength(1);
      expect(result.sensorReadings[0].type).toBe('ultrasonic');
      expect(result.sensorReadings[0].value).toBe(3.0);
    });

    it('should provide camera sensor data', async () => {
      const program: VisualProgram = {
        id: 'camera_test',
        name: 'Camera Test',
        description: 'Test camera sensor',
        blocks: [
          {
            id: 'camera_block',
            type: 'camera_sensor',
            category: 'sensor',
            name: 'Camera',
            description: 'Camera sensor',
            position: { x: 100, y: 100 },
            inputs: [],
            outputs: [
              { id: 'objects_out', name: 'objects', type: 'string', connections: [] },
              { id: 'lanes_out', name: 'lanes', type: 'boolean', connections: [] }
            ]
          }
        ],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      const result = await tester.testBehavior(program);

      expect(result.success).toBe(true);
      expect(result.sensorReadings).toHaveLength(1);
      expect(result.sensorReadings[0].type).toBe('camera');
      expect(result.sensorReadings[0].value.detectedObjects).toEqual(['car', 'pedestrian']);
      expect(result.sensorReadings[0].value.lanesDetected).toBe(true);
    });

    it('should provide GPS sensor data', async () => {
      const program: VisualProgram = {
        id: 'gps_test',
        name: 'GPS Test',
        description: 'Test GPS sensor',
        blocks: [
          {
            id: 'gps_block',
            type: 'gps_sensor',
            category: 'sensor',
            name: 'GPS',
            description: 'GPS sensor',
            position: { x: 100, y: 100 },
            inputs: [],
            outputs: [
              { id: 'x_out', name: 'x', type: 'number', connections: [] },
              { id: 'y_out', name: 'y', type: 'number', connections: [] },
              { id: 'z_out', name: 'z', type: 'number', connections: [] }
            ]
          }
        ],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      const result = await tester.testBehavior(program);

      expect(result.success).toBe(true);
      expect(result.sensorReadings).toHaveLength(1);
      expect(result.sensorReadings[0].type).toBe('gps');
      expect(result.sensorReadings[0].value).toEqual({ x: 10, y: 20, z: 0 });
    });
  });

  describe('vehicle command tracking', () => {
    it('should track throttle commands', async () => {
      const program = createSimpleProgram();
      const result = await tester.testBehavior(program);

      expect(result.vehicleCommands).toHaveLength(1);
      expect(result.vehicleCommands[0].command).toBe('setThrottle');
      expect(result.vehicleCommands[0].value).toBe(0.5);
      expect(result.vehicleCommands[0].timestamp).toBeGreaterThan(0);
    });

    it('should track multiple vehicle commands', async () => {
      const program: VisualProgram = {
        id: 'multi_command_test',
        name: 'Multi Command Test',
        description: 'Test multiple vehicle commands',
        blocks: [
          {
            id: 'throttle_block',
            type: 'move_forward',
            category: 'action',
            name: 'Move Forward',
            description: 'Move forward',
            position: { x: 100, y: 100 },
            inputs: [
              { id: 'speed_input', name: 'speed', type: 'number', value: 0.3 }
            ],
            outputs: []
          },
          {
            id: 'steering_block',
            type: 'turn_left',
            category: 'action',
            name: 'Turn Left',
            description: 'Turn left',
            position: { x: 100, y: 200 },
            inputs: [
              { id: 'angle_input', name: 'angle', type: 'number', value: 0.2 }
            ],
            outputs: []
          },
          {
            id: 'brake_block',
            type: 'brake',
            category: 'action',
            name: 'Brake',
            description: 'Apply brake',
            position: { x: 100, y: 300 },
            inputs: [
              { id: 'force_input', name: 'force', type: 'number', value: 0.8 }
            ],
            outputs: []
          }
        ],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      const result = await tester.testBehavior(program);

      expect(result.success).toBe(true);
      expect(result.vehicleCommands).toHaveLength(3);
      
      const throttleCmd = result.vehicleCommands.find(cmd => cmd.command === 'setThrottle');
      const steeringCmd = result.vehicleCommands.find(cmd => cmd.command === 'setSteering');
      const brakeCmd = result.vehicleCommands.find(cmd => cmd.command === 'setBrake');
      
      expect(throttleCmd).toBeDefined();
      expect(throttleCmd!.value).toBe(0.3);
      
      expect(steeringCmd).toBeDefined();
      expect(steeringCmd!.value).toBe(-0.2); // Turn left is negative
      
      expect(brakeCmd).toBeDefined();
      expect(brakeCmd!.value).toBe(0.8);
    });
  });

  describe('sensor data updates', () => {
    it('should allow updating sensor data', () => {
      const newSensorData = {
        ultrasonic: { front: 1.5, rear: 2.5 }
      };

      tester.updateSensorData(newSensorData);

      // Test that the updated data is used
      const program = createSensorProgram();
      return tester.testBehavior(program).then(result => {
        expect(result.success).toBe(true);
        expect(result.sensorReadings[0].value).toBe(1.5);
      });
    });
  });

  describe('utility methods', () => {
    it('should get last vehicle command', async () => {
      const program = createSimpleProgram();
      await tester.testBehavior(program);

      const lastCommand = tester.getLastVehicleCommand();
      expect(lastCommand).toBeDefined();
      expect(lastCommand!.command).toBe('setThrottle');

      const lastThrottleCommand = tester.getLastVehicleCommand('setThrottle');
      expect(lastThrottleCommand).toBeDefined();
      expect(lastThrottleCommand!.command).toBe('setThrottle');

      const lastSteeringCommand = tester.getLastVehicleCommand('setSteering');
      expect(lastSteeringCommand).toBeUndefined();
    });

    it('should get command history', async () => {
      const program = createSimpleProgram();
      await tester.testBehavior(program);

      const history = tester.getCommandHistory();
      expect(history).toHaveLength(1);
      expect(history[0].command).toBe('setThrottle');
    });

    it('should get logs', async () => {
      const program = createSensorProgram();
      await tester.testBehavior(program);

      const logs = tester.getLogs();
      expect(logs.length).toBeGreaterThan(0);
      expect(logs.some(log => log.includes('Ultrasonic sensor'))).toBe(true);
    });

    it('should get sensor readings', async () => {
      const program = createSensorProgram();
      await tester.testBehavior(program);

      const readings = tester.getSensorReadings();
      expect(readings).toHaveLength(1);
      expect(readings[0].type).toBe('ultrasonic');
    });
  });
});