import { ROSMessage, VehicleState, SensorData } from './types';
import { WebSocketManager } from './WebSocketManager';

export class ROSBridge {
  private wsManager: WebSocketManager;
  private topicSubscriptions = new Map<string, ((message: ROSMessage) => void)[]>();
  private messageSequence = 0;

  constructor(wsManager: WebSocketManager) {
    this.wsManager = wsManager;
    this.setupROSMessageHandling();
  }

  private setupROSMessageHandling(): void {
    this.wsManager.subscribe('ros_message', (message) => {
      const { topic, data } = message.payload;
      const handlers = this.topicSubscriptions.get(topic) || [];
      handlers.forEach(handler => handler(data));
    });
  }

  private createROSHeader(frameId: string = 'base_link'): ROSMessage['header'] {
    const now = Date.now();
    return {
      seq: this.messageSequence++,
      stamp: {
        sec: Math.floor(now / 1000),
        nsec: (now % 1000) * 1000000,
      },
      frame_id: frameId,
    };
  }

  // Publish vehicle state to ROS topic
  publishVehicleState(vehicleId: string, position: any, orientation: any, velocity: any, controls: any): boolean {
    const vehicleState: VehicleState = {
      header: this.createROSHeader(`vehicle_${vehicleId}`),
      data: {
        position,
        orientation,
        velocity,
        steering_angle: controls.steering,
        throttle: controls.throttle,
        brake: controls.brake,
      },
    };

    return this.wsManager.send({
      type: 'ros_publish',
      payload: {
        topic: `/vehicle_${vehicleId}/state`,
        message: vehicleState,
      },
      timestamp: Date.now(),
    });
  }

  // Publish sensor data to ROS topic
  publishSensorData(vehicleId: string, sensorType: string, readings: any[], confidence: number = 1.0): boolean {
    const sensorData: SensorData = {
      header: this.createROSHeader(`vehicle_${vehicleId}_${sensorType}`),
      data: {
        sensor_type: sensorType,
        readings,
        confidence,
      },
    };

    return this.wsManager.send({
      type: 'ros_publish',
      payload: {
        topic: `/vehicle_${vehicleId}/sensors/${sensorType}`,
        message: sensorData,
      },
      timestamp: Date.now(),
    });
  }

  // Publish LIDAR point cloud
  publishLIDARData(vehicleId: string, pointCloud: any[]): boolean {
    const lidarMessage: ROSMessage = {
      header: this.createROSHeader(`vehicle_${vehicleId}_lidar`),
      data: {
        points: pointCloud,
        width: pointCloud.length,
        height: 1,
        is_dense: true,
      },
    };

    return this.wsManager.send({
      type: 'ros_publish',
      payload: {
        topic: `/vehicle_${vehicleId}/lidar/points`,
        message: lidarMessage,
      },
      timestamp: Date.now(),
    });
  }

  // Publish camera image data
  publishCameraData(vehicleId: string, imageData: string, encoding: string = 'rgb8'): boolean {
    const cameraMessage: ROSMessage = {
      header: this.createROSHeader(`vehicle_${vehicleId}_camera`),
      data: {
        height: 480,
        width: 640,
        encoding,
        is_bigendian: false,
        step: 640 * 3,
        data: imageData,
      },
    };

    return this.wsManager.send({
      type: 'ros_publish',
      payload: {
        topic: `/vehicle_${vehicleId}/camera/image`,
        message: cameraMessage,
      },
      timestamp: Date.now(),
    });
  }

  // Subscribe to ROS topic
  subscribe(topic: string, handler: (message: ROSMessage) => void): void {
    if (!this.topicSubscriptions.has(topic)) {
      this.topicSubscriptions.set(topic, []);
      
      // Send subscription request
      this.wsManager.send({
        type: 'ros_subscribe',
        payload: { topic },
        timestamp: Date.now(),
      });
    }

    this.topicSubscriptions.get(topic)!.push(handler);
  }

  // Unsubscribe from ROS topic
  unsubscribe(topic: string, handler: (message: ROSMessage) => void): void {
    const handlers = this.topicSubscriptions.get(topic);
    if (handlers) {
      const index = handlers.indexOf(handler);
      if (index > -1) {
        handlers.splice(index, 1);
        
        // If no more handlers, unsubscribe from topic
        if (handlers.length === 0) {
          this.topicSubscriptions.delete(topic);
          this.wsManager.send({
            type: 'ros_unsubscribe',
            payload: { topic },
            timestamp: Date.now(),
          });
        }
      }
    }
  }

  // Publish control commands
  publishControlCommand(vehicleId: string, steering: number, throttle: number, brake: number): boolean {
    const controlMessage: ROSMessage = {
      header: this.createROSHeader(`vehicle_${vehicleId}_control`),
      data: {
        steering_angle: steering,
        throttle,
        brake,
        timestamp: Date.now(),
      },
    };

    return this.wsManager.send({
      type: 'ros_publish',
      payload: {
        topic: `/vehicle_${vehicleId}/control/cmd`,
        message: controlMessage,
      },
      timestamp: Date.now(),
    });
  }

  // Publish path planning data
  publishPath(vehicleId: string, waypoints: any[]): boolean {
    const pathMessage: ROSMessage = {
      header: this.createROSHeader('map'),
      data: {
        poses: waypoints.map((waypoint, index) => ({
          header: this.createROSHeader('map'),
          pose: {
            position: waypoint.position,
            orientation: waypoint.orientation || { x: 0, y: 0, z: 0, w: 1 },
          },
        })),
      },
    };

    return this.wsManager.send({
      type: 'ros_publish',
      payload: {
        topic: `/vehicle_${vehicleId}/path/planned`,
        message: pathMessage,
      },
      timestamp: Date.now(),
    });
  }

  // Publish obstacle detection data
  publishObstacles(vehicleId: string, obstacles: any[]): boolean {
    const obstacleMessage: ROSMessage = {
      header: this.createROSHeader(`vehicle_${vehicleId}_obstacles`),
      data: {
        obstacles: obstacles.map(obstacle => ({
          id: obstacle.id,
          position: obstacle.position,
          velocity: obstacle.velocity || { x: 0, y: 0, z: 0 },
          dimensions: obstacle.dimensions,
          confidence: obstacle.confidence || 1.0,
        })),
      },
    };

    return this.wsManager.send({
      type: 'ros_publish',
      payload: {
        topic: `/vehicle_${vehicleId}/obstacles/detected`,
        message: obstacleMessage,
      },
      timestamp: Date.now(),
    });
  }

  // Get list of available topics
  async getTopics(): Promise<string[]> {
    return new Promise((resolve) => {
      const handler = (message: any) => {
        if (message.type === 'ros_topics_response') {
          resolve(message.payload.topics || []);
          this.wsManager.unsubscribe('ros_topics_response', handler);
        }
      };

      this.wsManager.subscribe('ros_topics_response', handler);
      this.wsManager.send({
        type: 'ros_get_topics',
        payload: {},
        timestamp: Date.now(),
      });

      // Timeout after 5 seconds
      setTimeout(() => {
        this.wsManager.unsubscribe('ros_topics_response', handler);
        resolve([]);
      }, 5000);
    });
  }

  // Publish simulation status
  publishSimulationStatus(status: 'running' | 'paused' | 'stopped', timestamp: number): boolean {
    const statusMessage: ROSMessage = {
      header: this.createROSHeader('simulation'),
      data: {
        status,
        simulation_time: timestamp,
        real_time: Date.now(),
      },
    };

    return this.wsManager.send({
      type: 'ros_publish',
      payload: {
        topic: '/simulation/status',
        message: statusMessage,
      },
      timestamp: Date.now(),
    });
  }
}