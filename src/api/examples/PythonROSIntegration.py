#!/usr/bin/env python3
"""
Python ROS Integration Example for Robotic Car Simulation API

This example demonstrates how to integrate the simulation with ROS using Python.
It shows how to:
- Connect to the simulation API
- Subscribe to vehicle telemetry
- Publish control commands
- Handle sensor data
"""

import rospy
import json
import websocket
import threading
import requests
from std_msgs.msg import String
from geometry_msgs.msg import Twist, PoseStamped
from sensor_msgs.msg import PointCloud2, Image
from nav_msgs.msg import Path

class SimulationROSBridge:
    def __init__(self, api_url, api_key, vehicle_id):
        self.api_url = api_url
        self.api_key = api_key
        self.vehicle_id = vehicle_id
        self.ws = None
        self.authenticated = False
        
        # ROS publishers
        self.pose_pub = rospy.Publisher(f'/vehicle_{vehicle_id}/pose', PoseStamped, queue_size=10)
        self.lidar_pub = rospy.Publisher(f'/vehicle_{vehicle_id}/lidar', PointCloud2, queue_size=10)
        self.camera_pub = rospy.Publisher(f'/vehicle_{vehicle_id}/camera', Image, queue_size=10)
        
        # ROS subscribers
        self.cmd_sub = rospy.Subscriber(f'/vehicle_{vehicle_id}/cmd_vel', Twist, self.cmd_vel_callback)
        self.path_sub = rospy.Subscriber(f'/vehicle_{vehicle_id}/path', Path, self.path_callback)
        
        rospy.init_node(f'simulation_bridge_{vehicle_id}')
        
    def authenticate(self):
        """Authenticate with the simulation API"""
        try:
            response = requests.post(
                f"{self.api_url}/auth/api-key",
                json={"apiKey": self.api_key},
                headers={"Content-Type": "application/json"}
            )
            
            if response.status_code == 200:
                data = response.json()
                if data.get('success'):
                    self.auth_token = data['data']['token']
                    self.authenticated = True
                    rospy.loginfo("Authentication successful")
                    return True
            
            rospy.logerr("Authentication failed")
            return False
            
        except Exception as e:
            rospy.logerr(f"Authentication error: {e}")
            return False
    
    def connect_websocket(self):
        """Connect to WebSocket for real-time data"""
        if not self.authenticated:
            rospy.logerr("Not authenticated")
            return False
            
        try:
            ws_url = self.api_url.replace('http', 'ws') + f'/ws?token={self.auth_token}'
            self.ws = websocket.WebSocketApp(
                ws_url,
                on_open=self.on_ws_open,
                on_message=self.on_ws_message,
                on_error=self.on_ws_error,
                on_close=self.on_ws_close
            )
            
            # Start WebSocket in separate thread
            ws_thread = threading.Thread(target=self.ws.run_forever)
            ws_thread.daemon = True
            ws_thread.start()
            
            return True
            
        except Exception as e:
            rospy.logerr(f"WebSocket connection error: {e}")
            return False
    
    def on_ws_open(self, ws):
        """WebSocket connection opened"""
        rospy.loginfo("WebSocket connected")
        
        # Subscribe to telemetry stream
        message = {
            "type": "subscribe_telemetry",
            "payload": {"vehicleId": self.vehicle_id},
            "timestamp": rospy.Time.now().to_sec() * 1000
        }
        ws.send(json.dumps(message))
    
    def on_ws_message(self, ws, message):
        """Handle incoming WebSocket messages"""
        try:
            data = json.loads(message)
            
            if data['type'] == 'telemetry_data':
                self.handle_telemetry_data(data['payload'])
            elif data['type'] == 'ros_message':
                self.handle_ros_message(data['payload'])
                
        except Exception as e:
            rospy.logerr(f"Message handling error: {e}")
    
    def on_ws_error(self, ws, error):
        """WebSocket error handler"""
        rospy.logerr(f"WebSocket error: {error}")
    
    def on_ws_close(self, ws, close_status_code, close_msg):
        """WebSocket connection closed"""
        rospy.logwarn("WebSocket connection closed")
    
    def handle_telemetry_data(self, payload):
        """Process telemetry data and publish to ROS topics"""
        if payload['vehicleId'] != self.vehicle_id:
            return
            
        data = payload['data']
        
        # Publish vehicle pose
        pose_msg = PoseStamped()
        pose_msg.header.stamp = rospy.Time.now()
        pose_msg.header.frame_id = "map"
        
        pose_msg.pose.position.x = data['position']['x']
        pose_msg.pose.position.y = data['position']['y']
        pose_msg.pose.position.z = data['position']['z']
        
        # Convert from simulation orientation to ROS quaternion
        pose_msg.pose.orientation.x = data.get('orientation', {}).get('x', 0)
        pose_msg.pose.orientation.y = data.get('orientation', {}).get('y', 0)
        pose_msg.pose.orientation.z = data.get('orientation', {}).get('z', 0)
        pose_msg.pose.orientation.w = data.get('orientation', {}).get('w', 1)
        
        self.pose_pub.publish(pose_msg)
        
        # Handle sensor data
        if 'sensors' in data:
            self.handle_sensor_data(data['sensors'])
    
    def handle_sensor_data(self, sensors):
        """Process sensor data"""
        # Handle LIDAR data
        if 'lidar' in sensors:
            lidar_data = sensors['lidar']
            # Convert to PointCloud2 message
            # Implementation depends on your specific LIDAR data format
            rospy.logdebug(f"Received LIDAR data with {len(lidar_data)} points")
        
        # Handle camera data
        if 'camera' in sensors:
            camera_data = sensors['camera']
            # Convert to Image message
            rospy.logdebug("Received camera data")
    
    def handle_ros_message(self, payload):
        """Handle ROS messages from simulation"""
        topic = payload['topic']
        message = payload['data']
        
        rospy.logdebug(f"Received ROS message on topic: {topic}")
    
    def cmd_vel_callback(self, msg):
        """Handle velocity commands from ROS"""
        # Convert ROS Twist to simulation control commands
        steering = msg.angular.z  # Use angular z for steering
        throttle = max(0, msg.linear.x)  # Forward velocity
        brake = max(0, -msg.linear.x)  # Negative velocity becomes brake
        
        self.send_control_command(steering, throttle, brake)
    
    def path_callback(self, msg):
        """Handle path planning messages from ROS"""
        waypoints = []
        for pose in msg.poses:
            waypoints.append({
                "position": {
                    "x": pose.pose.position.x,
                    "y": pose.pose.position.y,
                    "z": pose.pose.position.z
                },
                "orientation": {
                    "x": pose.pose.orientation.x,
                    "y": pose.pose.orientation.y,
                    "z": pose.pose.orientation.z,
                    "w": pose.pose.orientation.w
                }
            })
        
        self.send_path_command(waypoints)
    
    def send_control_command(self, steering, throttle, brake):
        """Send control command to simulation"""
        if not self.ws:
            return
            
        message = {
            "type": "ros_publish",
            "payload": {
                "topic": f"/vehicle_{self.vehicle_id}/control/cmd",
                "message": {
                    "header": {
                        "seq": 0,
                        "stamp": {
                            "sec": int(rospy.Time.now().to_sec()),
                            "nsec": int((rospy.Time.now().to_sec() % 1) * 1e9)
                        },
                        "frame_id": "base_link"
                    },
                    "data": {
                        "steering_angle": steering,
                        "throttle": throttle,
                        "brake": brake
                    }
                }
            },
            "timestamp": rospy.Time.now().to_sec() * 1000
        }
        
        self.ws.send(json.dumps(message))
    
    def send_path_command(self, waypoints):
        """Send path planning command to simulation"""
        if not self.ws:
            return
            
        message = {
            "type": "ros_publish",
            "payload": {
                "topic": f"/vehicle_{self.vehicle_id}/path/planned",
                "message": {
                    "header": {
                        "seq": 0,
                        "stamp": {
                            "sec": int(rospy.Time.now().to_sec()),
                            "nsec": int((rospy.Time.now().to_sec() % 1) * 1e9)
                        },
                        "frame_id": "map"
                    },
                    "data": {
                        "poses": waypoints
                    }
                }
            },
            "timestamp": rospy.Time.now().to_sec() * 1000
        }
        
        self.ws.send(json.dumps(message))
    
    def run(self):
        """Main execution loop"""
        if not self.authenticate():
            return False
            
        if not self.connect_websocket():
            return False
            
        rospy.loginfo(f"ROS bridge running for vehicle {self.vehicle_id}")
        
        # Keep the node running
        rospy.spin()
        
        return True

def main():
    """Main function"""
    # Configuration
    API_URL = "http://localhost:8080/api/v1"
    API_KEY = "your-api-key-here"
    VEHICLE_ID = "vehicle_1"
    
    # Create and run bridge
    bridge = SimulationROSBridge(API_URL, API_KEY, VEHICLE_ID)
    
    try:
        bridge.run()
    except rospy.ROSInterruptException:
        rospy.loginfo("ROS bridge shutting down")
    except KeyboardInterrupt:
        rospy.loginfo("Keyboard interrupt received")

if __name__ == '__main__':
    main()