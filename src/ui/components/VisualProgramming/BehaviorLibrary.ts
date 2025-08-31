import { BehaviorLibraryItem, VisualProgram } from './types';

export class BehaviorLibrary {
  private static instance: BehaviorLibrary;
  private behaviors: Map<string, BehaviorLibraryItem> = new Map();

  private constructor() {
    this.initializeDefaultBehaviors();
  }

  public static getInstance(): BehaviorLibrary {
    if (!BehaviorLibrary.instance) {
      BehaviorLibrary.instance = new BehaviorLibrary();
    }
    return BehaviorLibrary.instance;
  }

  private initializeDefaultBehaviors(): void {
    // Simple Forward Movement
    this.addBehavior({
      id: 'simple_forward',
      name: 'Simple Forward Movement',
      description: 'Move forward at constant speed',
      category: 'Basic Movement',
      tags: ['basic', 'movement', 'forward'],
      program: {
        id: 'simple_forward_program',
        name: 'Simple Forward Movement',
        description: 'Move forward at constant speed',
        blocks: [
          {
            id: 'speed_block',
            type: 'number',
            category: 'math',
            name: 'Speed Value',
            description: 'Constant speed value',
            position: { x: 100, y: 100 },
            inputs: [
              { id: 'speed_input', name: 'value', type: 'number', value: 0.5 }
            ],
            outputs: [
              { id: 'speed_output', name: 'number', type: 'number', connections: ['move_connection'] }
            ]
          },
          {
            id: 'move_block',
            type: 'move_forward',
            category: 'action',
            name: 'Move Forward',
            description: 'Move vehicle forward',
            position: { x: 300, y: 100 },
            inputs: [
              { id: 'move_input', name: 'speed', type: 'number', connected: true, connectionId: 'move_connection' }
            ],
            outputs: []
          }
        ],
        connections: [
          {
            id: 'move_connection',
            fromBlockId: 'speed_block',
            fromOutputId: 'speed_output',
            toBlockId: 'move_block',
            toInputId: 'move_input'
          }
        ],
        createdAt: new Date(),
        modifiedAt: new Date()
      }
    });

    // Obstacle Avoidance
    this.addBehavior({
      id: 'obstacle_avoidance',
      name: 'Basic Obstacle Avoidance',
      description: 'Avoid obstacles using ultrasonic sensor',
      category: 'Safety',
      tags: ['safety', 'sensors', 'avoidance'],
      program: {
        id: 'obstacle_avoidance_program',
        name: 'Basic Obstacle Avoidance',
        description: 'Avoid obstacles using ultrasonic sensor',
        blocks: [
          {
            id: 'sensor_block',
            type: 'ultrasonic_sensor',
            category: 'sensor',
            name: 'Front Sensor',
            description: 'Front ultrasonic sensor',
            position: { x: 50, y: 100 },
            inputs: [
              { id: 'sensor_id_input', name: 'sensor_id', type: 'string', value: 'front' }
            ],
            outputs: [
              { id: 'distance_output', name: 'distance', type: 'number', connections: ['compare_connection'] }
            ]
          },
          {
            id: 'threshold_block',
            type: 'number',
            category: 'math',
            name: 'Safety Distance',
            description: 'Minimum safe distance',
            position: { x: 50, y: 200 },
            inputs: [
              { id: 'threshold_input', name: 'value', type: 'number', value: 2.0 }
            ],
            outputs: [
              { id: 'threshold_output', name: 'number', type: 'number', connections: ['compare_connection_b'] }
            ]
          },
          {
            id: 'compare_block',
            type: 'compare',
            category: 'logic',
            name: 'Distance Check',
            description: 'Check if distance is safe',
            position: { x: 250, y: 150 },
            inputs: [
              { id: 'compare_a', name: 'a', type: 'number', connected: true, connectionId: 'compare_connection' },
              { id: 'compare_b', name: 'b', type: 'number', connected: true, connectionId: 'compare_connection_b' },
              { id: 'compare_op', name: 'operator', type: 'string', value: '>' }
            ],
            outputs: [
              { id: 'compare_result', name: 'result', type: 'boolean', connections: [] }
            ]
          }
        ],
        connections: [
          {
            id: 'compare_connection',
            fromBlockId: 'sensor_block',
            fromOutputId: 'distance_output',
            toBlockId: 'compare_block',
            toInputId: 'compare_a'
          },
          {
            id: 'compare_connection_b',
            fromBlockId: 'threshold_block',
            fromOutputId: 'threshold_output',
            toBlockId: 'compare_block',
            toInputId: 'compare_b'
          }
        ],
        createdAt: new Date(),
        modifiedAt: new Date()
      }
    });

    // Lane Following
    this.addBehavior({
      id: 'lane_following',
      name: 'Lane Following',
      description: 'Follow lane markings using camera',
      category: 'Navigation',
      tags: ['navigation', 'camera', 'lanes'],
      program: {
        id: 'lane_following_program',
        name: 'Lane Following',
        description: 'Follow lane markings using camera',
        blocks: [
          {
            id: 'camera_block',
            type: 'camera_sensor',
            category: 'sensor',
            name: 'Camera Sensor',
            description: 'Camera for lane detection',
            position: { x: 50, y: 100 },
            inputs: [],
            outputs: [
              { id: 'objects_output', name: 'objects', type: 'string', connections: [] },
              { id: 'lanes_output', name: 'lanes', type: 'boolean', connections: [] }
            ]
          },
          {
            id: 'follow_block',
            type: 'move_forward',
            category: 'action',
            name: 'Follow Lane',
            description: 'Move forward following lane',
            position: { x: 300, y: 100 },
            inputs: [
              { id: 'follow_speed', name: 'speed', type: 'number', value: 0.4 }
            ],
            outputs: []
          }
        ],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      }
    });

    // Emergency Stop
    this.addBehavior({
      id: 'emergency_stop',
      name: 'Emergency Stop',
      description: 'Immediate stop when obstacle is too close',
      category: 'Safety',
      tags: ['safety', 'emergency', 'stop'],
      program: {
        id: 'emergency_stop_program',
        name: 'Emergency Stop',
        description: 'Immediate stop when obstacle is too close',
        blocks: [
          {
            id: 'emergency_sensor',
            type: 'ultrasonic_sensor',
            category: 'sensor',
            name: 'Emergency Sensor',
            description: 'Front sensor for emergency detection',
            position: { x: 50, y: 100 },
            inputs: [
              { id: 'emergency_sensor_id', name: 'sensor_id', type: 'string', value: 'front' }
            ],
            outputs: [
              { id: 'emergency_distance', name: 'distance', type: 'number', connections: [] }
            ]
          },
          {
            id: 'stop_block',
            type: 'stop',
            category: 'action',
            name: 'Emergency Stop',
            description: 'Stop immediately',
            position: { x: 300, y: 100 },
            inputs: [],
            outputs: []
          }
        ],
        connections: [],
        createdAt: new Date(),
        modifiedAt: new Date()
      }
    });
  }

  public addBehavior(behavior: BehaviorLibraryItem): void {
    this.behaviors.set(behavior.id, behavior);
  }

  public getBehavior(id: string): BehaviorLibraryItem | undefined {
    return this.behaviors.get(id);
  }

  public getAllBehaviors(): BehaviorLibraryItem[] {
    return Array.from(this.behaviors.values());
  }

  public getBehaviorsByCategory(category: string): BehaviorLibraryItem[] {
    return Array.from(this.behaviors.values()).filter(b => b.category === category);
  }

  public getBehaviorsByTag(tag: string): BehaviorLibraryItem[] {
    return Array.from(this.behaviors.values()).filter(b => b.tags.includes(tag));
  }

  public searchBehaviors(query: string): BehaviorLibraryItem[] {
    const lowerQuery = query.toLowerCase();
    return Array.from(this.behaviors.values()).filter(b => 
      b.name.toLowerCase().includes(lowerQuery) ||
      b.description.toLowerCase().includes(lowerQuery) ||
      b.tags.some(tag => tag.toLowerCase().includes(lowerQuery))
    );
  }

  public removeBehavior(id: string): boolean {
    return this.behaviors.delete(id);
  }

  public getCategories(): string[] {
    const categories = new Set<string>();
    for (const behavior of this.behaviors.values()) {
      categories.add(behavior.category);
    }
    return Array.from(categories).sort();
  }

  public exportBehavior(id: string): string | null {
    const behavior = this.behaviors.get(id);
    if (!behavior) return null;
    
    return JSON.stringify(behavior, null, 2);
  }

  public importBehavior(jsonData: string): boolean {
    try {
      const behavior: BehaviorLibraryItem = JSON.parse(jsonData);
      
      // Validate required fields
      if (!behavior.id || !behavior.name || !behavior.program) {
        return false;
      }
      
      this.addBehavior(behavior);
      return true;
    } catch (error) {
      return false;
    }
  }
}