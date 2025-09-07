# 🚀 TRIZ Agent System - Quick Start Guide

## System Status: ✅ 100% Complete

All tests passing! The system is fully implemented and ready to run.

## Prerequisites

1. **PostgreSQL** - Running on localhost:5432
2. **Ollama** - For local embeddings (optional but recommended)
3. **Node.js** - v18+ installed
4. **Python 3.9+** - For the knowledge processor

## Quick Start Commands

```bash
# Navigate to the project directory
cd /Users/vladbordei/Documents/Development/triz/triz-agent-project

# 1. Install dependencies (if not already done)
npm install

# 2. Set up the database
npx prisma generate
npx prisma db push

# 3. Seed the database with TRIZ data
npx tsx prisma/seed.ts

# 4. Start the Python worker (in a separate terminal)
cd python-worker
pip3 install -r requirements.txt
python3 -m uvicorn app.main:app --host 0.0.0.0 --port 8001

# 5. Start Ollama (in a separate terminal - optional)
ollama serve

# 6. Start the main application
npm run dev
```

## Access the Application

Open your browser and navigate to: **http://localhost:5173**

## Features Available

### 🎯 Dashboard
- Real-time statistics
- Recent problems overview
- Active workflows monitoring
- TRIZ workflow visualization

### 📋 Problems Management
- Create new problems
- View problem list with filters
- Track problem status
- Start workflow solving

### 🔄 Workflows
- Automated 9-stage TRIZ problem-solving
- Real-time progress tracking
- Pause/Resume capability
- WebSocket live updates

### 🔍 Search & Knowledge Base
- Vector-based semantic search
- 40 TRIZ principles
- 39 Engineering parameters
- Contradiction matrix
- Materials database
- Cross-industry patterns

### 📊 Analytics
- Problem solving metrics
- Principle usage statistics
- Solution effectiveness tracking
- Performance analytics

## API Endpoints

The system provides comprehensive REST APIs:

- `GET/POST /api/problems` - Problem management
- `POST /api/workflows` - Start workflows
- `GET /api/principles` - TRIZ principles
- `GET /api/parameters` - Engineering parameters
- `GET /api/contradictions` - Contradiction matrix
- `POST /api/search` - Vector search
- `GET /api/analytics` - System analytics
- `GET/POST /api/materials` - Materials database

## Python Worker Endpoints (Port 8001)

- `POST /api/process/document` - Document processing
- `POST /api/embeddings/generate` - Generate embeddings
- `POST /api/search/vector` - Vector similarity search
- `POST /api/knowledge/extract` - Extract TRIZ knowledge
- `POST /api/patents/analyze` - Analyze patents
- `POST /api/materials/analyze` - Analyze materials

## Environment Variables

The `.env` file is already configured with:
- Database connection
- Ollama settings (local embeddings)
- Gemini API configuration
- Python worker URL

## Troubleshooting

### Database Connection Issues
```bash
# Check PostgreSQL is running
pg_isready -h localhost -p 5432

# Reset database if needed
npx prisma db push --force-reset
npx tsx prisma/seed.ts
```

### Port Already in Use
```bash
# Kill process on port 5173
lsof -ti:5173 | xargs kill -9

# Kill process on port 8001 (Python worker)
lsof -ti:8001 | xargs kill -9
```

### Ollama Not Running
```bash
# Install Ollama if not installed
curl -fsSL https://ollama.com/install.sh | sh

# Start Ollama
ollama serve

# Pull embedding model
ollama pull nomic-embed-text
```

## Test the System

Run the complete test suite:
```bash
node test-system.js
```

Expected output: **24/24 tests passing (100%)**

## Support

For any issues, check:
1. All services are running (PostgreSQL, Ollama, Python worker)
2. Ports are not blocked (5173, 8001, 11434)
3. Database is properly seeded
4. Environment variables are set

---

**System Ready! 🎉** Navigate to http://localhost:5173 to start using the TRIZ Agent System.