import { Vector3 } from 'three';
import { 
  PathNode, 
  RoadNetwork, 
  RoadEdge, 
  PathPlanningResult, 
  ObstacleInfo,
  PathVisualization 
} from './types';

interface AStarNode {
  id: string;
  position: Vector3;
  gCost: number;
  hCost: number;
  fCost: number;
  parent?: AStarNode;
}

export class PathPlanning {
  private roadNetwork: RoadNetwork;
  private obstacles: ObstacleInfo[] = [];
  private visualizationData: PathVisualization;

  constructor() {
    this.roadNetwork = {
      nodes: new Map(),
      edges: new Map()
    };
    this.visualizationData = {
      pathPoints: [],
      nodePositions: [],
      obstacles: []
    };
  }

  /**
   * Add a node to the road network
   */
  addNode(node: PathNode): void {
    this.roadNetwork.nodes.set(node.id, node);
    this.updateVisualization();
  }

  /**
   * Add an edge to the road network
   */
  addEdge(edge: RoadEdge): void {
    this.roadNetwork.edges.set(edge.id, edge);
    
    // Ensure nodes exist and are connected
    const fromNode = this.roadNetwork.nodes.get(edge.from);
    const toNode = this.roadNetwork.nodes.get(edge.to);
    
    if (fromNode && toNode) {
      if (!fromNode.connections.includes(edge.to)) {
        fromNode.connections.push(edge.to);
      }
      
      if (edge.bidirectional && !toNode.connections.includes(edge.from)) {
        toNode.connections.push(edge.from);
      }
    }
  }

  /**
   * Find path using A* algorithm
   */
  findPath(start: Vector3, goal: Vector3): PathPlanningResult {
    try {
      const startNode = this.findNearestNode(start);
      const goalNode = this.findNearestNode(goal);

      if (!startNode || !goalNode) {
        return {
          path: [],
          nodes: [],
          totalDistance: 0,
          estimatedTime: 0,
          success: false,
          error: 'Could not find valid start or goal nodes'
        };
      }

      const path = this.aStar(startNode.id, goalNode.id);
      
      if (path.length === 0) {
        return {
          path: [],
          nodes: [],
          totalDistance: 0,
          estimatedTime: 0,
          success: false,
          error: 'No path found between start and goal'
        };
      }

      const pathPoints = this.convertNodesToPath(path, start, goal);
      const totalDistance = this.calculatePathDistance(pathPoints);
      const estimatedTime = this.estimatePathTime(pathPoints, totalDistance);

      this.visualizationData.pathPoints = pathPoints;
      this.visualizationData.currentTarget = goal.clone();

      return {
        path: pathPoints,
        nodes: path,
        totalDistance,
        estimatedTime,
        success: true
      };
    } catch (error) {
      return {
        path: [],
        nodes: [],
        totalDistance: 0,
        estimatedTime: 0,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown pathfinding error'
      };
    }
  }

  /**
   * A* pathfinding algorithm implementation
   */
  private aStar(startId: string, goalId: string): string[] {
    const openSet: AStarNode[] = [];
    const closedSet = new Set<string>();
    const allNodes = new Map<string, AStarNode>();

    const startNode = this.roadNetwork.nodes.get(startId);
    const goalNode = this.roadNetwork.nodes.get(goalId);

    if (!startNode || !goalNode) {
      return [];
    }

    const startAStarNode: AStarNode = {
      id: startId,
      position: startNode.position.clone(),
      gCost: 0,
      hCost: this.heuristic(startNode.position, goalNode.position),
      fCost: 0,
      parent: undefined
    };
    startAStarNode.fCost = startAStarNode.gCost + startAStarNode.hCost;

    openSet.push(startAStarNode);
    allNodes.set(startId, startAStarNode);

    while (openSet.length > 0) {
      // Find node with lowest fCost
      openSet.sort((a, b) => a.fCost - b.fCost);
      const currentNode = openSet.shift()!;

      if (currentNode.id === goalId) {
        return this.reconstructPath(currentNode);
      }

      closedSet.add(currentNode.id);

      // Check all neighbors
      const roadNode = this.roadNetwork.nodes.get(currentNode.id);
      if (!roadNode) continue;

      for (const neighborId of roadNode.connections) {
        if (closedSet.has(neighborId)) continue;

        const neighborNode = this.roadNetwork.nodes.get(neighborId);
        if (!neighborNode) continue;

        const edge = this.findEdge(currentNode.id, neighborId);
        if (!edge) continue;

        const tentativeGCost = currentNode.gCost + edge.cost;

        let neighborAStarNode = allNodes.get(neighborId);
        if (!neighborAStarNode) {
          neighborAStarNode = {
            id: neighborId,
            position: neighborNode.position.clone(),
            gCost: Infinity,
            hCost: this.heuristic(neighborNode.position, goalNode.position),
            fCost: 0,
            parent: undefined
          };
          allNodes.set(neighborId, neighborAStarNode);
        }

        if (tentativeGCost < neighborAStarNode.gCost) {
          neighborAStarNode.parent = currentNode;
          neighborAStarNode.gCost = tentativeGCost;
          neighborAStarNode.fCost = neighborAStarNode.gCost + neighborAStarNode.hCost;

          if (!openSet.includes(neighborAStarNode)) {
            openSet.push(neighborAStarNode);
          }
        }
      }
    }

    return []; // No path found
  }

  /**
   * Heuristic function for A* (Euclidean distance)
   */
  private heuristic(a: Vector3, b: Vector3): number {
    return a.distanceTo(b);
  }

  /**
   * Reconstruct path from A* result
   */
  private reconstructPath(node: AStarNode): string[] {
    const path: string[] = [];
    let current: AStarNode | undefined = node;

    while (current) {
      path.unshift(current.id);
      current = current.parent;
    }

    return path;
  }

  /**
   * Find the nearest node to a given position
   */
  private findNearestNode(position: Vector3): PathNode | null {
    let nearestNode: PathNode | null = null;
    let minDistance = Infinity;

    for (const node of this.roadNetwork.nodes.values()) {
      const distance = position.distanceTo(node.position);
      if (distance < minDistance) {
        minDistance = distance;
        nearestNode = node;
      }
    }

    return nearestNode;
  }

  /**
   * Find edge between two nodes
   */
  private findEdge(fromId: string, toId: string): RoadEdge | null {
    for (const edge of this.roadNetwork.edges.values()) {
      if ((edge.from === fromId && edge.to === toId) ||
          (edge.bidirectional && edge.from === toId && edge.to === fromId)) {
        return edge;
      }
    }
    return null;
  }

  /**
   * Convert node IDs to actual path points
   */
  private convertNodesToPath(nodeIds: string[], start: Vector3, goal: Vector3): Vector3[] {
    const path: Vector3[] = [];

    // Add start position if it's different from first node
    if (nodeIds.length > 0) {
      const firstNode = this.roadNetwork.nodes.get(nodeIds[0]);
      if (firstNode && start.distanceTo(firstNode.position) > 0.1) {
        path.push(start.clone());
      }
    }

    // Add all node positions
    for (const nodeId of nodeIds) {
      const node = this.roadNetwork.nodes.get(nodeId);
      if (node) {
        path.push(node.position.clone());
      }
    }

    // Add goal position if it's different from last node
    if (nodeIds.length > 0) {
      const lastNode = this.roadNetwork.nodes.get(nodeIds[nodeIds.length - 1]);
      if (lastNode && goal.distanceTo(lastNode.position) > 0.1) {
        path.push(goal.clone());
      }
    }

    return path;
  }

  /**
   * Calculate total distance of path
   */
  private calculatePathDistance(path: Vector3[]): number {
    let totalDistance = 0;
    for (let i = 1; i < path.length; i++) {
      totalDistance += path[i - 1].distanceTo(path[i]);
    }
    return totalDistance;
  }

  /**
   * Estimate time to complete path (assuming average speed)
   */
  private estimatePathTime(path: Vector3[], distance: number): number {
    const averageSpeed = 10; // m/s
    return distance / averageSpeed;
  }

  /**
   * Update obstacles for dynamic pathfinding
   */
  updateObstacles(obstacles: ObstacleInfo[]): void {
    this.obstacles = obstacles;
    this.visualizationData.obstacles = obstacles;
  }

  /**
   * Check if path is clear of obstacles
   */
  isPathClear(path: Vector3[]): boolean {
    for (let i = 1; i < path.length; i++) {
      const segment = {
        start: path[i - 1],
        end: path[i]
      };

      for (const obstacle of this.obstacles) {
        if (this.segmentIntersectsObstacle(segment, obstacle)) {
          return false;
        }
      }
    }
    return true;
  }

  /**
   * Check if a path segment intersects with an obstacle
   */
  private segmentIntersectsObstacle(
    segment: { start: Vector3; end: Vector3 }, 
    obstacle: ObstacleInfo
  ): boolean {
    // Simplified collision check - distance from line to obstacle center
    const lineLength = segment.start.distanceTo(segment.end);
    if (lineLength === 0) return false;

    const t = Math.max(0, Math.min(1, 
      segment.start.clone().sub(segment.end).dot(
        segment.start.clone().sub(obstacle.position)
      ) / (lineLength * lineLength)
    ));

    const projection = segment.start.clone().lerp(segment.end, t);
    const distance = projection.distanceTo(obstacle.position);
    const obstacleRadius = Math.max(obstacle.size.x, obstacle.size.z) / 2;

    return distance < obstacleRadius + 1.0; // Add safety margin
  }

  /**
   * Get visualization data for debugging
   */
  getVisualizationData(): PathVisualization {
    return { ...this.visualizationData };
  }

  /**
   * Update visualization data
   */
  private updateVisualization(): void {
    this.visualizationData.nodePositions = Array.from(this.roadNetwork.nodes.values())
      .map(node => node.position.clone());
  }

  /**
   * Clear the road network
   */
  clearNetwork(): void {
    this.roadNetwork.nodes.clear();
    this.roadNetwork.edges.clear();
    this.updateVisualization();
  }

  /**
   * Get road network for external access
   */
  getRoadNetwork(): RoadNetwork {
    return {
      nodes: new Map(this.roadNetwork.nodes),
      edges: new Map(this.roadNetwork.edges)
    };
  }
}