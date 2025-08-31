# Deployment Guide

This guide covers the deployment process for the Robotic Car Simulation Application.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Environment Setup](#environment-setup)
- [Build Process](#build-process)
- [Deployment Environments](#deployment-environments)
- [CDN Configuration](#cdn-configuration)
- [Monitoring and Analytics](#monitoring-and-analytics)
- [Troubleshooting](#troubleshooting)

## Prerequisites

### System Requirements

- Node.js 18.x or higher
- npm 9.x or higher
- Git
- Modern web browser with WebGL 2.0 support

### Development Tools

- TypeScript 5.x
- Vite 4.x
- ESLint
- Jest for testing

## Environment Setup

### Environment Variables

Create environment files for different deployment stages:

#### `.env.development`
```bash
VITE_CDN_URL=http://localhost:3000/assets
VITE_ANALYTICS_ENDPOINT=http://localhost:3001/api/analytics
VITE_ANALYTICS_API_KEY=dev-key
NODE_ENV=development
```

#### `.env.staging`
```bash
VITE_CDN_URL=https://cdn-staging.example.com
VITE_ANALYTICS_ENDPOINT=https://api-staging.example.com/analytics
VITE_ANALYTICS_API_KEY=staging-key
NODE_ENV=staging
```

#### `.env.production`
```bash
VITE_CDN_URL=https://cdn.example.com
VITE_ANALYTICS_ENDPOINT=https://api.example.com/analytics
VITE_ANALYTICS_API_KEY=production-key
NODE_ENV=production
```

### GitHub Secrets

Configure the following secrets in your GitHub repository:

- `CDN_URL`: CDN base URL for asset delivery
- `ANALYTICS_ENDPOINT`: Analytics service endpoint
- `ANALYTICS_API_KEY`: API key for analytics service
- `STAGING_DEPLOY_KEY`: SSH key for staging deployment
- `STAGING_SERVER`: Staging server address
- `PRODUCTION_DEPLOY_KEY`: SSH key for production deployment
- `PRODUCTION_SERVER`: Production server address
- `SLACK_WEBHOOK_URL`: Slack webhook for deployment notifications
- `LHCI_GITHUB_APP_TOKEN`: Lighthouse CI GitHub app token

## Build Process

### Development Build

```bash
npm run dev
```

This starts the development server with hot reloading.

### Production Build

```bash
npm run build:prod
```

This creates an optimized production build with:
- Asset compression (Gzip and Brotli)
- Code minification and tree shaking
- Bundle analysis
- Source map generation (disabled in production)

### Build Analysis

```bash
npm run build:analyze
```

This generates a bundle analysis report at `dist/stats.html`.

## Deployment Environments

### Staging Environment

Staging deployment is triggered automatically on pushes to the `main` branch after all tests pass.

**Features:**
- Automatic deployment from CI/CD pipeline
- Performance testing with Lighthouse CI
- Security scanning
- Full feature testing environment

**Access:** https://staging.example.com

### Production Environment

Production deployment requires manual approval after successful staging deployment.

**Features:**
- Blue-green deployment strategy
- Automatic rollback on failure
- Performance monitoring
- Error tracking and alerting

**Access:** https://app.example.com

## CDN Configuration

### Asset Optimization

The application uses a CDN for optimized asset delivery:

1. **Static Assets**: Images, fonts, and media files
2. **Compressed Assets**: Gzip and Brotli compression
3. **Cache Headers**: Long-term caching with versioning
4. **Geographic Distribution**: Multiple edge locations

### CDN Setup

1. Configure CDN provider (CloudFront, CloudFlare, etc.)
2. Set up origin server pointing to your hosting provider
3. Configure cache behaviors:
   - Static assets: Cache for 1 year
   - HTML files: Cache for 1 hour
   - API responses: No cache
4. Enable compression at CDN level
5. Set up SSL/TLS certificates

### Asset Manifest

The CDN manager uses a manifest file (`manifest.json`) to track asset versions:

```json
{
  "models/car.glb": {
    "url": "models/car-abc123.glb",
    "hash": "abc123",
    "size": 1024000,
    "type": "model"
  },
  "textures/road.jpg": {
    "url": "textures/road-def456.jpg",
    "hash": "def456",
    "size": 512000,
    "type": "texture"
  }
}
```

## Monitoring and Analytics

### Performance Monitoring

The application includes built-in performance monitoring:

- **FPS Tracking**: Real-time frame rate monitoring
- **Memory Usage**: JavaScript heap size tracking
- **Load Times**: Asset loading and initialization times
- **Error Tracking**: Automatic error reporting

### Analytics Integration

Configure analytics service:

1. Set up analytics endpoint
2. Configure API key
3. Set up data retention policies
4. Configure alerting thresholds

### Health Checks

Implement health check endpoints:

- `/health`: Basic application health
- `/health/detailed`: Detailed system status
- `/metrics`: Performance metrics endpoint

## Troubleshooting

### Common Issues

#### Build Failures

**Issue**: TypeScript compilation errors
**Solution**: 
```bash
npx tsc --noEmit
npm run lint:fix
```

**Issue**: Out of memory during build
**Solution**: Increase Node.js memory limit
```bash
NODE_OPTIONS="--max-old-space-size=4096" npm run build
```

#### Deployment Issues

**Issue**: Assets not loading from CDN
**Solution**: 
1. Check CDN configuration
2. Verify asset manifest
3. Check CORS headers

**Issue**: Performance degradation
**Solution**:
1. Check bundle size analysis
2. Review optimization settings
3. Monitor memory usage

#### Runtime Issues

**Issue**: WebGL context lost
**Solution**: The application includes automatic context recovery

**Issue**: Poor performance on mobile
**Solution**: The adaptive quality system automatically adjusts settings

### Debugging

#### Development Debugging

```bash
# Enable verbose logging
DEBUG=* npm run dev

# Run with source maps
npm run build && npm run preview
```

#### Production Debugging

1. Check browser console for errors
2. Review analytics dashboard
3. Check performance metrics
4. Review error reports

### Performance Optimization

#### Bundle Size Optimization

1. Use dynamic imports for large modules
2. Implement code splitting
3. Remove unused dependencies
4. Use tree shaking

#### Runtime Optimization

1. Enable adaptive quality system
2. Use object pooling for frequently created objects
3. Implement efficient collision detection
4. Use Web Workers for heavy computations

### Rollback Procedures

#### Automatic Rollback

The deployment pipeline includes automatic rollback triggers:
- Health check failures
- Error rate thresholds
- Performance degradation

#### Manual Rollback

```bash
# Rollback to previous version
git revert HEAD
git push origin main

# Or deploy specific version
git checkout <previous-commit>
npm run deploy:production
```

## Maintenance

### Regular Tasks

#### Weekly
- Review performance metrics
- Check error reports
- Update dependencies (patch versions)

#### Monthly
- Security audit: `npm audit`
- Bundle analysis review
- Performance testing
- Dependency updates (minor versions)

#### Quarterly
- Major dependency updates
- Security penetration testing
- Performance benchmarking
- Disaster recovery testing

### Monitoring Alerts

Set up alerts for:
- Error rate > 1%
- Average FPS < 30
- Memory usage > 80%
- Load time > 5 seconds
- CDN availability < 99%

### Backup and Recovery

#### Data Backup
- User configurations stored in localStorage
- Analytics data backed up daily
- Asset files replicated across regions

#### Recovery Procedures
1. Identify issue scope
2. Implement temporary fix if possible
3. Deploy rollback if necessary
4. Investigate root cause
5. Implement permanent fix
6. Update monitoring to prevent recurrence

## Support

For deployment issues:
- Check this documentation first
- Review GitHub Actions logs
- Contact the development team
- Create issue in GitHub repository

For production incidents:
- Follow incident response procedures
- Notify stakeholders
- Implement immediate fixes
- Conduct post-incident review