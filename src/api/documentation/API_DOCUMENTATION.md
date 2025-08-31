# Robotic Car Simulation API Documentation

## Overview

The Robotic Car Simulation API provides comprehensive integration capabilities for external systems, including ROS-compatible interfaces, real-time data streaming, and configuration management.

## Base URL

```
https://your-simulation-server.com/api/v1
```

## Authentication

### API Key Authentication

```http
POST /auth/api-key
Content-Type: application/json

{
  "apiKey": "your-api-key-here"
}
```

### Username/Password Authentication

```http
POST /auth/login
Content-Type: application/json

{
  "username": "your-username",
  "password": "your-password"
}
```

### Token Refresh

```http
POST /auth/refresh
Content-Type: application/json

{
  "refreshToken": "your-refresh-token"
}
```

## REST API Endpoints

### Configuration Management

#### Get Simulation Configuration
```http
GET /config
Authorization: Bearer {token}
```

#### Update Simulation Configuration
```http
PUT /config
Authorization: Bearer {token}
Content-Type: application/json

{
  "vehicles": [...],
  "environment": {...},
  "physics": {...},
  "weather": {...}
}
```

#### Reset Configuration
```http
POST /config/reset
Authorization: Bearer {token}
```

### Vehicle Management

#### List Vehicles
```http
GET /vehicles
Authorization: Bearer {token}
```

#### Get Vehicle Details
```http
GET /vehicles/{vehicleId}
Authorization: Bearer {token}
```

#### Create Vehicle
```http
POST /vehicles
Authorization: Bearer {token}
Content-Type: application/json

{
  "model": "sedan",
  "physics": {
    "mass": 1500,
    "maxSpeed": 200,
    "acceleration": 5.0
  },
  "sensors": [
    {
      "type": "lidar",
      "range": 100,
      "resolution": 0.1
    }
  ]
}
```

#### Update Vehicle
```http
PUT /vehicles/{vehicleId}
Authorization: Bearer {token}
Content-Type: application/json

{
  "physics": {
    "maxSpeed": 180
  }
}
```

#### Delete Vehicle
```http
DELETE /vehicles/{vehicleId}
Authorization: Bearer {token}
```

### Environment Management

#### List Environments
```http
GET /environments
Authorization: Bearer {token}
```

#### Create Environment
```http
POST /environments
Authorization: Bearer {token}
Content-Type: application/json

{
  "name": "City Environment",
  "terrain": "urban",
  "weather": "clear",
  "objects": [...]
}
```

### Telemetry and Data Export

#### List Telemetry Sessions
```http
GET /telemetry/sessions
Authorization: Bearer {token}
```

#### Export Telemetry Data
```http
GET /telemetry/sessions/{sessionId}/export?format=json
Authorization: Bearer {token}
```

Supported formats: `json`, `csv`, `rosbag`

#### Delete Telemetry Session
```http
DELETE /telemetry/sessions/{sessionId}
Authorization: Bearer {token}
```

### ROS Integration

#### Publish ROS Message
```http
POST /ros/publish
Authorization: Bearer {token}
Content-Type: application/json

{
  "topic": "/vehicle_1/control/cmd",
  "message": {
    "header": {
      "seq": 1,
      "stamp": {
        "sec": 1640995200,
        "nsec": 0
      },
      "frame_id": "base_link"
    },
    "data": {
      "steering_angle": 0.5,
      "throttle": 0.8,
      "brake": 0.0
    }
  }
}
```

#### Subscribe to ROS Topic
```http
POST /ros/subscribe
Authorization: Bearer {token}
Content-Type: application/json

{
  "topic": "/vehicle_1/sensors/lidar"
}
```

#### Get Available Topics
```http
GET /ros/topics
Authorization: Bearer {token}
```

### File Management

#### Upload File
```http
POST /files/upload
Authorization: Bearer {token}
Content-Type: multipart/form-data

file: [binary data]
type: scenario|environment|config
```

#### Download File
```http
GET /files/{fileId}
Authorization: Bearer {token}
```

### System Status

#### Get System Status
```http
GET /system/status
Authorization: Bearer {token}
```

#### Get System Health
```http
GET /system/health
Authorization: Bearer {token}
```

## WebSocket API

### Connection

Connect to WebSocket endpoint:
```
wss://your-simulation-server.com/ws?token={auth-token}
```

### Message Format

All WebSocket messages follow this format:
```json
{
  "type": "message_type",
  "payload": {
    // Message-specific data
  },
  "timestamp": 1640995200000,
  "id": "optional-message-id"
}
```

### Real-time Telemetry

#### Subscribe to Telemetry Stream
```json
{
  "type": "subscribe_telemetry",
  "payload": {
    "vehicleId": "vehicle_1"
  },
  "timestamp": 1640995200000
}
```

#### Telemetry Data Message
```json
{
  "type": "telemetry_data",
  "payload": {
    "vehicleId": "vehicle_1",
    "data": {
      "position": { "x": 10.5, "y": 20.3, "z": 0.0 },
      "velocity": { "x": 15.2, "y": 0.0, "z": 0.0 },
      "steering": 0.2,
      "throttle": 0.7,
      "brake": 0.0,
      "sensors": {
        "lidar": [...],
        "camera": {...}
      }
    }
  },
  "timestamp": 1640995200000
}
```

### ROS Message Streaming

#### Publish ROS Message
```json
{
  "type": "ros_publish",
  "payload": {
    "topic": "/vehicle_1/control/cmd",
    "message": {
      "header": {...},
      "data": {...}
    }
  },
  "timestamp": 1640995200000
}
```

#### ROS Message Received
```json
{
  "type": "ros_message",
  "payload": {
    "topic": "/vehicle_1/sensors/lidar",
    "data": {
      "header": {...},
      "data": {
        "points": [...],
        "width": 1000,
        "height": 1
      }
    }
  },
  "timestamp": 1640995200000
}
```

## Error Handling

### HTTP Status Codes

- `200 OK` - Request successful
- `201 Created` - Resource created successfully
- `400 Bad Request` - Invalid request data
- `401 Unauthorized` - Authentication required
- `403 Forbidden` - Insufficient permissions
- `404 Not Found` - Resource not found
- `429 Too Many Requests` - Rate limit exceeded
- `500 Internal Server Error` - Server error

### Error Response Format

```json
{
  "success": false,
  "error": "Error description",
  "timestamp": 1640995200000,
  "details": {
    "code": "ERROR_CODE",
    "field": "field_name"
  }
}
```

## Rate Limiting

- REST API: 1000 requests per hour per API key
- WebSocket: 100 messages per second per connection
- File uploads: 10 MB maximum file size

## Data Formats

### Vehicle State Format
```json
{
  "position": { "x": 0.0, "y": 0.0, "z": 0.0 },
  "orientation": { "x": 0.0, "y": 0.0, "z": 0.0, "w": 1.0 },
  "velocity": {
    "linear": { "x": 0.0, "y": 0.0, "z": 0.0 },
    "angular": { "x": 0.0, "y": 0.0, "z": 0.0 }
  },
  "controls": {
    "steering": 0.0,
    "throttle": 0.0,
    "brake": 0.0
  }
}
```

### Sensor Data Format
```json
{
  "sensor_type": "lidar",
  "timestamp": 1640995200000,
  "data": {
    "points": [
      { "x": 1.0, "y": 2.0, "z": 0.0, "intensity": 0.8 }
    ],
    "range": 100.0,
    "resolution": 0.1
  },
  "confidence": 0.95
}
```

## SDK Examples

See the `examples/` directory for complete integration examples in various programming languages:

- Python ROS integration
- JavaScript/Node.js client
- C++ ROS node
- Unity integration
- MATLAB/Simulink interface