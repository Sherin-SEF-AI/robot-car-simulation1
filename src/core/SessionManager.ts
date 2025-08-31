import { RecordingSession } from './DataRecorder';

export interface ExportFormat {
  name: string;
  extension: string;
  mimeType: string;
}

export const EXPORT_FORMATS: Record<string, ExportFormat> = {
  JSON: {
    name: 'JSON',
    extension: 'json',
    mimeType: 'application/json'
  },
  CSV: {
    name: 'CSV',
    extension: 'csv',
    mimeType: 'text/csv'
  },
  ROS_BAG: {
    name: 'ROS Bag',
    extension: 'bag',
    mimeType: 'application/octet-stream'
  }
};

export interface SessionMetadata {
  id: string;
  name: string;
  createdAt: number;
  duration: number;
  vehicleCount: number;
  frameCount: number;
  size: number;
}

export class SessionManager {
  private static readonly STORAGE_KEY = 'robotic_car_sessions';
  private static readonly MAX_SESSIONS = 50;

  static async saveSession(session: RecordingSession): Promise<void> {
    try {
      const sessions = await this.getAllSessions();
      
      // Remove oldest sessions if we exceed the limit
      if (sessions.length >= this.MAX_SESSIONS) {
        const sortedSessions = sessions.sort((a, b) => a.startTime - b.startTime);
        const sessionsToRemove = sortedSessions.slice(0, sessions.length - this.MAX_SESSIONS + 1);
        
        for (const sessionToRemove of sessionsToRemove) {
          await this.deleteSession(sessionToRemove.id);
        }
      }

      // Save the new session
      const sessionKey = `session_${session.id}`;
      localStorage.setItem(sessionKey, JSON.stringify(session));

      // Update metadata index
      await this.updateSessionIndex(session);
    } catch (error) {
      console.error('Failed to save session:', error);
      throw new Error('Failed to save recording session');
    }
  }

  static async loadSession(sessionId: string): Promise<RecordingSession | null> {
    try {
      const sessionKey = `session_${sessionId}`;
      const sessionData = localStorage.getItem(sessionKey);
      
      if (!sessionData) {
        return null;
      }

      return JSON.parse(sessionData) as RecordingSession;
    } catch (error) {
      console.error('Failed to load session:', error);
      return null;
    }
  }

  static async getAllSessions(): Promise<RecordingSession[]> {
    try {
      const sessions: RecordingSession[] = [];
      
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('session_')) {
          const sessionData = localStorage.getItem(key);
          if (sessionData) {
            sessions.push(JSON.parse(sessionData));
          }
        }
      }

      return sessions.sort((a, b) => b.startTime - a.startTime);
    } catch (error) {
      console.error('Failed to load sessions:', error);
      return [];
    }
  }

  static async getSessionMetadata(): Promise<SessionMetadata[]> {
    try {
      const sessions = await this.getAllSessions();
      return sessions.map(session => ({
        id: session.id,
        name: session.name,
        createdAt: session.startTime,
        duration: session.duration,
        vehicleCount: session.metadata.vehicleCount,
        frameCount: session.metadata.totalFrames,
        size: this.calculateSessionSize(session)
      }));
    } catch (error) {
      console.error('Failed to get session metadata:', error);
      return [];
    }
  }

  static async deleteSession(sessionId: string): Promise<void> {
    try {
      const sessionKey = `session_${sessionId}`;
      localStorage.removeItem(sessionKey);
    } catch (error) {
      console.error('Failed to delete session:', error);
      throw new Error('Failed to delete recording session');
    }
  }

  static async exportSession(
    sessionId: string,
    format: keyof typeof EXPORT_FORMATS
  ): Promise<Blob> {
    const session = await this.loadSession(sessionId);
    if (!session) {
      throw new Error('Session not found');
    }

    switch (format) {
      case 'JSON':
        return this.exportAsJSON(session);
      case 'CSV':
        return this.exportAsCSV(session);
      case 'ROS_BAG':
        return this.exportAsROSBag(session);
      default:
        throw new Error(`Unsupported export format: ${format}`);
    }
  }

  static async importSession(file: File): Promise<RecordingSession> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = async (event) => {
        try {
          const content = event.target?.result as string;
          let session: RecordingSession;

          if (file.name.endsWith('.json')) {
            session = JSON.parse(content);
          } else if (file.name.endsWith('.csv')) {
            session = this.importFromCSV(content);
          } else {
            throw new Error('Unsupported file format');
          }

          // Validate session structure
          this.validateSession(session);

          // Generate new ID to avoid conflicts
          session.id = `imported_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

          await this.saveSession(session);
          resolve(session);
        } catch (error) {
          reject(new Error(`Failed to import session: ${error}`));
        }
      };

      reader.onerror = () => {
        reject(new Error('Failed to read file'));
      };

      reader.readAsText(file);
    });
  }

  static downloadSession(sessionId: string, format: keyof typeof EXPORT_FORMATS): void {
    this.exportSession(sessionId, format).then(blob => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `session_${sessionId}.${EXPORT_FORMATS[format].extension}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }).catch(error => {
      console.error('Failed to download session:', error);
    });
  }

  private static exportAsJSON(session: RecordingSession): Blob {
    const jsonString = JSON.stringify(session, null, 2);
    return new Blob([jsonString], { type: EXPORT_FORMATS.JSON.mimeType });
  }

  private static exportAsCSV(session: RecordingSession): Blob {
    const headers = [
      'timestamp',
      'vehicle_id',
      'position_x',
      'position_y',
      'position_z',
      'rotation_x',
      'rotation_y',
      'rotation_z',
      'velocity_x',
      'velocity_y',
      'velocity_z',
      'steering',
      'throttle',
      'brake',
      'speed'
    ];

    let csvContent = headers.join(',') + '\n';

    session.frames.forEach(frame => {
      frame.vehicles.forEach(vehicle => {
        const row = [
          frame.timestamp,
          vehicle.id,
          vehicle.position.x,
          vehicle.position.y,
          vehicle.position.z,
          vehicle.rotation.x,
          vehicle.rotation.y,
          vehicle.rotation.z,
          vehicle.velocity.x,
          vehicle.velocity.y,
          vehicle.velocity.z,
          vehicle.steering,
          vehicle.throttle,
          vehicle.brake,
          Math.sqrt(vehicle.velocity.x * vehicle.velocity.x + vehicle.velocity.y * vehicle.velocity.y + vehicle.velocity.z * vehicle.velocity.z)
        ];
        csvContent += row.join(',') + '\n';
      });
    });

    return new Blob([csvContent], { type: EXPORT_FORMATS.CSV.mimeType });
  }

  private static exportAsROSBag(session: RecordingSession): Blob {
    // Simplified ROS bag export - in a real implementation,
    // this would use the ROS bag format specification
    const rosData = {
      header: {
        version: '2.0',
        created: new Date(session.startTime).toISOString(),
        duration: session.duration / 1000
      },
      topics: [
        '/vehicle/pose',
        '/vehicle/velocity',
        '/vehicle/control',
        '/sensors/all'
      ],
      messages: session.frames.flatMap(frame =>
        frame.vehicles.map(vehicle => ({
          topic: '/vehicle/pose',
          timestamp: frame.timestamp / 1000,
          data: {
            position: vehicle.position,
            orientation: vehicle.rotation
          }
        }))
      )
    };

    const jsonString = JSON.stringify(rosData, null, 2);
    return new Blob([jsonString], { type: EXPORT_FORMATS.ROS_BAG.mimeType });
  }

  private static importFromCSV(csvContent: string): RecordingSession {
    const lines = csvContent.split('\n');
    const headers = lines[0].split(',');
    
    // This is a simplified CSV import - in a real implementation,
    // you would need to reconstruct the full session structure
    throw new Error('CSV import not fully implemented');
  }

  private static validateSession(session: any): void {
    if (!session.id || !session.name || !session.frames) {
      throw new Error('Invalid session structure');
    }

    if (!Array.isArray(session.frames)) {
      throw new Error('Session frames must be an array');
    }

    // Additional validation can be added here
  }

  private static calculateSessionSize(session: RecordingSession): number {
    return JSON.stringify(session).length;
  }

  private static async updateSessionIndex(session: RecordingSession): Promise<void> {
    // This could be used to maintain a separate index for faster metadata access
    // For now, we'll just ensure the session is properly stored
  }

  static async clearAllSessions(): Promise<void> {
    try {
      const sessions = await this.getAllSessions();
      for (const session of sessions) {
        await this.deleteSession(session.id);
      }
    } catch (error) {
      console.error('Failed to clear sessions:', error);
      throw new Error('Failed to clear all sessions');
    }
  }

  static getStorageUsage(): { used: number; available: number } {
    let used = 0;
    
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('session_')) {
        const value = localStorage.getItem(key);
        if (value) {
          used += value.length;
        }
      }
    }

    // Estimate available space (this is approximate)
    const available = 5 * 1024 * 1024 - used; // Assume 5MB limit

    return { used, available };
  }
}