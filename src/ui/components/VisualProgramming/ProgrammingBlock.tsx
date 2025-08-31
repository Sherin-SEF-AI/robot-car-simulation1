import React, { useState, useRef, useEffect } from 'react';
import { ProgrammingBlock as BlockType, BlockInput, BlockOutput } from './types';

interface ProgrammingBlockProps {
  block: BlockType;
  selected: boolean;
  onSelect: (blockId: string) => void;
  onMove: (blockId: string, position: { x: number; y: number }) => void;
  onInputChange: (blockId: string, inputId: string, value: any) => void;
  onConnectorClick: (blockId: string, connectorId: string, type: 'input' | 'output') => void;
  onDelete: (blockId: string) => void;
  scale: number;
}

export const ProgrammingBlock: React.FC<ProgrammingBlockProps> = ({
  block,
  selected,
  onSelect,
  onMove,
  onInputChange,
  onConnectorClick,
  onDelete,
  scale
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const blockRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.target instanceof HTMLInputElement) return;
    
    e.preventDefault();
    e.stopPropagation();
    
    onSelect(block.id);
    setIsDragging(true);
    
    const rect = blockRef.current?.getBoundingClientRect();
    if (rect) {
      setDragOffset({
        x: (e.clientX - rect.left) / scale,
        y: (e.clientY - rect.top) / scale
      });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Delete' || e.key === 'Backspace') {
      if (selected) {
        onDelete(block.id);
      }
    }
  };

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const container = blockRef.current?.parentElement;
      if (!container) return;

      const containerRect = container.getBoundingClientRect();
      const newX = (e.clientX - containerRect.left) / scale - dragOffset.x;
      const newY = (e.clientY - containerRect.top) / scale - dragOffset.y;

      onMove(block.id, { x: Math.max(0, newX), y: Math.max(0, newY) });
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragOffset, scale, onMove, block.id]);

  const getCategoryColor = (category: string): string => {
    const colors = {
      sensor: '#4CAF50',
      logic: '#FF9800',
      action: '#F44336',
      control: '#9C27B0',
      math: '#2196F3'
    };
    return colors[category as keyof typeof colors] || '#757575';
  };

  const getConnectorColor = (type: string): string => {
    const colors = {
      number: '#4CAF50',
      boolean: '#FF9800',
      string: '#2196F3',
      sensor: '#00BCD4',
      action: '#F44336'
    };
    return colors[type as keyof typeof colors] || '#757575';
  };

  const renderInput = (input: BlockInput) => (
    <div key={input.id} className="programming-block__io-item">
      <div
        className={`programming-block__connector programming-block__connector--input ${
          input.connected ? 'programming-block__connector--connected' : ''
        }`}
        style={{ borderColor: getConnectorColor(input.type) }}
        onClick={(e) => {
          e.stopPropagation();
          onConnectorClick(block.id, input.id, 'input');
        }}
        title={`${input.name} (${input.type})`}
        data-connector-id={input.id}
        data-connector-type="input"
      />
      <span className="programming-block__io-label">{input.name}</span>
      {!input.connected && input.value !== undefined && (
        <input
          type={input.type === 'number' ? 'number' : 'text'}
          value={input.value}
          onChange={(e) => {
            const value = input.type === 'number' ? parseFloat(e.target.value) || 0 : e.target.value;
            onInputChange(block.id, input.id, value);
          }}
          className="programming-block__input-value"
          onClick={(e) => e.stopPropagation()}
        />
      )}
    </div>
  );

  const renderOutput = (output: BlockOutput) => (
    <div key={output.id} className="programming-block__io-item">
      <span className="programming-block__io-label">{output.name}</span>
      <div
        className={`programming-block__connector programming-block__connector--output ${
          output.connections.length > 0 ? 'programming-block__connector--connected' : ''
        }`}
        style={{ borderColor: getConnectorColor(output.type) }}
        onClick={(e) => {
          e.stopPropagation();
          onConnectorClick(block.id, output.id, 'output');
        }}
        title={`${output.name} (${output.type})`}
        data-connector-id={output.id}
        data-connector-type="output"
      />
    </div>
  );

  return (
    <div
      ref={blockRef}
      className={`programming-block ${selected ? 'programming-block--selected' : ''} ${
        isDragging ? 'programming-block--dragging' : ''
      }`}
      style={{
        left: block.position.x,
        top: block.position.y,
        transform: `scale(${scale})`
      }}
      onMouseDown={handleMouseDown}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      data-block-id={block.id}
    >
      <div
        className="programming-block__header"
        style={{ backgroundColor: getCategoryColor(block.category) }}
      >
        <span className="programming-block__icon">
          {block.category === 'sensor' && '📡'}
          {block.category === 'logic' && '🧠'}
          {block.category === 'action' && '⚡'}
          {block.category === 'control' && '🎛️'}
          {block.category === 'math' && '🔢'}
        </span>
        <span className="programming-block__name">{block.name}</span>
      </div>
      
      <div className="programming-block__body">
        {block.inputs.length > 0 && (
          <div className="programming-block__inputs">
            <div className="programming-block__section-title">Inputs</div>
            {block.inputs.map(renderInput)}
          </div>
        )}
        
        {block.outputs.length > 0 && (
          <div className="programming-block__outputs">
            <div className="programming-block__section-title">Outputs</div>
            {block.outputs.map(renderOutput)}
          </div>
        )}
      </div>
    </div>
  );
};