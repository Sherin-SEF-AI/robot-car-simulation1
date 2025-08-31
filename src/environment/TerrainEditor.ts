import * as THREE from 'three';

export interface TerrainBrush {
  size: number;
  strength: number;
  falloff: 'linear' | 'smooth' | 'sharp';
  shape: 'circle' | 'square';
}

export interface TerrainTexture {
  id: string;
  name: string;
  diffuse: THREE.Texture;
  normal?: THREE.Texture;
  roughness?: THREE.Texture;
  scale: number;
}

export interface TerrainLayer {
  texture: TerrainTexture;
  weight: number;
  blendMode: 'normal' | 'multiply' | 'overlay';
}

export class TerrainEditor {
  private heightMapSize: number;
  private heightData: Float32Array;
  private textureData: Uint8Array;
  private terrainMesh?: THREE.Mesh;
  private heightMapTexture?: THREE.DataTexture;
  private splatMapTexture?: THREE.DataTexture;
  private material?: THREE.ShaderMaterial;
  private textures: Map<string, TerrainTexture>;
  private layers: TerrainLayer[];

  constructor(size: number = 256) {
    this.heightMapSize = size;
    this.heightData = new Float32Array(size * size);
    this.textureData = new Uint8Array(size * size * 4); // RGBA for 4 texture layers
    this.textures = new Map();
    this.layers = [];
    
    this.initializeDefaultTextures();
  }

  private initializeDefaultTextures(): void {
    // Create default textures
    const loader = new THREE.TextureLoader();
    
    // Grass texture
    const grassTexture: TerrainTexture = {
      id: 'grass',
      name: 'Grass',
      diffuse: this.createColorTexture(0x7cfc00),
      scale: 1.0
    };
    
    // Dirt texture
    const dirtTexture: TerrainTexture = {
      id: 'dirt',
      name: 'Dirt',
      diffuse: this.createColorTexture(0x8b4513),
      scale: 1.0
    };
    
    // Rock texture
    const rockTexture: TerrainTexture = {
      id: 'rock',
      name: 'Rock',
      diffuse: this.createColorTexture(0x696969),
      scale: 1.0
    };
    
    // Sand texture
    const sandTexture: TerrainTexture = {
      id: 'sand',
      name: 'Sand',
      diffuse: this.createColorTexture(0xf4a460),
      scale: 1.0
    };

    this.textures.set('grass', grassTexture);
    this.textures.set('dirt', dirtTexture);
    this.textures.set('rock', rockTexture);
    this.textures.set('sand', sandTexture);

    // Initialize default layers
    this.layers = [
      { texture: grassTexture, weight: 1.0, blendMode: 'normal' },
      { texture: dirtTexture, weight: 0.0, blendMode: 'normal' },
      { texture: rockTexture, weight: 0.0, blendMode: 'normal' },
      { texture: sandTexture, weight: 0.0, blendMode: 'normal' }
    ];
  }

  private createColorTexture(color: number): THREE.Texture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    
    ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
    ctx.fillRect(0, 0, 64, 64);
    
    // Add some noise for texture
    const imageData = ctx.getImageData(0, 0, 64, 64);
    const data = imageData.data;
    
    for (let i = 0; i < data.length; i += 4) {
      const noise = (Math.random() - 0.5) * 30;
      data[i] = Math.max(0, Math.min(255, data[i] + noise));     // R
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + noise)); // G
      data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + noise)); // B
    }
    
    ctx.putImageData(imageData, 0, 0);
    
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.generateMipmaps = true;
    
    return texture;
  }

  public createTerrain(scene: THREE.Scene, size: number = 100): THREE.Mesh {
    // Create geometry
    const geometry = new THREE.PlaneGeometry(
      size,
      size,
      this.heightMapSize - 1,
      this.heightMapSize - 1
    );
    
    geometry.rotateX(-Math.PI / 2);
    
    // Create height map texture
    this.heightMapTexture = new THREE.DataTexture(
      this.heightData,
      this.heightMapSize,
      this.heightMapSize,
      THREE.RedFormat,
      THREE.FloatType
    );
    this.heightMapTexture.needsUpdate = true;
    
    // Create splat map texture for texture blending
    this.splatMapTexture = new THREE.DataTexture(
      this.textureData,
      this.heightMapSize,
      this.heightMapSize,
      THREE.RGBAFormat,
      THREE.UnsignedByteType
    );
    this.splatMapTexture.needsUpdate = true;
    
    // Create terrain shader material
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        heightMap: { value: this.heightMapTexture },
        splatMap: { value: this.splatMapTexture },
        texture0: { value: this.layers[0].texture.diffuse },
        texture1: { value: this.layers[1].texture.diffuse },
        texture2: { value: this.layers[2].texture.diffuse },
        texture3: { value: this.layers[3].texture.diffuse },
        textureScale: { value: new THREE.Vector4(
          this.layers[0].texture.scale,
          this.layers[1].texture.scale,
          this.layers[2].texture.scale,
          this.layers[3].texture.scale
        )},
        heightScale: { value: 10.0 }
      },
      vertexShader: this.getVertexShader(),
      fragmentShader: this.getFragmentShader(),
      side: THREE.DoubleSide
    });
    
    // Create mesh
    this.terrainMesh = new THREE.Mesh(geometry, this.material);
    this.terrainMesh.receiveShadow = true;
    this.terrainMesh.castShadow = false;
    
    scene.add(this.terrainMesh);
    
    return this.terrainMesh;
  }

  public createHeightMap(width: number, height: number): HeightMapData {
    const data = new Float32Array(width * height);
    return {
      width,
      height,
      data,
      scale: 1.0
    };
  }

  public paintHeight(x: number, y: number, brush: TerrainBrush, delta: number): void {
    const centerX = Math.floor(x * this.heightMapSize);
    const centerY = Math.floor(y * this.heightMapSize);
    const radius = Math.floor(brush.size * this.heightMapSize / 2);
    
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const px = centerX + dx;
        const py = centerY + dy;
        
        if (px >= 0 && px < this.heightMapSize && py >= 0 && py < this.heightMapSize) {
          let distance: number;
          let falloff: number;
          
          if (brush.shape === 'circle') {
            distance = Math.sqrt(dx * dx + dy * dy);
            if (distance > radius) continue;
            falloff = 1 - (distance / radius);
          } else {
            distance = Math.max(Math.abs(dx), Math.abs(dy));
            if (distance > radius) continue;
            falloff = 1 - (distance / radius);
          }
          
          // Apply falloff curve
          switch (brush.falloff) {
            case 'linear':
              break; // falloff is already linear
            case 'smooth':
              falloff = falloff * falloff * (3 - 2 * falloff); // Smoothstep
              break;
            case 'sharp':
              falloff = falloff * falloff;
              break;
          }
          
          const index = py * this.heightMapSize + px;
          const strength = brush.strength * falloff * delta;
          this.heightData[index] = Math.max(0, this.heightData[index] + strength);
        }
      }
    }
    
    this.updateHeightMap();
  }

  public paintTexture(x: number, y: number, brush: TerrainBrush, textureIndex: number): void {
    const centerX = Math.floor(x * this.heightMapSize);
    const centerY = Math.floor(y * this.heightMapSize);
    const radius = Math.floor(brush.size * this.heightMapSize / 2);
    
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const px = centerX + dx;
        const py = centerY + dy;
        
        if (px >= 0 && px < this.heightMapSize && py >= 0 && py < this.heightMapSize) {
          let distance: number;
          let falloff: number;
          
          if (brush.shape === 'circle') {
            distance = Math.sqrt(dx * dx + dy * dy);
            if (distance > radius) continue;
            falloff = 1 - (distance / radius);
          } else {
            distance = Math.max(Math.abs(dx), Math.abs(dy));
            if (distance > radius) continue;
            falloff = 1 - (distance / radius);
          }
          
          // Apply falloff curve
          switch (brush.falloff) {
            case 'smooth':
              falloff = falloff * falloff * (3 - 2 * falloff);
              break;
            case 'sharp':
              falloff = falloff * falloff;
              break;
          }
          
          const index = (py * this.heightMapSize + px) * 4;
          const strength = brush.strength * falloff;
          
          // Blend texture weights
          if (textureIndex >= 0 && textureIndex < 4) {
            const currentWeight = this.textureData[index + textureIndex] / 255;
            const newWeight = Math.min(1, currentWeight + strength);
            this.textureData[index + textureIndex] = Math.floor(newWeight * 255);
            
            // Normalize other weights
            const totalWeight = (
              this.textureData[index] +
              this.textureData[index + 1] +
              this.textureData[index + 2] +
              this.textureData[index + 3]
            ) / 255;
            
            if (totalWeight > 1) {
              for (let i = 0; i < 4; i++) {
                if (i !== textureIndex) {
                  this.textureData[index + i] = Math.floor(
                    (this.textureData[index + i] / 255 / totalWeight) * 255
                  );
                }
              }
            }
          }
        }
      }
    }
    
    this.updateSplatMap();
  }

  public smoothTerrain(x: number, y: number, brush: TerrainBrush): void {
    const centerX = Math.floor(x * this.heightMapSize);
    const centerY = Math.floor(y * this.heightMapSize);
    const radius = Math.floor(brush.size * this.heightMapSize / 2);
    
    // Calculate average height in brush area
    let totalHeight = 0;
    let sampleCount = 0;
    
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const px = centerX + dx;
        const py = centerY + dy;
        
        if (px >= 0 && px < this.heightMapSize && py >= 0 && py < this.heightMapSize) {
          const distance = Math.sqrt(dx * dx + dy * dy);
          if (distance <= radius) {
            const index = py * this.heightMapSize + px;
            totalHeight += this.heightData[index];
            sampleCount++;
          }
        }
      }
    }
    
    const averageHeight = totalHeight / sampleCount;
    
    // Apply smoothing
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const px = centerX + dx;
        const py = centerY + dy;
        
        if (px >= 0 && px < this.heightMapSize && py >= 0 && py < this.heightMapSize) {
          const distance = Math.sqrt(dx * dx + dy * dy);
          if (distance <= radius) {
            const falloff = 1 - (distance / radius);
            const smoothFalloff = falloff * falloff * (3 - 2 * falloff);
            
            const index = py * this.heightMapSize + px;
            const currentHeight = this.heightData[index];
            const strength = brush.strength * smoothFalloff;
            
            this.heightData[index] = currentHeight + (averageHeight - currentHeight) * strength;
          }
        }
      }
    }
    
    this.updateHeightMap();
  }

  public flattenTerrain(x: number, y: number, brush: TerrainBrush, targetHeight: number): void {
    const centerX = Math.floor(x * this.heightMapSize);
    const centerY = Math.floor(y * this.heightMapSize);
    const radius = Math.floor(brush.size * this.heightMapSize / 2);
    
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const px = centerX + dx;
        const py = centerY + dy;
        
        if (px >= 0 && px < this.heightMapSize && py >= 0 && py < this.heightMapSize) {
          const distance = Math.sqrt(dx * dx + dy * dy);
          if (distance <= radius) {
            const falloff = 1 - (distance / radius);
            const smoothFalloff = falloff * falloff * (3 - 2 * falloff);
            
            const index = py * this.heightMapSize + px;
            const currentHeight = this.heightData[index];
            const strength = brush.strength * smoothFalloff;
            
            this.heightData[index] = currentHeight + (targetHeight - currentHeight) * strength;
          }
        }
      }
    }
    
    this.updateHeightMap();
  }

  private updateHeightMap(): void {
    if (this.heightMapTexture) {
      this.heightMapTexture.needsUpdate = true;
    }
    
    if (this.terrainMesh) {
      this.updateMeshGeometry();
    }
  }

  private updateSplatMap(): void {
    if (this.splatMapTexture) {
      this.splatMapTexture.needsUpdate = true;
    }
  }

  private updateMeshGeometry(): void {
    if (!this.terrainMesh) return;
    
    const geometry = this.terrainMesh.geometry as THREE.PlaneGeometry;
    const positions = geometry.attributes.position.array as Float32Array;
    
    for (let i = 0; i < this.heightData.length; i++) {
      const vertexIndex = i * 3 + 1; // Y component
      if (vertexIndex < positions.length) {
        positions[vertexIndex] = this.heightData[i] * 10; // Scale height
      }
    }
    
    geometry.attributes.position.needsUpdate = true;
    geometry.computeVertexNormals();
  }

  public addTexture(texture: TerrainTexture): void {
    this.textures.set(texture.id, texture);
  }

  public removeTexture(id: string): void {
    this.textures.delete(id);
  }

  public getTextures(): TerrainTexture[] {
    return Array.from(this.textures.values());
  }

  public exportHeightMap(): Float32Array {
    return new Float32Array(this.heightData);
  }

  public importHeightMap(data: Float32Array): void {
    if (data.length === this.heightData.length) {
      this.heightData.set(data);
      this.updateHeightMap();
    }
  }

  public exportSplatMap(): Uint8Array {
    return new Uint8Array(this.textureData);
  }

  public importSplatMap(data: Uint8Array): void {
    if (data.length === this.textureData.length) {
      this.textureData.set(data);
      this.updateSplatMap();
    }
  }

  private getVertexShader(): string {
    return `
      uniform sampler2D heightMap;
      uniform float heightScale;
      
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vPosition;
      
      void main() {
        vUv = uv;
        
        // Sample height from heightmap
        float height = texture2D(heightMap, uv).r * heightScale;
        
        // Modify position
        vec3 newPosition = position;
        newPosition.y += height;
        
        vPosition = newPosition;
        vNormal = normal;
        
        gl_Position = projectionMatrix * modelViewMatrix * vec4(newPosition, 1.0);
      }
    `;
  }

  private getFragmentShader(): string {
    return `
      uniform sampler2D splatMap;
      uniform sampler2D texture0;
      uniform sampler2D texture1;
      uniform sampler2D texture2;
      uniform sampler2D texture3;
      uniform vec4 textureScale;
      
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vPosition;
      
      void main() {
        // Sample splat map for texture weights
        vec4 splat = texture2D(splatMap, vUv);
        
        // Sample textures
        vec3 tex0 = texture2D(texture0, vUv * textureScale.x).rgb;
        vec3 tex1 = texture2D(texture1, vUv * textureScale.y).rgb;
        vec3 tex2 = texture2D(texture2, vUv * textureScale.z).rgb;
        vec3 tex3 = texture2D(texture3, vUv * textureScale.w).rgb;
        
        // Blend textures based on splat map
        vec3 finalColor = tex0 * splat.r + tex1 * splat.g + tex2 * splat.b + tex3 * splat.a;
        
        // Simple lighting
        vec3 lightDir = normalize(vec3(1.0, 1.0, 1.0));
        float NdotL = max(dot(normalize(vNormal), lightDir), 0.0);
        finalColor *= 0.3 + 0.7 * NdotL;
        
        gl_FragColor = vec4(finalColor, 1.0);
      }
    `;
  }

  public dispose(): void {
    if (this.heightMapTexture) {
      this.heightMapTexture.dispose();
    }
    
    if (this.splatMapTexture) {
      this.splatMapTexture.dispose();
    }
    
    if (this.material) {
      this.material.dispose();
    }
    
    this.textures.forEach(texture => {
      texture.diffuse.dispose();
      texture.normal?.dispose();
      texture.roughness?.dispose();
    });
    
    this.textures.clear();
  }
}