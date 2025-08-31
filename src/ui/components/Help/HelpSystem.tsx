/**
 * Comprehensive help system with searchable documentation
 * Provides contextual help and detailed feature explanations
 */

import React, { useState, useEffect, useMemo } from 'react';
import './HelpSystem.css';

export interface HelpArticle {
  id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  lastUpdated: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
}

export interface HelpCategory {
  id: string;
  name: string;
  description: string;
  icon: string;
}

interface HelpSystemProps {
  isOpen: boolean;
  onClose: () => void;
  initialSearch?: string;
  initialCategory?: string;
}

export const HelpSystem: React.FC<HelpSystemProps> = ({
  isOpen,
  onClose,
  initialSearch = '',
  initialCategory = ''
}) => {
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedArticle, setSelectedArticle] = useState<HelpArticle | null>(null);
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>([]);

  // Load recently viewed articles from localStorage
  useEffect(() => {
    const recent = localStorage.getItem('helpRecentlyViewed');
    if (recent) {
      setRecentlyViewed(JSON.parse(recent));
    }
  }, []);

  // Save recently viewed articles
  const addToRecentlyViewed = (articleId: string) => {
    const updated = [articleId, ...recentlyViewed.filter(id => id !== articleId)].slice(0, 5);
    setRecentlyViewed(updated);
    localStorage.setItem('helpRecentlyViewed', JSON.stringify(updated));
  };

  // Filter articles based on search and category
  const filteredArticles = useMemo(() => {
    let filtered = helpArticles;

    if (selectedCategory) {
      filtered = filtered.filter(article => article.category === selectedCategory);
    }

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(article =>
        article.title.toLowerCase().includes(term) ||
        article.content.toLowerCase().includes(term) ||
        article.tags.some(tag => tag.toLowerCase().includes(term))
      );
    }

    return filtered;
  }, [searchTerm, selectedCategory]);

  const handleArticleSelect = (article: HelpArticle) => {
    setSelectedArticle(article);
    addToRecentlyViewed(article.id);
  };

  const handleBackToList = () => {
    setSelectedArticle(null);
  };

  if (!isOpen) return null;

  return (
    <div className="help-system-overlay">
      <div className="help-system">
        <div className="help-header">
          <h2>Help & Documentation</h2>
          <button className="help-close" onClick={onClose}>×</button>
        </div>

        {selectedArticle ? (
          <div className="help-article-view">
            <div className="help-article-header">
              <button className="help-back" onClick={handleBackToList}>
                ← Back to Help
              </button>
              <div className="help-article-meta">
                <span className={`difficulty ${selectedArticle.difficulty}`}>
                  {selectedArticle.difficulty}
                </span>
                <span className="last-updated">
                  Updated: {selectedArticle.lastUpdated}
                </span>
              </div>
            </div>
            
            <div className="help-article-content">
              <h1>{selectedArticle.title}</h1>
              <div 
                className="help-content"
                dangerouslySetInnerHTML={{ __html: selectedArticle.content }}
              />
            </div>
          </div>
        ) : (
          <div className="help-main">
            <div className="help-search">
              <input
                type="text"
                placeholder="Search help articles..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="help-search-input"
              />
            </div>

            <div className="help-content-area">
              <div className="help-sidebar">
                <div className="help-categories">
                  <h3>Categories</h3>
                  <button
                    className={`help-category ${!selectedCategory ? 'active' : ''}`}
                    onClick={() => setSelectedCategory('')}
                  >
                    All Articles
                  </button>
                  {helpCategories.map(category => (
                    <button
                      key={category.id}
                      className={`help-category ${selectedCategory === category.id ? 'active' : ''}`}
                      onClick={() => setSelectedCategory(category.id)}
                    >
                      <span className="category-icon">{category.icon}</span>
                      {category.name}
                    </button>
                  ))}
                </div>

                {recentlyViewed.length > 0 && (
                  <div className="help-recent">
                    <h3>Recently Viewed</h3>
                    {recentlyViewed.map(articleId => {
                      const article = helpArticles.find(a => a.id === articleId);
                      return article ? (
                        <button
                          key={article.id}
                          className="help-recent-item"
                          onClick={() => handleArticleSelect(article)}
                        >
                          {article.title}
                        </button>
                      ) : null;
                    })}
                  </div>
                )}
              </div>

              <div className="help-articles">
                {filteredArticles.length === 0 ? (
                  <div className="help-no-results">
                    <p>No articles found matching your search.</p>
                    <button onClick={() => { setSearchTerm(''); setSelectedCategory(''); }}>
                      Clear filters
                    </button>
                  </div>
                ) : (
                  <div className="help-articles-grid">
                    {filteredArticles.map(article => (
                      <div
                        key={article.id}
                        className="help-article-card"
                        onClick={() => handleArticleSelect(article)}
                      >
                        <div className="help-article-header">
                          <h4>{article.title}</h4>
                          <span className={`difficulty ${article.difficulty}`}>
                            {article.difficulty}
                          </span>
                        </div>
                        <p className="help-article-preview">
                          {article.content.replace(/<[^>]*>/g, '').substring(0, 150)}...
                        </p>
                        <div className="help-article-tags">
                          {article.tags.slice(0, 3).map(tag => (
                            <span key={tag} className="help-tag">{tag}</span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// Help categories
const helpCategories: HelpCategory[] = [
  {
    id: 'getting-started',
    name: 'Getting Started',
    description: 'Basic concepts and first steps',
    icon: '🚀'
  },
  {
    id: 'controls',
    name: 'Controls',
    description: 'Vehicle control methods',
    icon: '🎮'
  },
  {
    id: 'ai-navigation',
    name: 'AI & Navigation',
    description: 'Autonomous driving features',
    icon: '🤖'
  },
  {
    id: 'customization',
    name: 'Customization',
    description: 'Vehicle and environment customization',
    icon: '🎨'
  },
  {
    id: 'sensors',
    name: 'Sensors',
    description: 'Virtual sensor systems',
    icon: '📡'
  },
  {
    id: 'challenges',
    name: 'Challenges',
    description: 'Challenge modes and scenarios',
    icon: '🏆'
  },
  {
    id: 'troubleshooting',
    name: 'Troubleshooting',
    description: 'Common issues and solutions',
    icon: '🔧'
  }
];

// Help articles
const helpArticles: HelpArticle[] = [
  {
    id: 'basic-controls',
    title: 'Basic Vehicle Controls',
    category: 'controls',
    difficulty: 'beginner',
    tags: ['controls', 'keyboard', 'movement'],
    lastUpdated: '2024-01-15',
    content: `
      <h2>Keyboard Controls</h2>
      <p>Use these keys to control your robotic car:</p>
      <ul>
        <li><strong>W or ↑</strong> - Accelerate forward</li>
        <li><strong>S or ↓</strong> - Brake or reverse</li>
        <li><strong>A or ←</strong> - Steer left</li>
        <li><strong>D or →</strong> - Steer right</li>
        <li><strong>Space</strong> - Emergency brake</li>
      </ul>
      
      <h2>Gamepad Support</h2>
      <p>Connect a gamepad for analog control:</p>
      <ul>
        <li><strong>Left stick</strong> - Steering</li>
        <li><strong>Right trigger</strong> - Accelerate</li>
        <li><strong>Left trigger</strong> - Brake</li>
      </ul>
    `
  },
  {
    id: 'autonomous-mode',
    title: 'Autonomous Driving Mode',
    category: 'ai-navigation',
    difficulty: 'intermediate',
    tags: ['ai', 'autonomous', 'navigation'],
    lastUpdated: '2024-01-14',
    content: `
      <h2>Enabling Autonomous Mode</h2>
      <p>Switch to autonomous mode to let the AI control your vehicle:</p>
      <ol>
        <li>Open the control panel</li>
        <li>Select "Autonomous Mode"</li>
        <li>Choose your navigation strategy</li>
        <li>Set waypoints or destinations</li>
      </ol>
      
      <h2>AI Behaviors</h2>
      <p>The AI system includes:</p>
      <ul>
        <li>Obstacle avoidance</li>
        <li>Path planning</li>
        <li>Traffic rule following</li>
        <li>Lane detection</li>
      </ul>
    `
  },
  {
    id: 'sensor-configuration',
    title: 'Configuring Virtual Sensors',
    category: 'sensors',
    difficulty: 'intermediate',
    tags: ['sensors', 'lidar', 'camera', 'configuration'],
    lastUpdated: '2024-01-13',
    content: `
      <h2>Available Sensors</h2>
      <p>Your robotic car can be equipped with various sensors:</p>
      
      <h3>LIDAR Sensor</h3>
      <ul>
        <li>360-degree environmental scanning</li>
        <li>Adjustable range and resolution</li>
        <li>Point cloud visualization</li>
      </ul>
      
      <h3>Camera Sensor</h3>
      <ul>
        <li>Computer vision capabilities</li>
        <li>Object and lane detection</li>
        <li>Configurable field of view</li>
      </ul>
      
      <h3>Ultrasonic Sensors</h3>
      <ul>
        <li>Short-range obstacle detection</li>
        <li>Multiple sensor placement</li>
        <li>Parking assistance</li>
      </ul>
    `
  },
  {
    id: 'performance-optimization',
    title: 'Performance Optimization',
    category: 'troubleshooting',
    difficulty: 'advanced',
    tags: ['performance', 'optimization', 'fps'],
    lastUpdated: '2024-01-12',
    content: `
      <h2>Improving Performance</h2>
      <p>If you're experiencing low frame rates or lag:</p>
      
      <h3>Graphics Settings</h3>
      <ul>
        <li>Reduce rendering quality</li>
        <li>Disable post-processing effects</li>
        <li>Lower shadow quality</li>
        <li>Reduce particle effects</li>
      </ul>
      
      <h3>Simulation Settings</h3>
      <ul>
        <li>Reduce number of vehicles</li>
        <li>Simplify physics calculations</li>
        <li>Lower sensor update rates</li>
      </ul>
      
      <h3>Browser Optimization</h3>
      <ul>
        <li>Close other tabs</li>
        <li>Enable hardware acceleration</li>
        <li>Update your browser</li>
        <li>Check WebGL support</li>
      </ul>
    `
  },
  {
    id: 'creating-challenges',
    title: 'Creating Custom Challenges',
    category: 'challenges',
    difficulty: 'intermediate',
    tags: ['challenges', 'scenarios', 'custom'],
    lastUpdated: '2024-01-11',
    content: `
      <h2>Challenge Builder</h2>
      <p>Create your own challenges and scenarios:</p>
      
      <h3>Setting Objectives</h3>
      <ul>
        <li>Define start and end points</li>
        <li>Set time limits</li>
        <li>Add obstacles and hazards</li>
        <li>Configure scoring criteria</li>
      </ul>
      
      <h3>Environment Setup</h3>
      <ul>
        <li>Choose terrain type</li>
        <li>Place objects and barriers</li>
        <li>Set weather conditions</li>
        <li>Configure lighting</li>
      </ul>
      
      <h3>Sharing Challenges</h3>
      <ul>
        <li>Export challenge files</li>
        <li>Share with community</li>
        <li>Import others' challenges</li>
      </ul>
    `
  }
];

export default HelpSystem;