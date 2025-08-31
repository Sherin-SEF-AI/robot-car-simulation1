import * as THREE from 'three';

export interface TextureConfig {
  url: string;
  wrapS?: THREE.Wrapping;
  wrapT?: THREE.Wrapping;
  magFilter?: THREE.TextureFilter;
  minFilter?: THREE.TextureFilter;
  anisotropy?: number;
  flipY?: boolean;
  generateMipmaps?: boolean;
}

export interface MaterialConfig {
  type: 'basic' | 'lambert' | 'phong' | 'standard' | 'physical';
  color?: number;
  map?: string;
  normalMap?: string;
  roughnessMap?: string;
  metalnessMap?: string;
  emissiveMap?: string;
  roughness?: number;
  metalness?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
}

export class MaterialManager {
  private textureCache: Map<string, THREE.Texture> = new Map();
  private materialCache: Map<string, THREE.Material> = new Map();
  private loader: THREE.TextureLoader;
  private compressionSupport: {
    s3tc: boolean;
    etc1: boolean;
    etc2: boolean;
    astc: boolean;
    pvrtc: boolean;
  };

  constructor(private renderer: THREE.WebGLRenderer) {
    this.loader = new THREE.TextureLoader();
    this.detectCompressionSupport();
  }

  private detectCompressionSupport(): void {
    const gl = this.renderer.getContext();
    
    this.compressionSupport = {
      s3tc: !!gl.getExtension('WEBGL_compressed_texture_s3tc'),
      etc1: !!gl.getExtension('WEBGL_compressed_texture_etc1'),
      etc2: !!gl.getExtension('WEBGL_compressed_texture_etc'),
      astc: !!gl.getExtension('WEBGL_compressed_texture_astc'),
      pvrtc: !!gl.getExtension('WEBGL_compressed_texture_pvrtc')
    };

    console.log('Texture compression support:', this.compressionSupport);
  }

  public async loadTexture(config: TextureConfig): Promise<THREE.Texture> {
    const cacheKey = this.getTextureCacheKey(config);
    
    // Return cached texture if available
    if (this.textureCache.has(cacheKey)) {
      return this.textureCache.get(cacheKey)!;
    }

    try {
      // Try to load compressed version first
      const compressedUrl = this.getCompressedTextureUrl(config.url);
      const url = compressedUrl || config.url;
      
      const texture = await this.loadTextureFromUrl(url);
      
      // Configure texture properties
      texture.wrapS = config.wrapS ?? THREE.RepeatWrapping;
      texture.wrapT = config.wrapT ?? THREE.RepeatWrapping;
      texture.magFilter = config.magFilter ?? THREE.LinearFilter;
      texture.minFilter = config.minFilter ?? THREE.LinearMipmapLinearFilter;
      texture.flipY = config.flipY ?? true;
      texture.generateMipmaps = config.generateMipmaps ?? true;
      
      // Set anisotropy if supported
      const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();
      texture.anisotropy = Math.min(config.anisotropy ?? maxAnisotropy, maxAnisotropy);
      
      // Cache the texture
      this.textureCache.set(cacheKey, texture);
      
      return texture;
    } catch (error) {
      console.error(`Failed to load texture: ${config.url}`, error);
      
      // Return a fallback texture
      return this.createFallbackTexture();
    }
  }

  private loadTextureFromUrl(url: string): Promise<THREE.Texture> {
    return new Promise((resolve, reject) => {
      this.loader.load(
        url,
        (texture) => resolve(texture),
        undefined,
        (error) => reject(error)
      );
    });
  }

  private getCompressedTextureUrl(originalUrl: string): string | null {
    const basePath = originalUrl.substring(0, originalUrl.lastIndexOf('.'));
    const extension = originalUrl.substring(originalUrl.lastIndexOf('.'));
    
    // Check for compressed formats in order of preference
    if (this.compressionSupport.s3tc) {
      return `${basePath}_dxt${extension}`;
    } else if (this.compressionSupport.etc2) {
      return `${basePath}_etc2${extension}`;
    } else if (this.compressionSupport.astc) {
      return `${basePath}_astc${extension}`;
    } else if (this.compressionSupport.pvrtc) {
      return `${basePath}_pvrtc${extension}`;
    }
    
    return null;
  }

  private createFallbackTexture(): THREE.Texture {
    // Create a simple 2x2 checkerboard pattern
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 2;
    const context = canvas.getContext('2d');
    
    if (context) {
      context.fillStyle = '#ff00ff'; // Magenta to indicate missing texture
      context.fillRect(0, 0, 1, 1);
      context.fillRect(1, 1, 1, 1);
      context.fillStyle = '#000000';
      context.fillRect(1, 0, 1, 1);
      context.fillRect(0, 1, 1, 1);
    }
    
    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    
    return texture;
  }

  public async createMaterial(name: string, config: MaterialConfig): Promise<THREE.Material> {
    // Return cached material if available
    if (this.materialCache.has(name)) {
      return this.materialCache.get(name)!;
    }

    let material: THREE.Material;

    // Load textures if specified
    const textures: { [key: string]: THREE.Texture } = {};
    
    if (config.map) {
      textures.map = await this.loadTexture({ url: config.map });
    }
    if (config.normalMap) {
      textures.normalMap = await this.loadTexture({ url: config.normalMap });
    }
    if (config.roughnessMap) {
      textures.roughnessMap = await this.loadTexture({ url: config.roughnessMap });
    }
    if (config.metalnessMap) {
      textures.metalnessMap = await this.loadTexture({ url: config.metalnessMap });
    }
    if (config.emissiveMap) {
      textures.emissiveMap = await this.loadTexture({ url: config.emissiveMap });
    }

    // Create material based on type
    switch (config.type) {
      case 'basic':
        material = new THREE.MeshBasicMaterial({
          color: config.color ?? 0xffffff,
          map: textures.map,
          transparent: config.transparent ?? false,
          opacity: config.opacity ?? 1.0,
          side: config.side ?? THREE.FrontSide
        });
        break;

      case 'lambert':
        material = new THREE.MeshLambertMaterial({
          color: config.color ?? 0xffffff,
          map: textures.map,
          transparent: config.transparent ?? false,
          opacity: config.opacity ?? 1.0,
          side: config.side ?? THREE.FrontSide
        });
        break;

      case 'phong':
        material = new THREE.MeshPhongMaterial({
          color: config.color ?? 0xffffff,
          map: textures.map,
          normalMap: textures.normalMap,
          transparent: config.transparent ?? false,
          opacity: config.opacity ?? 1.0,
          side: config.side ?? THREE.FrontSide
        });
        break;

      case 'standard':
        material = new THREE.MeshStandardMaterial({
          color: config.color ?? 0xffffff,
          map: textures.map,
          normalMap: textures.normalMap,
          roughnessMap: textures.roughnessMap,
          metalnessMap: textures.metalnessMap,
          emissiveMap: textures.emissiveMap,
          roughness: config.roughness ?? 0.5,
          metalness: config.metalness ?? 0.0,
          transparent: config.transparent ?? false,
          opacity: config.opacity ?? 1.0,
          side: config.side ?? THREE.FrontSide
        });
        break;

      case 'physical':
        material = new THREE.MeshPhysicalMaterial({
          color: config.color ?? 0xffffff,
          map: textures.map,
          normalMap: textures.normalMap,
          roughnessMap: textures.roughnessMap,
          metalnessMap: textures.metalnessMap,
          emissiveMap: textures.emissiveMap,
          roughness: config.roughness ?? 0.5,
          metalness: config.metalness ?? 0.0,
          transparent: config.transparent ?? false,
          opacity: config.opacity ?? 1.0,
          side: config.side ?? THREE.FrontSide
        });
        break;

      default:
        throw new Error(`Unsupported material type: ${config.type}`);
    }

    // Cache the material
    this.materialCache.set(name, material);
    
    return material;
  }

  public getMaterial(name: string): THREE.Material | undefined {
    return this.materialCache.get(name);
  }

  public getTexture(cacheKey: string): THREE.Texture | undefined {
    return this.textureCache.get(cacheKey);
  }

  public createInstancedMaterial(baseMaterial: THREE.Material): THREE.Material {
    // Clone the material for instanced rendering
    const instancedMaterial = baseMaterial.clone();
    
    // Add instancing-specific properties if needed
    if (instancedMaterial instanceof THREE.MeshStandardMaterial) {
      // Enable instancing optimizations
      instancedMaterial.defines = instancedMaterial.defines || {};
      instancedMaterial.defines.USE_INSTANCING = '';
    }
    
    return instancedMaterial;
  }

  public optimizeMaterialsForPerformance(): void {
    // Reduce material complexity for better performance
    this.materialCache.forEach((material, name) => {
      if (material instanceof THREE.MeshStandardMaterial || 
          material instanceof THREE.MeshPhysicalMaterial) {
        
        // Disable expensive features if performance is poor
        const renderer = this.renderer;
        const capabilities = renderer.capabilities;
        
        if (!capabilities.floatFragmentTextures) {
          // Fallback for devices without float texture support
          material.roughness = Math.max(0.1, material.roughness);
          material.metalness = Math.min(0.9, material.metalness);
        }
      }
    });
  }

  private getTextureCacheKey(config: TextureConfig): string {
    return `${config.url}_${config.wrapS}_${config.wrapT}_${config.magFilter}_${config.minFilter}_${config.anisotropy}`;
  }

  public getStats(): {
    textureCount: number;
    materialCount: number;
    textureMemoryUsage: number;
  } {
    let textureMemoryUsage = 0;
    
    this.textureCache.forEach(texture => {
      if (texture.image) {
        const width = texture.image.width || 0;
        const height = texture.image.height || 0;
        const bytesPerPixel = 4; // Assuming RGBA
        textureMemoryUsage += width * height * bytesPerPixel;
      }
    });

    return {
      textureCount: this.textureCache.size,
      materialCount: this.materialCache.size,
      textureMemoryUsage
    };
  }

  public dispose(): void {
    // Dispose all textures
    this.textureCache.forEach(texture => {
      texture.dispose();
    });
    this.textureCache.clear();

    // Dispose all materials
    this.materialCache.forEach(material => {
      material.dispose();
    });
    this.materialCache.clear();
  }
}