import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'

// Initialize production systems
const initializeApp = async () => {
  try {
    // Only initialize production systems in production mode
    const isProduction = import.meta.env.PROD;
    
    if (isProduction) {
      const { productionManager } = await import('./config/production');
      await productionManager.initialize();
      
      // Setup cleanup on page unload
      window.addEventListener('beforeunload', () => {
        productionManager.cleanup();
      });

      // Setup periodic health checks in production
      setInterval(async () => {
        const health = await productionManager.healthCheck();
        if (health.status !== 'healthy') {
          console.warn('Application health check:', health);
        }
      }, 60000); // Check every minute
    }

    // Render the application
    ReactDOM.createRoot(document.getElementById('root')!).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    );

  } catch (error) {
    console.error('Failed to initialize application:', error);
    
    // Fallback: render app without production features
    ReactDOM.createRoot(document.getElementById('root')!).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    );
  }
};

// Start the application
initializeApp();