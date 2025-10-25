# Express Redis Cache API

A high-performance Node.js + Express + Redis API that implements intelligent caching for frequently accessed endpoints with automatic cache invalidation, configurable expiry, and comprehensive performance measurement.

## 🚀 Features

- **Redis Caching**: Intelligent caching with configurable TTL for different endpoint types
- **Cache Invalidation**: Automatic cache invalidation on data updates (create/update/delete)
- **Performance Monitoring**: Built-in performance measurement and logging
- **Cache Management**: Complete cache administration with stats, key inspection, and manual invalidation
- **Health Checks**: Comprehensive health monitoring for all services
- **Error Handling**: Robust error handling with graceful degradation
- **Security**: Helmet.js security headers and input validation
- **Compression**: Gzip compression for improved performance

## 📋 Prerequisites

- Node.js (v14 or higher)
- Redis server (v6 or higher)
- npm or yarn

## 🛠️ Installation

1. **Clone and setup**:
```bash
git clone <repository-url>
cd express-redis-cache-api
npm install
```

2. **Configure environment**:
```bash
cp .env.example .env
# Edit .env with your Redis configuration
```

3. **Start Redis** (if not already running):
```bash
# Using Docker
docker run -d -p 6379:6379 redis:alpine

# Or install locally (Ubuntu/Debian)
sudo apt-get install redis-server
redis-server
```

4. **Start the application**:
```bash
# Development mode with auto-reload
npm run dev

# Production mode
npm start
```

## 🏗️ Architecture

### Cache Strategy

| Endpoint | TTL | Cache Key Pattern | Invalidation Trigger |
|----------|-----|-------------------|---------------------|
| `GET /api/users` | 5 minutes | `api:users:{query}` | User create/update/delete |
| `GET /api/users/:id` | 15 minutes | `api:user:{id}` | User update/delete |
| `GET /api/users/stats` | 10 minutes | `api:users:stats` | User create/update/delete |

### Performance Optimizations

- **Query-based caching**: Different cache keys for filtered/paginated requests
- **Selective invalidation**: Only invalidates relevant cache entries
- **Connection pooling**: Efficient Redis connection management
- **Compression**: Gzip compression for all responses
- **Memory monitoring**: Built-in memory usage tracking

## 📚 API Endpoints

### Users API

#### Get All Users
```http
GET /api/users?role=admin&search=john&page=1&limit=10
```

**Response**:
```json
{
  "success": true,
  "data": {
    "users": [...],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 25,
      "pages": 3
    }
  },
  "meta": {
    "queryTime": "45ms",
    "cached": false,
    "timestamp": "2023-10-25T10:30:00.000Z"
  }
}
```

**Cache Headers**:
- `X-Cache`: HIT/MISS
- `X-Cache-Key`: Cache key used
- `X-Response-Time`: Response time in milliseconds

#### Get User by ID
```http
GET /api/users/1
```

#### Create User
```http
POST /api/users
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com",
  "role": "user"
}
```

#### Update User
```http
PUT /api/users/1
Content-Type: application/json

{
  "name": "John Smith",
  "role": "admin"
}
```

#### Delete User
```http
DELETE /api/users/1
```

#### Get User Statistics
```http
GET /api/users/stats
```

### Cache Management API

#### Cache Statistics
```http
GET /api/cache/stats
```

**Response**:
```json
{
  "success": true,
  "data": {
    "redis": {
      "connected": true,
      "memory_used": "2.5M",
      "connected_clients": "1",
      "hit_rate": "85.2%",
      "hits": 142,
      "misses": 25
    },
    "cache": {
      "total_keys": 15,
      "api_keys": 8,
      "api_key_samples": ["api:users:", "api:user:1", ...]
    }
  }
}
```

#### List Cache Keys
```http
GET /api/cache/keys?pattern=api:users:*&limit=20
```

#### Get Cache Entry
```http
GET /api/cache/key/api:users:
```

#### Clear Cache
```http
DELETE /api/cache/clear?pattern=api:users:*
```

#### Delete Cache Key
```http
DELETE /api/cache/key/api:users:stats
```

### Health Check
```http
GET /health
```

## 🔧 Configuration

### Environment Variables

```env
PORT=3000                 # Server port
REDIS_HOST=localhost      # Redis host
REDIS_PORT=6379          # Redis port
REDIS_PASSWORD=          # Redis password (optional)
CACHE_TTL=300           # Default cache TTL in seconds
NODE_ENV=development    # Environment mode
```

### Cache TTL Configuration

Modify TTL values in the route handlers:

```javascript
// 5 minutes cache
CacheMiddleware.cache(300, userCacheKeyGenerator)

// 15 minutes cache
CacheMiddleware.cache(900, (req) => CacheMiddleware.generateKey(`user:${req.params.id}`))
```

## 📊 Performance Monitoring

### Built-in Metrics

- **Response Time**: Measured for all requests
- **Cache Hit Rate**: Redis hit/miss statistics  
- **Memory Usage**: Node.js heap and Redis memory
- **Query Performance**: Database operation timing

### Logging

All requests are logged with performance metrics:
```
GET /api/users - 200 - 45ms
Cache HIT for key: api:users: (2ms)
Cache MISS for key: api:users:role=admin (156ms)
```

## 🧪 Testing

### Manual Testing

1. **Test caching behavior**:
```bash
# First request (cache miss)
curl -i http://localhost:3000/api/users

# Second request (cache hit)
curl -i http://localhost:3000/api/users

# Check cache headers: X-Cache, X-Response-Time
```

2. **Test cache invalidation**:
```bash
# Create user (invalidates cache)
curl -X POST http://localhost:3000/api/users \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"test@example.com"}'

# Verify cache was cleared
curl -i http://localhost:3000/api/users
```

3. **Monitor cache statistics**:
```bash
curl http://localhost:3000/api/cache/stats
```

### Load Testing

Use tools like Apache Bench or Artillery:

```bash
# Test with ab
ab -n 1000 -c 10 http://localhost:3000/api/users

# Test with Artillery
npm install -g artillery
artillery quick --count 10 --num 100 http://localhost:3000/api/users
```

## 🚨 Error Handling

The API includes comprehensive error handling:

- **Redis Connection Failures**: Graceful degradation without caching
- **Cache Operation Errors**: Continues without caching on Redis errors
- **Validation Errors**: Proper HTTP status codes and error messages
- **Not Found**: 404 responses for missing resources
- **Server Errors**: 500 responses with appropriate error details

## 🔒 Security

- **Helmet.js**: Security headers (XSS protection, HSTS, etc.)
- **Input Validation**: Request body validation
- **CORS**: Configurable cross-origin resource sharing
- **Rate Limiting**: Ready for rate limiting middleware integration

## 📈 Scaling Considerations

### Horizontal Scaling
- Redis can be clustered for high availability
- Multiple API instances can share the same Redis cluster
- Load balancer can distribute requests across instances

### Vertical Scaling
- Increase Redis memory for larger cache capacity
- Optimize cache TTL values based on usage patterns
- Monitor and tune cache hit rates

### Cache Optimization
- Implement cache warming for critical data
- Use Redis pipelining for bulk operations
- Consider cache compression for large payloads

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request
