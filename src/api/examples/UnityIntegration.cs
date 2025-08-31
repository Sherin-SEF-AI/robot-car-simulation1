using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Networking;
using WebSocketSharp;
using Newtonsoft.Json;

/// <summary>
/// Unity Integration Example for Robotic Car Simulation API
/// 
/// This example demonstrates how to integrate Unity with the simulation API.
/// It shows how to:
/// - Authenticate with the API
/// - Connect to WebSocket for real-time data
/// - Synchronize Unity objects with simulation data
/// - Send control commands from Unity
/// </summary>
public class SimulationAPIIntegration : MonoBehaviour
{
    [Header("API Configuration")]
    public string baseUrl = "http://localhost:8080/api/v1";
    public string apiKey = "your-api-key-here";
    public string vehicleId = "vehicle_1";

    [Header("Unity Objects")]
    public Transform vehicleTransform;
    public Camera vehicleCamera;
    public GameObject lidarVisualization;

    private string authToken;
    private WebSocket webSocket;
    private bool isAuthenticated = false;
    private bool isConnected = false;

    // Telemetry data
    private Vector3 vehiclePosition;
    private Quaternion vehicleRotation;
    private Vector3 vehicleVelocity;
    private float steering, throttle, brake;

    // Control input
    private float inputSteering, inputThrottle, inputBrake;

    void Start()
    {
        StartCoroutine(InitializeAPI());
    }

    /// <summary>
    /// Initialize API connection
    /// </summary>
    IEnumerator InitializeAPI()
    {
        yield return StartCoroutine(Authenticate());
        
        if (isAuthenticated)
        {
            ConnectWebSocket();
        }
    }

    /// <summary>
    /// Authenticate with the API
    /// </summary>
    IEnumerator Authenticate()
    {
        var authData = new { apiKey = this.apiKey };
        string jsonData = JsonConvert.SerializeObject(authData);

        using (UnityWebRequest request = new UnityWebRequest($"{baseUrl}/auth/api-key", "POST"))
        {
            byte[] bodyRaw = System.Text.Encoding.UTF8.GetBytes(jsonData);
            request.uploadHandler = new UploadHandlerRaw(bodyRaw);
            request.downloadHandler = new DownloadHandlerBuffer();
            request.SetRequestHeader("Content-Type", "application/json");

            yield return request.SendWebRequest();

            if (request.result == UnityWebRequest.Result.Success)
            {
                var response = JsonConvert.DeserializeObject<APIResponse<AuthData>>(request.downloadHandler.text);
                
                if (response.success && response.data != null)
                {
                    authToken = response.data.token;
                    isAuthenticated = true;
                    Debug.Log("Authentication successful");
                }
                else
                {
                    Debug.LogError($"Authentication failed: {response.error}");
                }
            }
            else
            {
                Debug.LogError($"Authentication request failed: {request.error}");
            }
        }
    }

    /// <summary>
    /// Connect to WebSocket
    /// </summary>
    void ConnectWebSocket()
    {
        if (!isAuthenticated) return;

        string wsUrl = baseUrl.Replace("http://", "ws://").Replace("https://", "wss://") + $"/ws?token={authToken}";
        
        webSocket = new WebSocket(wsUrl);

        webSocket.OnOpen += (sender, e) =>
        {
            Debug.Log("WebSocket connected");
            isConnected = true;
            SubscribeToTelemetry();
        };

        webSocket.OnMessage += (sender, e) =>
        {
            HandleWebSocketMessage(e.Data);
        };

        webSocket.OnError += (sender, e) =>
        {
            Debug.LogError($"WebSocket error: {e.Message}");
        };

        webSocket.OnClose += (sender, e) =>
        {
            Debug.Log("WebSocket disconnected");
            isConnected = false;
        };

        webSocket.Connect();
    }

    /// <summary>
    /// Subscribe to vehicle telemetry
    /// </summary>
    void SubscribeToTelemetry()
    {
        var message = new WebSocketMessage
        {
            type = "subscribe_telemetry",
            payload = new { vehicleId = this.vehicleId },
            timestamp = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()
        };

        SendWebSocketMessage(message);
    }

    /// <summary>
    /// Handle incoming WebSocket messages
    /// </summary>
    void HandleWebSocketMessage(string data)
    {
        try
        {
            var message = JsonConvert.DeserializeObject<WebSocketMessage>(data);

            switch (message.type)
            {
                case "telemetry_data":
                    HandleTelemetryData(message.payload);
                    break;
                case "ros_message":
                    HandleROSMessage(message.payload);
                    break;
            }
        }
        catch (Exception e)
        {
            Debug.LogError($"Failed to parse WebSocket message: {e.Message}");
        }
    }

    /// <summary>
    /// Handle telemetry data
    /// </summary>
    void HandleTelemetryData(dynamic payload)
    {
        if (payload.vehicleId != vehicleId) return;

        var data = payload.data;

        // Update vehicle position and rotation
        if (data.position != null)
        {
            vehiclePosition = new Vector3(
                (float)data.position.x,
                (float)data.position.z, // Unity uses Y-up, simulation uses Z-up
                (float)data.position.y
            );
        }

        if (data.orientation != null)
        {
            vehicleRotation = new Quaternion(
                (float)data.orientation.x,
                (float)data.orientation.z,
                (float)data.orientation.y,
                (float)data.orientation.w
            );
        }

        if (data.velocity != null)
        {
            vehicleVelocity = new Vector3(
                (float)data.velocity.x,
                (float)data.velocity.z,
                (float)data.velocity.y
            );
        }

        // Update control values
        steering = data.steering ?? 0f;
        throttle = data.throttle ?? 0f;
        brake = data.brake ?? 0f;

        // Handle sensor data
        if (data.sensors != null)
        {
            HandleSensorData(data.sensors);
        }
    }

    /// <summary>
    /// Handle sensor data
    /// </summary>
    void HandleSensorData(dynamic sensors)
    {
        // Handle LIDAR data
        if (sensors.lidar != null)
        {
            UpdateLIDARVisualization(sensors.lidar);
        }

        // Handle camera data
        if (sensors.camera != null)
        {
            // Process camera data if needed
        }
    }

    /// <summary>
    /// Update LIDAR visualization
    /// </summary>
    void UpdateLIDARVisualization(dynamic lidarData)
    {
        if (lidarVisualization == null) return;

        // Clear existing points
        foreach (Transform child in lidarVisualization.transform)
        {
            Destroy(child.gameObject);
        }

        // Create new points
        foreach (var point in lidarData)
        {
            Vector3 pointPosition = new Vector3(
                (float)point.x,
                (float)point.z,
                (float)point.y
            );

            GameObject pointObj = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            pointObj.transform.parent = lidarVisualization.transform;
            pointObj.transform.localPosition = pointPosition;
            pointObj.transform.localScale = Vector3.one * 0.1f;

            // Color based on distance
            float distance = pointPosition.magnitude;
            Color pointColor = Color.Lerp(Color.green, Color.red, distance / 100f);
            pointObj.GetComponent<Renderer>().material.color = pointColor;
        }
    }

    /// <summary>
    /// Handle ROS messages
    /// </summary>
    void HandleROSMessage(dynamic payload)
    {
        Debug.Log($"ROS message on topic {payload.topic}");
    }

    /// <summary>
    /// Send WebSocket message
    /// </summary>
    void SendWebSocketMessage(WebSocketMessage message)
    {
        if (webSocket != null && webSocket.ReadyState == WebSocketState.Open)
        {
            string json = JsonConvert.SerializeObject(message);
            webSocket.Send(json);
        }
    }

    /// <summary>
    /// Send control command
    /// </summary>
    void SendControlCommand(float steering, float throttle, float brake)
    {
        var message = new WebSocketMessage
        {
            type = "ros_publish",
            payload = new
            {
                topic = $"/vehicle_{vehicleId}/control/cmd",
                message = new
                {
                    header = new
                    {
                        seq = 0,
                        stamp = new
                        {
                            sec = DateTimeOffset.UtcNow.ToUnixTimeSeconds(),
                            nsec = (DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() % 1000) * 1000000
                        },
                        frame_id = "base_link"
                    },
                    data = new
                    {
                        steering_angle = steering,
                        throttle = throttle,
                        brake = brake
                    }
                }
            },
            timestamp = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()
        };

        SendWebSocketMessage(message);
    }

    void Update()
    {
        // Update Unity objects with simulation data
        if (vehicleTransform != null)
        {
            vehicleTransform.position = Vector3.Lerp(vehicleTransform.position, vehiclePosition, Time.deltaTime * 10f);
            vehicleTransform.rotation = Quaternion.Lerp(vehicleTransform.rotation, vehicleRotation, Time.deltaTime * 10f);
        }

        // Handle input
        HandleInput();

        // Send control commands
        if (isConnected)
        {
            SendControlCommand(inputSteering, inputThrottle, inputBrake);
        }
    }

    /// <summary>
    /// Handle user input
    /// </summary>
    void HandleInput()
    {
        inputSteering = Input.GetAxis("Horizontal");
        inputThrottle = Mathf.Max(0, Input.GetAxis("Vertical"));
        inputBrake = Mathf.Max(0, -Input.GetAxis("Vertical"));

        // Additional controls
        if (Input.GetKey(KeyCode.Space))
        {
            inputBrake = 1.0f;
        }
    }

    /// <summary>
    /// Export telemetry data
    /// </summary>
    public void ExportTelemetryData(string sessionId, string format = "json")
    {
        StartCoroutine(ExportTelemetryCoroutine(sessionId, format));
    }

    IEnumerator ExportTelemetryCoroutine(string sessionId, string format)
    {
        using (UnityWebRequest request = UnityWebRequest.Get($"{baseUrl}/telemetry/sessions/{sessionId}/export?format={format}"))
        {
            request.SetRequestHeader("Authorization", $"Bearer {authToken}");
            yield return request.SendWebRequest();

            if (request.result == UnityWebRequest.Result.Success)
            {
                Debug.Log("Telemetry data exported successfully");
                // Process exported data
            }
            else
            {
                Debug.LogError($"Failed to export telemetry data: {request.error}");
            }
        }
    }

    void OnDestroy()
    {
        if (webSocket != null)
        {
            webSocket.Close();
        }
    }

    // Data structures
    [Serializable]
    public class APIResponse<T>
    {
        public bool success;
        public T data;
        public string error;
        public long timestamp;
    }

    [Serializable]
    public class AuthData
    {
        public string token;
        public long expiresAt;
    }

    [Serializable]
    public class WebSocketMessage
    {
        public string type;
        public object payload;
        public long timestamp;
        public string id;
    }
}