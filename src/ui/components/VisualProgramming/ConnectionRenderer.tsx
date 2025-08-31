import React from 'react';
import { BlockConnection, ProgrammingBlock } from './types';

interface ConnectionRendererProps {
  connections: BlockConnection[];
  blocks: ProgrammingBlock[];
  previewConnection?: {
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
  };
  scale: number;
}

export const ConnectionRenderer: React.FC<ConnectionRendererProps> = ({
  connections,
  blocks,
  previewConnection,
  scale
}) => {
  const getConnectorPosition = (
    blockId: string,
    connectorId: string,
    type: 'input' | 'output'
  ): { x: number; y: number } | null => {
    const block = blocks.find(b => b.id === blockId);
    if (!block) return null;

    const blockElement = document.querySelector(`[data-block-id="${blockId}"]`) as HTMLElement;
    if (!blockElement) return null;

    const connectorElement = blockElement.querySelector(
      `[data-connector-id="${connectorId}"][data-connector-type="${type}"]`
    ) as HTMLElement;
    
    if (!connectorElement) return null;

    const blockRect = blockElement.getBoundingClientRect();
    const connectorRect = connectorElement.getBoundingClientRect();
    const containerRect = blockElement.parentElement?.getBoundingClientRect();
    
    if (!containerRect) return null;

    return {
      x: (connectorRect.left + connectorRect.width / 2 - containerRect.left) / scale,
      y: (connectorRect.top + connectorRect.height / 2 - containerRect.top) / scale
    };
  };

  const createBezierPath = (
    fromX: number,
    fromY: number,
    toX: number,
    toY: number
  ): string => {
    const dx = toX - fromX;
    const dy = toY - fromY;
    
    // Control points for smooth curves
    const cp1x = fromX + Math.max(50, Math.abs(dx) * 0.5);
    const cp1y = fromY;
    const cp2x = toX - Math.max(50, Math.abs(dx) * 0.5);
    const cp2y = toY;

    return `M ${fromX} ${fromY} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${toX} ${toY}`;
  };

  const renderConnection = (connection: BlockConnection) => {
    const fromPos = getConnectorPosition(connection.fromBlockId, connection.fromOutputId, 'output');
    const toPos = getConnectorPosition(connection.toBlockId, connection.toInputId, 'input');

    if (!fromPos || !toPos) return null;

    const path = createBezierPath(fromPos.x, fromPos.y, toPos.x, toPos.y);

    return (
      <g key={connection.id}>
        <path
          className="connection-line__path"
          d={path}
          stroke="var(--primary-color)"
          strokeWidth="2"
          fill="none"
          opacity="0.8"
        />
      </g>
    );
  };

  const renderPreviewConnection = () => {
    if (!previewConnection) return null;

    const path = createBezierPath(
      previewConnection.fromX,
      previewConnection.fromY,
      previewConnection.toX,
      previewConnection.toY
    );

    return (
      <g>
        <path
          className="connection-line__path connection-line__path--preview"
          d={path}
          stroke="var(--primary-color)"
          strokeWidth="2"
          strokeDasharray="5,5"
          fill="none"
          opacity="0.6"
        />
      </g>
    );
  };

  return (
    <svg
      className="connection-line"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 10
      }}
    >
      {connections.map(renderConnection)}
      {renderPreviewConnection()}
    </svg>
  );
};