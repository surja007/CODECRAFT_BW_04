const express = require('express');
const CacheMiddleware = require('../middleware/cache');
const redisClient = require('../config/redis');

const router = express.Router();

/**
 * GET /api/cache/stats - Get cache statistics and Redis info
 */
router.get('/stats', async (req, res) => {
  try {
    if (!redisClient.isReady()) {
      return res.status(503).json({
        success: false,
        error: 'Redis not available',
        message: 'Cache service is currently unavailable'
      });
    }

    const client = redisClient.getClient();
    
    // Get Redis info
    const info = await client.info();
    const dbSize = await client.dbSize();
    
    // Get cache keys by pattern
    const apiKeys = await client.keys('api:*');
    
    // Parse Redis info for useful stats
    const infoLines = info.split('\r\n');
    const stats = {};
    
    infoLines.forEach(line => {
      if (line.includes(':')) {
        const [key, value] = line.split(':');
        if (['used_memory_human', 'connected_clients', 'total_commands_processed', 'keyspace_hits', 'keyspace_misses'].includes(key)) {
          stats[key] = value;
        }
      }
    });
    
    // Calculate hit rate
    const hits = parseInt(stats.keyspace_hits) || 0;
    const misses = parseInt(stats.keyspace_misses) || 0;
    const hitRate = hits + misses > 0 ? ((hits / (hits + misses)) * 100).toFixed(2) : 0;
    
    res.json({
      success: true,
      data: {
        redis: {
          connected: redisClient.isReady(),
          memory_used: stats.used_memory_human,
          connected_clients: stats.connected_clients,
          total_commands: stats.total_commands_processed,
          hit_rate: `${hitRate}%`,
          hits: hits,
          misses: misses
        },
        cache: {
          total_keys: dbSize,
          api_keys: apiKeys.length,
          api_key_samples: apiKeys.slice(0, 10) // Show first 10 keys as samples
        }
      },
      meta: {
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error fetching cache stats:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * DELETE /api/cache/clear - Clear all cache or specific patterns
 */
router.delete('/clear', async (req, res) => {
  try {
    if (!redisClient.isReady()) {
      return res.status(503).json({
        success: false,
        error: 'Redis not available',
        message: 'Cache service is currently unavailable'
      });
    }

    const { pattern } = req.query;
    const client = redisClient.getClient();
    
    let clearedCount = 0;
    
    if (pattern) {
      // Clear specific pattern
      const keys = await client.keys(pattern);
      if (keys.length > 0) {
        clearedCount = await client.del(keys);
      }
    } else {
      // Clear all API cache keys
      const apiKeys = await client.keys('api:*');
      if (apiKeys.length > 0) {
        clearedCount = await client.del(apiKeys);
      }
    }
    
    res.json({
      success: true,
      message: `Cache cleared successfully`,
      data: {
        cleared_keys: clearedCount,
        pattern: pattern || 'api:*'
      },
      meta: {
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error clearing cache:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * GET /api/cache/keys - List cache keys with optional pattern
 */
router.get('/keys', async (req, res) => {
  try {
    if (!redisClient.isReady()) {
      return res.status(503).json({
        success: false,
        error: 'Redis not available',
        message: 'Cache service is currently unavailable'
      });
    }

    const { pattern = 'api:*', limit = 50 } = req.query;
    const client = redisClient.getClient();
    
    const keys = await client.keys(pattern);
    const limitedKeys = keys.slice(0, parseInt(limit));
    
    // Get TTL for each key
    const keysWithTTL = await Promise.all(
      limitedKeys.map(async (key) => {
        const ttl = await client.ttl(key);
        return {
          key,
          ttl: ttl === -1 ? 'no expiry' : `${ttl}s`,
          expires_at: ttl > 0 ? new Date(Date.now() + ttl * 1000).toISOString() : null
        };
      })
    );
    
    res.json({
      success: true,
      data: {
        keys: keysWithTTL,
        total_found: keys.length,
        showing: limitedKeys.length,
        pattern
      },
      meta: {
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error fetching cache keys:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * GET /api/cache/key/:key - Get specific cache entry
 */
router.get('/key/:key', async (req, res) => {
  try {
    if (!redisClient.isReady()) {
      return res.status(503).json({
        success: false,
        error: 'Redis not available',
        message: 'Cache service is currently unavailable'
      });
    }

    const { key } = req.params;
    const client = redisClient.getClient();
    
    const value = await client.get(key);
    const ttl = await client.ttl(key);
    
    if (value === null) {
      return res.status(404).json({
        success: false,
        error: 'Key not found',
        message: `Cache key '${key}' does not exist`
      });
    }
    
    let parsedValue;
    try {
      parsedValue = JSON.parse(value);
    } catch {
      parsedValue = value; // Return as string if not JSON
    }
    
    res.json({
      success: true,
      data: {
        key,
        value: parsedValue,
        ttl: ttl === -1 ? 'no expiry' : `${ttl}s`,
        expires_at: ttl > 0 ? new Date(Date.now() + ttl * 1000).toISOString() : null,
        size_bytes: Buffer.byteLength(value, 'utf8')
      },
      meta: {
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error fetching cache key:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * DELETE /api/cache/key/:key - Delete specific cache entry
 */
router.delete('/key/:key', async (req, res) => {
  try {
    if (!redisClient.isReady()) {
      return res.status(503).json({
        success: false,
        error: 'Redis not available',
        message: 'Cache service is currently unavailable'
      });
    }

    const { key } = req.params;
    const result = await CacheMiddleware.invalidateKey(key);
    
    res.json({
      success: true,
      message: `Cache key '${key}' deleted successfully`,
      meta: {
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('Error deleting cache key:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: error.message
    });
  }
});

module.exports = router;