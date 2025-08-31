import React, { useState, useEffect } from 'react';
import { BehaviorLibrary } from './BehaviorLibrary';
import { BehaviorLibraryItem, VisualProgram } from './types';

interface BehaviorLibraryPanelProps {
  onLoadBehavior: (program: VisualProgram) => void;
  onSaveBehavior: (name: string, description: string, category: string) => void;
  currentProgram?: VisualProgram;
}

export const BehaviorLibraryPanel: React.FC<BehaviorLibraryPanelProps> = ({
  onLoadBehavior,
  onSaveBehavior,
  currentProgram
}) => {
  const [behaviors, setBehaviors] = useState<BehaviorLibraryItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [saveForm, setSaveForm] = useState({
    name: '',
    description: '',
    category: 'Custom'
  });

  const behaviorLibrary = BehaviorLibrary.getInstance();

  useEffect(() => {
    loadBehaviors();
  }, []);

  const loadBehaviors = () => {
    setBehaviors(behaviorLibrary.getAllBehaviors());
  };

  const getFilteredBehaviors = (): BehaviorLibraryItem[] => {
    let filtered = behaviors;

    if (selectedCategory !== 'All') {
      filtered = filtered.filter(b => b.category === selectedCategory);
    }

    if (searchQuery.trim()) {
      filtered = behaviorLibrary.searchBehaviors(searchQuery);
    }

    return filtered;
  };

  const getCategories = (): string[] => {
    const categories = ['All', ...behaviorLibrary.getCategories()];
    return categories;
  };

  const handleLoadBehavior = (behavior: BehaviorLibraryItem) => {
    onLoadBehavior(behavior.program);
  };

  const handleSaveBehavior = () => {
    if (!currentProgram || !saveForm.name.trim()) return;

    const behaviorItem: BehaviorLibraryItem = {
      id: `custom_${Date.now()}`,
      name: saveForm.name,
      description: saveForm.description,
      category: saveForm.category,
      program: {
        ...currentProgram,
        name: saveForm.name,
        description: saveForm.description
      },
      tags: ['custom']
    };

    behaviorLibrary.addBehavior(behaviorItem);
    loadBehaviors();
    setShowSaveDialog(false);
    setSaveForm({ name: '', description: '', category: 'Custom' });
    
    onSaveBehavior(saveForm.name, saveForm.description, saveForm.category);
  };

  const handleExportBehavior = (behavior: BehaviorLibraryItem) => {
    const jsonData = behaviorLibrary.exportBehavior(behavior.id);
    if (jsonData) {
      const blob = new Blob([jsonData], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${behavior.name.replace(/\s+/g, '_')}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  const handleImportBehavior = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      if (behaviorLibrary.importBehavior(content)) {
        loadBehaviors();
      } else {
        alert('Failed to import behavior. Please check the file format.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="behavior-library">
      <div className="behavior-library__header">
        <div className="behavior-library__title">Behavior Library</div>
        
        <div className="behavior-library__controls">
          <input
            type="text"
            placeholder="Search behaviors..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="behavior-library__search"
          />
          
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="behavior-library__category-filter"
          >
            {getCategories().map(category => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
        </div>

        <div className="behavior-library__actions">
          <button
            onClick={() => setShowSaveDialog(true)}
            disabled={!currentProgram}
            className="toolbar__button"
          >
            Save Current
          </button>
          
          <label className="toolbar__button">
            Import
            <input
              type="file"
              accept=".json"
              onChange={handleImportBehavior}
              style={{ display: 'none' }}
            />
          </label>
        </div>
      </div>

      <div className="behavior-library__items">
        {getFilteredBehaviors().map(behavior => (
          <div key={behavior.id} className="behavior-library__item">
            <div className="behavior-library__item-header">
              <div className="behavior-library__item-name">{behavior.name}</div>
              <div className="behavior-library__item-category">{behavior.category}</div>
            </div>
            
            <div className="behavior-library__item-description">
              {behavior.description}
            </div>
            
            <div className="behavior-library__item-tags">
              {behavior.tags.map(tag => (
                <span key={tag} className="behavior-library__tag">
                  {tag}
                </span>
              ))}
            </div>
            
            <div className="behavior-library__item-actions">
              <button
                onClick={() => handleLoadBehavior(behavior)}
                className="toolbar__button toolbar__button--primary"
              >
                Load
              </button>
              
              <button
                onClick={() => handleExportBehavior(behavior)}
                className="toolbar__button"
              >
                Export
              </button>
            </div>
          </div>
        ))}
      </div>

      {showSaveDialog && (
        <div className="behavior-library__save-dialog">
          <div className="behavior-library__save-content">
            <h3>Save Behavior</h3>
            
            <div className="behavior-library__form-group">
              <label>Name:</label>
              <input
                type="text"
                value={saveForm.name}
                onChange={(e) => setSaveForm({ ...saveForm, name: e.target.value })}
                placeholder="Enter behavior name"
              />
            </div>
            
            <div className="behavior-library__form-group">
              <label>Description:</label>
              <textarea
                value={saveForm.description}
                onChange={(e) => setSaveForm({ ...saveForm, description: e.target.value })}
                placeholder="Enter behavior description"
                rows={3}
              />
            </div>
            
            <div className="behavior-library__form-group">
              <label>Category:</label>
              <input
                type="text"
                value={saveForm.category}
                onChange={(e) => setSaveForm({ ...saveForm, category: e.target.value })}
                placeholder="Enter category"
              />
            </div>
            
            <div className="behavior-library__form-actions">
              <button
                onClick={handleSaveBehavior}
                disabled={!saveForm.name.trim()}
                className="toolbar__button toolbar__button--primary"
              >
                Save
              </button>
              
              <button
                onClick={() => setShowSaveDialog(false)}
                className="toolbar__button"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};