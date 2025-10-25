/**
 * User model - In-memory data store for demonstration
 * In production, this would connect to a real database
 */
class User {
  constructor() {
    // Simulate database with in-memory storage
    this.users = [
      { id: 1, name: 'John Doe', email: 'john@example.com', role: 'admin', createdAt: new Date('2023-01-15') },
      { id: 2, name: 'Jane Smith', email: 'jane@example.com', role: 'user', createdAt: new Date('2023-02-20') },
      { id: 3, name: 'Bob Johnson', email: 'bob@example.com', role: 'user', createdAt: new Date('2023-03-10') },
      { id: 4, name: 'Alice Brown', email: 'alice@example.com', role: 'moderator', createdAt: new Date('2023-04-05') },
      { id: 5, name: 'Charlie Wilson', email: 'charlie@example.com', role: 'user', createdAt: new Date('2023-05-12') }
    ];
    this.nextId = 6;
  }

  /**
   * Get all users with optional filtering and pagination
   * @param {Object} options - Query options
   */
  async findAll(options = {}) {
    // Simulate database delay
    await this.simulateDelay();
    
    let result = [...this.users];
    
    // Apply filters
    if (options.role) {
      result = result.filter(user => user.role === options.role);
    }
    
    if (options.search) {
      const searchTerm = options.search.toLowerCase();
      result = result.filter(user => 
        user.name.toLowerCase().includes(searchTerm) ||
        user.email.toLowerCase().includes(searchTerm)
      );
    }
    
    // Apply pagination
    const page = parseInt(options.page) || 1;
    const limit = parseInt(options.limit) || 10;
    const offset = (page - 1) * limit;
    
    const total = result.length;
    const paginatedResult = result.slice(offset, offset + limit);
    
    return {
      users: paginatedResult,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Find user by ID
   * @param {number} id - User ID
   */
  async findById(id) {
    await this.simulateDelay();
    return this.users.find(user => user.id === parseInt(id));
  }

  /**
   * Create new user
   * @param {Object} userData - User data
   */
  async create(userData) {
    await this.simulateDelay();
    
    const newUser = {
      id: this.nextId++,
      name: userData.name,
      email: userData.email,
      role: userData.role || 'user',
      createdAt: new Date()
    };
    
    this.users.push(newUser);
    return newUser;
  }

  /**
   * Update user by ID
   * @param {number} id - User ID
   * @param {Object} updateData - Data to update
   */
  async update(id, updateData) {
    await this.simulateDelay();
    
    const userIndex = this.users.findIndex(user => user.id === parseInt(id));
    if (userIndex === -1) {
      return null;
    }
    
    this.users[userIndex] = {
      ...this.users[userIndex],
      ...updateData,
      updatedAt: new Date()
    };
    
    return this.users[userIndex];
  }

  /**
   * Delete user by ID
   * @param {number} id - User ID
   */
  async delete(id) {
    await this.simulateDelay();
    
    const userIndex = this.users.findIndex(user => user.id === parseInt(id));
    if (userIndex === -1) {
      return false;
    }
    
    this.users.splice(userIndex, 1);
    return true;
  }

  /**
   * Get user statistics
   */
  async getStats() {
    await this.simulateDelay();
    
    const roleStats = this.users.reduce((acc, user) => {
      acc[user.role] = (acc[user.role] || 0) + 1;
      return acc;
    }, {});
    
    return {
      total: this.users.length,
      byRole: roleStats,
      lastCreated: this.users.reduce((latest, user) => 
        user.createdAt > latest.createdAt ? user : latest
      )
    };
  }

  /**
   * Simulate database delay for realistic testing
   */
  async simulateDelay() {
    const delay = Math.random() * 100 + 50; // 50-150ms delay
    return new Promise(resolve => setTimeout(resolve, delay));
  }
}

module.exports = new User();