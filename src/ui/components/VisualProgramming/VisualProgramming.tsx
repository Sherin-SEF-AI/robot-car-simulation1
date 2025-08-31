import React, { useState, useRef, useCallback, useEffect } from 'react';
import { ProgrammingBlock } from './ProgrammingBlock';
import { BlockPalette } from './BlockPalette';
import { ConnectionRenderer } from './ConnectionRenderer';
import { BehaviorLibraryPanel } from './BehaviorLibraryPanel';
import { BehaviorTestPanel } from './BehaviorTestPanel';
import { CodeGenerator } from './CodeGenerator';
import { getBlockTemplate } from './BlockTemplates';
import {
  VisualProgram,
  ProgrammingBlock as BlockType,
  BlockConnection,
  BlockTemplate,
  BlockInput,
  BlockOutput,
  GeneratedCode
} from './types';
import './VisualProgramming.css';

interface VisualProgrammingProps {
  onProgramChange?: (program: VisualProgram) => void;
  onCodeGenerated?: (code: GeneratedCode) => void;
  initialProgram?: VisualProgram;
}

export const VisualProgramming: React.FC<VisualProgrammingProps> = ({
  onProgramChange,
  onCodeGenerated,
  initialProgram
}) => {
  const [program, setProgram] = useState<VisualProgram>(
    initialProgram || {
      id: `program_${Date.now()}`,
      name: 'New Program',
      description: '',
      blocks: [],
      connections: [],
      createdAt: new Date(),
      modifiedAt: new Date()
    }
  );

  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [connectionMode, setConnectionMode] = useState<{
    active: boolean;
    fromBlockId?: string;
    fromConnectorId?: string;
    fromType?: 'input' | 'output';
  }>({ active: false });
  const [previewConnection, setPreviewConnection] = useState<{
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
  } | null>(null);
  const [showCodePreview, setShowCodePreview] = useState(false);
  const [generatedCode, setGeneratedCode] = useState<GeneratedCode | null>(null);
  const [showBehaviorLibrary, setShowBehaviorLibrary] = useState(false);
  const [showTestPanel, setShowTestPanel] = useState(false);

  const canvasRef = useRef<HTMLDivElement>(null);
  const blockIdCounter = useRef(0);

  // Update program when it changes
  useEffect(() => {
    onProgramChange?.(program);
  }, [program, onProgramChange]);

  const generateUniqueId = (prefix: string): string => {
    return `${prefix}_${Date.now()}_${++blockIdCounter.current}`;
  };

  const updateProgram = useCallback((updater: (prev: VisualProgram) => VisualProgram) => {
    setProgram(prev => {
      const updated = updater(prev);
      return {
        ...updated,
        modifiedAt: new Date()
      };
    });
  }, []);

  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if (e.target === canvasRef.current) {
      setSelectedBlockId(null);
      setIsPanning(true);
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (isPanning) {
      // Handle panning logic here if needed
    }

    // Update preview connection
    if (connectionMode.active && previewConnection) {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (rect) {
        setPreviewConnection(prev => prev ? {
          ...prev,
          toX: (e.clientX - rect.left) / scale,
          toY: (e.clientY - rect.top) / scale
        } : null);
      }
    }
  };

  const handleCanvasMouseUp = () => {
    setIsPanning(false);
    if (connectionMode.active) {
      setConnectionMode({ active: false });
      setPreviewConnection(null);
    }
  };

  const handleBlockDragStart = (template: BlockTemplate, e: React.DragEvent) => {
    // Store template data for drop handling
    e.dataTransfer.setData('application/json', JSON.stringify(template));
  };

  const handleCanvasDrop = (e: React.DragEvent) => {
    e.preventDefault();
    
    try {
      const templateData = e.dataTransfer.getData('application/json');
      const template: BlockTemplate = JSON.parse(templateData);
      
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;

      const x = (e.clientX - rect.left) / scale;
      const y = (e.clientY - rect.top) / scale;

      createBlockFromTemplate(template, { x, y });
    } catch (error) {
      console.error('Failed to create block from drop:', error);
    }
  };

  const createBlockFromTemplate = (template: BlockTemplate, position: { x: number; y: number }) => {
    const blockId = generateUniqueId('block');
    
    const inputs: BlockInput[] = template.inputs.map(input => ({
      id: generateUniqueId('input'),
      name: input.name,
      type: input.type,
      value: input.value,
      connected: false
    }));

    const outputs: BlockOutput[] = template.outputs.map(output => ({
      id: generateUniqueId('output'),
      name: output.name,
      type: output.type,
      connections: []
    }));

    const newBlock: BlockType = {
      id: blockId,
      type: template.type,
      category: template.category,
      name: template.name,
      description: template.description,
      position,
      inputs,
      outputs,
      properties: { ...template.defaultProperties }
    };

    updateProgram(prev => ({
      ...prev,
      blocks: [...prev.blocks, newBlock]
    }));
  };

  const handleBlockMove = (blockId: string, position: { x: number; y: number }) => {
    updateProgram(prev => ({
      ...prev,
      blocks: prev.blocks.map(block =>
        block.id === blockId ? { ...block, position } : block
      )
    }));
  };

  const handleBlockDelete = (blockId: string) => {
    updateProgram(prev => ({
      ...prev,
      blocks: prev.blocks.filter(block => block.id !== blockId),
      connections: prev.connections.filter(
        conn => conn.fromBlockId !== blockId && conn.toBlockId !== blockId
      )
    }));
  };

  const handleInputChange = (blockId: string, inputId: string, value: any) => {
    updateProgram(prev => ({
      ...prev,
      blocks: prev.blocks.map(block =>
        block.id === blockId
          ? {
              ...block,
              inputs: block.inputs.map(input =>
                input.id === inputId ? { ...input, value } : input
              )
            }
          : block
      )
    }));
  };

  const handleConnectorClick = (blockId: string, connectorId: string, type: 'input' | 'output') => {
    if (!connectionMode.active) {
      // Start connection
      if (type === 'output') {
        setConnectionMode({
          active: true,
          fromBlockId: blockId,
          fromConnectorId: connectorId,
          fromType: type
        });

        // Set initial preview connection position
        const blockElement = document.querySelector(`[data-block-id="${blockId}"]`) as HTMLElement;
        const connectorElement = blockElement?.querySelector(
          `[data-connector-id="${connectorId}"][data-connector-type="${type}"]`
        ) as HTMLElement;
        
        if (blockElement && connectorElement) {
          const blockRect = blockElement.getBoundingClientRect();
          const connectorRect = connectorElement.getBoundingClientRect();
          const containerRect = canvasRef.current?.getBoundingClientRect();
          
          if (containerRect) {
            const fromX = (connectorRect.left + connectorRect.width / 2 - containerRect.left) / scale;
            const fromY = (connectorRect.top + connectorRect.height / 2 - containerRect.top) / scale;
            
            setPreviewConnection({
              fromX,
              fromY,
              toX: fromX,
              toY: fromY
            });
          }
        }
      }
    } else {
      // Complete connection
      if (type === 'input' && 
          connectionMode.fromBlockId && 
          connectionMode.fromConnectorId &&
          connectionMode.fromType === 'output') {
        
        createConnection(
          connectionMode.fromBlockId,
          connectionMode.fromConnectorId,
          blockId,
          connectorId
        );
      }
      
      setConnectionMode({ active: false });
      setPreviewConnection(null);
    }
  };

  const createConnection = (
    fromBlockId: string,
    fromOutputId: string,
    toBlockId: string,
    toInputId: string
  ) => {
    // Validate connection types
    const fromBlock = program.blocks.find(b => b.id === fromBlockId);
    const toBlock = program.blocks.find(b => b.id === toBlockId);
    const fromOutput = fromBlock?.outputs.find(o => o.id === fromOutputId);
    const toInput = toBlock?.inputs.find(i => i.id === toInputId);

    if (!fromOutput || !toInput) return;

    // Check type compatibility
    if (fromOutput.type !== toInput.type && toInput.type !== 'string') {
      alert(`Cannot connect ${fromOutput.type} to ${toInput.type}`);
      return;
    }

    // Remove existing connection to this input
    const existingConnectionIndex = program.connections.findIndex(
      c => c.toBlockId === toBlockId && c.toInputId === toInputId
    );

    const connectionId = generateUniqueId('connection');
    const newConnection: BlockConnection = {
      id: connectionId,
      fromBlockId,
      fromOutputId,
      toBlockId,
      toInputId
    };

    updateProgram(prev => {
      let connections = [...prev.connections];
      
      // Remove existing connection if any
      if (existingConnectionIndex >= 0) {
        connections.splice(existingConnectionIndex, 1);
      }
      
      connections.push(newConnection);

      return {
        ...prev,
        connections,
        blocks: prev.blocks.map(block => {
          if (block.id === toBlockId) {
            return {
              ...block,
              inputs: block.inputs.map(input =>
                input.id === toInputId
                  ? { ...input, connected: true, connectionId }
                  : input
              )
            };
          }
          if (block.id === fromBlockId) {
            return {
              ...block,
              outputs: block.outputs.map(output =>
                output.id === fromOutputId
                  ? { ...output, connections: [...output.connections, connectionId] }
                  : output
              )
            };
          }
          return block;
        })
      };
    });
  };

  const handleGenerateCode = () => {
    try {
      const generator = new CodeGenerator(program);
      const code = generator.generateCode();
      setGeneratedCode(code);
      setShowCodePreview(true);
      onCodeGenerated?.(code);
    } catch (error) {
      alert(`Code generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleValidateProgram = () => {
    const errors = CodeGenerator.validateProgram(program);
    if (errors.length === 0) {
      alert('Program is valid!');
    } else {
      alert(`Program has errors:\n${errors.join('\n')}`);
    }
  };

  const handleLoadBehavior = (loadedProgram: VisualProgram) => {
    setProgram({
      ...loadedProgram,
      id: generateUniqueId('program'),
      modifiedAt: new Date()
    });
    setShowBehaviorLibrary(false);
  };

  const handleSaveBehavior = (name: string, description: string, category: string) => {
    alert(`Behavior "${name}" saved to library!`);
  };

  const handleClearCanvas = () => {
    if (confirm('Are you sure you want to clear the canvas? This will remove all blocks and connections.')) {
      updateProgram(prev => ({
        ...prev,
        blocks: [],
        connections: []
      }));
    }
  };

  return (
    <div className="visual-programming">
      <div className="visual-programming__sidebar">
        <BlockPalette onBlockDragStart={handleBlockDragStart} />
        
        {showBehaviorLibrary && (
          <BehaviorLibraryPanel
            onLoadBehavior={handleLoadBehavior}
            onSaveBehavior={handleSaveBehavior}
            currentProgram={program}
          />
        )}
        
        {showTestPanel && (
          <BehaviorTestPanel
            program={program}
            onTestComplete={(result) => {
              console.log('Test completed:', result);
            }}
          />
        )}
      </div>

      <div className="visual-programming__main">
        <div className="visual-programming__toolbar">
          <button
            onClick={() => setShowBehaviorLibrary(!showBehaviorLibrary)}
            className="toolbar__button"
          >
            {showBehaviorLibrary ? 'Hide' : 'Show'} Library
          </button>
          
          <button
            onClick={() => setShowTestPanel(!showTestPanel)}
            className="toolbar__button"
          >
            {showTestPanel ? 'Hide' : 'Show'} Test Panel
          </button>
          
          <div className="toolbar__separator" />
          
          <button
            onClick={handleValidateProgram}
            className="toolbar__button"
          >
            Validate
          </button>
          
          <button
            onClick={handleGenerateCode}
            className="toolbar__button toolbar__button--primary"
          >
            Generate Code
          </button>
          
          <div className="toolbar__separator" />
          
          <button
            onClick={handleClearCanvas}
            className="toolbar__button"
          >
            Clear Canvas
          </button>
          
          <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              Blocks: {program.blocks.length} | Connections: {program.connections.length}
            </span>
          </div>
        </div>

        <div className="visual-programming__canvas-container">
          <div
            ref={canvasRef}
            className={`visual-programming__canvas ${isPanning ? 'visual-programming__canvas--dragging' : ''}`}
            onMouseDown={handleCanvasMouseDown}
            onMouseMove={handleCanvasMouseMove}
            onMouseUp={handleCanvasMouseUp}
            onDrop={handleCanvasDrop}
            onDragOver={(e) => e.preventDefault()}
            style={{
              transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${scale})`
            }}
          >
            <ConnectionRenderer
              connections={program.connections}
              blocks={program.blocks}
              previewConnection={previewConnection}
              scale={scale}
            />
            
            {program.blocks.map(block => (
              <ProgrammingBlock
                key={block.id}
                block={block}
                selected={selectedBlockId === block.id}
                onSelect={setSelectedBlockId}
                onMove={handleBlockMove}
                onInputChange={handleInputChange}
                onConnectorClick={handleConnectorClick}
                onDelete={handleBlockDelete}
                scale={scale}
              />
            ))}
          </div>
        </div>
      </div>

      {showCodePreview && generatedCode && (
        <div className="code-preview">
          <div className="code-preview__header">
            <div className="code-preview__title">Generated Code</div>
            <button
              onClick={() => setShowCodePreview(false)}
              className="code-preview__close"
            >
              ×
            </button>
          </div>
          <div className="code-preview__content">
            <div className="code-preview__tabs">
              <button className="toolbar__button toolbar__button--primary">
                TypeScript
              </button>
              <button className="toolbar__button">
                JavaScript
              </button>
            </div>
            <pre className="code-preview__code">
              {generatedCode.typescript}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};