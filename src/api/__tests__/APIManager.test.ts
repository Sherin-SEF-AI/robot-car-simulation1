import { APIManager } from '../APIManager';
import { AuthManager } from '../AuthManager';
import { WebSocketManager } from '../WebSocketManager';
import { RestAPI } from '../RestAPI';
import { ROSBridge } from '../ROSBridge';

// Mock the dependencies
jest.mock('../AuthManager');
jest.mock('../WebSocketManager');
jest.mock('../RestAPI');
jest.mock('../ROSBridge');

const MockAuthManager = AuthManager as jest.MockedClass<typeof AuthManager>;
const MockWebSocketManager = WebSocketManager as jest.MockedClass<typeof WebSocketManager>;
const MockRestAPI = RestAPI as jest.MockedClass<typeof RestAPI>;
const MockROSBridge = ROSBridge as jest.MockedClass<typeof ROSBridge>;

describe('APIManager', () => {
  let apiManager: APIManager;
  let mockAuthManager: jest.Mocked<AuthManager>;
  let mockWsManager: jest.Mocked<WebSocketManager>;
  let mockRestAPI: jest.Mocked<RestAPI>;
  let mockROSBridge: jest.Mocked<ROSBridge>;

  const config = {
    baseUrl: 'http://localhost:8080/api/v1',
    version: 'v1',
    enableAuth: true,
    enableWebSocket: true,
    corsOrigins: ['http://localhost:3000'],
  };

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();

    // Create mock instances
    mockAuthManager = {
      authenticate: jest.fn(),
      authenticateWithApiKey: jest.fn(),
      isAuthenticated: jest.fn(),
      logout: jest.fn(),
      getAuthHeaders: jest.fn(),
      clearToken: jest.fn(),
    } as any;

    mockWsManager = {
      connect: jest.fn(),
      disconnect: jest.fn(),
      isConnected: jest.fn(),
      send: jest.fn(),
      subscribe: jest.fn(),
      unsubscribe: jest.fn(),
      requestTelemetryStream: jest.fn(),
      stopTelemetryStream: jest.fn(),
    } as any;

    mockRestAPI = {
      getSimulationConfig: jest.fn(),
      updateSimulationConfig: jest.fn(),
      exportTelemetryData: jest.fn(),
      uploadFile: jest.fn(),
      getSystemStatus: jest.fn(),
      getSystemHealth: jest.fn(),
    } as any;

    mockROSBridge = {
      publishVehicleState: jest.fn(),
      publishSensorData: jest.fn(),
      subscribe: jest.fn(),
      unsubscribe: jest.fn(),
    } as any;

    // Mock constructors
    MockAuthManager.mockImplementation(() => mockAuthManager);
    MockWebSocketManager.mockImplementation(() => mockWsManager);
    MockRestAPI.mockImplementation(() => mockRestAPI);
    MockROSBridge.mockImplementation(() => mockROSBridge);

    apiManager = new APIManager(config);
  });

  describe('constructor', () => {
    it('should create instances with WebSocket enabled', () => {
      expect(MockAuthManager).toHaveBeenCalledWith(config.baseUrl);
      expect(MockWebSocketManager).toHaveBeenCalledWith(
        'ws://localhost:8080/ws',
        mockAuthManager
      );
      expect(MockRestAPI).toHaveBeenCalledWith(config.baseUrl, mockAuthManager);
      expect(MockROSBridge).toHaveBeenCalledWith(mockWsManager);
    });

    it('should create instances without WebSocket when disabled', () => {
      const configWithoutWS = { ...config, enableWebSocket: false };
      const apiManagerWithoutWS = new APIManager(configWithoutWS);

      expect(MockAuthManager).toHaveBeenCalledWith(config.baseUrl);
      expect(MockRestAPI).toHaveBeenCalledWith(config.baseUrl, mockAuthManager);
      // WebSocket and ROS bridge should not be created
      expect(MockWebSocketManager).toHaveBeenCalledTimes(1); // Only from first test
    });
  });

  describe('initialize', () => {
    it('should initialize successfully with WebSocket', async () => {
      mockWsManager.connect.mockResolvedValue(true);

      const result = await apiManager.initialize();

      expect(result).toBe(true);
      expect(mockWsManager.connect).toHaveBeenCalled();
    });

    it('should initialize successfully without WebSocket', async () => {
      const configWithoutWS = { ...config, enableWebSocket: false };
      const apiManagerWithoutWS = new APIManager(configWithoutWS);

      const result = await apiManagerWithoutWS.initialize();

      expect(result).toBe(true);
    });

    it('should handle WebSocket connection failure', async () => {
      mockWsManager.connect.mockRejectedValue(new Error('Connection failed'));

      const result = await apiManager.initialize();

      expect(result).toBe(false);
    });
  });

  describe('authentication', () => {
    it('should authenticate with username and password', async () => {
      mockAuthManager.authenticate.mockResolvedValue(true);

      const result = await apiManager.authenticate('testuser', 'testpass');

      expect(result).toBe(true);
      expect(mockAuthManager.authenticate).toHaveBeenCalledWith('testuser', 'testpass');
    });

    it('should authenticate with API key', async () => {
      mockAuthManager.authenticateWithApiKey.mockResolvedValue(true);

      const result = await apiManager.authenticateWithApiKey('test-api-key');

      expect(result).toBe(true);
      expect(mockAuthManager.authenticateWithApiKey).toHaveBeenCalledWith('test-api-key');
    });

    it('should check authentication status', () => {
      mockAuthManager.isAuthenticated.mockReturnValue(true);

      const result = apiManager.isAuthenticated();

      expect(result).toBe(true);
      expect(mockAuthManager.isAuthenticated).toHaveBeenCalled();
    });

    it('should logout', async () => {
      mockAuthManager.logout.mockResolvedValue();

      await apiManager.logout();

      expect(mockAuthManager.logout).toHaveBeenCalled();
      expect(mockWsManager.disconnect).toHaveBeenCalled();
    });
  });

  describe('API access methods', () => {
    it('should return REST API instance', () => {
      const restAPI = apiManager.getRestAPI();
      expect(restAPI).toBe(mockRestAPI);
    });

    it('should return WebSocket manager', () => {
      const wsManager = apiManager.getWebSocketManager();
      expect(wsManager).toBe(mockWsManager);
    });

    it('should return null for WebSocket manager when disabled', () => {
      const configWithoutWS = { ...config, enableWebSocket: false };
      const apiManagerWithoutWS = new APIManager(configWithoutWS);

      const wsManager = apiManagerWithoutWS.getWebSocketManager();
      expect(wsManager).toBeNull();
    });

    it('should return ROS bridge', () => {
      const rosBridge = apiManager.getROSBridge();
      expect(rosBridge).toBe(mockROSBridge);
    });

    it('should return null for ROS bridge when WebSocket disabled', () => {
      const configWithoutWS = { ...config, enableWebSocket: false };
      const apiManagerWithoutWS = new APIManager(configWithoutWS);

      const rosBridge = apiManagerWithoutWS.getROSBridge();
      expect(rosBridge).toBeNull();
    });
  });

  describe('convenience methods', () => {
    it('should export telemetry data', async () => {
      const mockExportData = { sessionId: 'test', data: [] };
      mockRestAPI.exportTelemetryData.mockResolvedValue({
        success: true,
        data: mockExportData,
        timestamp: Date.now(),
      });

      const result = await apiManager.exportTelemetryData('test-session', 'json');

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockExportData);
      expect(mockRestAPI.exportTelemetryData).toHaveBeenCalledWith('test-session', 'json');
    });

    it('should upload scenario', async () => {
      const mockFile = new File(['test'], 'test.json', { type: 'application/json' });
      const mockResponse = { success: true, data: { fileId: 'test-id' }, timestamp: Date.now() };
      mockRestAPI.uploadFile.mockResolvedValue(mockResponse);

      const result = await apiManager.uploadScenario(mockFile);

      expect(result).toEqual(mockResponse);
      expect(mockRestAPI.uploadFile).toHaveBeenCalledWith(mockFile, 'scenario');
    });

    it('should get system status', async () => {
      const mockStatus = { uptime: 3600, memory: { used: 512, total: 1024 } };
      mockRestAPI.getSystemStatus.mockResolvedValue({
        success: true,
        data: mockStatus,
        timestamp: Date.now(),
      });

      const result = await apiManager.getSystemStatus();

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockStatus);
    });
  });

  describe('real-time data streaming', () => {
    it('should start telemetry stream', () => {
      mockWsManager.requestTelemetryStream.mockReturnValue(true);
      const handler = jest.fn();

      const result = apiManager.startTelemetryStream('vehicle_1', handler);

      expect(result).toBe(true);
      expect(mockWsManager.subscribe).toHaveBeenCalledWith('telemetry_data', expect.any(Function));
      expect(mockWsManager.requestTelemetryStream).toHaveBeenCalledWith('vehicle_1');
    });

    it('should return false when WebSocket not available', () => {
      const configWithoutWS = { ...config, enableWebSocket: false };
      const apiManagerWithoutWS = new APIManager(configWithoutWS);

      const result = apiManagerWithoutWS.startTelemetryStream('vehicle_1', jest.fn());

      expect(result).toBe(false);
    });

    it('should stop telemetry stream', () => {
      mockWsManager.stopTelemetryStream.mockReturnValue(true);

      const result = apiManager.stopTelemetryStream('vehicle_1');

      expect(result).toBe(true);
      expect(mockWsManager.stopTelemetryStream).toHaveBeenCalledWith('vehicle_1');
    });
  });

  describe('ROS integration helpers', () => {
    it('should publish vehicle data', () => {
      mockROSBridge.publishVehicleState.mockReturnValue(true);

      const vehicleData = {
        position: { x: 1, y: 2, z: 0 },
        orientation: { x: 0, y: 0, z: 0, w: 1 },
        velocity: { linear: { x: 5, y: 0, z: 0 }, angular: { x: 0, y: 0, z: 0 } },
        controls: { steering: 0.1, throttle: 0.5, brake: 0.0 },
      };

      const result = apiManager.publishVehicleData('vehicle_1', vehicleData);

      expect(result).toBe(true);
      expect(mockROSBridge.publishVehicleState).toHaveBeenCalledWith(
        'vehicle_1',
        vehicleData.position,
        vehicleData.orientation,
        vehicleData.velocity,
        vehicleData.controls
      );
    });

    it('should publish sensor data', () => {
      mockROSBridge.publishSensorData.mockReturnValue(true);

      const sensorData = [{ x: 1, y: 2, z: 0, intensity: 0.8 }];

      const result = apiManager.publishSensorData('vehicle_1', 'lidar', sensorData);

      expect(result).toBe(true);
      expect(mockROSBridge.publishSensorData).toHaveBeenCalledWith('vehicle_1', 'lidar', sensorData);
    });

    it('should subscribe to ROS topic', () => {
      const handler = jest.fn();

      apiManager.subscribeToROSTopic('/test/topic', handler);

      expect(mockROSBridge.subscribe).toHaveBeenCalledWith('/test/topic', handler);
    });

    it('should return false for ROS operations when not available', () => {
      const configWithoutWS = { ...config, enableWebSocket: false };
      const apiManagerWithoutWS = new APIManager(configWithoutWS);

      const result = apiManagerWithoutWS.publishVehicleData('vehicle_1', {} as any);

      expect(result).toBe(false);
    });
  });

  describe('configuration management', () => {
    it('should save configuration', async () => {
      mockRestAPI.updateSimulationConfig.mockResolvedValue({
        success: true,
        timestamp: Date.now(),
      });

      const config = { physics: { gravity: -9.81 } };
      const result = await apiManager.saveConfiguration(config);

      expect(result).toBe(true);
      expect(mockRestAPI.updateSimulationConfig).toHaveBeenCalledWith(config);
    });

    it('should load configuration', async () => {
      const mockConfig = { vehicles: [], environment: {} };
      mockRestAPI.getSimulationConfig.mockResolvedValue({
        success: true,
        data: mockConfig,
        timestamp: Date.now(),
      });

      const result = await apiManager.loadConfiguration();

      expect(result).toEqual(mockConfig);
    });

    it('should return null for failed configuration load', async () => {
      mockRestAPI.getSimulationConfig.mockResolvedValue({
        success: false,
        error: 'Failed to load',
        timestamp: Date.now(),
      });

      const result = await apiManager.loadConfiguration();

      expect(result).toBeNull();
    });
  });

  describe('health check', () => {
    it('should return true for healthy system', async () => {
      mockRestAPI.getSystemHealth.mockResolvedValue({
        success: true,
        data: { status: 'healthy' },
        timestamp: Date.now(),
      });

      const result = await apiManager.healthCheck();

      expect(result).toBe(true);
    });

    it('should return false for unhealthy system', async () => {
      mockRestAPI.getSystemHealth.mockResolvedValue({
        success: false,
        error: 'System unhealthy',
        timestamp: Date.now(),
      });

      const result = await apiManager.healthCheck();

      expect(result).toBe(false);
    });

    it('should return false on error', async () => {
      mockRestAPI.getSystemHealth.mockRejectedValue(new Error('Network error'));

      const result = await apiManager.healthCheck();

      expect(result).toBe(false);
    });
  });

  describe('status and cleanup', () => {
    it('should return status', () => {
      mockAuthManager.isAuthenticated.mockReturnValue(true);
      mockWsManager.isConnected.mockReturnValue(true);

      const status = apiManager.getStatus();

      expect(status).toEqual({
        initialized: false, // Not initialized in this test
        authenticated: true,
        websocketConnected: true,
        config,
      });
    });

    it('should destroy and cleanup', () => {
      apiManager.destroy();

      expect(mockWsManager.disconnect).toHaveBeenCalled();
      expect(mockAuthManager.clearToken).toHaveBeenCalled();
    });
  });
});