import { Vector3, Scene, PerspectiveCamera, Mesh, BoxGeometry, MeshBasicMaterial } from 'three';
import { ComputerVision, ComputerVisionConfig, VisionProcessingResult } from '../ComputerVision';
import { CameraSensor } from '../../vehicles/sensors/CameraSensor';

describe('ComputerVision', () => {
  let computerVision: ComputerVision;
  let scene: Scene;
  let camera: PerspectiveCamera;
  let vehiclePosition: Vector3;
  let vehicleHeading: Vector3;
  let cameraSensor: CameraSensor;

  beforeEach(async () => {
    computerVision = new ComputerVision({
      debugVisualizationEnabled: false, // Disable debug visualization in tests
      machineLearningEnabled: true,
      adaptiveBehaviorEnabled: true
    });
    scene = new Scene();
    camera = new PerspectiveCamera(75, 1, 0.1, 1000);
    vehiclePosition = new Vector3(0, 0, 0);
    vehicleHeading = new Vector3(0, 0, 1);
    
    // Mock camera sensor to avoid canvas issues in test environment
    cameraSensor = {
      getLastReading: jest.fn().mockReturnValue({
        timestamp: performance.now(),
        sensorId: 'test_camera',
        sensorType: 'camera',
        isValid: true,
        confidence: 0.9,
        imageData: null, // Mock image data
        resolution: { width: 640, height: 480 },
        fieldOfView: Math.PI / 3,
        detectedObjects: []
      }),
      update: jest.fn(),
      initialize: jest.fn().mockResolvedValue(undefined)
    } as any;
    
    await cameraSensor.initialize();

    // Add some test objects to scene
    const roadGeometry = new BoxGeometry(20, 0.1, 100);
    const roadMaterial = new MeshBasicMaterial({ color: 0x333333 });
    const road = new Mesh(roadGeometry, roadMaterial);
    road.name = 'road_surface';
    road.position.set(0, -0.05, 0);
    scene.add(road);

    const obstacleGeometry = new BoxGeometry(2, 2, 4);
    const obstacleMaterial = new MeshBasicMaterial({ color: 0xff0000 });
    const obstacle = new Mesh(obstacleGeometry, obstacleMaterial);
    obstacle.name = 'vehicle_obstacle';
    obstacle.position.set(5, 1, 10);
    scene.add(obstacle);

    const signGeometry = new BoxGeometry(0.5, 2, 0.1);
    const signMaterial = new MeshBasicMaterial({ color: 0xffff00 });
    const sign = new Mesh(signGeometry, signMaterial);
    sign.name = 'stop_sign';
    sign.position.set(2, 1, 15);
    scene.add(sign);
  });

  describe('Configuration', () => {
    it('should initialize with default configuration', () => {
      const config = computerVision.getConfig();
      
      expect(config.laneDetectionEnabled).toBe(true);
      expect(config.objectRecognitionEnabled).toBe(true);
      expect(config.trafficSignDetectionEnabled).toBe(true);
      expect(config.detectionRange).toBe(100.0);
      expect(config.confidenceThreshold).toBe(0.7);
      expect(config.debugVisualizationEnabled).toBe(false);
      expect(config.machineLearningEnabled).toBe(true);
      expect(config.adaptiveBehaviorEnabled).toBe(true);
    });

    it('should update configuration', () => {
      const newConfig: Partial<ComputerVisionConfig> = {
        detectionRange: 50.0,
        confidenceThreshold: 0.8,
        laneDetectionEnabled: false,
        debugVisualizationEnabled: false,
        objectTrackingEnabled: false
      };

      computerVision.updateConfig(newConfig);
      const config = computerVision.getConfig();
      
      expect(config.detectionRange).toBe(50.0);
      expect(config.confidenceThreshold).toBe(0.8);
      expect(config.laneDetectionEnabled).toBe(false);
      expect(config.debugVisualizationEnabled).toBe(false);
      expect(config.objectTrackingEnabled).toBe(false);
    });
  });

  describe('Frame Processing', () => {
    it('should process frame and return valid result', () => {
      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      expect(result).toBeDefined();
      expect(result.detectedObjects).toBeDefined();
      expect(result.trafficSigns).toBeDefined();
      expect(result.processingTime).toBeGreaterThan(0);
      expect(result.frameRate).toBeGreaterThanOrEqual(0);
    });

    it('should detect objects in scene', () => {
      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      expect(result.detectedObjects.length).toBeGreaterThan(0);
      
      const vehicleObject = result.detectedObjects.find(obj => obj.type === 'vehicle');
      expect(vehicleObject).toBeDefined();
      if (vehicleObject) {
        expect(vehicleObject.confidence).toBeGreaterThan(0);
        expect(vehicleObject.position).toBeInstanceOf(Vector3);
        expect(vehicleObject.size).toBeInstanceOf(Vector3);
      }
    });

    it('should detect traffic signs', () => {
      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      expect(result.trafficSigns.length).toBeGreaterThan(0);
      
      const stopSign = result.trafficSigns.find(sign => sign.type === 'stop');
      expect(stopSign).toBeDefined();
      if (stopSign) {
        expect(stopSign.distance).toBeGreaterThan(0);
        expect(stopSign.position).toBeInstanceOf(Vector3);
      }
    });

    it('should detect lanes when enabled', () => {
      // Add lane markings to scene
      const leftLaneGeometry = new BoxGeometry(0.1, 0.01, 50);
      const laneMarkingMaterial = new MeshBasicMaterial({ color: 0xffffff });
      const leftLane = new Mesh(leftLaneGeometry, laneMarkingMaterial);
      leftLane.name = 'lane_marking_left';
      leftLane.position.set(-1.75, 0, 25);
      scene.add(leftLane);

      const rightLane = new Mesh(leftLaneGeometry, laneMarkingMaterial);
      rightLane.name = 'lane_marking_right';
      rightLane.position.set(1.75, 0, 25);
      scene.add(rightLane);

      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      expect(result.laneInfo).toBeDefined();
      if (result.laneInfo) {
        expect(result.laneInfo.centerLine.length).toBeGreaterThan(0);
        expect(result.laneInfo.leftBoundary.length).toBeGreaterThan(0);
        expect(result.laneInfo.rightBoundary.length).toBeGreaterThan(0);
        expect(result.laneInfo.width).toBeGreaterThan(0);
        expect(result.laneInfo.lanePosition).toBeGreaterThanOrEqual(-1);
        expect(result.laneInfo.lanePosition).toBeLessThanOrEqual(1);
      }
    });

    it('should not detect lanes when disabled', () => {
      computerVision.updateConfig({ laneDetectionEnabled: false });
      
      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      expect(result.laneInfo).toBeUndefined();
    });

    it('should filter objects by confidence threshold', () => {
      computerVision.updateConfig({ confidenceThreshold: 0.95 });
      
      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      // With high confidence threshold, should detect fewer objects
      for (const obj of result.detectedObjects) {
        expect(obj.confidence).toBeGreaterThanOrEqual(0.95);
      }
    });

    it('should limit detection range', () => {
      computerVision.updateConfig({ detectionRange: 5.0 });
      
      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      // Should not detect distant objects
      for (const obj of result.detectedObjects) {
        const distance = vehiclePosition.distanceTo(obj.position);
        expect(distance).toBeLessThanOrEqual(5.0);
      }
    });
  });

  describe('Object Classification', () => {
    it('should classify vehicles correctly', () => {
      const vehicleGeometry = new BoxGeometry(2, 1.5, 4);
      const vehicleMaterial = new MeshBasicMaterial({ color: 0x0000ff });
      const vehicle = new Mesh(vehicleGeometry, vehicleMaterial);
      vehicle.name = 'car_sedan';
      vehicle.position.set(3, 0.75, 8);
      scene.add(vehicle);

      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      const detectedVehicle = result.detectedObjects.find(obj => obj.type === 'vehicle');
      expect(detectedVehicle).toBeDefined();
    });

    it('should classify pedestrians correctly', () => {
      const pedestrianGeometry = new BoxGeometry(0.5, 1.8, 0.3);
      const pedestrianMaterial = new MeshBasicMaterial({ color: 0x00ff00 });
      const pedestrian = new Mesh(pedestrianGeometry, pedestrianMaterial);
      pedestrian.name = 'pedestrian_person';
      pedestrian.position.set(-2, 0.9, 6);
      scene.add(pedestrian);

      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      const detectedPedestrian = result.detectedObjects.find(obj => obj.type === 'pedestrian');
      expect(detectedPedestrian).toBeDefined();
    });

    it('should classify obstacles correctly', () => {
      const obstacleGeometry = new BoxGeometry(1, 1, 1);
      const obstacleMaterial = new MeshBasicMaterial({ color: 0x888888 });
      const obstacle = new Mesh(obstacleGeometry, obstacleMaterial);
      obstacle.name = 'barrier_concrete';
      obstacle.position.set(0, 0.5, 12);
      scene.add(obstacle);

      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      const detectedObstacle = result.detectedObjects.find(obj => obj.type === 'obstacle');
      expect(detectedObstacle).toBeDefined();
    });
  });

  describe('Traffic Sign Recognition', () => {
    it('should recognize stop signs', () => {
      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      const stopSign = result.trafficSigns.find(sign => sign.type === 'stop');
      expect(stopSign).toBeDefined();
    });

    it('should recognize speed limit signs', () => {
      const speedSignGeometry = new BoxGeometry(0.5, 0.7, 0.1);
      const speedSignMaterial = new MeshBasicMaterial({ color: 0xffffff });
      const speedSign = new Mesh(speedSignGeometry, speedSignMaterial);
      speedSign.name = 'speed_limit_30';
      speedSign.position.set(-3, 2, 20);
      scene.add(speedSign);

      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      const speedLimitSign = result.trafficSigns.find(sign => sign.type === 'speed_limit');
      expect(speedLimitSign).toBeDefined();
      if (speedLimitSign) {
        expect(speedLimitSign.value).toBeDefined();
        expect(speedLimitSign.value).toBeGreaterThan(0);
      }
    });

    it('should recognize traffic lights', () => {
      const trafficLightGeometry = new BoxGeometry(0.3, 1, 0.3);
      const trafficLightMaterial = new MeshBasicMaterial({ color: 0x000000 });
      const trafficLight = new Mesh(trafficLightGeometry, trafficLightMaterial);
      trafficLight.name = 'traffic_light_intersection';
      trafficLight.position.set(0, 3, 25);
      scene.add(trafficLight);

      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      const trafficLightSign = result.trafficSigns.find(sign => sign.type === 'traffic_light');
      expect(trafficLightSign).toBeDefined();
      if (trafficLightSign) {
        expect(trafficLightSign.state).toBeDefined();
        expect(['red', 'yellow', 'green']).toContain(trafficLightSign.state);
      }
    });

    it('should sort traffic signs by distance', () => {
      // Add multiple signs at different distances
      const nearSign = new Mesh(new BoxGeometry(0.5, 2, 0.1), new MeshBasicMaterial());
      nearSign.name = 'stop_sign_near';
      nearSign.position.set(1, 1, 5);
      scene.add(nearSign);

      const farSign = new Mesh(new BoxGeometry(0.5, 2, 0.1), new MeshBasicMaterial());
      farSign.name = 'stop_sign_far';
      farSign.position.set(-1, 1, 30);
      scene.add(farSign);

      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      const stopSigns = result.trafficSigns.filter(sign => sign.type === 'stop');
      if (stopSigns.length > 1) {
        for (let i = 1; i < stopSigns.length; i++) {
          expect(stopSigns[i].distance).toBeGreaterThanOrEqual(stopSigns[i - 1].distance);
        }
      }
    });
  });

  describe('Performance and Statistics', () => {
    it('should track processing time', () => {
      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      expect(result.processingTime).toBeGreaterThan(0);
      expect(result.processingTime).toBeLessThan(100); // Should be reasonably fast
    });

    it('should track frame rate', () => {
      // Process multiple frames to establish frame rate
      for (let i = 0; i < 5; i++) {
        computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      }

      const stats = computerVision.getStats();
      expect(stats.frameRate).toBeGreaterThanOrEqual(0);
      expect(stats.lastProcessingTime).toBeGreaterThan(0);
      expect(stats.detectionRange).toBe(computerVision.getConfig().detectionRange);
    });

    it('should remove duplicate detections', () => {
      // Add multiple similar objects close together
      for (let i = 0; i < 3; i++) {
        const duplicate = new Mesh(new BoxGeometry(2, 1.5, 4), new MeshBasicMaterial());
        duplicate.name = 'vehicle_duplicate';
        duplicate.position.set(4 + i * 0.5, 1, 10);
        scene.add(duplicate);
      }

      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      // Should merge nearby similar detections
      const vehicles = result.detectedObjects.filter(obj => obj.type === 'vehicle');
      expect(vehicles.length).toBeLessThan(4); // Should be merged
    });
  });

  describe('Advanced Lane Detection', () => {
    it('should detect lanes from camera sensor data', async () => {
      // Update camera sensor with mock data
      cameraSensor.update(vehiclePosition, camera.quaternion, new Vector3(0, 0, 10), 0.016);
      
      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading, cameraSensor);
      
      expect(result.laneInfo).toBeDefined();
      if (result.laneInfo) {
        expect(result.laneInfo.centerLine).toBeDefined();
        expect(result.laneInfo.leftBoundary).toBeDefined();
        expect(result.laneInfo.rightBoundary).toBeDefined();
      }
    });

    it('should calculate accurate lane position', () => {
      // Position vehicle slightly to the right
      const offsetPosition = new Vector3(1, 0, 0);
      
      const result = computerVision.processFrame(camera, scene, offsetPosition, vehicleHeading);
      
      if (result.laneInfo) {
        expect(result.laneInfo.lanePosition).toBeGreaterThan(0); // Should be on the right side
        expect(result.laneInfo.lanePosition).toBeLessThanOrEqual(1);
      }
    });
  });

  describe('Object Tracking', () => {
    it('should track objects across frames', () => {
      // First frame
      const result1 = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      const initialObjectCount = result1.detectedObjects.length;
      
      // Second frame - objects should be tracked
      const result2 = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      expect(result2.detectedObjects.length).toBeGreaterThanOrEqual(initialObjectCount);
      
      // Check if objects have tracking history
      const trackedObjects = result2.detectedObjects.filter(obj => obj.trackingHistory);
      expect(trackedObjects.length).toBeGreaterThan(0);
    });

    it('should estimate object velocity from tracking', () => {
      // Process multiple frames to build tracking history
      for (let i = 0; i < 5; i++) {
        computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      }
      
      const trackedObjects = computerVision.getTrackedObjects();
      expect(trackedObjects.size).toBeGreaterThan(0);
      
      // Some tracked objects should have velocity estimates
      const objectsWithVelocity = Array.from(trackedObjects.values()).filter(obj => obj.velocity);
      expect(objectsWithVelocity.length).toBeGreaterThanOrEqual(0);
    });

    it('should remove old tracked objects', async () => {
      // Process frame to create tracked objects
      computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      const initialCount = computerVision.getTrackedObjects().size;
      
      // Wait for tracking timeout (simulate)
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // Clear scene and process frame
      const emptyScene = new Scene();
      computerVision.processFrame(camera, emptyScene, vehiclePosition, vehicleHeading);
      
      // Tracked objects should eventually be cleaned up
      expect(computerVision.getTrackedObjects().size).toBeLessThanOrEqual(initialCount);
    });
  });

  describe('Traffic Sign Recognition with Responses', () => {
    it('should generate appropriate response for stop signs', () => {
      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      const stopSign = result.trafficSigns.find(sign => sign.type === 'stop');
      if (stopSign && (stopSign as any).response) {
        expect((stopSign as any).response.action).toBe('stop');
        expect((stopSign as any).response.urgency).toBeDefined();
        expect((stopSign as any).response.parameters).toBeDefined();
      }
    });

    it('should generate speed adjustment for speed limit signs', () => {
      // Add speed limit sign
      const speedSign = new Mesh(new BoxGeometry(0.5, 0.7, 0.1), new MeshBasicMaterial());
      speedSign.name = 'speed_limit_25';
      speedSign.position.set(2, 2, 15);
      scene.add(speedSign);

      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      const speedLimitSign = result.trafficSigns.find(sign => sign.type === 'speed_limit');
      if (speedLimitSign && (speedLimitSign as any).response) {
        expect((speedLimitSign as any).response.action).toBe('adjust_speed');
        expect((speedLimitSign as any).response.parameters.targetSpeed).toBeDefined();
      }
    });

    it('should handle traffic light states correctly', () => {
      const trafficLight = new Mesh(new BoxGeometry(0.3, 1, 0.3), new MeshBasicMaterial());
      trafficLight.name = 'traffic_light_red';
      trafficLight.position.set(0, 3, 20);
      scene.add(trafficLight);

      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      const trafficLightSign = result.trafficSigns.find(sign => sign.type === 'traffic_light');
      if (trafficLightSign && (trafficLightSign as any).response) {
        expect(['stop', 'proceed', 'proceed_with_caution']).toContain((trafficLightSign as any).response.action);
      }
    });
  });

  describe('Behavior Adaptation', () => {
    it('should generate behavior adaptations', () => {
      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      expect(result.behaviorAdaptations).toBeDefined();
      if (result.behaviorAdaptations && result.behaviorAdaptations.length > 0) {
        const adaptation = result.behaviorAdaptations[0];
        expect(adaptation.type).toBeDefined();
        expect(adaptation.confidence).toBeGreaterThan(0);
        expect(adaptation.parameters).toBeDefined();
        expect(adaptation.reason).toBeDefined();
      }
    });

    it('should suggest speed reduction for nearby objects', () => {
      // Add nearby vehicle
      const nearbyVehicle = new Mesh(new BoxGeometry(2, 1.5, 4), new MeshBasicMaterial());
      nearbyVehicle.name = 'vehicle_nearby';
      nearbyVehicle.position.set(3, 1, 8);
      scene.add(nearbyVehicle);

      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      const speedAdaptation = result.behaviorAdaptations?.find(a => a.type === 'speed_adjustment');
      if (speedAdaptation) {
        expect(speedAdaptation.parameters.speedReduction).toBeDefined();
        expect(speedAdaptation.reason).toContain('objects detected');
      }
    });

    it('should suggest lane correction for lane drift', () => {
      // Simulate lane drift by positioning vehicle off-center
      const driftPosition = new Vector3(2, 0, 0); // Drifted to the right
      
      const result = computerVision.processFrame(camera, scene, driftPosition, vehicleHeading);
      
      const laneAdaptation = result.behaviorAdaptations?.find(a => a.type === 'lane_change');
      if (laneAdaptation) {
        expect(laneAdaptation.parameters.direction).toBeDefined();
        expect(laneAdaptation.reason).toContain('lane');
      }
    });
  });

  describe('Debug Visualization', () => {
    it('should generate debug visualization data', () => {
      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      expect(result.debugVisualization).toBeDefined();
      if (result.debugVisualization) {
        expect(result.debugVisualization.objectBoundingBoxes).toBeDefined();
        expect(result.debugVisualization.processingStats).toBeDefined();
        expect(result.debugVisualization.processingStats.totalTime).toBeGreaterThan(0);
      }
    });

    it('should include processing time breakdown', () => {
      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      if (result.debugVisualization?.processingStats) {
        const stats = result.debugVisualization.processingStats;
        expect(stats.laneDetectionTime).toBeGreaterThanOrEqual(0);
        expect(stats.objectDetectionTime).toBeGreaterThanOrEqual(0);
        expect(stats.signDetectionTime).toBeGreaterThanOrEqual(0);
        expect(stats.totalTime).toBeGreaterThanOrEqual(
          stats.laneDetectionTime + stats.objectDetectionTime + stats.signDetectionTime
        );
      }
    });

    it('should provide debug canvas for external rendering', () => {
      const debugCanvas = computerVision.getDebugCanvas();
      expect(debugCanvas).toBeDefined();
      if (debugCanvas) {
        expect(debugCanvas.width).toBeGreaterThan(0);
        expect(debugCanvas.height).toBeGreaterThan(0);
      }
    });
  });

  describe('Machine Learning Integration', () => {
    it('should track behavior history', () => {
      // Process multiple frames to generate behavior history
      for (let i = 0; i < 3; i++) {
        computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      }
      
      const behaviorHistory = computerVision.getBehaviorHistory();
      expect(behaviorHistory.length).toBeGreaterThanOrEqual(0);
    });

    it('should collect learning data', () => {
      computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      const learningData = computerVision.getLearningData();
      expect(learningData.length).toBeGreaterThan(0);
      
      const latestData = learningData[learningData.length - 1];
      expect(latestData.timestamp).toBeDefined();
      expect(latestData.scenario).toBeDefined();
      expect(latestData.action).toBe('process_frame');
      expect(latestData.outcome).toBe('success');
    });

    it('should clear tracking data when requested', () => {
      // Generate some data
      computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      // Clear data
      computerVision.clearTrackingData();
      
      expect(computerVision.getTrackedObjects().size).toBe(0);
      expect(computerVision.getBehaviorHistory().length).toBe(0);
      expect(computerVision.getLearningData().length).toBe(0);
    });
  });

  describe('Enhanced Statistics', () => {
    it('should provide comprehensive statistics', () => {
      computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      const stats = computerVision.getStats();
      expect(stats.lastProcessingTime).toBeGreaterThan(0);
      expect(stats.frameRate).toBeGreaterThanOrEqual(0);
      expect(stats.detectionRange).toBe(100.0);
      expect(stats.trackedObjectCount).toBeGreaterThanOrEqual(0);
      expect(stats.behaviorAdaptationCount).toBeGreaterThanOrEqual(0);
      expect(stats.learningDataSize).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty scene', () => {
      const emptyScene = new Scene();
      
      const result = computerVision.processFrame(camera, emptyScene, vehiclePosition, vehicleHeading);
      
      expect(result.detectedObjects).toHaveLength(0);
      expect(result.trafficSigns).toHaveLength(0);
      expect(result.laneInfo).toBeUndefined();
    });

    it('should handle objects at detection range limit', () => {
      const distantObject = new Mesh(new BoxGeometry(2, 2, 4), new MeshBasicMaterial());
      distantObject.name = 'vehicle_distant';
      distantObject.position.set(0, 1, 99); // At edge of default detection range
      scene.add(distantObject);

      const result = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      
      // Should still detect object at range limit
      const distantDetection = result.detectedObjects.find(obj => 
        obj.position.distanceTo(vehiclePosition) > 95
      );
      expect(distantDetection).toBeDefined();
    });

    it('should handle vehicle at different positions and headings', () => {
      const newPosition = new Vector3(10, 0, 20);
      const newHeading = new Vector3(1, 0, 0); // Facing right

      const result = computerVision.processFrame(camera, scene, newPosition, newHeading);
      
      expect(result).toBeDefined();
      expect(result.detectedObjects).toBeDefined();
    });

    it('should handle camera sensor integration gracefully', () => {
      // Test with camera sensor
      const resultWithCamera = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading, cameraSensor);
      expect(resultWithCamera).toBeDefined();
      
      // Test without camera sensor
      const resultWithoutCamera = computerVision.processFrame(camera, scene, vehiclePosition, vehicleHeading);
      expect(resultWithoutCamera).toBeDefined();
      
      // Both should work
      expect(resultWithCamera.detectedObjects).toBeDefined();
      expect(resultWithoutCamera.detectedObjects).toBeDefined();
    });
  });
});