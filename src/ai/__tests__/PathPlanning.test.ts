import { Vector3 } from 'three';
import { PathPlanning } from '../PathPlanning';
import { PathNode, RoadEdge, ObstacleInfo } from '../types';

describe('PathPlanning', () => {
  let pathPlanning: PathPlanning;

  beforeEach(() => {
    pathPlanning = new PathPlanning();
  });

  describe('Node Management', () => {
    it('should add nodes to the road network', () => {
      const node: PathNode = {
        id: 'node1',
        position: new Vector3(0, 0, 0),
        connections: [],
        type: 'road'
      };

      pathPlanning.addNode(node);
      const network = pathPlanning.getRoadNetwork();
      
      expect(network.nodes.has('node1')).toBe(true);
      expect(network.nodes.get('node1')).toEqual(node);
    });

    it('should add edges and update node connections', () => {
      const node1: PathNode = {
        id: 'node1',
        position: new Vector3(0, 0, 0),
        connections: [],
        type: 'road'
      };

      const node2: PathNode = {
        id: 'node2',
        position: new Vector3(10, 0, 0),
        connections: [],
        type: 'road'
      };

      pathPlanning.addNode(node1);
      pathPlanning.addNode(node2);

      const edge: RoadEdge = {
        id: 'edge1',
        from: 'node1',
        to: 'node2',
        distance: 10,
        cost: 10,
        bidirectional: true
      };

      pathPlanning.addEdge(edge);

      const network = pathPlanning.getRoadNetwork();
      expect(network.edges.has('edge1')).toBe(true);
      expect(network.nodes.get('node1')?.connections).toContain('node2');
      expect(network.nodes.get('node2')?.connections).toContain('node1');
    });
  });

  describe('Path Finding', () => {
    beforeEach(() => {
      // Create a simple road network
      const nodes: PathNode[] = [
        { id: 'A', position: new Vector3(0, 0, 0), connections: [], type: 'road' },
        { id: 'B', position: new Vector3(10, 0, 0), connections: [], type: 'road' },
        { id: 'C', position: new Vector3(20, 0, 0), connections: [], type: 'road' },
        { id: 'D', position: new Vector3(10, 0, 10), connections: [], type: 'road' }
      ];

      const edges: RoadEdge[] = [
        { id: 'AB', from: 'A', to: 'B', distance: 10, cost: 10, bidirectional: true },
        { id: 'BC', from: 'B', to: 'C', distance: 10, cost: 10, bidirectional: true },
        { id: 'BD', from: 'B', to: 'D', distance: 10, cost: 10, bidirectional: true }
      ];

      nodes.forEach(node => pathPlanning.addNode(node));
      edges.forEach(edge => pathPlanning.addEdge(edge));
    });

    it('should find a direct path between connected nodes', () => {
      const start = new Vector3(1, 0, 0); // Near node A
      const goal = new Vector3(19, 0, 0); // Near node C

      const result = pathPlanning.findPath(start, goal);

      expect(result.success).toBe(true);
      expect(result.nodes).toEqual(['A', 'B', 'C']);
      expect(result.path.length).toBeGreaterThan(0);
      expect(result.totalDistance).toBeGreaterThan(0);
    });

    it('should return failure when no path exists', () => {
      // Clear network and add isolated nodes
      pathPlanning.clearNetwork();
      
      pathPlanning.addNode({
        id: 'isolated1',
        position: new Vector3(0, 0, 0),
        connections: [],
        type: 'road'
      });

      pathPlanning.addNode({
        id: 'isolated2',
        position: new Vector3(100, 0, 0),
        connections: [],
        type: 'road'
      });

      const result = pathPlanning.findPath(
        new Vector3(1, 0, 0),
        new Vector3(99, 0, 0)
      );

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });

    it('should handle empty network gracefully', () => {
      pathPlanning.clearNetwork();

      const result = pathPlanning.findPath(
        new Vector3(0, 0, 0),
        new Vector3(10, 0, 0)
      );

      expect(result.success).toBe(false);
      expect(result.error).toContain('Could not find valid start or goal nodes');
    });

    it('should calculate path distance correctly', () => {
      const start = new Vector3(0, 0, 0);
      const goal = new Vector3(20, 0, 0);

      const result = pathPlanning.findPath(start, goal);

      expect(result.success).toBe(true);
      expect(result.totalDistance).toBeCloseTo(20, 1);
    });

    it('should estimate path time', () => {
      const start = new Vector3(0, 0, 0);
      const goal = new Vector3(20, 0, 0);

      const result = pathPlanning.findPath(start, goal);

      expect(result.success).toBe(true);
      expect(result.estimatedTime).toBeGreaterThan(0);
    });
  });

  describe('Obstacle Handling', () => {
    it('should update obstacles', () => {
      const obstacles: ObstacleInfo[] = [
        {
          position: new Vector3(5, 0, 0),
          size: new Vector3(2, 2, 2),
          type: 'static'
        }
      ];

      pathPlanning.updateObstacles(obstacles);
      const vizData = pathPlanning.getVisualizationData();

      expect(vizData.obstacles).toHaveLength(1);
      expect(vizData.obstacles[0].position).toEqual(obstacles[0].position);
    });

    it('should check if path is clear of obstacles', () => {
      const obstacles: ObstacleInfo[] = [
        {
          position: new Vector3(5, 0, 0),
          size: new Vector3(4, 2, 4),
          type: 'static'
        }
      ];

      pathPlanning.updateObstacles(obstacles);

      const clearPath = [
        new Vector3(0, 0, 0),
        new Vector3(0, 0, 10),
        new Vector3(10, 0, 10)
      ];

      const blockedPath = [
        new Vector3(0, 0, 0),
        new Vector3(10, 0, 0)
      ];

      expect(pathPlanning.isPathClear(clearPath)).toBe(true);
      expect(pathPlanning.isPathClear(blockedPath)).toBe(false);
    });
  });

  describe('Visualization Data', () => {
    it('should provide visualization data', () => {
      const node: PathNode = {
        id: 'node1',
        position: new Vector3(0, 0, 0),
        connections: [],
        type: 'road'
      };

      pathPlanning.addNode(node);

      const vizData = pathPlanning.getVisualizationData();

      expect(vizData.nodePositions).toHaveLength(1);
      expect(vizData.nodePositions[0]).toEqual(node.position);
    });

    it('should update visualization data after pathfinding', () => {
      // Set up simple network
      const nodeA: PathNode = {
        id: 'A',
        position: new Vector3(0, 0, 0),
        connections: [],
        type: 'road'
      };

      const nodeB: PathNode = {
        id: 'B',
        position: new Vector3(10, 0, 0),
        connections: [],
        type: 'road'
      };

      pathPlanning.addNode(nodeA);
      pathPlanning.addNode(nodeB);

      const edge: RoadEdge = {
        id: 'AB',
        from: 'A',
        to: 'B',
        distance: 10,
        cost: 10,
        bidirectional: true
      };

      pathPlanning.addEdge(edge);

      const result = pathPlanning.findPath(
        new Vector3(1, 0, 0),
        new Vector3(9, 0, 0)
      );

      expect(result.success).toBe(true);

      const vizData = pathPlanning.getVisualizationData();
      expect(vizData.pathPoints.length).toBeGreaterThan(0);
      expect(vizData.currentTarget).toBeDefined();
    });
  });

  describe('Network Management', () => {
    it('should clear network', () => {
      const node: PathNode = {
        id: 'node1',
        position: new Vector3(0, 0, 0),
        connections: [],
        type: 'road'
      };

      pathPlanning.addNode(node);
      expect(pathPlanning.getRoadNetwork().nodes.size).toBe(1);

      pathPlanning.clearNetwork();
      expect(pathPlanning.getRoadNetwork().nodes.size).toBe(0);
    });

    it('should return copy of road network', () => {
      const node: PathNode = {
        id: 'node1',
        position: new Vector3(0, 0, 0),
        connections: [],
        type: 'road'
      };

      pathPlanning.addNode(node);
      const network1 = pathPlanning.getRoadNetwork();
      const network2 = pathPlanning.getRoadNetwork();

      expect(network1).not.toBe(network2); // Different objects
      expect(network1.nodes.size).toBe(network2.nodes.size); // Same content
    });
  });

  describe('Edge Cases', () => {
    it('should handle same start and goal positions', () => {
      const node: PathNode = {
        id: 'node1',
        position: new Vector3(0, 0, 0),
        connections: [],
        type: 'road'
      };

      pathPlanning.addNode(node);

      const position = new Vector3(0.1, 0, 0);
      const result = pathPlanning.findPath(position, position);

      expect(result.success).toBe(true);
      expect(result.totalDistance).toBeCloseTo(0, 1);
    });

    it('should handle nodes with metadata', () => {
      const node: PathNode = {
        id: 'node1',
        position: new Vector3(0, 0, 0),
        connections: [],
        type: 'intersection',
        metadata: {
          speedLimit: 50,
          laneCount: 2,
          width: 8
        }
      };

      pathPlanning.addNode(node);
      const network = pathPlanning.getRoadNetwork();
      const retrievedNode = network.nodes.get('node1');

      expect(retrievedNode?.metadata?.speedLimit).toBe(50);
      expect(retrievedNode?.metadata?.laneCount).toBe(2);
    });

    it('should handle edges with metadata', () => {
      const node1: PathNode = {
        id: 'node1',
        position: new Vector3(0, 0, 0),
        connections: [],
        type: 'road'
      };

      const node2: PathNode = {
        id: 'node2',
        position: new Vector3(10, 0, 0),
        connections: [],
        type: 'road'
      };

      pathPlanning.addNode(node1);
      pathPlanning.addNode(node2);

      const edge: RoadEdge = {
        id: 'edge1',
        from: 'node1',
        to: 'node2',
        distance: 10,
        cost: 15, // Higher cost than distance
        bidirectional: false,
        metadata: {
          roadType: 'highway',
          surface: 'asphalt'
        }
      };

      pathPlanning.addEdge(edge);

      const network = pathPlanning.getRoadNetwork();
      const retrievedEdge = network.edges.get('edge1');

      expect(retrievedEdge?.metadata?.roadType).toBe('highway');
      expect(retrievedEdge?.bidirectional).toBe(false);
    });
  });
});