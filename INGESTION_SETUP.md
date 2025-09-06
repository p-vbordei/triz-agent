# TRIZ Knowledge Ingestion Setup Guide

## Quick Start

### 1. Install Ollama (for local embeddings)
```bash
# Run the setup script
./setup-ollama.sh

# Or manually install:
# macOS
brew install ollama

# Linux
curl -fsSL https://ollama.ai/install.sh | sh
```

### 2. Start Ollama Service
```bash
ollama serve
```

### 3. Pull Embedding Model
```bash
ollama pull nomic-embed-text
```

### 4. Install Node Dependencies
```bash
cd /Users/vladbordei/Documents/Development/triz/triz-agent-project
npm install
```

### 5. Place Documents
Add your TRIZ materials to the `materials/` folder:
- PDF books and papers
- Word documents
- Text files
- Markdown documentation
- HTML articles

### 6. Run Ingestion
```bash
# Process all documents in materials folder
npm run ingest:knowledge

# Or with custom directory
node scripts/ingest-knowledge.js process -d /path/to/documents
```

### 7. Search Knowledge Base
```bash
# Search for specific concepts
npm run ingest:search "contradiction matrix"

# Or using the script directly
node scripts/ingest-knowledge.js search "inventive principles" -l 10
```

### 8. View Statistics
```bash
npm run ingest:stats
```

## Integration with TRIZ Agent

The ingested knowledge integrates with the TRIZ agent system in several ways:

### 1. Vector Search API
```typescript
// In your agent code
const vectorService = new VectorDatabaseService();
const results = await vectorService.search(
  "lightweight high strength materials",
  "materials",
  10
);
```

### 2. Agent Context Enhancement
The agents automatically query the knowledge base to enhance their responses:
- **Problem Analysis Agent**: Searches for similar problems
- **Solution Search Agent**: Finds relevant solutions and materials
- **Principle Application Agent**: Retrieves principle examples
- **Cross-Industry Agent**: Discovers analogous solutions

### 3. Material Database
Materials are automatically extracted and categorized:
```sql
-- Materials are stored with properties
SELECT * FROM materials 
WHERE category = 'Composites' 
AND properties->>'strength' > 1000;
```

## Python Alternative

If you prefer Python for ingestion:

### 1. Setup Python Environment
```bash
cd python-worker
uv pip install -r requirements.txt
```

### 2. Run Python Ingestion
```bash
python knowledge_ingestion.py ingest \
  --directory ../materials \
  --collection triz_materials \
  --model all-MiniLM-L6-v2
```

### 3. Search with Python
```bash
python knowledge_ingestion.py search \
  --query "reduce weight increase strength" \
  --limit 10
```

## Testing the System

### Run Complete Test
```bash
./test-ingestion.sh
```

This will:
1. Check Ollama installation
2. Verify embedding model
3. Process sample document
4. Test embedding generation
5. Run search test

## Troubleshooting

### Ollama Not Running
```bash
# Check if running
curl http://localhost:11434/api/version

# Start service
ollama serve

# Check logs
journalctl -u ollama -f
```

### Out of Memory
```bash
# Reduce batch size
node scripts/ingest-knowledge.js process --batch-size 5

# Increase Node memory
node --max-old-space-size=4096 scripts/ingest-knowledge.js process
```

### Slow Processing
- Use smaller embedding model: `ollama pull all-minilm`
- Process fewer files at once
- Enable GPU if available

## Vector Database Storage

### PostgreSQL with pgvector
Embeddings are stored in the `vector_index` table:
```sql
-- Enable pgvector
CREATE EXTENSION IF NOT EXISTS vector;

-- Query similar documents
SELECT * FROM vector_index
WHERE collection = 'materials'
ORDER BY embedding <-> '[...]'::vector
LIMIT 10;
```

### ChromaDB (Local)
Alternative storage at `./chroma_triz_db`:
- Persistent local storage
- Fast similarity search
- No database setup required

## Performance Metrics

| Documents | Processing Time | Storage Size | Search Time |
|-----------|----------------|--------------|-------------|
| 10        | ~2 minutes     | ~5 MB        | <100ms      |
| 100       | ~15 minutes    | ~50 MB       | <200ms      |
| 1000      | ~2 hours       | ~500 MB      | <500ms      |

## API Endpoints

Once ingested, use these endpoints:

### Search Materials
```bash
POST http://localhost:5173/api/search
{
  "query": "high temperature ceramics",
  "type": "materials",
  "limit": 10
}
```

### Get Similar Solutions
```bash
POST http://localhost:5173/api/search
{
  "query": "reduce vibration in rotating machinery",
  "type": "solutions",
  "limit": 5
}
```

### Cross-Industry Search
```bash
POST http://localhost:5173/api/search
{
  "query": "lightweight structures",
  "type": "cross-industry",
  "limit": 10
}
```

## Next Steps

1. **Add More Documents**: Place TRIZ books, papers, and case studies in the materials folder
2. **Fine-tune Embeddings**: Experiment with different models for better accuracy
3. **Create Categories**: Organize documents by type (principles, cases, materials)
4. **Build UI**: Create a search interface in the frontend
5. **Schedule Updates**: Set up periodic re-ingestion for new documents

## Support

For issues or questions:
- Check logs: `tail -f python-worker/ingestion.log`
- Verify setup: `./test-ingestion.sh`
- Database status: `npm run prisma:studio`