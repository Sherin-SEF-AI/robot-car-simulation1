import { APIResponse, SimulationConfig, TelemetryExport } from './types';
import { AuthManager } from './AuthManager';

export class RestAPI {
  private baseUrl: string;
  private authManager: AuthManager;

  constructor(baseUrl: string, authManager: AuthManager) {
    this.baseUrl = baseUrl;
    this.authManager = authManager;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<APIResponse<T>> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...this.authManager.getAuthHeaders(),
      ...options.headers,
    };

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      const result: APIResponse<T> = await response.json();
      return result;
    } catch (error) {
      console.error(`API request failed: ${endpoint}`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: Date.now(),
      };
    }
  }

  // Configuration endpoints
  async getSimulationConfig(): Promise<APIResponse<SimulationConfig>> {
    return this.request<SimulationConfig>('/config');
  }

  async updateSimulationConfig(config: Partial<SimulationConfig>): Promise<APIResponse<void>> {
    return this.request<void>('/config', {
      method: 'PUT',
      body: JSON.stringify(config),
    });
  }

  async resetSimulationConfig(): Promise<APIResponse<void>> {
    return this.request<void>('/config/reset', {
      method: 'POST',
    });
  }

  // Vehicle management
  async getVehicles(): Promise<APIResponse<any[]>> {
    return this.request<any[]>('/vehicles');
  }

  async getVehicle(vehicleId: string): Promise<APIResponse<any>> {
    return this.request<any>(`/vehicles/${vehicleId}`);
  }

  async createVehicle(vehicleConfig: any): Promise<APIResponse<any>> {
    return this.request<any>('/vehicles', {
      method: 'POST',
      body: JSON.stringify(vehicleConfig),
    });
  }

  async updateVehicle(vehicleId: string, config: any): Promise<APIResponse<any>> {
    return this.request<any>(`/vehicles/${vehicleId}`, {
      method: 'PUT',
      body: JSON.stringify(config),
    });
  }

  async deleteVehicle(vehicleId: string): Promise<APIResponse<void>> {
    return this.request<void>(`/vehicles/${vehicleId}`, {
      method: 'DELETE',
    });
  }

  // Environment management
  async getEnvironments(): Promise<APIResponse<any[]>> {
    return this.request<any[]>('/environments');
  }

  async getEnvironment(environmentId: string): Promise<APIResponse<any>> {
    return this.request<any>(`/environments/${environmentId}`);
  }

  async createEnvironment(environmentConfig: any): Promise<APIResponse<any>> {
    return this.request<any>('/environments', {
      method: 'POST',
      body: JSON.stringify(environmentConfig),
    });
  }

  async updateEnvironment(environmentId: string, config: any): Promise<APIResponse<any>> {
    return this.request<any>(`/environments/${environmentId}`, {
      method: 'PUT',
      body: JSON.stringify(config),
    });
  }

  async deleteEnvironment(environmentId: string): Promise<APIResponse<void>> {
    return this.request<void>(`/environments/${environmentId}`, {
      method: 'DELETE',
    });
  }

  // Telemetry and data export
  async getTelemetrySessions(): Promise<APIResponse<any[]>> {
    return this.request<any[]>('/telemetry/sessions');
  }

  async getTelemetrySession(sessionId: string): Promise<APIResponse<any>> {
    return this.request<any>(`/telemetry/sessions/${sessionId}`);
  }

  async exportTelemetryData(
    sessionId: string,
    format: 'json' | 'csv' | 'rosbag' = 'json'
  ): Promise<APIResponse<TelemetryExport>> {
    return this.request<TelemetryExport>(
      `/telemetry/sessions/${sessionId}/export?format=${format}`
    );
  }

  async deleteTelemetrySession(sessionId: string): Promise<APIResponse<void>> {
    return this.request<void>(`/telemetry/sessions/${sessionId}`, {
      method: 'DELETE',
    });
  }

  // Scenario management
  async getScenarios(): Promise<APIResponse<any[]>> {
    return this.request<any[]>('/scenarios');
  }

  async getScenario(scenarioId: string): Promise<APIResponse<any>> {
    return this.request<any>(`/scenarios/${scenarioId}`);
  }

  async createScenario(scenarioConfig: any): Promise<APIResponse<any>> {
    return this.request<any>('/scenarios', {
      method: 'POST',
      body: JSON.stringify(scenarioConfig),
    });
  }

  async updateScenario(scenarioId: string, config: any): Promise<APIResponse<any>> {
    return this.request<any>(`/scenarios/${scenarioId}`, {
      method: 'PUT',
      body: JSON.stringify(config),
    });
  }

  async deleteScenario(scenarioId: string): Promise<APIResponse<void>> {
    return this.request<void>(`/scenarios/${scenarioId}`, {
      method: 'DELETE',
    });
  }

  // ROS-compatible endpoints
  async publishROSMessage(topic: string, message: any): Promise<APIResponse<void>> {
    return this.request<void>('/ros/publish', {
      method: 'POST',
      body: JSON.stringify({ topic, message }),
    });
  }

  async subscribeROSTopic(topic: string): Promise<APIResponse<void>> {
    return this.request<void>('/ros/subscribe', {
      method: 'POST',
      body: JSON.stringify({ topic }),
    });
  }

  async unsubscribeROSTopic(topic: string): Promise<APIResponse<void>> {
    return this.request<void>('/ros/unsubscribe', {
      method: 'POST',
      body: JSON.stringify({ topic }),
    });
  }

  async getROSTopics(): Promise<APIResponse<string[]>> {
    return this.request<string[]>('/ros/topics');
  }

  // System status and health
  async getSystemStatus(): Promise<APIResponse<any>> {
    return this.request<any>('/system/status');
  }

  async getSystemHealth(): Promise<APIResponse<any>> {
    return this.request<any>('/system/health');
  }

  // File upload/download
  async uploadFile(file: File, type: 'scenario' | 'environment' | 'config'): Promise<APIResponse<any>> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', type);

    const headers = {
      ...this.authManager.getAuthHeaders(),
    };

    try {
      const response = await fetch(`${this.baseUrl}/files/upload`, {
        method: 'POST',
        headers,
        body: formData,
      });

      return await response.json();
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Upload failed',
        timestamp: Date.now(),
      };
    }
  }

  async downloadFile(fileId: string): Promise<Blob | null> {
    try {
      const response = await fetch(`${this.baseUrl}/files/${fileId}`, {
        headers: this.authManager.getAuthHeaders(),
      });

      if (response.ok) {
        return await response.blob();
      }
      return null;
    } catch (error) {
      console.error('File download failed:', error);
      return null;
    }
  }
}