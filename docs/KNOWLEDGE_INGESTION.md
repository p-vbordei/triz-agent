# Knowledge Ingestion Guide

This guide explains how to ingest your TRIZ materials and books into the vector database for semantic search and retrieval.

## 📚 Overview

The knowledge ingestion system processes documents from your materials folder, extracts text, creates embeddings using local models, and stores them in a vector database for efficient retrieval.

## 🛠️ Setup Options

### Option 1: TypeScript/Node.js with Ollama (Recommended)

#### 1. Install Ollama

```bash
# macOS
brew install ollama

# Linux
curl -fsSL https://ollama.ai/install.sh | sh

# Windows
# Download from https://ollama.ai/download
```

#### 2. Start Ollama Service

```bash
ollama serve
```

#### 3. Pull Embedding Model

```bash
# Pull the nomic-embed-text model (384 dimensions, fast)
ollama pull nomic-embed-text

# Alternative: all-minilm (384 dimensions)
ollama pull all-minilm
```

#### 4. Install Node Dependencies

```bash
cd triz-agent-project
npm install pdf-parse mammoth commander ora chalk
```

#### 5. Run Ingestion

```bash
# Using the TypeScript script
npm run ingest:knowledge

# Or directly
node scripts/ingest-knowledge.js process \
  --directory "/Users/vladbordei/Documents/Development/triz/materials books" \
  --collection materials \
  --local
```

### Option 2: Python with Sentence Transformers

#### 1. Install Python Dependencies

```bash
cd python-worker

# Using uv (recommended)
uv pip install \
  sentence-transformers \
  chromadb \
  pypdf2 \
  python-docx \
  beautifulsoup4 \
  tiktoken \
  psycopg2-binary \
  tqdm \
  numpy

# Or using pip
pip install -r requirements.txt
```

#### 2. Run Python Ingestion

```bash
# Process documents
python knowledge_ingestion.py ingest \
  --directory "/Users/vladbordei/Documents/Development/triz/materials books" \
  --collection triz_materials \
  --model all-MiniLM-L6-v2

# Search
python knowledge_ingestion.py search \
  --query "reduce weight increase strength" \
  --limit 10
```

## 📁 Supported File Formats

- **PDF** (`.pdf`) - Books, papers, technical documents
- **Word** (`.docx`, `.doc`) - Reports, specifications
- **Text** (`.txt`) - Plain text documents
- **Markdown** (`.md`) - Technical documentation
- **HTML** (`.html`) - Web pages, saved articles

## 🔧 Configuration

### Embedding Models

#### Local Models (Ollama)
- `nomic-embed-text` - 384 dimensions, fast, good quality
- `all-minilm` - 384 dimensions, lightweight
- `instructor-xl` - 768 dimensions, high quality
- `llama2` - Can be used for embeddings (slower)

#### Python Models (Sentence Transformers)
- `all-MiniLM-L6-v2` - 384 dimensions, fast
- `all-mpnet-base-v2` - 768 dimensions, high quality
- `instructor-xl` - 768 dimensions, best quality

### Chunking Strategy

Default settings:
- **Chunk Size**: 1000 characters (or ~250 tokens)
- **Overlap**: 200 characters (or ~50 tokens)
- **Smart Splitting**: Respects sentence boundaries

Adjust in configuration:
```javascript
// TypeScript
const ingestionService = new KnowledgeIngestionService();
ingestionService.chunkSize = 1500;
ingestionService.chunkOverlap = 300;

# Python
pipeline = KnowledgeIngestionPipeline(
    chunk_size=1500,
    chunk_overlap=300
)
```

## 💾 Storage Options

### 1. PostgreSQL with pgvector

```sql
-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- The schema is already created by Prisma
-- Embeddings are stored in the vector_index table
```

### 2. ChromaDB (Local)

- Automatically created at `./chroma_triz_db`
- Persistent storage
- Fast similarity search
- No setup required

### 3. Pinecone (Cloud)

```javascript
// Configure in .env
PINECONE_API_KEY=your_key
PINECONE_ENVIRONMENT=your_env
PINECONE_INDEX=triz-materials
```

## 📊 Monitoring Progress

### Check Ingestion Status

```bash
# TypeScript
node scripts/ingest-knowledge.js stats --collection materials

# Python
python knowledge_ingestion.py stats --collection triz_materials
```

### View Logs

```bash
# Enable debug logging
export DEBUG=knowledge:*
npm run ingest:knowledge
```

## 🔍 Testing Retrieval

### Quick Search Test

```bash
# Search for materials
curl -X POST http://localhost:5173/api/search \
  -H "Content-Type: application/json" \
  -d '{
    "query": "lightweight high strength materials",
    "type": "materials",
    "limit": 5
  }'
```

### Test from Application

1. Start the application:
```bash
npm run dev
```

2. Navigate to: http://localhost:5173/knowledge

3. Use the search interface to query your ingested materials

## 🚀 Performance Tips

### For Large Document Collections

1. **Batch Processing**: Process documents in batches of 10-20
2. **Use GPU**: If available, use GPU for embeddings
3. **Parallel Processing**: Use multiple workers

```javascript
// Enable parallel processing
const ingestionService = new KnowledgeIngestionService();
ingestionService.batchSize = 20; // Process 20 documents in parallel
```

### Memory Management

For large PDFs or documents:
```javascript
// Increase Node.js memory limit
node --max-old-space-size=4096 scripts/ingest-knowledge.js process
```

## 📈 Expected Results

After successful ingestion:
- Each document is split into semantic chunks
- Each chunk has a 384-768 dimensional embedding
- Chunks are indexed for fast retrieval
- Metadata preserved (source, page, type)

### Storage Estimates

| Documents | Chunks | Embeddings Size | Total Storage |
|-----------|--------|----------------|---------------|
| 10        | ~500   | ~1 MB          | ~5 MB         |
| 100       | ~5,000 | ~10 MB         | ~50 MB        |
| 1,000     | ~50,000| ~100 MB        | ~500 MB       |

## 🐛 Troubleshooting

### Ollama Connection Error

```bash
# Check if Ollama is running
curl http://localhost:11434/api/version

# Start Ollama
ollama serve
```

### Out of Memory

```bash
# Reduce batch size
node scripts/ingest-knowledge.js process --batch-size 5

# Or increase memory
node --max-old-space-size=8192 scripts/ingest-knowledge.js process
```

### Slow Processing

- Use a smaller embedding model
- Reduce chunk size
- Enable caching
- Use SSD for ChromaDB storage

## 📝 API Integration

Once ingested, use the knowledge in your TRIZ agents:

```typescript
// In your agent
const vectorService = new VectorDatabaseService();

// Search materials
const materials = await vectorService.searchMaterials(
  "high temperature resistant",
  { temperature: { min: 1000, unit: "°C" } },
  10
);

// Use in problem solving
const context = materials.map(m => m.content).join('\n');
const solution = await agent.generateSolution(problem, context);
```

## 🔄 Updating Knowledge Base

### Add New Documents

Simply place new documents in the materials folder and run:
```bash
npm run ingest:knowledge -- process --incremental
```

### Re-index Everything

```bash
npm run ingest:knowledge -- process --force
```

### Remove Documents

```bash
npm run ingest:knowledge -- remove --source "path/to/document.pdf"
```

---

## Quick Start Summary

```bash
# 1. Install Ollama
brew install ollama

# 2. Start Ollama
ollama serve

# 3. Pull model
ollama pull nomic-embed-text

# 4. Run ingestion
cd triz-agent-project
npm run ingest:knowledge

# 5. Test search
npm run dev
# Visit http://localhost:5173/knowledge
```

Your TRIZ materials are now indexed and ready for semantic search! 🎉