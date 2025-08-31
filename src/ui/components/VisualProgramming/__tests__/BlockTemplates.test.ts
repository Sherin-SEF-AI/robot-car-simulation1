import { BLOCK_TEMPLATES, getBlockTemplate, getBlocksByCategory } from '../BlockTemplates';

describe('BlockTemplates', () => {
  describe('BLOCK_TEMPLATES', () => {
    it('should have all required template properties', () => {
      for (const template of BLOCK_TEMPLATES) {
        expect(template.type).toBeDefined();
        expect(template.category).toBeDefined();
        expect(template.name).toBeDefined();
        expect(template.description).toBeDefined();
        expect(template.icon).toBeDefined();
        expect(Array.isArray(template.inputs)).toBe(true);
        expect(Array.isArray(template.outputs)).toBe(true);
        expect(template.codeTemplate).toBeDefined();
      }
    });

    it('should have valid categories', () => {
      const validCategories = ['sensor', 'logic', 'action', 'control', 'math'];
      
      for (const template of BLOCK_TEMPLATES) {
        expect(validCategories).toContain(template.category);
      }
    });

    it('should have valid input/output types', () => {
      const validTypes = ['number', 'boolean', 'string', 'sensor', 'action'];
      
      for (const template of BLOCK_TEMPLATES) {
        for (const input of template.inputs) {
          expect(validTypes).toContain(input.type);
        }
        for (const output of template.outputs) {
          expect(validTypes).toContain(output.type);
        }
      }
    });

    it('should have unique template types', () => {
      const types = BLOCK_TEMPLATES.map(t => t.type);
      const uniqueTypes = [...new Set(types)];
      expect(types.length).toBe(uniqueTypes.length);
    });
  });

  describe('sensor blocks', () => {
    it('should have ultrasonic sensor template', () => {
      const template = getBlockTemplate('ultrasonic_sensor');
      expect(template).toBeDefined();
      expect(template!.category).toBe('sensor');
      expect(template!.outputs.some(o => o.name === 'distance')).toBe(true);
    });

    it('should have camera sensor template', () => {
      const template = getBlockTemplate('camera_sensor');
      expect(template).toBeDefined();
      expect(template!.category).toBe('sensor');
      expect(template!.outputs.some(o => o.name === 'objects')).toBe(true);
      expect(template!.outputs.some(o => o.name === 'lanes')).toBe(true);
    });

    it('should have GPS sensor template', () => {
      const template = getBlockTemplate('gps_sensor');
      expect(template).toBeDefined();
      expect(template!.category).toBe('sensor');
      expect(template!.outputs.some(o => o.name === 'x')).toBe(true);
      expect(template!.outputs.some(o => o.name === 'y')).toBe(true);
      expect(template!.outputs.some(o => o.name === 'z')).toBe(true);
    });
  });

  describe('logic blocks', () => {
    it('should have compare template', () => {
      const template = getBlockTemplate('compare');
      expect(template).toBeDefined();
      expect(template!.category).toBe('logic');
      expect(template!.inputs.some(i => i.name === 'a')).toBe(true);
      expect(template!.inputs.some(i => i.name === 'b')).toBe(true);
      expect(template!.inputs.some(i => i.name === 'operator')).toBe(true);
      expect(template!.outputs.some(o => o.name === 'result')).toBe(true);
    });

    it('should have AND template', () => {
      const template = getBlockTemplate('and');
      expect(template).toBeDefined();
      expect(template!.category).toBe('logic');
      expect(template!.inputs.every(i => i.type === 'boolean')).toBe(true);
      expect(template!.outputs.every(o => o.type === 'boolean')).toBe(true);
    });

    it('should have OR template', () => {
      const template = getBlockTemplate('or');
      expect(template).toBeDefined();
      expect(template!.category).toBe('logic');
      expect(template!.inputs.every(i => i.type === 'boolean')).toBe(true);
      expect(template!.outputs.every(o => o.type === 'boolean')).toBe(true);
    });

    it('should have NOT template', () => {
      const template = getBlockTemplate('not');
      expect(template).toBeDefined();
      expect(template!.category).toBe('logic');
      expect(template!.inputs).toHaveLength(1);
      expect(template!.inputs[0].type).toBe('boolean');
      expect(template!.outputs[0].type).toBe('boolean');
    });
  });

  describe('action blocks', () => {
    it('should have movement action templates', () => {
      const moveForward = getBlockTemplate('move_forward');
      const moveBackward = getBlockTemplate('move_backward');
      const turnLeft = getBlockTemplate('turn_left');
      const turnRight = getBlockTemplate('turn_right');

      expect(moveForward).toBeDefined();
      expect(moveBackward).toBeDefined();
      expect(turnLeft).toBeDefined();
      expect(turnRight).toBeDefined();

      expect(moveForward!.category).toBe('action');
      expect(moveBackward!.category).toBe('action');
      expect(turnLeft!.category).toBe('action');
      expect(turnRight!.category).toBe('action');
    });

    it('should have brake and stop templates', () => {
      const brake = getBlockTemplate('brake');
      const stop = getBlockTemplate('stop');

      expect(brake).toBeDefined();
      expect(stop).toBeDefined();
      expect(brake!.category).toBe('action');
      expect(stop!.category).toBe('action');
    });

    it('should have correct code templates for actions', () => {
      const moveForward = getBlockTemplate('move_forward');
      expect(moveForward!.codeTemplate).toContain('vehicle.setThrottle');

      const turnLeft = getBlockTemplate('turn_left');
      expect(turnLeft!.codeTemplate).toContain('vehicle.setSteering');

      const brake = getBlockTemplate('brake');
      expect(brake!.codeTemplate).toContain('vehicle.setBrake');
    });
  });

  describe('control blocks', () => {
    it('should have if template', () => {
      const template = getBlockTemplate('if');
      expect(template).toBeDefined();
      expect(template!.category).toBe('control');
      expect(template!.inputs.some(i => i.name === 'condition')).toBe(true);
      expect(template!.outputs).toHaveLength(0); // Simplified control blocks have no outputs
    });

    it('should have while template', () => {
      const template = getBlockTemplate('while');
      expect(template).toBeDefined();
      expect(template!.category).toBe('control');
      expect(template!.inputs.some(i => i.name === 'condition')).toBe(true);
      expect(template!.outputs).toHaveLength(0); // Simplified control blocks have no outputs
    });

    it('should have wait template', () => {
      const template = getBlockTemplate('wait');
      expect(template).toBeDefined();
      expect(template!.category).toBe('control');
      expect(template!.inputs.some(i => i.name === 'seconds')).toBe(true);
    });
  });

  describe('math blocks', () => {
    it('should have arithmetic operation templates', () => {
      const add = getBlockTemplate('add');
      const subtract = getBlockTemplate('subtract');
      const multiply = getBlockTemplate('multiply');
      const divide = getBlockTemplate('divide');

      expect(add).toBeDefined();
      expect(subtract).toBeDefined();
      expect(multiply).toBeDefined();
      expect(divide).toBeDefined();

      [add, subtract, multiply, divide].forEach(template => {
        expect(template!.category).toBe('math');
        expect(template!.inputs).toHaveLength(2);
        expect(template!.inputs.every(i => i.type === 'number')).toBe(true);
        expect(template!.outputs).toHaveLength(1);
        expect(template!.outputs[0].type).toBe('number');
      });
    });

    it('should have number template', () => {
      const template = getBlockTemplate('number');
      expect(template).toBeDefined();
      expect(template!.category).toBe('math');
      expect(template!.inputs).toHaveLength(1);
      expect(template!.inputs[0].name).toBe('value');
      expect(template!.outputs).toHaveLength(1);
      expect(template!.outputs[0].type).toBe('number');
    });

    it('should have correct math code templates', () => {
      const add = getBlockTemplate('add');
      expect(add!.codeTemplate).toContain('+');

      const subtract = getBlockTemplate('subtract');
      expect(subtract!.codeTemplate).toContain('-');

      const multiply = getBlockTemplate('multiply');
      expect(multiply!.codeTemplate).toContain('*');

      const divide = getBlockTemplate('divide');
      expect(divide!.codeTemplate).toContain('/');
    });
  });

  describe('getBlockTemplate', () => {
    it('should return template for valid type', () => {
      const template = getBlockTemplate('ultrasonic_sensor');
      expect(template).toBeDefined();
      expect(template!.type).toBe('ultrasonic_sensor');
    });

    it('should return undefined for invalid type', () => {
      const template = getBlockTemplate('invalid_type');
      expect(template).toBeUndefined();
    });
  });

  describe('getBlocksByCategory', () => {
    it('should return blocks for valid category', () => {
      const sensorBlocks = getBlocksByCategory('sensor');
      expect(sensorBlocks.length).toBeGreaterThan(0);
      expect(sensorBlocks.every(b => b.category === 'sensor')).toBe(true);
    });

    it('should return empty array for invalid category', () => {
      const blocks = getBlocksByCategory('invalid_category');
      expect(blocks).toHaveLength(0);
    });

    it('should return all categories', () => {
      const categories = ['sensor', 'logic', 'action', 'control', 'math'];
      
      for (const category of categories) {
        const blocks = getBlocksByCategory(category);
        expect(blocks.length).toBeGreaterThan(0);
      }
    });
  });

  describe('code template validation', () => {
    it('should have valid placeholder syntax in code templates', () => {
      for (const template of BLOCK_TEMPLATES) {
        const codeTemplate = template.codeTemplate;
        
        // Check for input placeholders
        for (const input of template.inputs) {
          const placeholder = `{{inputs.${input.name}}}`;
          if (codeTemplate.includes(placeholder)) {
            // Placeholder should be properly formatted
            expect(placeholder).toMatch(/^\{\{inputs\.\w+\}\}$/);
          }
        }
        
        // Check for output placeholders
        for (const output of template.outputs) {
          const placeholder = `{{outputs.${output.name}}}`;
          if (codeTemplate.includes(placeholder)) {
            // Placeholder should be properly formatted
            expect(placeholder).toMatch(/^\{\{outputs\.\w+\}\}$/);
          }
        }
      }
    });

    it('should have consistent input/output references', () => {
      for (const template of BLOCK_TEMPLATES) {
        const codeTemplate = template.codeTemplate;
        
        // Extract all input placeholders from code template
        const inputMatches = codeTemplate.match(/\{\{inputs\.(\w+)\}\}/g) || [];
        const inputNames = inputMatches.map(match => 
          match.replace(/\{\{inputs\.(\w+)\}\}/, '$1')
        );
        
        // Extract all output placeholders from code template
        const outputMatches = codeTemplate.match(/\{\{outputs\.(\w+)\}\}/g) || [];
        const outputNames = outputMatches.map(match => 
          match.replace(/\{\{outputs\.(\w+)\}\}/, '$1')
        );
        
        // All referenced inputs should exist in template
        for (const inputName of inputNames) {
          expect(template.inputs.some(i => i.name === inputName)).toBe(true);
        }
        
        // All referenced outputs should exist in template
        for (const outputName of outputNames) {
          expect(template.outputs.some(o => o.name === outputName)).toBe(true);
        }
      }
    });
  });
});