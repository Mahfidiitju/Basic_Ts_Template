# Production Deployment Guide - Basic TypeScript Template

Complete guide for deploying the Basic TypeScript Template with full production setup including master-slave database replication, Redis caching, RBAC, and Nginx load balancing.

---

## 📋 Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Prerequisites](#prerequisites)
3. [Environment Setup](#environment-setup)
4. [Master-Slave Database Replication](#master-slave-database-replication)
5. [Local Production Setup with Docker](#local-production-setup-with-docker)
6. [Multi-Server Deployment](#multi-server-deployment)
7. [Nginx Load Balancer Configuration](#nginx-load-balancer-configuration)
8. [Security Configuration](#security-configuration)
9. [Monitoring & Health Checks](#monitoring--health-checks)
10. [Backup & Recovery](#backup--recovery)
11. [Troubleshooting](#troubleshooting)

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     Nginx Load Balancer                      │
│              (Port 80 → 443, Health Checks)                  │
└────┬──────────────────────────────────────────────┬──────────┘
     │                                               │
     ▼                                               ▼
┌──────────────────┐                      ┌──────────────────┐
│   API Server 1   │                      │   API Server 2   │
│   (Port 3001)    │    ┌────────────┐    │   (Port 3002)    │
│                  │    │ API Server │    │                  │
│                  ├───►│    3 (3003) │◄───┤                  │
│                  │    └────────────┘    │                  │
└─────────┬────────┘                      └────────┬─────────┘
          │                                        │
          └──────────────┬───────────────────────┬─┘
                         │                       │
                         ▼                       ▼
            ┌─────────────────────────┬────────────────┐
            │  PostgreSQL Master      │  PostgreSQL    │
            │  (Read/Write Primary)   │  Slave (Read)  │
            │  Port: 5432             │  Port: 5433    │
            └─────────────────────────┴────────────────┘
                         │                │
                         │ Replication    │
                         └────────────────┘
                         
            ┌─────────────────────────┐
            │   Redis Cache           │
            │   (Session & Cache)     │
            │   Port: 6379            │
            └─────────────────────────┘
```

---

## 🔧 Prerequisites

### System Requirements
- Docker & Docker Compose (v3.8+)
- 4GB RAM minimum
- 20GB storage minimum
- Linux/macOS or Windows with WSL2

### Required Tools
```bash
# Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Verify installations
docker --version
docker-compose --version
```

---

## 🔐 Environment Setup

### 1. Create `.env` File

```bash
cp .env.example .env
```

### 2. Configure Environment Variables

```env
# ===== Application =====
NODE_ENV=production
PORT=3001
LOG_LEVEL=info
TZ=Asia/Dhaka
APP_URL=https://yourdomain.com

# ===== Database (Master) =====
POSTGRES_DB=basic_ts_template
POSTGRES_USER=postgres
POSTGRES_PASSWORD=your-secure-db-password-32-chars-min
POSTGRES_PORT=5432

# ===== Database Replication =====
POSTGRES_REPLICATION_PASSWORD=your-replication-password-32-chars

# ===== Redis =====
REDIS_HOST=redis
REDIS_PORT=6379
REDIS_PASSWORD=your-secure-redis-password-32-chars-min
REDIS_DB=0
REDIS_MAX_MEMORY=256mb

# ===== Mail (SMTP) =====
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=your-email@gmail.com
MAIL_PASSWORD=your-app-specific-password
MAIL_FROM_NAME=YourAppName
MAIL_FROM_ADDRESS=noreply@yourapp.com

# ===== JWT =====
JWT_SECRET=your-jwt-secret-key-64-chars-minimum
JWT_EXPIRY=864000000
```

### 3. Generate Secure Passwords

```bash
# Generate secure random passwords
openssl rand -base64 32

# Save passwords securely
# Option 1: Use environment variables
# Option 2: Use a secrets manager (Vault, AWS Secrets Manager)
# Option 3: Store in .env with restricted permissions
chmod 600 .env
```

---

## 🗄️ Master-Slave Database Replication

### How It Works

- **Master (Primary)**: Accepts read and write operations
- **Slave (Replica)**: Read-only copy, receives changes from master
- **Replication**: WAL (Write-Ahead Logging) based streaming
- **HA**: Automatic failover (manual or with tools like pg_auto_failover)

### Configuration Details

```yaml
# docker-compose.prod.yml - Master Configuration
postgres-master:
  environment:
    max_wal_senders: 3              # Allow up to 3 replication connections
    max_replication_slots: 3        # Replication slots for each replica
    wal_level: replica              # Enable WAL archiving
    wal_keep_size: 1GB              # Keep 1GB of WAL files
    shared_buffers: 256MB           # Buffer pool size
    effective_cache_size: 1GB       # Total cache available
```

### Slave Configuration

The slave automatically:
1. Creates a base backup from master
2. Starts recovery mode
3. Streams WAL files from master
4. Applies changes continuously
5. Becomes available as read-only replica

### Verify Replication

```bash
# Connect to master
docker-compose exec postgres-master psql -U postgres -d basic_ts_template

# Check replication status
SELECT slot_name, restart_lsn, confirmed_flush_lsn FROM pg_replication_slots;

# Connect to slave
docker-compose exec postgres-slave psql -U postgres -d basic_ts_template -p 5433

# Check slave status
SELECT pg_last_wal_receive_lsn(), pg_last_wal_replay_lsn(), pg_is_wal_replay_paused();
```

### Failover Procedure

In case of master failure:

```bash
# 1. Promote slave to master
docker-compose exec postgres-slave pg_ctl promote

# 2. Update master connection string in API servers
# Change DB_HOST from postgres-master to postgres-slave

# 3. Restart API servers
docker-compose restart api-1 api-2 api-3

# 4. Set up new slave from new master
docker-compose down postgres-slave
docker volume rm basic_ts_template_postgres_slave_data
docker-compose up -d postgres-slave
```

---

## 🐳 Local Production Setup with Docker

### 1. Build and Start Services

```bash
# Navigate to project directory
cd /path/to/Basic_Ts_Template

# Build Docker image (if not using pre-built)
docker-compose -f docker-compose.prod.yml build

# Start all services in background
docker-compose -f docker-compose.prod.yml up -d

# Check service status
docker-compose -f docker-compose.prod.yml ps
```

### 2. Verify All Services

```bash
# Check PostgreSQL Master
docker-compose -f docker-compose.prod.yml exec postgres-master pg_isready -U postgres
# Output: accepting connections

# Check PostgreSQL Slave
docker-compose -f docker-compose.prod.yml exec postgres-slave pg_isready -U postgres -p 5433
# Output: accepting connections

# Check Redis
docker-compose -f docker-compose.prod.yml exec redis redis-cli -a $REDIS_PASSWORD ping
# Output: PONG

# Check API Servers
curl -s http://localhost:3001/api/v1/health
curl -s http://localhost:3002/api/v1/health
curl -s http://localhost:3003/api/v1/health
# Output: {"success": true}

# Check Nginx Load Balancer
curl -I http://localhost/health
# Output: HTTP/1.1 200 OK
```

### 3. Run Migrations and Seeders

```bash
# Run migrations inside first API container
docker-compose -f docker-compose.prod.yml exec api-1 npm run migrate

# Run seeders
docker-compose -f docker-compose.prod.yml exec api-1 npm run seed

# Verify database
docker-compose -f docker-compose.prod.yml exec postgres-master psql -U postgres -d basic_ts_template -c "SELECT * FROM roles;"
```

### 4. Test Load Balancing

```bash
# Test API through load balancer (should round-robin)
for i in {1..10}; do
  curl -s http://localhost/api/v1/health | jq '.data.instance_id'
done

# Output should show api-1, api-2, api-3 rotating
```

### 5. View Logs

```bash
# View all logs
docker-compose -f docker-compose.prod.yml logs -f

# View specific service logs
docker-compose -f docker-compose.prod.yml logs -f api-1
docker-compose -f docker-compose.prod.yml logs -f nginx
docker-compose -f docker-compose.prod.yml logs -f postgres-master
```

---

## 🌐 Multi-Server Deployment

### Server Architecture

```
Production Servers (3 Instances):

Server 1 (Load Balancer):
├── Nginx (Port 80, 443)
└── Manages traffic to API servers

Server 2 (Database Master):
├── PostgreSQL Master (Port 5432)
└── Redis (Port 6379)

Server 3 (Database Slave):
├── PostgreSQL Slave (Port 5433)
└── Backup services

API Servers (Can be on separate VMs):
├── API Instance 1 (Port 3001)
├── API Instance 2 (Port 3002)
└── API Instance 3 (Port 3003)
```

### Deployment Steps

#### Step 1: Prepare Servers

```bash
# On all servers
sudo apt-get update && sudo apt-get upgrade -y
sudo apt-get install -y docker.io docker-compose

# Add user to docker group
sudo usermod -aG docker $USER
newgrp docker

# Verify Docker installation
docker --version
docker-compose --version
```

#### Step 2: Database Server Setup

```bash
# On Database Master server
cd /opt/app
git clone <your-repo-url> .

# Update environment
cp .env.example .env
# Configure only database variables

# Start services
docker-compose -f docker-compose.prod.yml up -d postgres-master redis

# Verify
docker-compose -f docker-compose.prod.yml ps
```

#### Step 3: Setup Database Slave

```bash
# On Database Slave server
cd /opt/app
git clone <your-repo-url> .

# Copy .env but modify DB_HOST
cp .env.example .env
# Change: POSTGRES_MASTER_SERVICE=database-master-ip

# Start slave
docker-compose -f docker-compose.prod.yml up -d postgres-slave

# Verify replication working
docker-compose -f docker-compose.prod.yml logs postgres-slave | grep "streaming"
```

#### Step 4: Setup API Servers

```bash
# On each API server
cd /opt/app
git clone <your-repo-url> .

# Build and configure
cp .env.example .env
# Set: DB_HOST=database-master-ip, REDIS_HOST=redis-server-ip

# Build Docker image
docker-compose -f docker-compose.prod.yml build api-1

# Start specific API instance
docker-compose -f docker-compose.prod.yml up -d api-1

# Repeat for api-2, api-3 on different servers
```

#### Step 5: Setup Load Balancer

```bash
# On Nginx server
cd /opt/app
git clone <your-repo-url> .

# Update nginx config with actual server IPs
vim nginx/nginx.prod.conf

# Update upstream:
upstream api_backend {
    server api-server-1-ip:3001;
    server api-server-2-ip:3002;
    server api-server-3-ip:3003;
}

# Start Nginx
docker run -d \
  --name nginx-lb \
  -p 80:80 \
  -p 443:443 \
  -v $(pwd)/nginx/nginx.prod.conf:/etc/nginx/nginx.conf:ro \
  -v $(pwd)/nginx/certs:/etc/nginx/certs:ro \
  nginx:1.27-alpine
```

---

## 🔒 Nginx Load Balancer Configuration

### Load Balancing Algorithm

```nginx
upstream api_backend {
    least_conn;  # Least Connections algorithm
    server api-1:3001 weight=1 max_fails=3 fail_timeout=30s;
    server api-2:3002 weight=1 max_fails=3 fail_timeout=30s;
    server api-3:3003 weight=1 max_fails=3 fail_timeout=30s;
    keepalive 32;
}
```

- **least_conn**: Routes to server with least active connections
- **weight=1**: Equal traffic distribution
- **max_fails=3**: Mark down after 3 failures
- **fail_timeout=30s**: Recovery time between checks

### Rate Limiting

```nginx
# API endpoints: 100 requests/second per IP
limit_req_zone $binary_remote_addr zone=api_limit:10m rate=100r/s;

# Auth endpoints: 10 requests/minute per IP
limit_req_zone $binary_remote_addr zone=auth_limit:10m rate=10r/m;

# Apply in location blocks
location /api/ {
    limit_req zone=api_limit burst=20 nodelay;
    # ...
}

location /api/auth/ {
    limit_req zone=auth_limit burst=5 nodelay;
    # No caching
}
```

### SSL/TLS Configuration

```bash
# Generate self-signed certificate (for testing)
mkdir -p nginx/certs
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout nginx/certs/key.pem \
  -out nginx/certs/cert.pem

# For production, use Let's Encrypt
certbot certonly --standalone -d yourdomain.com
sudo cp /etc/letsencrypt/live/yourdomain.com/fullchain.pem nginx/certs/cert.pem
sudo cp /etc/letsencrypt/live/yourdomain.com/privkey.pem nginx/certs/key.pem
```

### Caching Strategy

```nginx
proxy_cache_path /var/cache/nginx/api levels=1:2 keys_zone=api_cache:10m max_size=1g inactive=60m use_temp_path=off;

# Cache GET requests for 5 minutes
proxy_cache_valid 200 5m;
proxy_cache_valid 404 1m;
proxy_cache_methods GET HEAD;

# Don't cache authenticated requests or auth endpoints
proxy_cache_bypass $http_cache_control;
add_header X-Cache-Status $upstream_cache_status always;
```

---

## 🔐 Security Configuration

### Database Security

```sql
-- Disable unnecessary extensions
DROP EXTENSION IF EXISTS plpgsql CASCADE;

-- Create read-only user for slave
CREATE ROLE readonly WITH LOGIN PASSWORD 'password';
GRANT CONNECT ON DATABASE basic_ts_template TO readonly;
GRANT USAGE ON SCHEMA public TO readonly;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO readonly;

-- Setup SSL for replication
ALTER SYSTEM SET ssl = on;
```

### Environment Variables Security

```bash
# Use strong passwords (32+ characters)
# Never commit .env to Git
echo ".env" >> .gitignore

# Set strict file permissions
chmod 600 .env

# Use secrets manager in production
# Option 1: AWS Secrets Manager
# Option 2: HashiCorp Vault
# Option 3: Azure Key Vault
```

### Firewall Rules

```bash
# Only allow necessary ports
sudo ufw enable
sudo ufw default deny incoming
sudo ufw default allow outgoing

# Nginx
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Database (from app servers only)
sudo ufw allow from 10.0.1.0/24 to any port 5432

# Redis (from app servers only)
sudo ufw allow from 10.0.1.0/24 to any port 6379

# SSH
sudo ufw allow 22/tcp

# Verify
sudo ufw status
```

### HTTPS/SSL Configuration

```nginx
# Redirect HTTP to HTTPS
server {
    listen 80;
    location / {
        return 301 https://$host$request_uri;
    }
}

# HTTPS with TLS 1.2/1.3
server {
    listen 443 ssl http2;
    
    ssl_certificate /etc/nginx/certs/cert.pem;
    ssl_certificate_key /etc/nginx/certs/key.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers on;
}
```

---

## 📊 Monitoring & Health Checks

### Health Endpoints

```typescript
// GET /api/v1/health
{
  "success": true,
  "data": {
    "status": "healthy",
    "instance_id": "api-1",
    "uptime": 3600,
    "database": "connected",
    "redis": "connected",
    "timestamp": "2026-07-13T10:30:00Z"
  }
}
```

### Docker Health Checks

All services include health checks:

```bash
# View health status
docker-compose -f docker-compose.prod.yml ps

# Output shows health status:
# STATUS: Up X minutes (healthy/unhealthy)

# Check specific service
docker inspect basic-ts-api-1 | grep -A 5 '"Health"'
```

### Monitor Service Logs

```bash
# Real-time logs
docker-compose -f docker-compose.prod.yml logs -f --tail=100

# Specific service
docker-compose -f docker-compose.prod.yml logs -f api-1 2>&1 | grep ERROR

# Export logs
docker-compose -f docker-compose.prod.yml logs > production-logs.txt
```

### Performance Metrics

```bash
# CPU and Memory usage
docker stats

# Database connections
docker-compose -f docker-compose.prod.yml exec postgres-master psql -U postgres -c "SELECT datname, count(*) FROM pg_stat_activity GROUP BY datname;"

# Redis memory usage
docker-compose -f docker-compose.prod.yml exec redis redis-cli -a $REDIS_PASSWORD info memory

# Nginx upstream status
curl http://localhost/nginx_status
```

---

## 💾 Backup & Recovery

### PostgreSQL Backup

```bash
# Full backup (while running)
docker-compose -f docker-compose.prod.yml exec postgres-master pg_dump -U postgres -d basic_ts_template > backup_$(date +%Y%m%d_%H%M%S).sql

# Compressed backup
docker-compose -f docker-compose.prod.yml exec postgres-master pg_dump -U postgres -d basic_ts_template | gzip > backup_$(date +%Y%m%d_%H%M%S).sql.gz

# Backup with all databases
docker-compose -f docker-compose.prod.yml exec postgres-master pg_dumpall -U postgres | gzip > full_backup_$(date +%Y%m%d_%H%M%S).sql.gz
```

### Restore Backup

```bash
# From plain text backup
docker-compose -f docker-compose.prod.yml exec -T postgres-master psql -U postgres < backup_20260713_120000.sql

# From compressed backup
gunzip < backup_20260713_120000.sql.gz | docker-compose -f docker-compose.prod.yml exec -T postgres-master psql -U postgres
```

### Redis Backup

```bash
# RDB Snapshot
docker-compose -f docker-compose.prod.yml exec redis redis-cli -a $REDIS_PASSWORD BGSAVE

# Copy backup file
docker cp basic-ts-redis:/data/dump.rdb ./redis_backup_$(date +%Y%m%d_%H%M%S).rdb

# Restore
docker cp redis_backup_20260713_120000.rdb basic-ts-redis:/data/dump.rdb
docker-compose -f docker-compose.prod.yml restart redis
```

### Automated Backups

```bash
# Create backup script
cat > /opt/scripts/backup.sh << 'EOF'
#!/bin/bash
BACKUP_DIR="/opt/backups"
DATE=$(date +%Y%m%d_%H%M%S)
DB_BACKUP="$BACKUP_DIR/db_backup_$DATE.sql.gz"
REDIS_BACKUP="$BACKUP_DIR/redis_backup_$DATE.rdb"

# PostgreSQL
docker-compose -f docker-compose.prod.yml exec postgres-master pg_dump -U postgres -d basic_ts_template | gzip > $DB_BACKUP

# Redis
docker-compose -f docker-compose.prod.yml exec redis redis-cli -a $REDIS_PASSWORD BGSAVE
sleep 2
docker cp basic-ts-redis:/data/dump.rdb $REDIS_BACKUP

# Keep last 30 days
find $BACKUP_DIR -name "*.gz" -mtime +30 -delete
find $BACKUP_DIR -name "*.rdb" -mtime +30 -delete

echo "Backup completed: $DATE"
EOF

chmod +x /opt/scripts/backup.sh

# Schedule with cron (Daily at 2 AM)
0 2 * * * /opt/scripts/backup.sh >> /var/log/backups.log 2>&1
```

---

## 🔧 Troubleshooting

### Common Issues

#### 1. Database Connection Failing

```bash
# Check PostgreSQL is running
docker-compose -f docker-compose.prod.yml ps postgres-master

# Test connection
docker-compose -f docker-compose.prod.yml exec postgres-master pg_isready -U postgres

# Check logs
docker-compose -f docker-compose.prod.yml logs postgres-master

# Verify environment variables
echo $POSTGRES_PASSWORD
```

#### 2. Replication Not Working

```bash
# Check master WAL is enabled
docker-compose -f docker-compose.prod.yml exec postgres-master psql -U postgres -c "SHOW wal_level;"
# Output should be: replica

# Check replication connection
docker-compose -f docker-compose.prod.yml logs postgres-slave | grep replication

# Manual replication sync
docker-compose -f docker-compose.prod.yml exec postgres-slave pg_basebackup -h postgres-master -D /var/lib/postgresql/data -U replication -v -P -W
```

#### 3. Redis Connection Issues

```bash
# Test Redis connection
docker-compose -f docker-compose.prod.yml exec redis redis-cli -a $REDIS_PASSWORD ping

# Check Redis logs
docker-compose -f docker-compose.prod.yml logs redis

# Clear Redis (WARNING: Deletes all data)
docker-compose -f docker-compose.prod.yml exec redis redis-cli -a $REDIS_PASSWORD FLUSHALL
```

#### 4. Load Balancer Not Distributing Traffic

```bash
# Check upstream configuration
docker-compose -f docker-compose.prod.yml exec nginx cat /etc/nginx/nginx.conf | grep -A 10 "upstream api_backend"

# Check API servers are responding
curl -v http://localhost/api/v1/health

# Check Nginx upstream health
curl http://localhost/nginx_status (if enabled)
```

#### 5. API Server Crashes

```bash
# Check logs
docker-compose -f docker-compose.prod.yml logs api-1

# Inspect container
docker inspect basic-ts-api-1

# Restart specific service
docker-compose -f docker-compose.prod.yml restart api-1

# Restart all
docker-compose -f docker-compose.prod.yml restart
```

### Performance Optimization

```bash
# Increase worker connections in Nginx
worker_connections 4096;  # Default 1024

# Enable Gzip compression
gzip on;
gzip_comp_level 6;

# Increase database connection pool
# In API server .env
DB_POOL_MIN=5
DB_POOL_MAX=20

# Redis configuration
maxmemory 256mb
maxmemory-policy allkeys-lru
```

### Monitoring Best Practices

```bash
# Setup log aggregation
# Option 1: ELK Stack (Elasticsearch, Logstash, Kibana)
# Option 2: Splunk
# Option 3: DataDog
# Option 4: New Relic

# Monitor critical metrics:
# - API response time (< 200ms)
# - Error rate (< 0.1%)
# - Database connection pool usage
# - Redis memory usage
# - CPU and Memory utilization
```

---

## 📝 Checklist for Production Deployment

- [ ] Environment variables configured securely
- [ ] SSL/TLS certificates installed
- [ ] Database master and slave verified
- [ ] Redis cache operational
- [ ] All 3 API servers running
- [ ] Load balancer distributing traffic
- [ ] Health checks passing
- [ ] Migrations and seeders completed
- [ ] Backup scripts scheduled
- [ ] Firewall rules configured
- [ ] Monitoring and logging setup
- [ ] Database failover tested
- [ ] Load tested with production data
- [ ] Security audit completed
- [ ] Documentation updated

---

## 📞 Support & Maintenance

### Regular Maintenance Tasks

- **Daily**: Monitor logs and alerts
- **Weekly**: Check backup completion, database growth
- **Monthly**: Review performance metrics, update dependencies
- **Quarterly**: Security audit, disaster recovery drill

### Update Procedures

```bash
# Update application
git pull origin main
docker-compose -f docker-compose.prod.yml build
docker-compose -f docker-compose.prod.yml up -d

# Update PostgreSQL (requires downtime)
docker-compose -f docker-compose.prod.yml pull postgres-master
docker-compose -f docker-compose.prod.yml up -d postgres-master

# Update dependencies
npm audit
npm audit fix
docker-compose -f docker-compose.prod.yml build
```

---

**Last Updated**: 2026-07-13  
**Version**: 1.0.0  
**Status**: ✅ Production Ready
