import { APIManager } from '../APIManager';
import { AuthManager } from '../AuthManager';
import { WebSocketManager } from '../WebSocketManager';
import { RestAPI } from '../RestAPI';
import { ROSBridge } from '../ROSBridge';

// Integration tests for the complete API system
describe('API Integration Tests', () => {
  let apiManager: APIManager;
  const config = {
    baseUrl: 'http://localhost:8080/api/v1',
    version: 'v1',
    enableAuth: true,
    enableWebSocket: true,
    corsOrigins: ['http://localhost:3000'],
  };

  // Mock fetch for REST API calls
  global.fetch = jest.fn();
  const mockFetch = fetch as jest.MockedFunction<typeof fetch>;

  // Mock WebSocket
  class MockWebSocket {
    static OPEN = 1;
    readyState = MockWebSocket.OPEN;
    onopen: ((event: any) => void) | null = null;
    onmessage: ((event: any) => void) | null = null;
    onclose: ((event: any) => void) | null = null;
    onerror: ((event: any) => void) | null = null;

    constructor(public url: string) {
      setTimeout(() => {
        if (this.onopen) this.onopen({});
      }, 10);
    }

    send(data: string) {
      // Mock send
    }

    close() {
      this.readyState = 3; // CLOSED
      if (this.onclose) this.onclose({ code: 1000, reason: 'Normal closure' });
    }

    simulateMessage(data: any) {
      if (this.onmessage) {
        this.onmessage({ data: JSON.stringify(data) });
      }
    }
  }

  (global as any).WebSocket = MockWebSocket;

  // Mock localStorage
  const mockLocalStorage = {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
    clear: jest.fn(),
  };
  Object.defineProperty(window, 'localStorage', {
    value: mockLocalStorage,
  });

  beforeEach(() => {
    apiManager = new APIManager(config);
    jest.clearAllMocks();
    jest.clearAllTimers();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    apiManager.destroy();
  });

  describe('Full Authentication Flow', () => {
    it('should complete full authentication and initialization flow', async () => {
      // Mock authentication response
      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: {
            token: 'test-token',
            expiresAt: Date.now() + 3600000,
            refreshToken: 'refresh-token',
          },
        }),
      } as Response);

      // Authenticate
      const authResult = await apiManager.authenticate('testuser', 'testpass');
      expect(authResult).toBe(true);

      // Initialize (should connect WebSocket)
      const initPromise = apiManager.initialize();
      jest.advanceTimersByTime(20);
      const initResult = await initPromise;
      
      expect(initResult).toBe(true);
      expect(apiManager.isAuthenticated()).toBe(true);

      const status = apiManager.getStatus();
      expect(status.authenticated).toBe(true);
      expect(status.initialized).toBe(true);
    });

    it('should handle authentication failure gracefully', async () => {
      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: false,
          error: 'Invalid credentials',
        }),
      } as Response);

      const authResult = await apiManager.authenticate('invalid', 'invalid');
      expect(authResult).toBe(false);
      expect(apiManager.isAuthenticated()).toBe(false);
    });
  });

  describe('Real-time Data Flow', () => {
    beforeEach(async () => {
      // Set up authenticated state
      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: {
            token: 'test-token',
            expiresAt: Date.now() + 3600000,
          },
        }),
      } as Response);

      await apiManager.authenticate('testuser', 'testpass');
      
      const initPromise = apiManager.initialize();
      jest.advanceTimersByTime(20);
      await initPromise;
    });

    it('should handle complete telemetry streaming flow', async () => {
      const telemetryHandler = jest.fn();
      
      // Start telemetry stream
      const streamResult = apiManager.startTelemetryStream('vehicle_1', telemetryHandler);
      expect(streamResult).toBe(true);

      // Simulate receiving telemetry data
      const wsManager = apiManager.getWebSocketManager();
      const mockWs = (wsManager as any)?.ws as MockWebSocket;
      
      if (mockWs) {
        mockWs.simulateMessage({
          type: 'telemetry_data',
          payload: {
            vehicleId: 'vehicle_1',
            data: {
              position: { x: 10, y: 20, z: 0 },
              velocity: { x: 5, y: 0, z: 0 },
              steering: 0.1,
              throttle: 0.5,
              brake: 0.0,
            },
          },
          timestamp: Date.now(),
        });
      }

      expect(telemetryHandler).toHaveBeenCalledWith({
        position: { x: 10, y: 20, z: 0 },
        velocity: { x: 5, y: 0, z: 0 },
        steering: 0.1,
        throttle: 0.5,
        brake: 0.0,
      });

      // Stop telemetry stream
      const stopResult = apiManager.stopTelemetryStream('vehicle_1');
      expect(stopResult).toBe(true);
    });

    it('should handle ROS message publishing and subscription', async () => {
      const rosBridge = apiManager.getROSBridge();
      expect(rosBridge).toBeTruthy();

      // Test vehicle data publishing
      const vehicleData = {
        position: { x: 1, y: 2, z: 0 },
        orientation: { x: 0, y: 0, z: 0, w: 1 },
        velocity: { linear: { x: 5, y: 0, z: 0 }, angular: { x: 0, y: 0, z: 0 } },
        controls: { steering: 0.1, throttle: 0.5, brake: 0.0 },
      };

      const publishResult = apiManager.publishVehicleData('vehicle_1', vehicleData);
      expect(publishResult).toBe(true);

      // Test sensor data publishing
      const sensorData = [
        { x: 1, y: 2, z: 0, intensity: 0.8 },
        { x: 2, y: 3, z: 0, intensity: 0.9 },
      ];

      const sensorResult = apiManager.publishSensorData('vehicle_1', 'lidar', sensorData);
      expect(sensorResult).toBe(true);

      // Test ROS topic subscription
      const rosHandler = jest.fn();
      apiManager.subscribeToROSTopic('/vehicle_1/state', rosHandler);

      // Simulate ROS message
      const wsManager = apiManager.getWebSocketManager();
      const mockWs = (wsManager as any)?.ws as MockWebSocket;
      
      if (mockWs) {
        mockWs.simulateMessage({
          type: 'ros_message',
          payload: {
            topic: '/vehicle_1/state',
            data: {
              header: { seq: 1, stamp: { sec: 1640995200, nsec: 0 }, frame_id: 'base_link' },
              data: { position: { x: 5, y: 10, z: 0 } },
            },
          },
          timestamp: Date.now(),
        });
      }

      expect(rosHandler).toHaveBeenCalled();
    });
  });

  describe('Configuration Management Flow', () => {
    beforeEach(async () => {
      // Set up authenticated state
      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: { token: 'test-token', expiresAt: Date.now() + 3600000 },
        }),
      } as Response);

      await apiManager.authenticate('testuser', 'testpass');
    });

    it('should handle complete configuration management flow', async () => {
      // Load initial configuration
      const initialConfig = {
        vehicles: [{ id: 'vehicle_1', model: 'sedan' }],
        environment: { type: 'city' },
        physics: { gravity: -9.81 },
        weather: { condition: 'clear' },
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: initialConfig,
        }),
      } as Response);

      const loadedConfig = await apiManager.loadConfiguration();
      expect(loadedConfig).toEqual(initialConfig);

      // Update configuration
      const configUpdate = {
        physics: { gravity: -9.81, friction: 0.8 },
        weather: { condition: 'rain' },
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({ success: true }),
      } as Response);

      const saveResult = await apiManager.saveConfiguration(configUpdate);
      expect(saveResult).toBe(true);

      expect(mockFetch).toHaveBeenCalledWith(
        `${config.baseUrl}/config`,
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify(configUpdate),
        })
      );
    });
  });

  describe('File Management Flow', () => {
    beforeEach(async () => {
      // Set up authenticated state
      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: { token: 'test-token', expiresAt: Date.now() + 3600000 },
        }),
      } as Response);

      await apiManager.authenticate('testuser', 'testpass');
    });

    it('should handle file upload and download flow', async () => {
      // Upload scenario file
      const mockFile = new File(['scenario data'], 'test-scenario.json', {
        type: 'application/json',
      });

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: { fileId: 'uploaded-scenario-id', filename: 'test-scenario.json' },
        }),
      } as Response);

      const uploadResult = await apiManager.uploadScenario(mockFile);
      expect(uploadResult.success).toBe(true);
      expect(uploadResult.data.fileId).toBe('uploaded-scenario-id');

      // Download file
      const mockBlob = new Blob(['scenario data'], { type: 'application/json' });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        blob: async () => mockBlob,
      } as Response);

      const restAPI = apiManager.getRestAPI();
      const downloadResult = await restAPI.downloadFile('uploaded-scenario-id');
      expect(downloadResult).toEqual(mockBlob);
    });
  });

  describe('Telemetry Export Flow', () => {
    beforeEach(async () => {
      // Set up authenticated state
      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: { token: 'test-token', expiresAt: Date.now() + 3600000 },
        }),
      } as Response);

      await apiManager.authenticate('testuser', 'testpass');
    });

    it('should handle complete telemetry export flow', async () => {
      // Get telemetry sessions
      const mockSessions = [
        { id: 'session1', startTime: Date.now() - 3600000, endTime: Date.now() },
        { id: 'session2', startTime: Date.now() - 7200000, endTime: Date.now() - 3600000 },
      ];

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: mockSessions,
        }),
      } as Response);

      const restAPI = apiManager.getRestAPI();
      const sessionsResult = await restAPI.getTelemetrySessions();
      expect(sessionsResult.success).toBe(true);
      expect(sessionsResult.data).toEqual(mockSessions);

      // Export telemetry data
      const mockExportData = {
        sessionId: 'session1',
        startTime: Date.now() - 3600000,
        endTime: Date.now(),
        vehicleData: [
          { timestamp: Date.now() - 3600000, position: { x: 0, y: 0, z: 0 } },
          { timestamp: Date.now(), position: { x: 100, y: 50, z: 0 } },
        ],
        environmentData: { weather: 'clear', time: 'day' },
        metadata: { version: '1.0', format: 'json' },
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: mockExportData,
        }),
      } as Response);

      const exportResult = await apiManager.exportTelemetryData('session1', 'json');
      expect(exportResult.success).toBe(true);
      expect(exportResult.data).toEqual(mockExportData);
    });
  });

  describe('System Health Monitoring', () => {
    beforeEach(async () => {
      // Set up authenticated state
      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: { token: 'test-token', expiresAt: Date.now() + 3600000 },
        }),
      } as Response);

      await apiManager.authenticate('testuser', 'testpass');
    });

    it('should monitor system health and status', async () => {
      // Check system health
      const mockHealth = {
        status: 'healthy',
        checks: {
          database: 'ok',
          websocket: 'ok',
          physics: 'ok',
          rendering: 'ok',
        },
        timestamp: Date.now(),
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: mockHealth,
        }),
      } as Response);

      const healthResult = await apiManager.healthCheck();
      expect(healthResult).toBe(true);

      // Get system status
      const mockStatus = {
        uptime: 3600,
        memory: { used: 512, total: 1024, percentage: 50 },
        cpu: { usage: 25, cores: 4 },
        activeConnections: 5,
        activeVehicles: 2,
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: mockStatus,
        }),
      } as Response);

      const statusResult = await apiManager.getSystemStatus();
      expect(statusResult.success).toBe(true);
      expect(statusResult.data).toEqual(mockStatus);
    });
  });

  describe('Error Handling and Recovery', () => {
    it('should handle network failures gracefully', async () => {
      // Test authentication failure
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const authResult = await apiManager.authenticate('testuser', 'testpass');
      expect(authResult).toBe(false);

      // Test API call failure
      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: { token: 'test-token', expiresAt: Date.now() + 3600000 },
        }),
      } as Response);

      await apiManager.authenticate('testuser', 'testpass');

      mockFetch.mockRejectedValueOnce(new Error('API error'));

      const configResult = await apiManager.loadConfiguration();
      expect(configResult).toBeNull();
    });

    it('should handle WebSocket connection failures', async () => {
      // Mock WebSocket that fails to connect
      (global as any).WebSocket = class {
        constructor() {
          setTimeout(() => {
            if (this.onerror) this.onerror(new Error('Connection failed'));
          }, 10);
        }
        onerror: ((event: any) => void) | null = null;
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: { token: 'test-token', expiresAt: Date.now() + 3600000 },
        }),
      } as Response);

      await apiManager.authenticate('testuser', 'testpass');

      const initPromise = apiManager.initialize();
      jest.advanceTimersByTime(20);
      
      const initResult = await initPromise;
      expect(initResult).toBe(false);
    });
  });
});