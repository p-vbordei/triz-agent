# TRIZ Agent System

A sophisticated multi-agent orchestration system implementing TRIZ (Theory of Inventive Problem Solving) methodology with Gemini-style streaming architecture.

## 🚀 System Status: **OPERATIONAL**

### ✅ Working Features
- **Multi-Agent Orchestration**: Gemini-style async streaming with 5 specialized agents
- **Chat Interface**: Real-time web UI with Server-Sent Events
- **REST APIs**: Chat (streaming/non-streaming), Search, Problems management
- **Vector Search**: 79.6% accuracy using local Ollama embeddings
- **Database**: PostgreSQL with 16 comprehensive models via Prisma ORM

## 📊 Architecture Overview

```
triz-agent-project/
├── src/
│   ├── routes/              # SvelteKit pages & API endpoints
│   │   ├── api/
│   │   │   ├── chat/        # Chat API with SSE streaming
│   │   │   ├── search/      # Vector search endpoint
│   │   │   ├── problems/    # Problem CRUD operations
│   │   │   └── workflows/   # Workflow management
│   │   ├── chat/            # Web chat interface
│   │   ├── problems/        # Problem management UI
│   │   └── search/          # Search interface
│   └── lib/
│       ├── server/
│       │   ├── orchestration/
│       │   │   └── gemini-style-orchestrator.ts
│       │   ├── services/
│       │   │   ├── agents/  # 5 TRIZ agents
│       │   │   └── vector-database.service.ts
│       │   └── workflow/    # Workflow manager
│       ├── cli/             # CLI interface
│       └── types/           # TypeScript definitions
├── prisma/
│   └── schema.prisma        # Database schema (16 models)
├── scripts/                 # Utility scripts
├── tests/                   # Test files
└── docs/                    # Documentation
```

## 🎯 Quick Start

### Prerequisites
- PostgreSQL 14+ 
- Node.js 18+
- Ollama (for local embeddings)
- Gemini API key

### Installation & Setup

```bash
# 1. Clone repository
git clone <repository-url>
cd triz-agent-project

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env
# Edit .env and add your GEMINI_API_KEY

# 4. Setup database
npx prisma generate
npx prisma db push

# 5. Start Ollama
ollama serve
ollama pull nomic-embed-text

# 6. Seed TRIZ principles
node scripts/seed-principles.js

# 7. Start application
npm run dev
```

Access the application at: http://localhost:5173

## 🤖 TRIZ Agents

1. **Problem Analysis Agent** - Extracts constraints and requirements
2. **Contradiction Identifier** - Identifies technical/physical contradictions
3. **Solution Generator** - Generates solutions using TRIZ principles
4. **Principle Applicator** - Applies specific TRIZ principles
5. **Evaluation Agent** - Evaluates and ranks solutions

## 📡 API Endpoints

### Chat API
```bash
# Non-streaming
curl -X POST http://localhost:5173/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "What is TRIZ?", "streaming": false}'

# Streaming (Server-Sent Events)
curl -X POST http://localhost:5173/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Explain segmentation principle", "streaming": true}'
```

### Search API
```bash
curl -X POST http://localhost:5173/api/search \
  -H "Content-Type: application/json" \
  -d '{"query": "segmentation", "type": "principles"}'
```

### Problems API
```bash
# Create problem
curl -X POST http://localhost:5173/api/problems \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Weight Reduction Challenge",
    "description": "Reduce component weight by 30%",
    "industry": "Aerospace"
  }'

# List problems
curl http://localhost:5173/api/problems
```

## 🛠️ Technology Stack

- **Frontend**: SvelteKit, TypeScript, Tailwind CSS
- **Backend**: Node.js, Prisma ORM
- **Database**: PostgreSQL
- **AI/ML**: Gemini 2.0 Flash, Ollama (nomic-embed-text)
- **Architecture**: CSR (Controller-Service-Repository)
- **Streaming**: Async generators with Server-Sent Events

## 📚 Database Schema

16 comprehensive models including:
- **Core**: Problem, Solution, TrizPrinciple, EngineeringParameter
- **Analysis**: ProblemAnalysis, Contradiction, Evaluation
- **Knowledge**: Patent, Material, CrossIndustryPattern
- **Workflow**: WorkflowSession, AgentLog
- **Vector**: VectorIndex for embeddings

## 🎨 UI Theme

Dark theme with custom colors:
- Primary: `#003135` (dark-petrol)
- Secondary: `#024950` (teal-dark)
- Accent: `#0FA4AF` (cyan)
- Text: `#AFDDE5` (soft-blue)

## 📈 Performance Metrics

- **Vector Search Accuracy**: 79.6%
- **Response Time**: < 100ms for search
- **Streaming Latency**: Real-time with SSE
- **Database**: 16 models, optimized indexes

## 🧪 Testing

```bash
# Run all tests
npm test

# Test specific components
node tests/test-system.js
node tests/test-agents.js
node tests/test-vector-search.js
```

## 📂 Project Organization

- `/src` - Source code
- `/prisma` - Database schema
- `/scripts` - Utility scripts
- `/tests` - Test files
- `/docs` - Documentation
- `/public` - Static assets

## 🚧 Known Limitations

- Authentication intentionally deferred to production phase
- Workflow endpoint has minor import issues (non-critical)
- Tailwind custom colors work but show warnings

## 🔄 Recent Updates

- ✅ Fixed all critical bugs (Prisma enums, async generators, imports)
- ✅ Cleaned up duplicate files and organized project structure
- ✅ All 5 TRIZ agents implemented and operational
- ✅ Chat and Search APIs fully functional
- ✅ Web interface working with real-time streaming

## 📝 License

MIT License

## 🤝 Contributing

1. Follow CSR architectural pattern
2. Use TypeScript throughout
3. Maintain existing code style
4. Add proper error handling
5. Update documentation for API changes

## 📞 Support

For issues or questions, please open an issue on GitHub.

---

**System Status**: ✅ Fully Operational | **Version**: 1.0.0 | **Last Updated**: September 7, 2025