import { VisualProgram, ExecutionContext, GeneratedCode } from './types';
import { CodeGenerator } from './CodeGenerator';

export interface TestResult {
  success: boolean;
  error?: string;
  executionTime: number;
  logs: string[];
  sensorReadings: Record<string, any>[];
  vehicleCommands: VehicleCommand[];
}

export interface VehicleCommand {
  timestamp: number;
  command: 'setThrottle' | 'setSteering' | 'setBrake';
  value: number;
}

export interface MockSensorData {
  ultrasonic: Record<string, number>;
  camera: {
    detectedObjects: string[];
    lanesDetected: boolean;
  };
  gps: {
    x: number;
    y: number;
    z: number;
  };
}

export class BehaviorTester {
  private mockSensors: MockSensorData;
  private vehicleCommands: VehicleCommand[] = [];
  private logs: string[] = [];
  private sensorReadings: Record<string, any>[] = [];

  constructor(mockSensorData?: Partial<MockSensorData>) {
    this.mockSensors = {
      ultrasonic: { front: 5.0, rear: 3.0, left: 2.5, right: 4.0 },
      camera: {
        detectedObjects: [],
        lanesDetected: true
      },
      gps: { x: 0, y: 0, z: 0 },
      ...mockSensorData
    };
  }

  public async testBehavior(program: VisualProgram, duration: number = 1000): Promise<TestResult> {
    const startTime = Date.now();
    this.vehicleCommands = [];
    this.logs = [];
    this.sensorReadings = [];

    try {
      // Generate code from the program
      const generator = new CodeGenerator(program);
      const generatedCode = generator.generateCode();

      // Validate the program first
      const validationErrors = CodeGenerator.validateProgram(program);
      if (validationErrors.length > 0) {
        return {
          success: false,
          error: `Validation failed: ${validationErrors.join(', ')}`,
          executionTime: Date.now() - startTime,
          logs: this.logs,
          sensorReadings: this.sensorReadings,
          vehicleCommands: this.vehicleCommands
        };
      }

      // Create mock execution environment
      const mockSensorArray = this.createMockSensorArray();
      const mockVehicle = this.createMockVehicle();
      const mockContext = this.createMockContext();

      // Execute the generated code
      await this.executeGeneratedCode(generatedCode, mockSensorArray, mockVehicle, mockContext);

      return {
        success: true,
        executionTime: Date.now() - startTime,
        logs: this.logs,
        sensorReadings: this.sensorReadings,
        vehicleCommands: this.vehicleCommands
      };

    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        executionTime: Date.now() - startTime,
        logs: this.logs,
        sensorReadings: this.sensorReadings,
        vehicleCommands: this.vehicleCommands
      };
    }
  }

  private createMockSensorArray() {
    return {
      getUltrasonicDistance: (sensorId: string): number => {
        const distance = this.mockSensors.ultrasonic[sensorId] || 0;
        this.logs.push(`Ultrasonic sensor ${sensorId}: ${distance}m`);
        this.sensorReadings.push({ type: 'ultrasonic', sensorId, value: distance, timestamp: Date.now() });
        return distance;
      },

      getCameraData: () => {
        const data = this.mockSensors.camera;
        this.logs.push(`Camera: objects=${data.detectedObjects.join(',')}, lanes=${data.lanesDetected}`);
        this.sensorReadings.push({ type: 'camera', value: data, timestamp: Date.now() });
        return data;
      },

      getGPSPosition: () => {
        const position = this.mockSensors.gps;
        this.logs.push(`GPS: (${position.x}, ${position.y}, ${position.z})`);
        this.sensorReadings.push({ type: 'gps', value: position, timestamp: Date.now() });
        return position;
      }
    };
  }

  private createMockVehicle() {
    return {
      setThrottle: (value: number) => {
        this.logs.push(`Vehicle: setThrottle(${value})`);
        this.vehicleCommands.push({
          timestamp: Date.now(),
          command: 'setThrottle',
          value
        });
      },

      setSteering: (value: number) => {
        this.logs.push(`Vehicle: setSteering(${value})`);
        this.vehicleCommands.push({
          timestamp: Date.now(),
          command: 'setSteering',
          value
        });
      },

      setBrake: (value: number) => {
        this.logs.push(`Vehicle: setBrake(${value})`);
        this.vehicleCommands.push({
          timestamp: Date.now(),
          command: 'setBrake',
          value
        });
      }
    };
  }

  private createMockContext(): ExecutionContext {
    return {
      sensorData: {},
      vehicleState: {},
      deltaTime: 16.67, // ~60 FPS
      timestamp: Date.now()
    };
  }

  private async executeGeneratedCode(
    generatedCode: GeneratedCode,
    sensors: any,
    vehicle: any,
    context: ExecutionContext
  ): Promise<void> {
    // Create a safe execution environment
    const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
    
    // Create a function from the generated JavaScript code
    // Remove the function declaration and the sleep declaration since we provide it
    let functionBody = generatedCode.javascript
      .replace('export function executeVisualProgram(sensors, vehicle, context) {', '')
      .replace(/}\s*$/, '') // Remove the closing brace
      .replace(/const sleep = \(ms\) => new Promise\(resolve => setTimeout\(resolve, ms\)\);/, ''); // Remove duplicate sleep declaration

    // Create and execute the function
    const executeFunction = new Function('sensors', 'vehicle', 'context', 'sleep', functionBody);
    
    try {
      await executeFunction(sensors, vehicle, context, sleep);
    } catch (error) {
      this.logs.push(`Execution error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      throw error;
    }
  }

  public updateSensorData(sensorData: Partial<MockSensorData>): void {
    this.mockSensors = { ...this.mockSensors, ...sensorData };
  }

  public getLastVehicleCommand(commandType?: 'setThrottle' | 'setSteering' | 'setBrake'): VehicleCommand | undefined {
    if (commandType) {
      return this.vehicleCommands.filter(cmd => cmd.command === commandType).pop();
    }
    return this.vehicleCommands[this.vehicleCommands.length - 1];
  }

  public getCommandHistory(): VehicleCommand[] {
    return [...this.vehicleCommands];
  }

  public getLogs(): string[] {
    return [...this.logs];
  }

  public getSensorReadings(): Record<string, any>[] {
    return [...this.sensorReadings];
  }
}