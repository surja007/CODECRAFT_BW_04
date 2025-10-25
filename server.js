const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
require('dotenv').config();

const redisClient = require('./config/redis');
const CacheMiddleware = require('./middleware/cache');
const userRoutes = require('./routes/users');
const cacheRoutes = require('./routes/cache');

const app = express();
const PORT = process.env.PORT || 3000;

/**
 * Middleware setup
 */
app.use(helmet()); // Security headers
app.use(compression()); // Gzip compression
app.use(cors()); // Enable CORS
app.use(express.json({ limit: '10mb' })); // Parse JSON bodies
app.use(express.urlencoded({ extended: true })); // Parse URL-encoded bodies

// Performance logging middleware
app.use(CacheMiddleware.performanceLogger());

/**
 * Health check endpoint
 */
app.get('/health', async (req, res) => {
  const health = {
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
    services: {
      redis: {
        connected: redisClient.isReady(),
        status: redisClient.isReady() ? 'healthy' : 'unavailable'
      }
    },
    memory: {
      used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024 * 100) / 100,
      total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024 * 100) / 100,
      external: Math.round(process.memoryUsage().external / 1024 / 1024 * 100) / 100
    }
  };

  const statusCode = health.services.redis.connected ? 200 : 503;
  res.status(statusCode).json(health);
});

/**
 * API Routes
 */
app.use('/api/users', userRoutes);
app.use('/api/cache', cacheRoutes);

/**
 * API Documentation endpoint
 */
app.get('/api', (req, res) => {
  res.json({
    name: 'Express Redis Cache API',
    version: '1.0.0',
    description: 'Node.js Express API with Redis caching for user management',
    endpoints: {
      health: 'GET /health',
      users: {
        list: 'GET /api/users',
        get: 'GET /api/users/:id',
        stats: 'GET /api/users/stats',
        create: 'POST /api/users',
        update: 'PUT /api/users/:id',
        delete: 'DELETE /api/users/:id'
      },
      cache: {
        stats: 'GET /api/cache/stats',
        keys: 'GET /api/cache/keys',
        get_key: 'GET /api/cache/key/:key',
        clear: 'DELETE /api/cache/clear',
        delete_key: 'DELETE /api/cache/key/:key'
      }
    },
    features: [
      'Redis caching with configurable TTL',
      'Automatic cache invalidation on updates',
      'Performance measurement and logging',
      'Cache statistics and monitoring',
      'Comprehensive error handling',
      'Health checks and service monitoring'
    ],
    cache_strategy: {
      users_list: '5 minutes TTL',
      user_details: '15 minutes TTL',
      user_stats: '10 minutes TTL',
      invalidation: 'Automatic on create/update/delete operations'
    }
  });
});

/**
 * 404 handler
 */
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: 'Not Found',
    message: `Route ${req.method} ${req.originalUrl} not found`,
    available_endpoints: '/api'
  });
});

/**
 * Global error handler
 */
app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  
  res.status(500).json({
    success: false,
    error: 'Internal Server Error',
    message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong',
    timestamp: new Date().toISOString()
  });
});

/**
 * Graceful shutdown handler
 */
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  
  try {
    await redisClient.disconnect();
    console.log('Redis connection closed');
  } catch (error) {
    console.error('Error closing Redis connection:', error);
  }
  
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully');
  
  try {
    await redisClient.disconnect();
    console.log('Redis connection closed');
  } catch (error) {
    console.error('Error closing Redis connection:', error);
  }
  
  process.exit(0);
});

/**
 * Start server
 */
async function startServer() {
  try {
    // Initialize Redis connection
    console.log('Connecting to Redis...');
    await redisClient.connect();
    console.log('Redis connected successfully');
    
    // Start Express server
    app.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`📊 Health check: http://localhost:${PORT}/health`);
      console.log(`📖 API docs: http://localhost:${PORT}/api`);
      console.log(`👥 Users API: http://localhost:${PORT}/api/users`);
      console.log(`🗄️  Cache API: http://localhost:${PORT}/api/cache/stats`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    
    // Start server without Redis if connection fails
    console.log('Starting server without Redis (caching disabled)...');
    app.listen(PORT, () => {
      console.log(`⚠️  Server running on port ${PORT} (Redis unavailable)`);
      console.log(`📊 Health check: http://localhost:${PORT}/health`);
    });
  }
}

// Start the server
startServer();