# 🏠 TRIZ Agent - Fully Local Setup Guide

## Overview

The TRIZ Agent System now uses **100% local embeddings** with Ollama. No OpenAI API key required!

### What's Local vs Cloud

| Component | Technology | Location |
|-----------|------------|----------|
| **Embeddings** | Ollama (nomic-embed-text) | ✅ Local |
| **Vector Search** | PostgreSQL/pgvector | ✅ Local |
| **Knowledge Base** | PostgreSQL | ✅ Local |
| **TRIZ Agents** | Gemini API | ☁️ Cloud |

## 🚀 Quick Start

### 1. Install Ollama

```bash
# macOS
brew install ollama

# Linux
curl -fsSL https://ollama.ai/install.sh | sh

# Windows
# Download from https://ollama.ai/download
```

### 2. Start Ollama Service

```bash
# Start in background
ollama serve

# Or in a separate terminal
ollama serve
```

### 3. Pull Embedding Model

```bash
# Primary model (recommended)
ollama pull nomic-embed-text

# Alternative models
ollama pull all-minilm        # Lighter, faster
ollama pull mxbai-embed-large  # Higher quality, slower
```

### 4. Verify Installation

```bash
# Test Ollama connection
curl http://localhost:11434/api/version

# List available models
ollama list

# Test embedding generation
node test-ollama.js
```

## 📝 Configuration

### Environment Variables (.env)

```bash
# Database
DATABASE_URL="postgresql://postgres:password@localhost:5432/triz_agent"

# Gemini API (only API needed)
GEMINI_API_KEY="your_gemini_key_here"

# Ollama Configuration (Local)
OLLAMA_URL="http://localhost:11434"
EMBEDDING_MODEL="nomic-embed-text"
```

### No OpenAI Required! 🎉

- ❌ ~~OPENAI_API_KEY~~ - Not needed anymore
- ❌ ~~OpenAI dependency~~ - Removed from package.json
- ✅ All embeddings generated locally
- ✅ No cloud costs for embeddings
- ✅ Complete data privacy for your documents

## 🧪 Testing Local Embeddings

### Run Integration Test

```bash
node test-ollama.js
```

This will verify:
1. Ollama service is running
2. Embedding model is available
3. Embeddings can be generated
4. Vector similarity works correctly

### Expected Output

```
✅ Ollama is running
✅ nomic-embed-text model is available
✅ Generated 384-dimensional embedding
✅ Similarity ordering is correct!
```

## 📚 Knowledge Ingestion (Local)

### Process Documents

```bash
# Ingest TRIZ materials with local embeddings
npm run ingest:knowledge

# Or specify directory
node scripts/ingest-knowledge.js process \
  -d "./materials" \
  -o "./embeddings.json"
```

### How It Works

1. **Document Processing**: Extracts text from PDFs, DOCX, etc.
2. **Chunking**: Splits into semantic chunks
3. **Local Embedding**: Ollama generates embeddings (no API calls)
4. **Storage**: Saves to PostgreSQL with pgvector
5. **Search**: Vector similarity search (all local)

## 🔍 Embedding Models Comparison

| Model | Dimensions | Speed | Quality | Size |
|-------|------------|-------|---------|------|
| **nomic-embed-text** | 384 | Fast | Good | 274MB |
| all-minilm | 384 | Very Fast | Good | 45MB |
| mxbai-embed-large | 1024 | Slow | Excellent | 669MB |

### Recommended: nomic-embed-text

- Good balance of speed and quality
- 384 dimensions (efficient storage)
- Specifically designed for embeddings
- Well-tested with TRIZ content

## 🛠️ Troubleshooting

### Ollama Not Running

```bash
# Check if running
ps aux | grep ollama

# Start service
ollama serve

# Check logs
journalctl -u ollama -f
```

### Model Not Found

```bash
# List models
ollama list

# Pull model
ollama pull nomic-embed-text

# Verify model
ollama show nomic-embed-text
```

### Slow Embedding Generation

- Use smaller model: `all-minilm`
- Reduce batch size in processing
- Check CPU usage: `top` or `htop`
- Consider GPU acceleration if available

### Connection Refused

```bash
# Check Ollama is listening
curl http://localhost:11434/api/version

# Check firewall
sudo ufw status

# Try different port
OLLAMA_HOST=0.0.0.0:11435 ollama serve
```

## 🎯 Performance Tips

### For Faster Processing

1. **Use all-minilm model** - Smaller and faster
2. **Batch processing** - Process multiple texts at once
3. **Caching** - Reuse embeddings for identical texts
4. **SSD storage** - Faster disk I/O

### For Better Quality

1. **Use mxbai-embed-large** - Higher dimensional embeddings
2. **Increase chunk overlap** - Better context preservation
3. **Fine-tune prompts** - Optimize for your domain

## 📊 Resource Requirements

### Minimum
- CPU: 2 cores
- RAM: 4GB
- Storage: 5GB

### Recommended
- CPU: 4+ cores
- RAM: 8GB
- Storage: 10GB
- GPU: Optional but speeds up processing

## 🔐 Privacy & Security

### Your Data Stays Local

- ✅ Documents never leave your machine
- ✅ Embeddings generated locally
- ✅ No cloud API calls for embeddings
- ✅ Complete control over your data

### Only Cloud Component

- Gemini API for TRIZ agent logic
- Problem descriptions sent to Gemini
- But your document corpus stays local

## 📈 Monitoring

### Check Ollama Status

```bash
# API endpoint
curl http://localhost:11434/api/version

# List running models
curl http://localhost:11434/api/tags

# Check embeddings endpoint
curl -X POST http://localhost:11434/api/embeddings \
  -H "Content-Type: application/json" \
  -d '{"model": "nomic-embed-text", "prompt": "test"}'
```

### Monitor Performance

```bash
# CPU usage
top -p $(pgrep ollama)

# Memory usage
ps aux | grep ollama

# Disk usage
df -h

# Network (should be local only)
netstat -an | grep 11434
```

## 🎉 Benefits of Local Embeddings

1. **Privacy**: Your documents never leave your machine
2. **Cost**: No API charges for embeddings
3. **Speed**: No network latency
4. **Reliability**: Works offline
5. **Control**: Choose your own models
6. **Compliance**: Meets data residency requirements

## 📝 Summary

You now have a TRIZ Agent system with:
- ✅ Local embeddings via Ollama
- ✅ No OpenAI dependency
- ✅ Full privacy for your documents
- ✅ Zero embedding costs
- ✅ Works offline (except Gemini agents)

The only cloud dependency is Gemini API for the TRIZ agent logic. All your documents, embeddings, and searches are 100% local!

---

**Need help?** Run `node test-ollama.js` to diagnose issues.