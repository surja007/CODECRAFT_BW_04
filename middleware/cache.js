const redisClient = require('../config/redis');

/**
 * Cache middleware for Redis operations
 */
class CacheMiddleware {
  /**
   * Generate cache key with prefix
   * @param {string} key - Base key
   * @param {string} prefix - Key prefix (default: 'api')
   */
  static generateKey(key, prefix = 'api') {
    return `${prefix}:${key}`;
  }

  /**
   * Cache GET requests middleware
   * @param {number} ttl - Time to live in seconds (default: 300)
   * @param {string} keyGenerator - Function to generate cache key
   */
  static cache(ttl = 300, keyGenerator = null) {
    return async (req, res, next) => {
      // Skip caching if Redis is not available
      if (!redisClient.isReady()) {
        console.warn('Redis not available, skipping cache');
        return next();
      }

      try {
        // Generate cache key
        const cacheKey = keyGenerator 
          ? keyGenerator(req) 
          : this.generateKey(`${req.method}:${req.originalUrl}`);

        // Start performance measurement
        const startTime = Date.now();

        // Try to get cached data
        const cachedData = await redisClient.getClient().get(cacheKey);
        
        if (cachedData) {
          const endTime = Date.now();
          const responseTime = endTime - startTime;
          
          console.log(`Cache HIT for key: ${cacheKey} (${responseTime}ms)`);
          
          // Add cache headers
          res.set({
            'X-Cache': 'HIT',
            'X-Cache-Key': cacheKey,
            'X-Response-Time': `${responseTime}ms`
          });

          return res.json(JSON.parse(cachedData));
        }

        // Cache miss - continue to route handler
        console.log(`Cache MISS for key: ${cacheKey}`);
        
        // Store original res.json method
        const originalJson = res.json;
        
        // Override res.json to cache the response
        res.json = function(data) {
          // Cache the response data
          redisClient.getClient().setEx(cacheKey, ttl, JSON.stringify(data))
            .catch(err => console.error('Cache set error:', err));
          
          const endTime = Date.now();
          const responseTime = endTime - startTime;
          
          // Add cache headers
          res.set({
            'X-Cache': 'MISS',
            'X-Cache-Key': cacheKey,
            'X-Response-Time': `${responseTime}ms`
          });

          console.log(`Cached response for key: ${cacheKey} with TTL: ${ttl}s (${responseTime}ms)`);
          
          // Call original json method
          return originalJson.call(this, data);
        };

        next();
      } catch (error) {
        console.error('Cache middleware error:', error);
        next(); // Continue without caching on error
      }
    };
  }

  /**
   * Invalidate cache by pattern
   * @param {string} pattern - Redis key pattern to invalidate
   */
  static async invalidatePattern(pattern) {
    if (!redisClient.isReady()) {
      console.warn('Redis not available, skipping cache invalidation');
      return;
    }

    try {
      const keys = await redisClient.getClient().keys(pattern);
      if (keys.length > 0) {
        await redisClient.getClient().del(keys);
        console.log(`Invalidated ${keys.length} cache entries matching pattern: ${pattern}`);
      }
    } catch (error) {
      console.error('Cache invalidation error:', error);
    }
  }

  /**
   * Invalidate specific cache key
   * @param {string} key - Cache key to invalidate
   */
  static async invalidateKey(key) {
    if (!redisClient.isReady()) {
      console.warn('Redis not available, skipping cache invalidation');
      return;
    }

    try {
      const result = await redisClient.getClient().del(key);
      if (result > 0) {
        console.log(`Invalidated cache key: ${key}`);
      }
    } catch (error) {
      console.error('Cache key invalidation error:', error);
    }
  }

  /**
   * Performance measurement middleware
   */
  static performanceLogger() {
    return (req, res, next) => {
      const startTime = Date.now();
      
      res.on('finish', () => {
        const endTime = Date.now();
        const responseTime = endTime - startTime;
        
        console.log(`${req.method} ${req.originalUrl} - ${res.statusCode} - ${responseTime}ms`);
      });
      
      next();
    };
  }
}

module.exports = CacheMiddleware;