import React from 'react';
import { BLOCK_TEMPLATES, getBlocksByCategory } from './BlockTemplates';
import { BlockTemplate } from './types';

interface BlockPaletteProps {
  onBlockDragStart: (template: BlockTemplate, e: React.DragEvent) => void;
}

export const BlockPalette: React.FC<BlockPaletteProps> = ({ onBlockDragStart }) => {
  const categories = ['sensor', 'logic', 'action', 'control', 'math'];
  
  const categoryNames = {
    sensor: 'Sensors',
    logic: 'Logic',
    action: 'Actions',
    control: 'Control Flow',
    math: 'Math'
  };

  const handleDragStart = (template: BlockTemplate, e: React.DragEvent) => {
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData('application/json', JSON.stringify(template));
    onBlockDragStart(template, e);
  };

  const renderBlock = (template: BlockTemplate) => (
    <div
      key={template.type}
      className="block-palette__block"
      draggable
      onDragStart={(e) => handleDragStart(template, e)}
      title={template.description}
    >
      <div className="block-palette__block-icon">{template.icon}</div>
      <div className="block-palette__block-info">
        <div className="block-palette__block-name">{template.name}</div>
        <div className="block-palette__block-description">{template.description}</div>
      </div>
    </div>
  );

  return (
    <div className="block-palette">
      {categories.map(category => {
        const blocks = getBlocksByCategory(category);
        if (blocks.length === 0) return null;

        return (
          <div key={category} className="block-palette__category">
            <div className="block-palette__category-title">
              {categoryNames[category as keyof typeof categoryNames]}
            </div>
            <div className="block-palette__blocks">
              {blocks.map(renderBlock)}
            </div>
          </div>
        );
      })}
    </div>
  );
};