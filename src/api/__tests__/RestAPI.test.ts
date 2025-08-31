import { RestAPI } from '../RestAPI';
import { AuthManager } from '../AuthManager';

// Mock fetch
global.fetch = jest.fn();
const mockFetch = fetch as jest.MockedFunction<typeof fetch>;

describe('RestAPI', () => {
  let restAPI: RestAPI;
  let authManager: AuthManager;
  const baseUrl = 'http://localhost:8080/api/v1';

  beforeEach(() => {
    authManager = new AuthManager(baseUrl);
    restAPI = new RestAPI(baseUrl, authManager);
    
    // Mock authenticated state
    jest.spyOn(authManager, 'getAuthHeaders').mockReturnValue({
      Authorization: 'Bearer test-token',
    });
    
    jest.clearAllMocks();
  });

  describe('request method', () => {
    it('should make successful API request', async () => {
      const mockResponse = {
        success: true,
        data: { id: '1', name: 'test' },
        timestamp: Date.now(),
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => mockResponse,
      } as Response);

      const result = await restAPI.getVehicles();

      expect(result).toEqual(mockResponse);
      expect(mockFetch).toHaveBeenCalledWith(
        `${baseUrl}/vehicles`,
        expect.objectContaining({
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            'Authorization': 'Bearer test-token',
          }),
        })
      );
    });

    it('should handle network errors', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const result = await restAPI.getVehicles();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Network error');
      expect(result.timestamp).toBeDefined();
    });

    it('should handle non-Error rejections', async () => {
      mockFetch.mockRejectedValueOnce('String error');

      const result = await restAPI.getVehicles();

      expect(result.success).toBe(false);
      expect(result.error).toBe('Unknown error');
    });
  });

  describe('configuration endpoints', () => {
    it('should get simulation configuration', async () => {
      const mockConfig = {
        vehicles: [],
        environment: {},
        physics: {},
        weather: {},
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: mockConfig,
        }),
      } as Response);

      const result = await restAPI.getSimulationConfig();

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockConfig);
      expect(mockFetch).toHaveBeenCalledWith(
        `${baseUrl}/config`,
        expect.objectContaining({
          headers: expect.objectContaining({
            'Authorization': 'Bearer test-token',
          }),
        })
      );
    });

    it('should update simulation configuration', async () => {
      const configUpdate = {
        physics: { gravity: -9.81 },
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({ success: true }),
      } as Response);

      const result = await restAPI.updateSimulationConfig(configUpdate);

      expect(result.success).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        `${baseUrl}/config`,
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify(configUpdate),
        })
      );
    });

    it('should reset simulation configuration', async () => {
      mockFetch.mockResolvedValueOnce({
        json: async () => ({ success: true }),
      } as Response);

      const result = await restAPI.resetSimulationConfig();

      expect(result.success).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        `${baseUrl}/config/reset`,
        expect.objectContaining({
          method: 'POST',
        })
      );
    });
  });

  describe('vehicle management', () => {
    it('should get all vehicles', async () => {
      const mockVehicles = [
        { id: '1', model: 'sedan' },
        { id: '2', model: 'suv' },
      ];

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: mockVehicles,
        }),
      } as Response);

      const result = await restAPI.getVehicles();

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockVehicles);
    });

    it('should get specific vehicle', async () => {
      const mockVehicle = { id: '1', model: 'sedan' };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: mockVehicle,
        }),
      } as Response);

      const result = await restAPI.getVehicle('1');

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockVehicle);
      expect(mockFetch).toHaveBeenCalledWith(
        `${baseUrl}/vehicles/1`,
        expect.any(Object)
      );
    });

    it('should create vehicle', async () => {
      const vehicleConfig = {
        model: 'sedan',
        physics: { mass: 1500 },
      };

      const mockCreatedVehicle = {
        id: 'new-vehicle',
        ...vehicleConfig,
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: mockCreatedVehicle,
        }),
      } as Response);

      const result = await restAPI.createVehicle(vehicleConfig);

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockCreatedVehicle);
      expect(mockFetch).toHaveBeenCalledWith(
        `${baseUrl}/vehicles`,
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify(vehicleConfig),
        })
      );
    });

    it('should update vehicle', async () => {
      const vehicleUpdate = {
        physics: { maxSpeed: 200 },
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({ success: true }),
      } as Response);

      const result = await restAPI.updateVehicle('1', vehicleUpdate);

      expect(result.success).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        `${baseUrl}/vehicles/1`,
        expect.objectContaining({
          method: 'PUT',
          body: JSON.stringify(vehicleUpdate),
        })
      );
    });

    it('should delete vehicle', async () => {
      mockFetch.mockResolvedValueOnce({
        json: async () => ({ success: true }),
      } as Response);

      const result = await restAPI.deleteVehicle('1');

      expect(result.success).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        `${baseUrl}/vehicles/1`,
        expect.objectContaining({
          method: 'DELETE',
        })
      );
    });
  });

  describe('telemetry endpoints', () => {
    it('should get telemetry sessions', async () => {
      const mockSessions = [
        { id: 'session1', startTime: Date.now() },
        { id: 'session2', startTime: Date.now() },
      ];

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: mockSessions,
        }),
      } as Response);

      const result = await restAPI.getTelemetrySessions();

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockSessions);
    });

    it('should export telemetry data', async () => {
      const mockExportData = {
        sessionId: 'session1',
        startTime: Date.now(),
        endTime: Date.now(),
        vehicleData: [],
        environmentData: {},
        metadata: {},
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: mockExportData,
        }),
      } as Response);

      const result = await restAPI.exportTelemetryData('session1', 'json');

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockExportData);
      expect(mockFetch).toHaveBeenCalledWith(
        `${baseUrl}/telemetry/sessions/session1/export?format=json`,
        expect.any(Object)
      );
    });

    it('should export telemetry data with default format', async () => {
      mockFetch.mockResolvedValueOnce({
        json: async () => ({ success: true, data: {} }),
      } as Response);

      await restAPI.exportTelemetryData('session1');

      expect(mockFetch).toHaveBeenCalledWith(
        `${baseUrl}/telemetry/sessions/session1/export?format=json`,
        expect.any(Object)
      );
    });
  });

  describe('ROS endpoints', () => {
    it('should publish ROS message', async () => {
      const topic = '/vehicle_1/control/cmd';
      const message = {
        header: { seq: 1, stamp: { sec: 1640995200, nsec: 0 }, frame_id: 'base_link' },
        data: { steering_angle: 0.1, throttle: 0.5, brake: 0.0 },
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({ success: true }),
      } as Response);

      const result = await restAPI.publishROSMessage(topic, message);

      expect(result.success).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        `${baseUrl}/ros/publish`,
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ topic, message }),
        })
      );
    });

    it('should subscribe to ROS topic', async () => {
      const topic = '/vehicle_1/sensors/lidar';

      mockFetch.mockResolvedValueOnce({
        json: async () => ({ success: true }),
      } as Response);

      const result = await restAPI.subscribeROSTopic(topic);

      expect(result.success).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        `${baseUrl}/ros/subscribe`,
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ topic }),
        })
      );
    });

    it('should get ROS topics', async () => {
      const mockTopics = ['/vehicle_1/state', '/vehicle_1/sensors/lidar'];

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: mockTopics,
        }),
      } as Response);

      const result = await restAPI.getROSTopics();

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockTopics);
    });
  });

  describe('file management', () => {
    it('should upload file', async () => {
      const mockFile = new File(['test content'], 'test.json', { type: 'application/json' });
      const mockResponse = {
        success: true,
        data: { fileId: 'uploaded-file-id' },
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => mockResponse,
      } as Response);

      const result = await restAPI.uploadFile(mockFile, 'scenario');

      expect(result).toEqual(mockResponse);
      expect(mockFetch).toHaveBeenCalledWith(
        `${baseUrl}/files/upload`,
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Authorization': 'Bearer test-token',
          }),
          body: expect.any(FormData),
        })
      );
    });

    it('should handle upload errors', async () => {
      const mockFile = new File(['test content'], 'test.json', { type: 'application/json' });

      mockFetch.mockRejectedValueOnce(new Error('Upload failed'));

      const result = await restAPI.uploadFile(mockFile, 'scenario');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Upload failed');
    });

    it('should download file', async () => {
      const mockBlob = new Blob(['file content'], { type: 'application/json' });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        blob: async () => mockBlob,
      } as Response);

      const result = await restAPI.downloadFile('file-id');

      expect(result).toEqual(mockBlob);
      expect(mockFetch).toHaveBeenCalledWith(
        `${baseUrl}/files/file-id`,
        expect.objectContaining({
          headers: expect.objectContaining({
            'Authorization': 'Bearer test-token',
          }),
        })
      );
    });

    it('should return null for failed download', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
      } as Response);

      const result = await restAPI.downloadFile('file-id');

      expect(result).toBeNull();
    });
  });

  describe('system endpoints', () => {
    it('should get system status', async () => {
      const mockStatus = {
        uptime: 3600,
        memory: { used: 512, total: 1024 },
        cpu: { usage: 25 },
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: mockStatus,
        }),
      } as Response);

      const result = await restAPI.getSystemStatus();

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockStatus);
    });

    it('should get system health', async () => {
      const mockHealth = {
        status: 'healthy',
        checks: {
          database: 'ok',
          websocket: 'ok',
          physics: 'ok',
        },
      };

      mockFetch.mockResolvedValueOnce({
        json: async () => ({
          success: true,
          data: mockHealth,
        }),
      } as Response);

      const result = await restAPI.getSystemHealth();

      expect(result.success).toBe(true);
      expect(result.data).toEqual(mockHealth);
    });
  });
});