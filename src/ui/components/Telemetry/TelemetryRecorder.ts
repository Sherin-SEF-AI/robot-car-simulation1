import { TelemetryData, TelemetryRecording, TelemetryExportOptions } from './types';

export class TelemetryRecorder {
  private recordings: Map<string, TelemetryRecording> = new Map();
  private activeRecording: TelemetryRecording | null = null;
  private isRecording: boolean = false;
  private recordingInterval: number | null = null;
  private sampleRate: number = 60; // Hz
  private maxRecordingDuration: number = 3600000; // 1 hour in ms
  private maxDataPoints: number = 216000; // 1 hour at 60Hz

  /**
   * Start recording telemetry data
   */
  startRecording(vehicleId: string, name?: string, metadata?: any): string {
    if (this.isRecording) {
      this.stopRecording();
    }

    const recordingId = `recording_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const startTime = performance.now();

    this.activeRecording = {
      id: recordingId,
      name: name || `Recording ${new Date().toLocaleString()}`,
      startTime,
      endTime: 0,
      duration: 0,
      vehicleId,
      data: [],
      metadata: {
        environment: 'default',
        weather: 'clear',
        controlMode: 'manual',
        ...metadata
      }
    };

    this.isRecording = true;

    // Set up automatic stop after max duration
    setTimeout(() => {
      if (this.isRecording && this.activeRecording?.id === recordingId) {
        this.stopRecording();
      }
    }, this.maxRecordingDuration);

    return recordingId;
  }

  /**
   * Stop current recording
   */
  stopRecording(): TelemetryRecording | null {
    if (!this.isRecording || !this.activeRecording) {
      return null;
    }

    const endTime = performance.now();
    this.activeRecording.endTime = endTime;
    this.activeRecording.duration = endTime - this.activeRecording.startTime;

    // Store the completed recording
    this.recordings.set(this.activeRecording.id, { ...this.activeRecording });

    const completedRecording = this.activeRecording;
    this.activeRecording = null;
    this.isRecording = false;

    if (this.recordingInterval) {
      clearInterval(this.recordingInterval);
      this.recordingInterval = null;
    }

    return completedRecording;
  }

  /**
   * Add telemetry data point to active recording
   */
  addDataPoint(data: TelemetryData): void {
    if (!this.isRecording || !this.activeRecording) {
      return;
    }

    // Check if we've exceeded max data points
    if (this.activeRecording.data.length >= this.maxDataPoints) {
      // Remove oldest data point to maintain rolling buffer
      this.activeRecording.data.shift();
    }

    this.activeRecording.data.push({ ...data });
  }

  /**
   * Get current recording status
   */
  getRecordingStatus(): {
    isRecording: boolean;
    recordingId: string | null;
    duration: number;
    dataPoints: number;
  } {
    return {
      isRecording: this.isRecording,
      recordingId: this.activeRecording?.id || null,
      duration: this.activeRecording 
        ? performance.now() - this.activeRecording.startTime 
        : 0,
      dataPoints: this.activeRecording?.data.length || 0
    };
  }

  /**
   * Get all recordings
   */
  getRecordings(): TelemetryRecording[] {
    return Array.from(this.recordings.values());
  }

  /**
   * Get specific recording by ID
   */
  getRecording(id: string): TelemetryRecording | null {
    return this.recordings.get(id) || null;
  }

  /**
   * Delete recording
   */
  deleteRecording(id: string): boolean {
    return this.recordings.delete(id);
  }

  /**
   * Clear all recordings
   */
  clearRecordings(): void {
    this.recordings.clear();
  }

  /**
   * Export recording data
   */
  exportRecording(id: string, options: TelemetryExportOptions): string | null {
    const recording = this.recordings.get(id);
    if (!recording) {
      return null;
    }

    let data = recording.data;

    // Apply time range filter if specified
    if (options.timeRange) {
      const startTime = recording.startTime + options.timeRange.start;
      const endTime = recording.startTime + options.timeRange.end;
      data = data.filter(point => 
        point.timestamp >= startTime && point.timestamp <= endTime
      );
    }

    // Apply sample rate downsampling if specified
    if (options.sampleRate && options.sampleRate < this.sampleRate) {
      const downsampleRatio = Math.floor(this.sampleRate / options.sampleRate);
      data = data.filter((_, index) => index % downsampleRatio === 0);
    }

    // Filter data based on options
    const filteredData = data.map(point => {
      const filtered: any = {
        timestamp: point.timestamp,
        vehicleId: point.vehicleId,
        position: point.position,
        velocity: point.velocity,
        speed: point.speed,
        acceleration: point.acceleration,
        steering: point.steering,
        throttle: point.throttle,
        brake: point.brake,
        rpm: point.rpm,
        gear: point.gear,
        fuelLevel: point.fuelLevel,
        engineTemperature: point.engineTemperature,
        tireTemperatures: point.tireTemperatures,
        brakeTemperatures: point.brakeTemperatures,
        damage: point.damage
      };

      if (options.includeSensors && point.sensors) {
        filtered.sensors = point.sensors;
      }

      if (options.includePerformance && point.performance) {
        filtered.performance = point.performance;
      }

      return filtered;
    });

    const exportData = {
      recording: {
        id: recording.id,
        name: recording.name,
        startTime: recording.startTime,
        endTime: recording.endTime,
        duration: recording.duration,
        vehicleId: recording.vehicleId,
        ...(options.includeMetadata && { metadata: recording.metadata })
      },
      data: filteredData
    };

    switch (options.format) {
      case 'json':
        return JSON.stringify(exportData, null, 2);
      
      case 'csv':
        return this.convertToCSV(filteredData);
      
      case 'xlsx':
        // For XLSX, we'd need a library like xlsx or exceljs
        // For now, return CSV format as fallback
        console.warn('XLSX export not implemented, falling back to CSV');
        return this.convertToCSV(filteredData);
      
      default:
        return JSON.stringify(exportData, null, 2);
    }
  }

  /**
   * Convert data to CSV format
   */
  private convertToCSV(data: any[]): string {
    if (data.length === 0) {
      return '';
    }

    // Get all unique keys from all data points
    const allKeys = new Set<string>();
    data.forEach(point => {
      this.flattenObject(point, '', allKeys);
    });

    const headers = Array.from(allKeys).sort();
    const csvRows = [headers.join(',')];

    data.forEach(point => {
      const flatPoint = this.flattenObject(point);
      const row = headers.map(header => {
        const value = flatPoint[header];
        if (value === undefined || value === null) {
          return '';
        }
        // Escape commas and quotes in CSV
        const stringValue = String(value);
        if (stringValue.includes(',') || stringValue.includes('"')) {
          return `"${stringValue.replace(/"/g, '""')}"`;
        }
        return stringValue;
      });
      csvRows.push(row.join(','));
    });

    return csvRows.join('\n');
  }

  /**
   * Flatten nested object for CSV export
   */
  private flattenObject(obj: any, prefix: string = '', keys?: Set<string>): any {
    const flattened: any = {};

    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        const newKey = prefix ? `${prefix}.${key}` : key;
        const value = obj[key];

        if (keys) {
          keys.add(newKey);
        }

        if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
          // Handle Vector3 objects specially
          if (value.x !== undefined && value.y !== undefined && value.z !== undefined) {
            if (keys) {
              keys.add(`${newKey}.x`);
              keys.add(`${newKey}.y`);
              keys.add(`${newKey}.z`);
            }
            flattened[`${newKey}.x`] = value.x;
            flattened[`${newKey}.y`] = value.y;
            flattened[`${newKey}.z`] = value.z;
          } else {
            // Recursively flatten nested objects
            Object.assign(flattened, this.flattenObject(value, newKey, keys));
          }
        } else if (Array.isArray(value)) {
          // Handle arrays by creating indexed keys
          value.forEach((item, index) => {
            const arrayKey = `${newKey}[${index}]`;
            if (keys) {
              keys.add(arrayKey);
            }
            flattened[arrayKey] = item;
          });
        } else {
          flattened[newKey] = value;
        }
      }
    }

    return flattened;
  }

  /**
   * Get recording statistics
   */
  getRecordingStats(id: string): {
    duration: number;
    dataPoints: number;
    averageSpeed: number;
    maxSpeed: number;
    totalDistance: number;
    averageFPS: number;
  } | null {
    const recording = this.recordings.get(id);
    if (!recording || recording.data.length === 0) {
      return null;
    }

    const data = recording.data;
    let totalSpeed = 0;
    let maxSpeed = 0;
    let totalDistance = 0;
    let totalFPS = 0;
    let fpsCount = 0;

    for (let i = 0; i < data.length; i++) {
      const point = data[i];
      totalSpeed += point.speed;
      maxSpeed = Math.max(maxSpeed, point.speed);

      if (point.performance?.fps) {
        totalFPS += point.performance.fps;
        fpsCount++;
      }

      // Calculate distance between consecutive points
      if (i > 0) {
        const prevPoint = data[i - 1];
        const distance = point.position.distanceTo(prevPoint.position);
        totalDistance += distance;
      }
    }

    return {
      duration: recording.duration,
      dataPoints: data.length,
      averageSpeed: totalSpeed / data.length,
      maxSpeed,
      totalDistance,
      averageFPS: fpsCount > 0 ? totalFPS / fpsCount : 0
    };
  }

  /**
   * Set sample rate for recording
   */
  setSampleRate(rate: number): void {
    this.sampleRate = Math.max(1, Math.min(120, rate)); // Clamp between 1-120 Hz
  }

  /**
   * Get current sample rate
   */
  getSampleRate(): number {
    return this.sampleRate;
  }

  /**
   * Get memory usage estimate
   */
  getMemoryUsage(): {
    totalRecordings: number;
    totalDataPoints: number;
    estimatedMemoryMB: number;
  } {
    let totalDataPoints = 0;
    
    this.recordings.forEach(recording => {
      totalDataPoints += recording.data.length;
    });

    // Rough estimate: ~1KB per data point, ensure minimum value for testing
    const estimatedMemoryMB = totalDataPoints > 0 ? Math.max(0.001, (totalDataPoints * 1024) / (1024 * 1024)) : 0;

    return {
      totalRecordings: this.recordings.size,
      totalDataPoints,
      estimatedMemoryMB: Math.round(estimatedMemoryMB * 100) / 100
    };
  }
}