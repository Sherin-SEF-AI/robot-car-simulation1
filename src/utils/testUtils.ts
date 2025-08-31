// Testing utilities for 3D graphics and simulation components

import * as THREE from 'three';

/**
 * Creates a mock Three.js renderer for testing
 */
export function createMockRenderer(): THREE.WebGLRenderer {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl') as WebGLRenderingContext;
  
  // Mock renderer with essential methods
  const renderer = {
    domElement: canvas,
    setSize: jest.fn(),
    render: jest.fn(),
    dispose: jest.fn(),
    getContext: () => context,
    setPixelRatio: jest.fn(),
    setClearColor: jest.fn(),
    clear: jest.fn(),
  } as unknown as THREE.WebGLRenderer;

  return renderer;
}

/**
 * Creates a mock Three.js scene for testing
 */
export function createMockScene(): THREE.Scene {
  const scene = new THREE.Scene();
  return scene;
}

/**
 * Creates a mock Three.js camera for testing
 */
export function createMockCamera(): THREE.PerspectiveCamera {
  return new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
}

/**
 * Mock animation frame for testing animations
 */
export function mockAnimationFrame() {
  let frameId = 0;
  const callbacks: { [key: number]: FrameRequestCallback } = {};

  global.requestAnimationFrame = jest.fn((callback: FrameRequestCallback) => {
    const id = ++frameId;
    callbacks[id] = callback;
    return id;
  });

  global.cancelAnimationFrame = jest.fn((id: number) => {
    delete callbacks[id];
  });

  return {
    triggerFrame: (timestamp = performance.now()) => {
      Object.values(callbacks).forEach(callback => callback(timestamp));
    },
    clearCallbacks: () => {
      Object.keys(callbacks).forEach(key => delete callbacks[parseInt(key)]);
    }
  };
}

/**
 * Utility to wait for async operations in tests
 */
export function waitFor(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}