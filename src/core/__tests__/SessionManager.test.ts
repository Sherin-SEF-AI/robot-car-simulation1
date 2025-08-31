import { SessionManager, EXPORT_FORMATS } from '../SessionManager';
import { RecordingSession } from '../DataRecorder';
import { Vector3 } from 'three';

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};

  return {
    getItem: jest.fn((key: string) => store[key] || null),
    setItem: jest.fn((key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: jest.fn((key: string) => {
      delete store[key];
    }),
    clear: jest.fn(() => {
      store = {};
    }),
    get length() {
      return Object.keys(store).length;
    },
    key: jest.fn((index: number) => {
      const keys = Object.keys(store);
      return keys[index] || null;
    })
  };
})();

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock
});

// Mock URL.createObjectURL and related APIs
global.URL.createObjectURL = jest.fn(() => 'mock-url');
global.URL.revokeObjectURL = jest.fn();

// Mock Blob.text method
global.Blob.prototype.text = jest.fn().mockResolvedValue('mock text content');

// Mock document methods
const mockElement = {
  href: '',
  download: '',
  click: jest.fn(),
  style: {}
};

Object.defineProperty(document, 'createElement', {
  value: jest.fn(() => mockElement)
});

Object.defineProperty(document.body, 'appendChild', {
  value: jest.fn()
});

Object.defineProperty(document.body, 'removeChild', {
  value: jest.fn()
});

describe('SessionManager', () => {
  let mockSession: RecordingSession;

  beforeEach(() => {
    localStorageMock.clear();
    jest.clearAllMocks();

    mockSession = {
      id: 'test-session-123',
      name: 'Test Session',
      startTime: Date.now() - 10000,
      endTime: Date.now(),
      duration: 10000,
      frames: [
        {
          timestamp: 0,
          vehicles: [{
            id: 'test-vehicle',
            position: new Vector3(0, 0, 0),
            rotation: new Vector3(0, 0, 0),
            velocity: new Vector3(1, 0, 0),
            acceleration: new Vector3(0.1, 0, 0),
            steering: 0,
            throttle: 0.5,
            brake: 0,
            telemetry: { speed: 1, rpm: 2000, gear: 1, collisionDetected: false },
            sensorData: []
          }],
          environment: {
            weather: { type: 'clear', intensity: 0 },
            lighting: { timeOfDay: 12, ambientIntensity: 1 },
            dynamicObjects: []
          },
          cameraData: {
            activeCamera: 'main',
            position: new Vector3(0, 5, 10),
            target: new Vector3(0, 0, 0),
            fov: 75
          }
        }
      ],
      metadata: {
        version: '1.0.0',
        environment: 'test',
        vehicleCount: 1,
        frameRate: 60,
        totalFrames: 1
      }
    };
  });

  describe('Session Storage', () => {
    it('should save session to localStorage', async () => {
      await SessionManager.saveSession(mockSession);
      
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'session_test-session-123',
        JSON.stringify(mockSession)
      );
    });

    it('should load session from localStorage', async () => {
      await SessionManager.saveSession(mockSession);
      
      const loadedSession = await SessionManager.loadSession('test-session-123');
      
      expect(loadedSession).not.toBeNull();
      expect(loadedSession!.id).toBe('test-session-123');
      expect(loadedSession!.name).toBe('Test Session');
    });

    it('should return null for non-existent session', async () => {
      const loadedSession = await SessionManager.loadSession('non-existent');
      expect(loadedSession).toBeNull();
    });

    it('should delete session from localStorage', async () => {
      await SessionManager.saveSession(mockSession);
      await SessionManager.deleteSession('test-session-123');
      
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('session_test-session-123');
      
      const loadedSession = await SessionManager.loadSession('test-session-123');
      expect(loadedSession).toBeNull();
    });
  });

  describe('Session Listing', () => {
    it('should get all sessions', async () => {
      const session1 = { ...mockSession, id: 'session-1', name: 'Session 1' };
      const session2 = { ...mockSession, id: 'session-2', name: 'Session 2' };
      
      await SessionManager.saveSession(session1);
      await SessionManager.saveSession(session2);
      
      const sessions = await SessionManager.getAllSessions();
      
      expect(sessions).toHaveLength(2);
      expect(sessions.find(s => s.id === 'session-1')).toBeDefined();
      expect(sessions.find(s => s.id === 'session-2')).toBeDefined();
    });

    it('should get session metadata', async () => {
      await SessionManager.saveSession(mockSession);
      
      const metadata = await SessionManager.getSessionMetadata();
      
      expect(metadata).toHaveLength(1);
      expect(metadata[0].id).toBe('test-session-123');
      expect(metadata[0].name).toBe('Test Session');
      expect(metadata[0].duration).toBe(10000);
      expect(metadata[0].vehicleCount).toBe(1);
      expect(metadata[0].frameCount).toBe(1);
      expect(metadata[0].size).toBeGreaterThan(0);
    });

    it('should sort sessions by creation time (newest first)', async () => {
      const oldSession = { ...mockSession, id: 'old-session', startTime: Date.now() - 20000 };
      const newSession = { ...mockSession, id: 'new-session', startTime: Date.now() - 5000 };
      
      await SessionManager.saveSession(oldSession);
      await SessionManager.saveSession(newSession);
      
      const sessions = await SessionManager.getAllSessions();
      
      expect(sessions[0].id).toBe('new-session');
      expect(sessions[1].id).toBe('old-session');
    });
  });

  describe('Session Limits', () => {
    it('should remove oldest sessions when limit exceeded', async () => {
      // Mock the MAX_SESSIONS limit by creating many sessions
      const originalMaxSessions = (SessionManager as any).MAX_SESSIONS;
      (SessionManager as any).MAX_SESSIONS = 2;
      
      try {
        const session1 = { ...mockSession, id: 'session-1', startTime: Date.now() - 30000 };
        const session2 = { ...mockSession, id: 'session-2', startTime: Date.now() - 20000 };
        const session3 = { ...mockSession, id: 'session-3', startTime: Date.now() - 10000 };
        
        await SessionManager.saveSession(session1);
        await SessionManager.saveSession(session2);
        await SessionManager.saveSession(session3); // Should trigger cleanup
        
        const sessions = await SessionManager.getAllSessions();
        expect(sessions).toHaveLength(2);
        expect(sessions.find(s => s.id === 'session-1')).toBeUndefined(); // Oldest should be removed
        expect(sessions.find(s => s.id === 'session-2')).toBeDefined();
        expect(sessions.find(s => s.id === 'session-3')).toBeDefined();
      } finally {
        (SessionManager as any).MAX_SESSIONS = originalMaxSessions;
      }
    });
  });

  describe('Export Functionality', () => {
    beforeEach(async () => {
      await SessionManager.saveSession(mockSession);
    });

    it('should export session as JSON', async () => {
      const blob = await SessionManager.exportSession('test-session-123', 'JSON');
      
      expect(blob).toBeInstanceOf(Blob);
      expect(blob.type).toBe(EXPORT_FORMATS.JSON.mimeType);
    });

    it('should export session as CSV', async () => {
      const blob = await SessionManager.exportSession('test-session-123', 'CSV');
      
      expect(blob).toBeInstanceOf(Blob);
      expect(blob.type).toBe(EXPORT_FORMATS.CSV.mimeType);
    });

    it('should export session as ROS Bag', async () => {
      const blob = await SessionManager.exportSession('test-session-123', 'ROS_BAG');
      
      expect(blob).toBeInstanceOf(Blob);
      expect(blob.type).toBe(EXPORT_FORMATS.ROS_BAG.mimeType);
    });

    it('should throw error for unsupported export format', async () => {
      await expect(
        SessionManager.exportSession('test-session-123', 'INVALID' as any)
      ).rejects.toThrow('Unsupported export format');
    });

    it('should throw error for non-existent session export', async () => {
      await expect(
        SessionManager.exportSession('non-existent', 'JSON')
      ).rejects.toThrow('Session not found');
    });

    it('should download session file', async () => {
      // Wait for the async download to complete
      await new Promise(resolve => {
        SessionManager.downloadSession('test-session-123', 'JSON');
        setTimeout(resolve, 100); // Give time for async operations
      });
      
      expect(document.createElement).toHaveBeenCalledWith('a');
      expect(document.body.appendChild).toHaveBeenCalled();
      expect(document.body.removeChild).toHaveBeenCalled();
    });
  });

  describe('Import Functionality', () => {
    it('should import valid JSON session', async () => {
      const jsonContent = JSON.stringify(mockSession);
      const file = new File([jsonContent], 'test-session.json', { type: 'application/json' });
      
      const importedSession = await SessionManager.importSession(file);
      
      expect(importedSession.name).toBe(mockSession.name);
      expect(importedSession.id).not.toBe(mockSession.id); // Should generate new ID
      expect(importedSession.frames).toHaveLength(mockSession.frames.length);
    });

    it('should reject invalid JSON', async () => {
      const invalidJson = 'invalid json content';
      const file = new File([invalidJson], 'invalid.json', { type: 'application/json' });
      
      await expect(SessionManager.importSession(file)).rejects.toThrow('Failed to import session');
    });

    it('should reject unsupported file format', async () => {
      const content = 'some content';
      const file = new File([content], 'test.txt', { type: 'text/plain' });
      
      await expect(SessionManager.importSession(file)).rejects.toThrow('Failed to import session');
    });

    it('should validate session structure', async () => {
      const invalidSession = { name: 'Invalid', frames: 'not-an-array' };
      const jsonContent = JSON.stringify(invalidSession);
      const file = new File([jsonContent], 'invalid-session.json', { type: 'application/json' });
      
      await expect(SessionManager.importSession(file)).rejects.toThrow('Failed to import session');
    });
  });

  describe('Storage Management', () => {
    it('should clear all sessions', async () => {
      await SessionManager.saveSession(mockSession);
      await SessionManager.saveSession({ ...mockSession, id: 'session-2' });
      
      await SessionManager.clearAllSessions();
      
      const sessions = await SessionManager.getAllSessions();
      expect(sessions).toHaveLength(0);
    });

    it('should calculate storage usage', async () => {
      await SessionManager.saveSession(mockSession);
      
      const usage = SessionManager.getStorageUsage();
      
      expect(usage.used).toBeGreaterThan(0);
      expect(usage.available).toBeLessThan(5 * 1024 * 1024); // Less than 5MB
    });
  });

  describe('Error Handling', () => {
    it('should handle localStorage errors gracefully', async () => {
      localStorageMock.setItem.mockImplementation(() => {
        throw new Error('Storage quota exceeded');
      });
      
      await expect(SessionManager.saveSession(mockSession)).rejects.toThrow('Failed to save recording session');
    });

    it('should handle corrupted session data', async () => {
      localStorageMock.getItem.mockReturnValue('corrupted json data');
      
      const session = await SessionManager.loadSession('test-session');
      expect(session).toBeNull();
    });

    it('should handle missing localStorage gracefully', async () => {
      localStorageMock.getItem.mockImplementation(() => {
        throw new Error('localStorage not available');
      });
      
      const sessions = await SessionManager.getAllSessions();
      expect(sessions).toEqual([]);
    });
  });
});