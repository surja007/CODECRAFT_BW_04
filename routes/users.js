const express = require('express');
const User = require('../models/User');
const CacheMiddleware = require('../middleware/cache');

const router = express.Router();

/**
 * Custom cache key generator for user queries
 */
const userCacheKeyGenerator = (req) => {
  const queryString = new URLSearchParams(req.query).toString();
  return CacheMiddleware.generateKey(`users:${queryString}`, 'api');
};

/**
 * GET /api/users - Fetch all users with caching
 * Supports filtering by role, search, and pagination
 * Cache TTL: 5 minutes (300 seconds)
 */
router.get('/', 
  CacheMiddleware.cache(300, userCacheKeyGenerator),
  async (req, res) => {
    try {
      const startTime = Date.now();
      
      // Extract query parameters
      const options = {
        role: req.query.role,
        search: req.query.search,
        page: req.query.page,
        limit: req.query.limit
      };
      
      const result = await User.findAll(options);
      const endTime = Date.now();
      
      // Add performance metrics to response
      res.json({
        success: true,
        data: result,
        meta: {
          queryTime: `${endTime - startTime}ms`,
          cached: false, // Will be overridden by cache middleware if cached
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error('Error fetching users:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: error.message
      });
    }
  }
);

/**
 * GET /api/users/stats - Get user statistics with caching
 * Cache TTL: 10 minutes (600 seconds)
 */
router.get('/stats',
  CacheMiddleware.cache(600, () => CacheMiddleware.generateKey('users:stats')),
  async (req, res) => {
    try {
      const startTime = Date.now();
      const stats = await User.getStats();
      const endTime = Date.now();
      
      res.json({
        success: true,
        data: stats,
        meta: {
          queryTime: `${endTime - startTime}ms`,
          cached: false,
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error('Error fetching user stats:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: error.message
      });
    }
  }
);

/**
 * GET /api/users/:id - Fetch user by ID with caching
 * Cache TTL: 15 minutes (900 seconds)
 */
router.get('/:id',
  CacheMiddleware.cache(900, (req) => CacheMiddleware.generateKey(`user:${req.params.id}`)),
  async (req, res) => {
    try {
      const startTime = Date.now();
      const user = await User.findById(req.params.id);
      const endTime = Date.now();
      
      if (!user) {
        return res.status(404).json({
          success: false,
          error: 'User not found',
          message: `User with ID ${req.params.id} does not exist`
        });
      }
      
      res.json({
        success: true,
        data: user,
        meta: {
          queryTime: `${endTime - startTime}ms`,
          cached: false,
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      console.error('Error fetching user:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error',
        message: error.message
      });
    }
  }
);

/**
 * POST /api/users - Create new user
 * Invalidates user list cache after creation
 */
router.post('/', async (req, res) => {
  try {
    const { name, email, role } = req.body;
    
    // Basic validation
    if (!name || !email) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        message: 'Name and email are required'
      });
    }
    
    const startTime = Date.now();
    const newUser = await User.create({ name, email, role });
    const endTime = Date.now();
    
    // Invalidate related caches
    await Promise.all([
      CacheMiddleware.invalidatePattern('api:users:*'), // All user list queries
      CacheMiddleware.invalidateKey(CacheMiddleware.generateKey('users:stats')) // User stats
    ]);
    
    res.status(201).json({
      success: true,
      data: newUser,
      meta: {
        queryTime: `${endTime - startTime}ms`,
        cacheInvalidated: true,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * PUT /api/users/:id - Update user
 * Invalidates specific user cache and related caches
 */
router.put('/:id', async (req, res) => {
  try {
    const { name, email, role } = req.body;
    
    const startTime = Date.now();
    const updatedUser = await User.update(req.params.id, { name, email, role });
    const endTime = Date.now();
    
    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        error: 'User not found',
        message: `User with ID ${req.params.id} does not exist`
      });
    }
    
    // Invalidate related caches
    await Promise.all([
      CacheMiddleware.invalidateKey(CacheMiddleware.generateKey(`user:${req.params.id}`)), // Specific user
      CacheMiddleware.invalidatePattern('api:users:*'), // All user list queries
      CacheMiddleware.invalidateKey(CacheMiddleware.generateKey('users:stats')) // User stats
    ]);
    
    res.json({
      success: true,
      data: updatedUser,
      meta: {
        queryTime: `${endTime - startTime}ms`,
        cacheInvalidated: true,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * DELETE /api/users/:id - Delete user
 * Invalidates specific user cache and related caches
 */
router.delete('/:id', async (req, res) => {
  try {
    const startTime = Date.now();
    const deleted = await User.delete(req.params.id);
    const endTime = Date.now();
    
    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'User not found',
        message: `User with ID ${req.params.id} does not exist`
      });
    }
    
    // Invalidate related caches
    await Promise.all([
      CacheMiddleware.invalidateKey(CacheMiddleware.generateKey(`user:${req.params.id}`)), // Specific user
      CacheMiddleware.invalidatePattern('api:users:*'), // All user list queries
      CacheMiddleware.invalidateKey(CacheMiddleware.generateKey('users:stats')) // User stats
    ]);
    
    res.json({
      success: true,
      message: 'User deleted successfully',
      meta: {
        queryTime: `${endTime - startTime}ms`,
        cacheInvalidated: true,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
  }
});

module.exports = router;