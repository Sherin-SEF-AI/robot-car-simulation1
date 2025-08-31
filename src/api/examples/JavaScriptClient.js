/**
 * JavaScript/Node.js Client Example for Robotic Car Simulation API
 * 
 * This example demonstrates how to integrate with the simulation API using JavaScript.
 * It shows how to:
 * - Authenticate with the API
 * - Connect to WebSocket for real-time data
 * - Send control commands
 * - Export telemetry data
 * - Handle ROS message integration
 */

const WebSocket = require('ws');
const fetch = require('node-fetch');

class SimulationAPIClient {
    constructor(config) {
        this.baseUrl = config.baseUrl;
        this.apiKey = config.apiKey;
        this.vehicleId = config.vehicleId;
        this.authToken = null;
        this.ws = null;
        this.messageHandlers = new Map();
    }

    /**
     * Authenticate with the API using API key
     */
    async authenticate() {
        try {
            const response = await fetch(`${this.baseUrl}/auth/api-key`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ apiKey: this.apiKey }),
            });

            const result = await response.json();
            
            if (result.success && result.data) {
                this.authToken = result.data.token;
                console.log('Authentication successful');
                return true;
            }
            
            console.error('Authentication failed:', result.error);
            return false;
        } catch (error) {
            console.error('Authentication error:', error);
            return false;
        }
    }

    /**
     * Connect to WebSocket for real-time communication
     */
    async connectWebSocket() {
        if (!this.authToken) {
            console.error('Not authenticated');
            return false;
        }

        try {
            const wsUrl = this.baseUrl.replace(/^http/, 'ws') + `/ws?token=${this.authToken}`;
            this.ws = new WebSocket(wsUrl);

            return new Promise((resolve, reject) => {
                this.ws.on('open', () => {
                    console.log('WebSocket connected');
                    this.setupWebSocketHandlers();
                    resolve(true);
                });

                this.ws.on('error', (error) => {
                    console.error('WebSocket error:', error);
                    reject(error);
                });

                this.ws.on('close', () => {
                    console.log('WebSocket disconnected');
                    this.handleReconnection();
                });

                this.ws.on('message', (data) => {
                    this.handleWebSocketMessage(data);
                });
            });
        } catch (error) {
            console.error('WebSocket connection failed:', error);
            return false;
        }
    }

    /**
     * Set up WebSocket message handlers
     */
    setupWebSocketHandlers() {
        // Subscribe to telemetry data
        this.subscribeToTelemetry(this.vehicleId);
        
        // Set up message handlers
        this.onMessage('telemetry_data', (message) => {
            this.handleTelemetryData(message.payload);
        });

        this.onMessage('ros_message', (message) => {
            this.handleROSMessage(message.payload);
        });
    }

    /**
     * Handle incoming WebSocket messages
     */
    handleWebSocketMessage(data) {
        try {
            const message = JSON.parse(data);
            const handlers = this.messageHandlers.get(message.type) || [];
            handlers.forEach(handler => handler(message));
        } catch (error) {
            console.error('Failed to parse WebSocket message:', error);
        }
    }

    /**
     * Subscribe to message type
     */
    onMessage(messageType, handler) {
        if (!this.messageHandlers.has(messageType)) {
            this.messageHandlers.set(messageType, []);
        }
        this.messageHandlers.get(messageType).push(handler);
    }

    /**
     * Send WebSocket message
     */
    sendMessage(message) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            this.ws.send(JSON.stringify(message));
            return true;
        }
        return false;
    }

    /**
     * Subscribe to vehicle telemetry
     */
    subscribeToTelemetry(vehicleId) {
        return this.sendMessage({
            type: 'subscribe_telemetry',
            payload: { vehicleId },
            timestamp: Date.now()
        });
    }

    /**
     * Handle telemetry data
     */
    handleTelemetryData(payload) {
        if (payload.vehicleId !== this.vehicleId) return;

        const data = payload.data;
        console.log('Telemetry data received:', {
            position: data.position,
            velocity: data.velocity,
            controls: {
                steering: data.steering,
                throttle: data.throttle,
                brake: data.brake
            }
        });

        // Process sensor data
        if (data.sensors) {
            this.processSensorData(data.sensors);
        }
    }

    /**
     * Process sensor data
     */
    processSensorData(sensors) {
        if (sensors.lidar) {
            console.log(`LIDAR: ${sensors.lidar.length} points detected`);
        }

        if (sensors.camera) {
            console.log('Camera data received');
        }

        if (sensors.ultrasonic) {
            console.log('Ultrasonic readings:', sensors.ultrasonic);
        }
    }

    /**
     * Handle ROS messages
     */
    handleROSMessage(payload) {
        console.log(`ROS message on topic ${payload.topic}:`, payload.data);
    }

    /**
     * Send control command to vehicle
     */
    sendControlCommand(steering, throttle, brake) {
        const message = {
            type: 'ros_publish',
            payload: {
                topic: `/vehicle_${this.vehicleId}/control/cmd`,
                message: {
                    header: {
                        seq: 0,
                        stamp: {
                            sec: Math.floor(Date.now() / 1000),
                            nsec: (Date.now() % 1000) * 1000000
                        },
                        frame_id: 'base_link'
                    },
                    data: {
                        steering_angle: steering,
                        throttle: throttle,
                        brake: brake
                    }
                }
            },
            timestamp: Date.now()
        };

        return this.sendMessage(message);
    }

    /**
     * Send path planning command
     */
    sendPathCommand(waypoints) {
        const message = {
            type: 'ros_publish',
            payload: {
                topic: `/vehicle_${this.vehicleId}/path/planned`,
                message: {
                    header: {
                        seq: 0,
                        stamp: {
                            sec: Math.floor(Date.now() / 1000),
                            nsec: (Date.now() % 1000) * 1000000
                        },
                        frame_id: 'map'
                    },
                    data: {
                        poses: waypoints
                    }
                }
            },
            timestamp: Date.now()
        };

        return this.sendMessage(message);
    }

    /**
     * REST API request helper
     */
    async apiRequest(endpoint, options = {}) {
        const url = `${this.baseUrl}${endpoint}`;
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${this.authToken}`,
            ...options.headers
        };

        try {
            const response = await fetch(url, {
                ...options,
                headers
            });

            return await response.json();
        } catch (error) {
            console.error(`API request failed: ${endpoint}`, error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Get vehicle configuration
     */
    async getVehicleConfig() {
        return this.apiRequest(`/vehicles/${this.vehicleId}`);
    }

    /**
     * Update vehicle configuration
     */
    async updateVehicleConfig(config) {
        return this.apiRequest(`/vehicles/${this.vehicleId}`, {
            method: 'PUT',
            body: JSON.stringify(config)
        });
    }

    /**
     * Export telemetry data
     */
    async exportTelemetryData(sessionId, format = 'json') {
        return this.apiRequest(`/telemetry/sessions/${sessionId}/export?format=${format}`);
    }

    /**
     * Get system status
     */
    async getSystemStatus() {
        return this.apiRequest('/system/status');
    }

    /**
     * Handle WebSocket reconnection
     */
    handleReconnection() {
        setTimeout(() => {
            console.log('Attempting to reconnect...');
            this.connectWebSocket().catch(error => {
                console.error('Reconnection failed:', error);
            });
        }, 5000);
    }

    /**
     * Disconnect and cleanup
     */
    disconnect() {
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        this.messageHandlers.clear();
    }
}

// Example usage
async function main() {
    const client = new SimulationAPIClient({
        baseUrl: 'http://localhost:8080/api/v1',
        apiKey: 'your-api-key-here',
        vehicleId: 'vehicle_1'
    });

    try {
        // Authenticate
        const authenticated = await client.authenticate();
        if (!authenticated) {
            console.error('Failed to authenticate');
            return;
        }

        // Connect WebSocket
        const connected = await client.connectWebSocket();
        if (!connected) {
            console.error('Failed to connect WebSocket');
            return;
        }

        // Example: Send control commands
        setInterval(() => {
            const steering = Math.sin(Date.now() / 1000) * 0.5; // Oscillating steering
            const throttle = 0.5; // Constant throttle
            const brake = 0.0;

            client.sendControlCommand(steering, throttle, brake);
        }, 100); // 10 Hz control rate

        // Example: Get vehicle configuration
        const vehicleConfig = await client.getVehicleConfig();
        console.log('Vehicle configuration:', vehicleConfig);

        // Example: Export telemetry data after 30 seconds
        setTimeout(async () => {
            const sessions = await client.apiRequest('/telemetry/sessions');
            if (sessions.success && sessions.data.length > 0) {
                const latestSession = sessions.data[0];
                const exportData = await client.exportTelemetryData(latestSession.id, 'json');
                console.log('Exported telemetry data:', exportData);
            }
        }, 30000);

        // Handle graceful shutdown
        process.on('SIGINT', () => {
            console.log('Shutting down...');
            client.disconnect();
            process.exit(0);
        });

    } catch (error) {
        console.error('Client error:', error);
    }
}

// Run the example
if (require.main === module) {
    main();
}

module.exports = SimulationAPIClient;