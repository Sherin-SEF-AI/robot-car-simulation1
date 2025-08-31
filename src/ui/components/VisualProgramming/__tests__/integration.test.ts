import { CodeGenerator } from '../CodeGenerator';
import { BehaviorLibrary } from '../BehaviorLibrary';
import { getBlockTemplate } from '../BlockTemplates';
import { VisualProgram, ProgrammingBlock, BlockConnection } from '../types';

describe('Visual Programming Integration', () => {
  let behaviorLibrary: BehaviorLibrary;

  beforeEach(() => {
    // Reset singleton for testing
    (BehaviorLibrary as any).instance = undefined;
    behaviorLibrary = BehaviorLibrary.getInstance();
  });

  describe('end-to-end behavior creation and execution', () => {
    it('should create, validate, and generate code for a complete behavior', () => {
      // Create a complete obstacle avoidance behavior
      const program: VisualProgram = {
        id: 'integration_test',
        name: 'Integration Test Behavior',
        description: 'Complete obstacle avoidance behavior for testing',
        blocks: [],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      // Add sensor block
      const sensorTemplate = getBlockTemplate('ultrasonic_sensor')!;
      const sensorBlock: ProgrammingBlock = {
        id: 'sensor_1',
        type: sensorTemplate.type,
        category: sensorTemplate.category,
        name: sensorTemplate.name,
        description: sensorTemplate.description,
        position: { x: 100, y: 100 },
        inputs: [
          { id: 'sensor_id_1', name: 'sensor_id', type: 'string', value: 'front' }
        ],
        outputs: [
          { id: 'distance_1', name: 'distance', type: 'number', connections: ['conn_1'] }
        ]
      };

      // Add threshold block
      const numberTemplate = getBlockTemplate('number')!;
      const thresholdBlock: ProgrammingBlock = {
        id: 'threshold_1',
        type: numberTemplate.type,
        category: numberTemplate.category,
        name: 'Safety Threshold',
        description: 'Minimum safe distance',
        position: { x: 100, y: 200 },
        inputs: [
          { id: 'value_1', name: 'value', type: 'number', value: 2.0 }
        ],
        outputs: [
          { id: 'number_1', name: 'number', type: 'number', connections: ['conn_2'] }
        ]
      };

      // Add compare block
      const compareTemplate = getBlockTemplate('compare')!;
      const compareBlock: ProgrammingBlock = {
        id: 'compare_1',
        type: compareTemplate.type,
        category: compareTemplate.category,
        name: compareTemplate.name,
        description: compareTemplate.description,
        position: { x: 300, y: 150 },
        inputs: [
          { id: 'a_1', name: 'a', type: 'number', connected: true, connectionId: 'conn_1' },
          { id: 'b_1', name: 'b', type: 'number', connected: true, connectionId: 'conn_2' },
          { id: 'op_1', name: 'operator', type: 'string', value: '>' }
        ],
        outputs: [
          { id: 'result_1', name: 'result', type: 'boolean', connections: ['conn_3'] }
        ]
      };

      // Add if block
      const ifTemplate = getBlockTemplate('if')!;
      const ifBlock: ProgrammingBlock = {
        id: 'if_1',
        type: ifTemplate.type,
        category: ifTemplate.category,
        name: ifTemplate.name,
        description: ifTemplate.description,
        position: { x: 500, y: 150 },
        inputs: [
          { id: 'condition_1', name: 'condition', type: 'boolean', connected: true, connectionId: 'conn_3' }
        ],
        outputs: []
      };

      // Add forward movement block
      const forwardTemplate = getBlockTemplate('move_forward')!;
      const forwardBlock: ProgrammingBlock = {
        id: 'forward_1',
        type: forwardTemplate.type,
        category: forwardTemplate.category,
        name: forwardTemplate.name,
        description: forwardTemplate.description,
        position: { x: 700, y: 100 },
        inputs: [
          { id: 'speed_1', name: 'speed', type: 'number', value: 0.5 }
        ],
        outputs: []
      };

      // Add turn block
      const turnTemplate = getBlockTemplate('turn_right')!;
      const turnBlock: ProgrammingBlock = {
        id: 'turn_1',
        type: turnTemplate.type,
        category: turnTemplate.category,
        name: turnTemplate.name,
        description: turnTemplate.description,
        position: { x: 700, y: 200 },
        inputs: [
          { id: 'angle_1', name: 'angle', type: 'number', value: 0.5 }
        ],
        outputs: []
      };

      // Add all blocks to program
      program.blocks = [sensorBlock, thresholdBlock, compareBlock, ifBlock, forwardBlock, turnBlock];

      // Create connections
      const connections: BlockConnection[] = [
        {
          id: 'conn_1',
          fromBlockId: 'sensor_1',
          fromOutputId: 'distance_1',
          toBlockId: 'compare_1',
          toInputId: 'a_1'
        },
        {
          id: 'conn_2',
          fromBlockId: 'threshold_1',
          fromOutputId: 'number_1',
          toBlockId: 'compare_1',
          toInputId: 'b_1'
        },
        {
          id: 'conn_3',
          fromBlockId: 'compare_1',
          fromOutputId: 'result_1',
          toBlockId: 'if_1',
          toInputId: 'condition_1'
        },

      ];

      program.connections = connections;

      // Validate the program
      const validationErrors = CodeGenerator.validateProgram(program);
      expect(validationErrors).toHaveLength(0);

      // Generate code
      const generator = new CodeGenerator(program);
      const generatedCode = generator.generateCode();

      // Verify generated code contains expected elements
      expect(generatedCode.javascript).toContain('sensors.getUltrasonicDistance("front")');
      expect(generatedCode.javascript).toContain('const var_1 = 2');
      expect(generatedCode.javascript).toContain('var_0 > var_1');
      expect(generatedCode.javascript).toContain('if (var_2)');
      expect(generatedCode.javascript).toContain('vehicle.setThrottle(0.5)');
      expect(generatedCode.javascript).toContain('vehicle.setSteering(0.5)');

      // Verify TypeScript code has proper imports
      expect(generatedCode.typescript).toContain('import { SensorArray }');
      expect(generatedCode.typescript).toContain('import { Vehicle }');
      expect(generatedCode.typescript).toContain('import { ExecutionContext }');

      // Verify dependencies
      expect(generatedCode.dependencies).toContain('SensorArray');
      expect(generatedCode.dependencies).toContain('Vehicle');
    });

    it('should work with default behaviors from library', () => {
      // Get a default behavior
      const obstacleAvoidanceBehavior = behaviorLibrary.getBehavior('obstacle_avoidance');
      expect(obstacleAvoidanceBehavior).toBeDefined();

      const program = obstacleAvoidanceBehavior!.program;

      // Validate the default behavior
      const validationErrors = CodeGenerator.validateProgram(program);
      expect(validationErrors).toHaveLength(0);

      // Generate code from default behavior
      const generator = new CodeGenerator(program);
      const generatedCode = generator.generateCode();

      // Verify the code is generated successfully
      expect(generatedCode.javascript).toContain('export function executeVisualProgram');
      expect(generatedCode.typescript).toContain('import { SensorArray }');
      expect(generatedCode.dependencies.length).toBeGreaterThan(0);
    });

    it('should handle complex multi-sensor behaviors', () => {
      // Create a behavior that uses multiple sensors
      const program: VisualProgram = {
        id: 'multi_sensor_test',
        name: 'Multi-Sensor Test',
        description: 'Behavior using multiple sensor types',
        blocks: [],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      // Add ultrasonic sensor
      const ultrasonicBlock: ProgrammingBlock = {
        id: 'ultrasonic_1',
        type: 'ultrasonic_sensor',
        category: 'sensor',
        name: 'Front Ultrasonic',
        description: 'Front distance sensor',
        position: { x: 100, y: 100 },
        inputs: [
          { id: 'sensor_id_1', name: 'sensor_id', type: 'string', value: 'front' }
        ],
        outputs: [
          { id: 'distance_1', name: 'distance', type: 'number', connections: ['conn_1'] }
        ]
      };

      // Add camera sensor
      const cameraBlock: ProgrammingBlock = {
        id: 'camera_1',
        type: 'camera_sensor',
        category: 'sensor',
        name: 'Front Camera',
        description: 'Front camera sensor',
        position: { x: 100, y: 200 },
        inputs: [],
        outputs: [
          { id: 'objects_1', name: 'objects', type: 'string', connections: [] },
          { id: 'lanes_1', name: 'lanes', type: 'boolean', connections: ['conn_2'] }
        ]
      };

      // Add GPS sensor
      const gpsBlock: ProgrammingBlock = {
        id: 'gps_1',
        type: 'gps_sensor',
        category: 'sensor',
        name: 'GPS',
        description: 'GPS position sensor',
        position: { x: 100, y: 300 },
        inputs: [],
        outputs: [
          { id: 'x_1', name: 'x', type: 'number', connections: [] },
          { id: 'y_1', name: 'y', type: 'number', connections: [] },
          { id: 'z_1', name: 'z', type: 'number', connections: [] }
        ]
      };

      // Add logic to combine sensor data
      const andBlock: ProgrammingBlock = {
        id: 'and_1',
        type: 'and',
        category: 'logic',
        name: 'Combine Conditions',
        description: 'Combine distance and lane detection',
        position: { x: 300, y: 150 },
        inputs: [
          { id: 'a_1', name: 'a', type: 'boolean', connected: true, connectionId: 'conn_1' },
          { id: 'b_1', name: 'b', type: 'boolean', connected: true, connectionId: 'conn_2' }
        ],
        outputs: [
          { id: 'result_1', name: 'result', type: 'boolean', connections: ['conn_3'] }
        ]
      };

      // Add action based on combined sensor data
      const actionBlock: ProgrammingBlock = {
        id: 'action_1',
        type: 'move_forward',
        category: 'action',
        name: 'Safe Forward Movement',
        description: 'Move forward when safe',
        position: { x: 500, y: 150 },
        inputs: [
          { id: 'speed_1', name: 'speed', type: 'number', value: 0.4 }
        ],
        outputs: []
      };

      program.blocks = [ultrasonicBlock, cameraBlock, gpsBlock, andBlock, actionBlock];

      // Note: This creates a simplified connection structure for testing
      // In a real scenario, we'd need proper type conversion blocks
      program.connections = [
        {
          id: 'conn_2',
          fromBlockId: 'camera_1',
          fromOutputId: 'lanes_1',
          toBlockId: 'and_1',
          toInputId: 'b_1'
        },
        {
          id: 'conn_3',
          fromBlockId: 'and_1',
          fromOutputId: 'result_1',
          toBlockId: 'action_1',
          toInputId: 'speed_1'
        }
      ];

      // Generate code
      const generator = new CodeGenerator(program);
      const generatedCode = generator.generateCode();

      // Verify all sensor types are used
      expect(generatedCode.javascript).toContain('sensors.getUltrasonicDistance');
      expect(generatedCode.javascript).toContain('sensors.getCameraData');
      expect(generatedCode.javascript).toContain('sensors.getGPSPosition');
      expect(generatedCode.javascript).toContain('vehicle.setThrottle');
    });
  });

  describe('behavior library integration with code generation', () => {
    it('should generate valid code for all default behaviors', () => {
      const allBehaviors = behaviorLibrary.getAllBehaviors();
      
      for (const behavior of allBehaviors) {
        // Validate each behavior
        const validationErrors = CodeGenerator.validateProgram(behavior.program);
        expect(validationErrors).toHaveLength(0);

        // Generate code for each behavior
        const generator = new CodeGenerator(behavior.program);
        const generatedCode = generator.generateCode();

        // Verify basic code structure
        expect(generatedCode.javascript).toContain('export function executeVisualProgram');
        expect(generatedCode.typescript).toContain('import');
        expect(Array.isArray(generatedCode.dependencies)).toBe(true);
      }
    });

    it('should maintain behavior consistency after export/import', () => {
      const originalBehavior = behaviorLibrary.getBehavior('simple_forward');
      expect(originalBehavior).toBeDefined();

      // Export behavior
      const exportedJson = behaviorLibrary.exportBehavior('simple_forward');
      expect(exportedJson).toBeDefined();

      // Import as new behavior
      const success = behaviorLibrary.importBehavior(exportedJson!);
      expect(success).toBe(true);

      // Generate code from original
      const originalGenerator = new CodeGenerator(originalBehavior!.program);
      const originalCode = originalGenerator.generateCode();

      // The imported behavior should generate the same code
      const importedBehavior = behaviorLibrary.getBehavior('simple_forward');
      const importedGenerator = new CodeGenerator(importedBehavior!.program);
      const importedCode = importedGenerator.generateCode();

      expect(originalCode.javascript).toBe(importedCode.javascript);
      expect(originalCode.typescript).toBe(importedCode.typescript);
    });
  });

  describe('error handling and edge cases', () => {
    it('should handle empty programs gracefully', () => {
      const emptyProgram: VisualProgram = {
        id: 'empty',
        name: 'Empty Program',
        description: 'Empty program',
        blocks: [],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      const validationErrors = CodeGenerator.validateProgram(emptyProgram);
      expect(validationErrors).toHaveLength(0);

      const generator = new CodeGenerator(emptyProgram);
      const generatedCode = generator.generateCode();

      expect(generatedCode.javascript).toContain('export function executeVisualProgram');
      expect(generatedCode.dependencies).toHaveLength(0);
    });

    it('should handle programs with only disconnected blocks', () => {
      const program: VisualProgram = {
        id: 'disconnected',
        name: 'Disconnected Program',
        description: 'Program with disconnected blocks',
        blocks: [
          {
            id: 'block1',
            type: 'move_forward',
            category: 'action',
            name: 'Move 1',
            description: 'First move',
            position: { x: 100, y: 100 },
            inputs: [
              { id: 'speed1', name: 'speed', type: 'number', value: 0.3 }
            ],
            outputs: []
          },
          {
            id: 'block2',
            type: 'turn_left',
            category: 'action',
            name: 'Turn 1',
            description: 'First turn',
            position: { x: 300, y: 100 },
            inputs: [
              { id: 'angle1', name: 'angle', type: 'number', value: 0.2 }
            ],
            outputs: []
          }
        ],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      const validationErrors = CodeGenerator.validateProgram(program);
      expect(validationErrors).toHaveLength(0);

      const generator = new CodeGenerator(program);
      const generatedCode = generator.generateCode();

      expect(generatedCode.javascript).toContain('vehicle.setThrottle(0.3)');
      expect(generatedCode.javascript).toContain('vehicle.setSteering(-0.2)');
    });

    it('should detect and report complex validation errors', () => {
      const program: VisualProgram = {
        id: 'complex_errors',
        name: 'Complex Error Program',
        description: 'Program with multiple types of errors',
        blocks: [
          {
            id: 'block1',
            type: 'compare',
            category: 'logic',
            name: 'Compare',
            description: 'Compare with missing input',
            position: { x: 100, y: 100 },
            inputs: [
              { id: 'a1', name: 'a', type: 'number' }, // Missing value and connection
              { id: 'b1', name: 'b', type: 'number', value: 5 },
              { id: 'op1', name: 'operator', type: 'string', value: '>' }
            ],
            outputs: [
              { id: 'result1', name: 'result', type: 'boolean', connections: ['invalid_conn'] }
            ]
          }
        ],
        connections: [
          {
            id: 'invalid_conn',
            fromBlockId: 'block1',
            fromOutputId: 'result1',
            toBlockId: 'nonexistent_block',
            toInputId: 'nonexistent_input'
          }
        ],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      const validationErrors = CodeGenerator.validateProgram(program);
      expect(validationErrors.length).toBeGreaterThan(0);
      
      // Should detect unconnected input
      expect(validationErrors.some(error => error.includes('unconnected required input'))).toBe(true);
      
      // Should detect invalid connection
      expect(validationErrors.some(error => error.includes('Invalid connection'))).toBe(true);
    });
  });
});