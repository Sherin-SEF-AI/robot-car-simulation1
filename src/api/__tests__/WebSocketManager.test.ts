import { WebSocketManager } from '../WebSocketManager';
import { AuthManager } from '../AuthManager';

// Mock WebSocket
class MockWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  readyState = MockWebSocket.CONNECTING;
  onopen: ((event: any) => void) | null = null;
  onmessage: ((event: any) => void) | null = null;
  onclose: ((event: any) => void) | null = null;
  onerror: ((event: any) => void) | null = null;

  constructor(public url: string) {
    // Simulate connection after a short delay
    setTimeout(() => {
      this.readyState = MockWebSocket.OPEN;
      if (this.onopen) {
        this.onopen({});
      }
    }, 10);
  }

  send(data: string) {
    // Mock send implementation
  }

  close() {
    this.readyState = MockWebSocket.CLOSED;
    if (this.onclose) {
      this.onclose({ code: 1000, reason: 'Normal closure' });
    }
  }

  // Helper methods for testing
  simulateMessage(data: any) {
    if (this.onmessage) {
      this.onmessage({ data: JSON.stringify(data) });
    }
  }

  simulateError(error: any) {
    if (this.onerror) {
      this.onerror(error);
    }
  }

  simulateClose(code: number = 1000, reason: string = 'Normal closure') {
    this.readyState = MockWebSocket.CLOSED;
    if (this.onclose) {
      this.onclose({ code, reason });
    }
  }
}

// Mock global WebSocket
(global as any).WebSocket = MockWebSocket;

describe('WebSocketManager', () => {
  let wsManager: WebSocketManager;
  let authManager: AuthManager;
  let mockWebSocket: MockWebSocket;

  beforeEach(() => {
    authManager = new AuthManager('http://localhost:8080/api/v1');
    wsManager = new WebSocketManager('ws://localhost:8080/ws', authManager);
    
    // Mock authenticated state
    jest.spyOn(authManager, 'isAuthenticated').mockReturnValue(true);
    jest.spyOn(authManager, 'getAuthHeaders').mockReturnValue({
      Authorization: 'Bearer test-token',
    });

    jest.clearAllTimers();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    wsManager.disconnect();
  });

  describe('connect', () => {
    it('should connect successfully', async () => {
      const connectPromise = wsManager.connect();
      
      // Advance timers to trigger connection
      jest.advanceTimersByTime(20);
      
      const result = await connectPromise;
      expect(result).toBe(true);
      expect(wsManager.isConnected()).toBe(true);
    });

    it('should include auth token in URL when authenticated', async () => {
      const connectPromise = wsManager.connect();
      jest.advanceTimersByTime(20);
      
      await connectPromise;
      
      // Check that WebSocket was created with token
      expect(MockWebSocket).toHaveBeenCalledWith(
        'ws://localhost:8080/ws?token=test-token'
      );
    });

    it('should connect without token when not authenticated', async () => {
      jest.spyOn(authManager, 'isAuthenticated').mockReturnValue(false);
      
      const connectPromise = wsManager.connect();
      jest.advanceTimersByTime(20);
      
      await connectPromise;
      
      expect(MockWebSocket).toHaveBeenCalledWith('ws://localhost:8080/ws');
    });

    it('should handle connection timeout', async () => {
      // Override MockWebSocket to not auto-connect
      (global as any).WebSocket = class extends MockWebSocket {
        constructor(url: string) {
          super(url);
          // Don't auto-connect
        }
      };

      const connectPromise = wsManager.connect();
      
      // Advance past timeout
      jest.advanceTimersByTime(15000);
      
      await expect(connectPromise).rejects.toThrow('WebSocket connection timeout');
    });

    it('should not connect if already connecting', async () => {
      const firstConnect = wsManager.connect();
      const secondConnect = wsManager.connect();
      
      jest.advanceTimersByTime(20);
      
      const [result1, result2] = await Promise.all([firstConnect, secondConnect]);
      expect(result1).toBe(true);
      expect(result2).toBe(true);
    });
  });

  describe('message handling', () => {
    beforeEach(async () => {
      await wsManager.connect();
      jest.advanceTimersByTime(20);
    });

    it('should handle incoming messages', () => {
      const handler = jest.fn();
      wsManager.subscribe('test_message', handler);

      const testMessage = {
        type: 'test_message',
        payload: { data: 'test' },
        timestamp: Date.now(),
      };

      // Simulate receiving message
      const ws = (wsManager as any).ws as MockWebSocket;
      ws.simulateMessage(testMessage);

      expect(handler).toHaveBeenCalledWith(testMessage);
    });

    it('should handle malformed messages gracefully', () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      
      const ws = (wsManager as any).ws as MockWebSocket;
      if (ws.onmessage) {
        ws.onmessage({ data: 'invalid json' });
      }

      expect(consoleSpy).toHaveBeenCalledWith(
        'Failed to parse WebSocket message:',
        expect.any(Error)
      );
      
      consoleSpy.mockRestore();
    });

    it('should support multiple handlers for same message type', () => {
      const handler1 = jest.fn();
      const handler2 = jest.fn();
      
      wsManager.subscribe('test_message', handler1);
      wsManager.subscribe('test_message', handler2);

      const testMessage = {
        type: 'test_message',
        payload: { data: 'test' },
        timestamp: Date.now(),
      };

      const ws = (wsManager as any).ws as MockWebSocket;
      ws.simulateMessage(testMessage);

      expect(handler1).toHaveBeenCalledWith(testMessage);
      expect(handler2).toHaveBeenCalledWith(testMessage);
    });
  });

  describe('send', () => {
    beforeEach(async () => {
      await wsManager.connect();
      jest.advanceTimersByTime(20);
    });

    it('should send messages when connected', () => {
      const ws = (wsManager as any).ws as MockWebSocket;
      const sendSpy = jest.spyOn(ws, 'send');

      const message = {
        type: 'test',
        payload: { data: 'test' },
        timestamp: Date.now(),
      };

      const result = wsManager.send(message);

      expect(result).toBe(true);
      expect(sendSpy).toHaveBeenCalledWith(JSON.stringify(message));
    });

    it('should fail to send when not connected', () => {
      wsManager.disconnect();

      const message = {
        type: 'test',
        payload: { data: 'test' },
        timestamp: Date.now(),
      };

      const result = wsManager.send(message);
      expect(result).toBe(false);
    });
  });

  describe('ROS message methods', () => {
    beforeEach(async () => {
      await wsManager.connect();
      jest.advanceTimersByTime(20);
    });

    it('should send vehicle state', () => {
      const sendSpy = jest.spyOn(wsManager, 'send');

      const vehicleState = {
        header: {
          seq: 1,
          stamp: { sec: 1640995200, nsec: 0 },
          frame_id: 'base_link',
        },
        data: {
          position: { x: 1, y: 2, z: 0 },
          orientation: { x: 0, y: 0, z: 0, w: 1 },
          velocity: {
            linear: { x: 5, y: 0, z: 0 },
            angular: { x: 0, y: 0, z: 0 },
          },
          steering_angle: 0.1,
          throttle: 0.5,
          brake: 0.0,
        },
      };

      const result = wsManager.sendVehicleState('vehicle_1', vehicleState);

      expect(result).toBe(true);
      expect(sendSpy).toHaveBeenCalledWith({
        type: 'vehicle_state',
        payload: {
          vehicleId: 'vehicle_1',
          ...vehicleState,
        },
        timestamp: expect.any(Number),
      });
    });

    it('should send sensor data', () => {
      const sendSpy = jest.spyOn(wsManager, 'send');

      const sensorData = {
        header: {
          seq: 1,
          stamp: { sec: 1640995200, nsec: 0 },
          frame_id: 'lidar',
        },
        data: {
          sensor_type: 'lidar',
          readings: [{ x: 1, y: 2, z: 0, intensity: 0.8 }],
          confidence: 0.95,
        },
      };

      const result = wsManager.sendSensorData('vehicle_1', sensorData);

      expect(result).toBe(true);
      expect(sendSpy).toHaveBeenCalledWith({
        type: 'sensor_data',
        payload: {
          vehicleId: 'vehicle_1',
          ...sensorData,
        },
        timestamp: expect.any(Number),
      });
    });
  });

  describe('telemetry streaming', () => {
    beforeEach(async () => {
      await wsManager.connect();
      jest.advanceTimersByTime(20);
    });

    it('should request telemetry stream', () => {
      const sendSpy = jest.spyOn(wsManager, 'send');

      const result = wsManager.requestTelemetryStream('vehicle_1');

      expect(result).toBe(true);
      expect(sendSpy).toHaveBeenCalledWith({
        type: 'subscribe_telemetry',
        payload: { vehicleId: 'vehicle_1' },
        timestamp: expect.any(Number),
      });
    });

    it('should stop telemetry stream', () => {
      const sendSpy = jest.spyOn(wsManager, 'send');

      const result = wsManager.stopTelemetryStream('vehicle_1');

      expect(result).toBe(true);
      expect(sendSpy).toHaveBeenCalledWith({
        type: 'unsubscribe_telemetry',
        payload: { vehicleId: 'vehicle_1' },
        timestamp: expect.any(Number),
      });
    });
  });

  describe('reconnection', () => {
    it('should attempt reconnection on disconnect', async () => {
      await wsManager.connect();
      jest.advanceTimersByTime(20);

      const connectSpy = jest.spyOn(wsManager, 'connect');

      // Simulate disconnect
      const ws = (wsManager as any).ws as MockWebSocket;
      ws.simulateClose(1006, 'Abnormal closure');

      // Advance timer to trigger reconnection
      jest.advanceTimersByTime(1000);

      expect(connectSpy).toHaveBeenCalled();
    });

    it('should use exponential backoff for reconnection', async () => {
      await wsManager.connect();
      jest.advanceTimersByTime(20);

      const connectSpy = jest.spyOn(wsManager, 'connect').mockRejectedValue(new Error('Connection failed'));

      // Simulate disconnect
      const ws = (wsManager as any).ws as MockWebSocket;
      ws.simulateClose(1006, 'Abnormal closure');

      // First reconnection attempt (1s delay)
      jest.advanceTimersByTime(1000);
      expect(connectSpy).toHaveBeenCalledTimes(1);

      // Second reconnection attempt (2s delay)
      jest.advanceTimersByTime(2000);
      expect(connectSpy).toHaveBeenCalledTimes(2);

      // Third reconnection attempt (4s delay)
      jest.advanceTimersByTime(4000);
      expect(connectSpy).toHaveBeenCalledTimes(3);
    });

    it('should stop reconnection after max attempts', async () => {
      await wsManager.connect();
      jest.advanceTimersByTime(20);

      const connectSpy = jest.spyOn(wsManager, 'connect').mockRejectedValue(new Error('Connection failed'));
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      // Simulate disconnect
      const ws = (wsManager as any).ws as MockWebSocket;
      ws.simulateClose(1006, 'Abnormal closure');

      // Trigger all reconnection attempts
      for (let i = 0; i < 5; i++) {
        jest.advanceTimersByTime(Math.pow(2, i) * 1000);
      }

      expect(connectSpy).toHaveBeenCalledTimes(5);
      expect(consoleSpy).toHaveBeenCalledWith('Max reconnection attempts reached');

      consoleSpy.mockRestore();
    });
  });

  describe('subscription management', () => {
    it('should unsubscribe handlers', () => {
      const handler = jest.fn();
      
      wsManager.subscribe('test_message', handler);
      wsManager.unsubscribe('test_message', handler);

      const testMessage = {
        type: 'test_message',
        payload: { data: 'test' },
        timestamp: Date.now(),
      };

      // Simulate message after unsubscribe
      const ws = (wsManager as any).ws as MockWebSocket;
      ws.simulateMessage(testMessage);

      expect(handler).not.toHaveBeenCalled();
    });
  });

  describe('disconnect', () => {
    it('should disconnect and clean up', async () => {
      await wsManager.connect();
      jest.advanceTimersByTime(20);

      const ws = (wsManager as any).ws as MockWebSocket;
      const closeSpy = jest.spyOn(ws, 'close');

      wsManager.disconnect();

      expect(closeSpy).toHaveBeenCalled();
      expect(wsManager.isConnected()).toBe(false);
    });
  });
});