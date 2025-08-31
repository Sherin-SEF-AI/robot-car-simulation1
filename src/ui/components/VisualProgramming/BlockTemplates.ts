import { BlockTemplate } from './types';

export const BLOCK_TEMPLATES: BlockTemplate[] = [
  // Sensor Blocks
  {
    type: 'ultrasonic_sensor',
    category: 'sensor',
    name: 'Ultrasonic Sensor',
    description: 'Get distance reading from ultrasonic sensor',
    icon: '📡',
    inputs: [
      { name: 'sensor_id', type: 'string', value: 'front' }
    ],
    outputs: [
      { name: 'distance', type: 'number' }
    ],
    codeTemplate: 'const {{outputs.distance}} = sensors.getUltrasonicDistance("{{inputs.sensor_id}}");'
  },
  {
    type: 'camera_sensor',
    category: 'sensor',
    name: 'Camera Sensor',
    description: 'Get camera image data and detected objects',
    icon: '📷',
    inputs: [],
    outputs: [
      { name: 'objects', type: 'string' },
      { name: 'lanes', type: 'boolean' }
    ],
    codeTemplate: `const cameraData = sensors.getCameraData();
const {{outputs.objects}} = cameraData.detectedObjects;
const {{outputs.lanes}} = cameraData.lanesDetected;`
  },
  {
    type: 'gps_sensor',
    category: 'sensor',
    name: 'GPS Sensor',
    description: 'Get current vehicle position',
    icon: '🛰️',
    inputs: [],
    outputs: [
      { name: 'x', type: 'number' },
      { name: 'y', type: 'number' },
      { name: 'z', type: 'number' }
    ],
    codeTemplate: `const position = sensors.getGPSPosition();
const {{outputs.x}} = position.x;
const {{outputs.y}} = position.y;
const {{outputs.z}} = position.z;`
  },

  // Logic Blocks
  {
    type: 'compare',
    category: 'logic',
    name: 'Compare',
    description: 'Compare two values',
    icon: '⚖️',
    inputs: [
      { name: 'a', type: 'number' },
      { name: 'b', type: 'number' },
      { name: 'operator', type: 'string', value: '>' }
    ],
    outputs: [
      { name: 'result', type: 'boolean' }
    ],
    codeTemplate: 'const {{outputs.result}} = {{inputs.a}} {{inputs.operator}} {{inputs.b}};'
  },
  {
    type: 'and',
    category: 'logic',
    name: 'AND',
    description: 'Logical AND operation',
    icon: '&',
    inputs: [
      { name: 'a', type: 'boolean' },
      { name: 'b', type: 'boolean' }
    ],
    outputs: [
      { name: 'result', type: 'boolean' }
    ],
    codeTemplate: 'const {{outputs.result}} = {{inputs.a}} && {{inputs.b}};'
  },
  {
    type: 'or',
    category: 'logic',
    name: 'OR',
    description: 'Logical OR operation',
    icon: '|',
    inputs: [
      { name: 'a', type: 'boolean' },
      { name: 'b', type: 'boolean' }
    ],
    outputs: [
      { name: 'result', type: 'boolean' }
    ],
    codeTemplate: 'const {{outputs.result}} = {{inputs.a}} || {{inputs.b}};'
  },
  {
    type: 'not',
    category: 'logic',
    name: 'NOT',
    description: 'Logical NOT operation',
    icon: '!',
    inputs: [
      { name: 'input', type: 'boolean' }
    ],
    outputs: [
      { name: 'result', type: 'boolean' }
    ],
    codeTemplate: 'const {{outputs.result}} = !{{inputs.input}};'
  },

  // Action Blocks
  {
    type: 'move_forward',
    category: 'action',
    name: 'Move Forward',
    description: 'Move vehicle forward with specified speed',
    icon: '⬆️',
    inputs: [
      { name: 'speed', type: 'number', value: 0.5 }
    ],
    outputs: [],
    codeTemplate: 'vehicle.setThrottle({{inputs.speed}});'
  },
  {
    type: 'move_backward',
    category: 'action',
    name: 'Move Backward',
    description: 'Move vehicle backward with specified speed',
    icon: '⬇️',
    inputs: [
      { name: 'speed', type: 'number', value: 0.5 }
    ],
    outputs: [],
    codeTemplate: 'vehicle.setThrottle(-{{inputs.speed}});'
  },
  {
    type: 'turn_left',
    category: 'action',
    name: 'Turn Left',
    description: 'Turn vehicle left with specified angle',
    icon: '⬅️',
    inputs: [
      { name: 'angle', type: 'number', value: 0.3 }
    ],
    outputs: [],
    codeTemplate: 'vehicle.setSteering(-{{inputs.angle}});'
  },
  {
    type: 'turn_right',
    category: 'action',
    name: 'Turn Right',
    description: 'Turn vehicle right with specified angle',
    icon: '➡️',
    inputs: [
      { name: 'angle', type: 'number', value: 0.3 }
    ],
    outputs: [],
    codeTemplate: 'vehicle.setSteering({{inputs.angle}});'
  },
  {
    type: 'brake',
    category: 'action',
    name: 'Brake',
    description: 'Apply brakes with specified force',
    icon: '🛑',
    inputs: [
      { name: 'force', type: 'number', value: 1.0 }
    ],
    outputs: [],
    codeTemplate: 'vehicle.setBrake({{inputs.force}});'
  },
  {
    type: 'stop',
    category: 'action',
    name: 'Stop',
    description: 'Stop the vehicle completely',
    icon: '⏹️',
    inputs: [],
    outputs: [],
    codeTemplate: `vehicle.setThrottle(0);
vehicle.setSteering(0);
vehicle.setBrake(1.0);`
  },

  // Control Blocks
  {
    type: 'if',
    category: 'control',
    name: 'If',
    description: 'Execute actions if condition is true',
    icon: '❓',
    inputs: [
      { name: 'condition', type: 'boolean' }
    ],
    outputs: [],
    codeTemplate: `if ({{inputs.condition}}) {
  // Then actions go here
} else {
  // Else actions go here
}`
  },
  {
    type: 'while',
    category: 'control',
    name: 'While',
    description: 'Repeat actions while condition is true',
    icon: '🔄',
    inputs: [
      { name: 'condition', type: 'boolean' }
    ],
    outputs: [],
    codeTemplate: `while ({{inputs.condition}}) {
  // Loop actions go here
}`
  },
  {
    type: 'wait',
    category: 'control',
    name: 'Wait',
    description: 'Wait for specified time in seconds',
    icon: '⏱️',
    inputs: [
      { name: 'seconds', type: 'number', value: 1.0 }
    ],
    outputs: [],
    codeTemplate: 'await sleep({{inputs.seconds}} * 1000);'
  },

  // Math Blocks
  {
    type: 'add',
    category: 'math',
    name: 'Add',
    description: 'Add two numbers',
    icon: '➕',
    inputs: [
      { name: 'a', type: 'number' },
      { name: 'b', type: 'number' }
    ],
    outputs: [
      { name: 'result', type: 'number' }
    ],
    codeTemplate: 'const {{outputs.result}} = {{inputs.a}} + {{inputs.b}};'
  },
  {
    type: 'subtract',
    category: 'math',
    name: 'Subtract',
    description: 'Subtract two numbers',
    icon: '➖',
    inputs: [
      { name: 'a', type: 'number' },
      { name: 'b', type: 'number' }
    ],
    outputs: [
      { name: 'result', type: 'number' }
    ],
    codeTemplate: 'const {{outputs.result}} = {{inputs.a}} - {{inputs.b}};'
  },
  {
    type: 'multiply',
    category: 'math',
    name: 'Multiply',
    description: 'Multiply two numbers',
    icon: '✖️',
    inputs: [
      { name: 'a', type: 'number' },
      { name: 'b', type: 'number' }
    ],
    outputs: [
      { name: 'result', type: 'number' }
    ],
    codeTemplate: 'const {{outputs.result}} = {{inputs.a}} * {{inputs.b}};'
  },
  {
    type: 'divide',
    category: 'math',
    name: 'Divide',
    description: 'Divide two numbers',
    icon: '➗',
    inputs: [
      { name: 'a', type: 'number' },
      { name: 'b', type: 'number' }
    ],
    outputs: [
      { name: 'result', type: 'number' }
    ],
    codeTemplate: 'const {{outputs.result}} = {{inputs.a}} / {{inputs.b}};'
  },
  {
    type: 'number',
    category: 'math',
    name: 'Number',
    description: 'A constant number value',
    icon: '🔢',
    inputs: [
      { name: 'value', type: 'number', value: 0 }
    ],
    outputs: [
      { name: 'number', type: 'number' }
    ],
    codeTemplate: 'const {{outputs.number}} = {{inputs.value}};'
  }
];

export const getBlockTemplate = (type: string): BlockTemplate | undefined => {
  return BLOCK_TEMPLATES.find(template => template.type === type);
};

export const getBlocksByCategory = (category: string): BlockTemplate[] => {
  return BLOCK_TEMPLATES.filter(template => template.category === category);
};