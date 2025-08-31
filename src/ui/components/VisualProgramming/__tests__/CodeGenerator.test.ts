import { CodeGenerator } from '../CodeGenerator';
import { VisualProgram, ProgrammingBlock, BlockConnection } from '../types';

describe('CodeGenerator', () => {
  const createTestProgram = (): VisualProgram => ({
    id: 'test_program',
    name: 'Test Program',
    description: 'Test program for code generation',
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
          { id: 'distance_out', name: 'distance', type: 'number', connections: ['conn1'] }
        ]
      },
      {
        id: 'threshold_block',
        type: 'number',
        category: 'math',
        name: 'Threshold',
        description: 'Distance threshold',
        position: { x: 100, y: 200 },
        inputs: [
          { id: 'value_in', name: 'value', type: 'number', value: 2.0 }
        ],
        outputs: [
          { id: 'number_out', name: 'number', type: 'number', connections: ['conn2'] }
        ]
      },
      {
        id: 'compare_block',
        type: 'compare',
        category: 'logic',
        name: 'Compare',
        description: 'Compare distance to threshold',
        position: { x: 300, y: 150 },
        inputs: [
          { id: 'a_in', name: 'a', type: 'number', connected: true, connectionId: 'conn1' },
          { id: 'b_in', name: 'b', type: 'number', connected: true, connectionId: 'conn2' },
          { id: 'op_in', name: 'operator', type: 'string', value: '>' }
        ],
        outputs: [
          { id: 'result_out', name: 'result', type: 'boolean', connections: ['conn3'] }
        ]
      },
      {
        id: 'action_block',
        type: 'move_forward',
        category: 'action',
        name: 'Move Forward',
        description: 'Move vehicle forward',
        position: { x: 500, y: 150 },
        inputs: [
          { id: 'speed_in', name: 'speed', type: 'number', value: 0.5 }
        ],
        outputs: []
      }
    ],
    connections: [
      {
        id: 'conn1',
        fromBlockId: 'sensor_block',
        fromOutputId: 'distance_out',
        toBlockId: 'compare_block',
        toInputId: 'a_in'
      },
      {
        id: 'conn2',
        fromBlockId: 'threshold_block',
        fromOutputId: 'number_out',
        toBlockId: 'compare_block',
        toInputId: 'b_in'
      }
    ],
    createdAt: new Date(),
    modifiedAt: new Date()
  });

  describe('generateCode', () => {
    it('should generate valid JavaScript code', () => {
      const program = createTestProgram();
      const generator = new CodeGenerator(program);
      const result = generator.generateCode();

      expect(result.javascript).toContain('export function executeVisualProgram');
      expect(result.javascript).toContain('sensors.getUltrasonicDistance("front")');
      expect(result.javascript).toContain('const var_1 = 2');
      expect(result.javascript).toContain('var_0 > var_1');
      expect(result.javascript).toContain('vehicle.setThrottle(0.5)');
    });

    it('should generate valid TypeScript code', () => {
      const program = createTestProgram();
      const generator = new CodeGenerator(program);
      const result = generator.generateCode();

      expect(result.typescript).toContain('import { SensorArray }');
      expect(result.typescript).toContain('import { Vehicle }');
      expect(result.typescript).toContain('import { ExecutionContext }');
      expect(result.typescript).toContain('sensors: SensorArray, vehicle: Vehicle, context: ExecutionContext');
    });

    it('should extract correct dependencies', () => {
      const program = createTestProgram();
      const generator = new CodeGenerator(program);
      const result = generator.generateCode();

      expect(result.dependencies).toContain('SensorArray');
      expect(result.dependencies).toContain('Vehicle');
    });

    it('should handle blocks with no connections', () => {
      const program: VisualProgram = {
        id: 'simple_program',
        name: 'Simple Program',
        description: 'Simple test program',
        blocks: [
          {
            id: 'action_block',
            type: 'move_forward',
            category: 'action',
            name: 'Move Forward',
            description: 'Move vehicle forward',
            position: { x: 100, y: 100 },
            inputs: [
              { id: 'speed_in', name: 'speed', type: 'number', value: 0.3 }
            ],
            outputs: []
          }
        ],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      const generator = new CodeGenerator(program);
      const result = generator.generateCode();

      expect(result.javascript).toContain('vehicle.setThrottle(0.3)');
    });
  });

  describe('validateProgram', () => {
    it('should validate a correct program', () => {
      const program = createTestProgram();
      const errors = CodeGenerator.validateProgram(program);

      expect(errors).toHaveLength(0);
    });

    it('should detect circular dependencies', () => {
      const program: VisualProgram = {
        id: 'circular_program',
        name: 'Circular Program',
        description: 'Program with circular dependency',
        blocks: [
          {
            id: 'block1',
            type: 'add',
            category: 'math',
            name: 'Add 1',
            description: 'Add operation',
            position: { x: 100, y: 100 },
            inputs: [
              { id: 'a1', name: 'a', type: 'number', connected: true, connectionId: 'conn2' },
              { id: 'b1', name: 'b', type: 'number', value: 1 }
            ],
            outputs: [
              { id: 'result1', name: 'result', type: 'number', connections: ['conn1'] }
            ]
          },
          {
            id: 'block2',
            type: 'add',
            category: 'math',
            name: 'Add 2',
            description: 'Add operation',
            position: { x: 300, y: 100 },
            inputs: [
              { id: 'a2', name: 'a', type: 'number', connected: true, connectionId: 'conn1' },
              { id: 'b2', name: 'b', type: 'number', value: 1 }
            ],
            outputs: [
              { id: 'result2', name: 'result', type: 'number', connections: ['conn2'] }
            ]
          }
        ],
        connections: [
          {
            id: 'conn1',
            fromBlockId: 'block1',
            fromOutputId: 'result1',
            toBlockId: 'block2',
            toInputId: 'a2'
          },
          {
            id: 'conn2',
            fromBlockId: 'block2',
            fromOutputId: 'result2',
            toBlockId: 'block1',
            toInputId: 'a1'
          }
        ],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      const errors = CodeGenerator.validateProgram(program);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0]).toContain('Circular dependency');
    });

    it('should detect unconnected required inputs', () => {
      const program: VisualProgram = {
        id: 'incomplete_program',
        name: 'Incomplete Program',
        description: 'Program with unconnected inputs',
        blocks: [
          {
            id: 'compare_block',
            type: 'compare',
            category: 'logic',
            name: 'Compare',
            description: 'Compare operation',
            position: { x: 100, y: 100 },
            inputs: [
              { id: 'a_in', name: 'a', type: 'number' }, // No value and not connected
              { id: 'b_in', name: 'b', type: 'number', value: 5 },
              { id: 'op_in', name: 'operator', type: 'string', value: '>' }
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

      const errors = CodeGenerator.validateProgram(program);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some(error => error.includes('unconnected required input'))).toBe(true);
    });

    it('should detect type mismatches', () => {
      const program: VisualProgram = {
        id: 'type_mismatch_program',
        name: 'Type Mismatch Program',
        description: 'Program with type mismatches',
        blocks: [
          {
            id: 'number_block',
            type: 'number',
            category: 'math',
            name: 'Number',
            description: 'Number value',
            position: { x: 100, y: 100 },
            inputs: [
              { id: 'value_in', name: 'value', type: 'number', value: 42 }
            ],
            outputs: [
              { id: 'number_out', name: 'number', type: 'number', connections: ['conn1'] }
            ]
          },
          {
            id: 'and_block',
            type: 'and',
            category: 'logic',
            name: 'AND',
            description: 'Logical AND',
            position: { x: 300, y: 100 },
            inputs: [
              { id: 'a_in', name: 'a', type: 'boolean', connected: true, connectionId: 'conn1' }, // Type mismatch
              { id: 'b_in', name: 'b', type: 'boolean', value: true }
            ],
            outputs: [
              { id: 'result_out', name: 'result', type: 'boolean', connections: [] }
            ]
          }
        ],
        connections: [
          {
            id: 'conn1',
            fromBlockId: 'number_block',
            fromOutputId: 'number_out',
            toBlockId: 'and_block',
            toInputId: 'a_in'
          }
        ],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      const errors = CodeGenerator.validateProgram(program);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors.some(error => error.includes('Type mismatch'))).toBe(true);
    });
  });

  describe('execution order calculation', () => {
    it('should calculate correct execution order for linear flow', () => {
      const program = createTestProgram();
      const generator = new CodeGenerator(program);
      const result = generator.generateCode();

      // The sensor and threshold blocks should come before the compare block
      const sensorIndex = result.javascript.indexOf('sensors.getUltrasonicDistance');
      const thresholdIndex = result.javascript.indexOf('const var_1 = 2');
      const compareIndex = result.javascript.indexOf('var_0 > var_1');

      expect(sensorIndex).toBeLessThan(compareIndex);
      expect(thresholdIndex).toBeLessThan(compareIndex);
    });

    it('should handle disconnected blocks', () => {
      const program: VisualProgram = {
        id: 'disconnected_program',
        name: 'Disconnected Program',
        description: 'Program with disconnected blocks',
        blocks: [
          {
            id: 'block1',
            type: 'move_forward',
            category: 'action',
            name: 'Move Forward 1',
            description: 'First move',
            position: { x: 100, y: 100 },
            inputs: [
              { id: 'speed1', name: 'speed', type: 'number', value: 0.3 }
            ],
            outputs: []
          },
          {
            id: 'block2',
            type: 'move_forward',
            category: 'action',
            name: 'Move Forward 2',
            description: 'Second move',
            position: { x: 300, y: 100 },
            inputs: [
              { id: 'speed2', name: 'speed', type: 'number', value: 0.5 }
            ],
            outputs: []
          }
        ],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      };

      const generator = new CodeGenerator(program);
      const result = generator.generateCode();

      expect(result.javascript).toContain('vehicle.setThrottle(0.3)');
      expect(result.javascript).toContain('vehicle.setThrottle(0.5)');
    });
  });
});