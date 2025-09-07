#!/usr/bin/env node

import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';

// Load environment variables
config();

const prisma = new PrismaClient();

async function generateEmbedding(text) {
  try {
    const response = await fetch('http://localhost:11434/api/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'nomic-embed-text',
        prompt: text
      })
    });
    
    const data = await response.json();
    return data.embedding;
  } catch (error) {
    console.error('Error generating embedding:', error);
    return null;
  }
}

async function populateVectors() {
  console.log('🚀 Starting vector population...\n');
  
  try {
    // Get all TRIZ principles
    const principles = await prisma.trizPrinciple.findMany();
    console.log(`Found ${principles.length} TRIZ principles`);
    
    let created = 0;
    
    // Generate embeddings for each principle
    for (const principle of principles) {
      const text = `${principle.name}: ${principle.description}`;
      console.log(`Generating embedding for: ${principle.name}`);
      
      const embedding = await generateEmbedding(text);
      
      if (embedding) {
        await prisma.vectorIndex.create({
          data: {
            id: `principle-${principle.id}`,
            collection: 'principles',
            documentId: principle.id.toString(),
            embedding: embedding,
            metadata: {
              type: 'principle',
              name: principle.name,
              category: principle.category
            }
          }
        });
        created++;
      }
    }
    
    console.log(`\n✅ Created ${created} principle embeddings`);
    
    // Get all engineering parameters
    const parameters = await prisma.engineeringParameter.findMany();
    console.log(`\nFound ${parameters.length} engineering parameters`);
    
    for (const param of parameters) {
      const text = `${param.name}: ${param.description}`;
      console.log(`Generating embedding for: ${param.name}`);
      
      const embedding = await generateEmbedding(text);
      
      if (embedding) {
        await prisma.vectorIndex.create({
          data: {
            id: `parameter-${param.id}`,
            collection: 'parameters',
            documentId: param.id.toString(),
            embedding: embedding,
            metadata: {
              type: 'parameter',
              name: param.name,
              category: param.category
            }
          }
        });
        created++;
      }
    }
    
    console.log(`\n✅ Created ${created} total embeddings`);
    
    // Get all materials
    const materials = await prisma.material.findMany();
    console.log(`\nFound ${materials.length} materials`);
    
    for (const material of materials) {
      const text = `${material.name}: ${material.description}. Properties: ${material.properties}. Applications: ${material.applications}`;
      console.log(`Generating embedding for material: ${material.name}`);
      
      const embedding = await generateEmbedding(text);
      
      if (embedding) {
        await prisma.vectorIndex.create({
          data: {
            id: `material-${material.id}`,
            collection: 'materials',
            documentId: material.id,
            embedding: embedding,
            metadata: {
              type: 'material',
              name: material.name,
              category: material.category
            }
          }
        });
        created++;
      }
    }
    
    console.log(`\n✅ Total vectors created: ${created}`);
    
  } catch (error) {
    console.error('Error populating vectors:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Run the script
populateVectors();