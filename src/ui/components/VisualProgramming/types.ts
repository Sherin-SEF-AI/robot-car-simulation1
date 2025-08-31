export interface BlockPosition {
  x: number;
  y: number;
}

export interface BlockConnection {
  blockId: string;
  outputIndex: number;
  inputIndex: number;
}

export interface BlockInput {
  id: string;
  name: string;
  type: 'number' | 'boolean' | 'string' | 'sensor' | 'action';
  value?: any;
  connected?: boolean;
  connectionId?: string;
}

export interface BlockOutput {
  id: string;
  name: string;
  type: 'number' | 'boolean' | 'string' | 'sensor' | 'action';
  connections: string[];
}

export interface ProgrammingBlock {
  id: string;
  type: string;
  category: 'sensor' | 'logic' | 'action' | 'control' | 'math';
  name: string;
  description: string;
  position: BlockPosition;
  inputs: BlockInput[];
  outputs: BlockOutput[];
  properties?: Record<string, any>;
}

export interface BlockConnection {
  id: string;
  fromBlockId: string;
  fromOutputId: string;
  toBlockId: string;
  toInputId: string;
}

export interface VisualProgram {
  id: string;
  name: string;
  description: string;
  blocks: ProgrammingBlock[];
  connections: BlockConnection[];
  createdAt: Date;
  modifiedAt: Date;
}

export interface BlockTemplate {
  type: string;
  category: 'sensor' | 'logic' | 'action' | 'control' | 'math';
  name: string;
  description: string;
  icon: string;
  inputs: Omit<BlockInput, 'id' | 'connected' | 'connectionId'>[];
  outputs: Omit<BlockOutput, 'id' | 'connections'>[];
  defaultProperties?: Record<string, any>;
  codeTemplate: string;
}

export interface ExecutionContext {
  sensorData: Record<string, any>;
  vehicleState: Record<string, any>;
  deltaTime: number;
  timestamp: number;
}

export interface GeneratedCode {
  javascript: string;
  typescript: string;
  dependencies: string[];
}

export interface BehaviorLibraryItem {
  id: string;
  name: string;
  description: string;
  category: string;
  program: VisualProgram;
  thumbnail?: string;
  tags: string[];
}