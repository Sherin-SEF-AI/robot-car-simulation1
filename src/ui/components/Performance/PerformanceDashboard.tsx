/**
 * Performance dashboard component for displaying real-time metrics
 */

import React, { useState, useEffect, useRef } from 'react';
import { PerformanceMonitor, PerformanceMetrics } from '../../../core/PerformanceMonitor';
import { AdaptiveLODSystem } from '../../../rendering/AdaptiveLODSystem';
import './PerformanceDashboard.css';

interface PerformanceDashboardProps {
  performanceMonitor: PerformanceMonitor;
  lodSystem?: AdaptiveLODSystem;
  isVisible?: boolean;
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}

export const PerformanceDashboard: React.FC<PerformanceDashboardProps> = ({
  performanceMonitor,
  lodSystem,
  isVisible = true,
  position = 'top-right'
}) => {
  const [metrics, setMetrics] = useState<PerformanceMetrics | null>(null);
  const [lodStats, setLodStats] = useState<any>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [showGraph, setShowGraph] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fpsHistory = useRef<number[]>([]);
  const memoryHistory = useRef<number[]>([]);

  useEffect(() => {
    if (!isVisible) return;

    const updateMetrics = (newMetrics: PerformanceMetrics) => {
      setMetrics(newMetrics);
      
      // Update history for graphs
      fpsHistory.current.push(newMetrics.fps);
      memoryHistory.current.push(newMetrics.memoryUsage.percentage);
      
      // Keep only last 60 data points
      if (fpsHistory.current.length > 60) {
        fpsHistory.current.shift();
        memoryHistory.current.shift();
      }
      
      // Update LOD stats if available
      if (lodSystem) {
        setLodStats(lodSystem.getStatistics());
      }
    };

    performanceMonitor.onMetricsUpdate('dashboard', updateMetrics);

    return () => {
      performanceMonitor.offMetricsUpdate('dashboard');
    };
  }, [performanceMonitor, lodSystem, isVisible]);

  useEffect(() => {
    if (showGraph && canvasRef.current && fpsHistory.current.length > 0) {
      drawGraph();
    }
  }, [metrics, showGraph]);

  const drawGraph = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    
    // Clear canvas
    ctx.clearRect(0, 0, width, height);
    
    // Draw background
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(0, 0, width, height);
    
    // Draw grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    
    // Vertical grid lines
    for (let i = 0; i <= 10; i++) {
      const x = (width / 10) * i;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    
    // Horizontal grid lines
    for (let i = 0; i <= 5; i++) {
      const y = (height / 5) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    
    // Draw FPS line
    if (fpsHistory.current.length > 1) {
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      
      fpsHistory.current.forEach((fps, index) => {
        const x = (width / (fpsHistory.current.length - 1)) * index;
        const y = height - (fps / 120) * height; // Scale to 0-120 FPS
        
        if (index === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });
      
      ctx.stroke();
    }
    
    // Draw memory line
    if (memoryHistory.current.length > 1) {
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      
      memoryHistory.current.forEach((memory, index) => {
        const x = (width / (memoryHistory.current.length - 1)) * index;
        const y = height - (memory / 100) * height; // Scale to 0-100%
        
        if (index === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      });
      
      ctx.stroke();
    }
    
    // Draw labels
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.font = '12px monospace';
    ctx.fillText('FPS', 5, 15);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(30, 8, 10, 2);
    
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.fillText('Memory', 50, 15);
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(90, 8, 10, 2);
  };

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const getPerformanceColor = (fps: number): string => {
    if (fps >= 60) return '#22c55e'; // Green
    if (fps >= 45) return '#3b82f6'; // Blue
    if (fps >= 30) return '#f59e0b'; // Yellow
    return '#ef4444'; // Red
  };

  if (!isVisible || !metrics) return null;

  return (
    <div className={`performance-dashboard ${position} ${isExpanded ? 'expanded' : ''}`}>
      <div className="performance-dashboard__header" onClick={() => setIsExpanded(!isExpanded)}>
        <div className="performance-dashboard__title">
          <span className="fps-indicator" style={{ color: getPerformanceColor(metrics.fps) }}>
            {Math.round(metrics.fps)} FPS
          </span>
          <span className="frame-time">
            {metrics.frameTime.toFixed(1)}ms
          </span>
        </div>
        <button className="expand-button">
          {isExpanded ? '−' : '+'}
        </button>
      </div>

      {isExpanded && (
        <div className="performance-dashboard__content">
          <div className="metrics-grid">
            <div className="metric-item">
              <span className="metric-label">Memory</span>
              <span className="metric-value">
                {formatBytes(metrics.memoryUsage.used * 1024 * 1024)} 
                <small>({metrics.memoryUsage.percentage.toFixed(1)}%)</small>
              </span>
            </div>

            <div className="metric-item">
              <span className="metric-label">Render</span>
              <span className="metric-value">{metrics.renderTime.toFixed(1)}ms</span>
            </div>

            <div className="metric-item">
              <span className="metric-label">Physics</span>
              <span className="metric-value">{metrics.physicsTime.toFixed(1)}ms</span>
            </div>

            <div className="metric-item">
              <span className="metric-label">AI</span>
              <span className="metric-value">{metrics.aiTime.toFixed(1)}ms</span>
            </div>

            <div className="metric-item">
              <span className="metric-label">Draw Calls</span>
              <span className="metric-value">{metrics.drawCalls}</span>
            </div>

            <div className="metric-item">
              <span className="metric-label">Triangles</span>
              <span className="metric-value">{metrics.triangles.toLocaleString()}</span>
            </div>

            <div className="metric-item">
              <span className="metric-label">Geometries</span>
              <span className="metric-value">{metrics.geometries}</span>
            </div>

            <div className="metric-item">
              <span className="metric-label">Textures</span>
              <span className="metric-value">{metrics.textures}</span>
            </div>
          </div>

          {lodStats && (
            <div className="lod-stats">
              <h4>LOD System</h4>
              <div className="lod-grid">
                <div className="lod-item">
                  <span className="lod-label">Total Objects</span>
                  <span className="lod-value">{lodStats.totalObjects}</span>
                </div>
                <div className="lod-item">
                  <span className="lod-label">Visible</span>
                  <span className="lod-value">{lodStats.visibleObjects}</span>
                </div>
                <div className="lod-item">
                  <span className="lod-label">Total Triangles</span>
                  <span className="lod-value">{lodStats.totalTriangles.toLocaleString()}</span>
                </div>
              </div>
              
              <div className="lod-distribution">
                <span className="lod-label">LOD Distribution:</span>
                {Object.entries(lodStats.lodDistribution).map(([level, count]) => (
                  <span key={level} className="lod-level">
                    L{level}: {count as number}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="performance-dashboard__controls">
            <button 
              className={`graph-toggle ${showGraph ? 'active' : ''}`}
              onClick={() => setShowGraph(!showGraph)}
            >
              {showGraph ? 'Hide Graph' : 'Show Graph'}
            </button>
          </div>

          {showGraph && (
            <div className="performance-graph">
              <canvas 
                ref={canvasRef} 
                width={280} 
                height={120}
                className="graph-canvas"
              />
            </div>
          )}

          <div className="performance-grade">
            <span className="grade-label">Performance Grade:</span>
            <span className={`grade-value grade-${performanceMonitor.getPerformanceGrade()}`}>
              {performanceMonitor.getPerformanceGrade().toUpperCase()}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};