/**
 * CDN Manager for optimized asset delivery
 * Handles CDN configuration, asset URLs, and fallback mechanisms
 */

export interface CDNConfig {
  baseUrl: string;
  regions: string[];
  fallbackUrl?: string;
  enableCompression: boolean;
  cacheControl: string;
}

export interface AssetManifest {
  [key: string]: {
    url: string;
    hash: string;
    size: number;
    type: 'image' | 'model' | 'audio' | 'texture' | 'font';
  };
}

export class CDNManager {
  private config: CDNConfig;
  private manifest: AssetManifest = {};
  private loadedAssets = new Map<string, any>();
  private failedAssets = new Set<string>();

  constructor(config: CDNConfig) {
    this.config = config;
    this.loadManifest();
  }

  /**
   * Load asset manifest from CDN
   */
  private async loadManifest(): Promise<void> {
    try {
      const response = await fetch(`${this.config.baseUrl}/manifest.json`);
      if (response.ok) {
        this.manifest = await response.json();
      }
    } catch (error) {
      console.warn('Failed to load CDN manifest:', error);
    }
  }

  /**
   * Get optimized asset URL with CDN support
   */
  getAssetUrl(assetPath: string): string {
    const asset = this.manifest[assetPath];
    
    if (asset && !this.failedAssets.has(assetPath)) {
      // Use CDN URL with cache busting
      return `${this.config.baseUrl}/${asset.url}?v=${asset.hash}`;
    }
    
    // Fallback to local assets
    return this.config.fallbackUrl 
      ? `${this.config.fallbackUrl}/${assetPath}`
      : assetPath;
  }

  /**
   * Preload critical assets
   */
  async preloadAssets(assetPaths: string[]): Promise<void> {
    const preloadPromises = assetPaths.map(async (path) => {
      try {
        const url = this.getAssetUrl(path);
        const response = await fetch(url);
        
        if (!response.ok) {
          throw new Error(`Failed to load ${path}`);
        }
        
        const blob = await response.blob();
        this.loadedAssets.set(path, URL.createObjectURL(blob));
      } catch (error) {
        console.warn(`Failed to preload asset ${path}:`, error);
        this.failedAssets.add(path);
      }
    });

    await Promise.allSettled(preloadPromises);
  }

  /**
   * Get preloaded asset URL
   */
  getPreloadedAsset(assetPath: string): string | null {
    return this.loadedAssets.get(assetPath) || null;
  }

  /**
   * Clean up preloaded assets
   */
  cleanup(): void {
    this.loadedAssets.forEach((url) => {
      URL.revokeObjectURL(url);
    });
    this.loadedAssets.clear();
  }

  /**
   * Get CDN health status
   */
  async getHealthStatus(): Promise<{ healthy: boolean; latency: number }> {
    const startTime = performance.now();
    
    try {
      const response = await fetch(`${this.config.baseUrl}/health`, {
        method: 'HEAD',
        cache: 'no-cache'
      });
      
      const latency = performance.now() - startTime;
      return {
        healthy: response.ok,
        latency
      };
    } catch (error) {
      return {
        healthy: false,
        latency: -1
      };
    }
  }
}

// Default CDN configuration
export const defaultCDNConfig: CDNConfig = {
  baseUrl: process.env.VITE_CDN_URL || '',
  regions: ['us-east-1', 'eu-west-1', 'ap-southeast-1'],
  fallbackUrl: '/assets',
  enableCompression: true,
  cacheControl: 'public, max-age=31536000'
};

// Global CDN manager instance
export const cdnManager = new CDNManager(defaultCDNConfig);