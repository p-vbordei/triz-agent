#!/usr/bin/env node

/**
 * Database Seeder for TRIZ Agent System
 * Seeds the database with initial TRIZ data
 */

import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';

config();

const prisma = new PrismaClient();

// TRIZ 40 Inventive Principles
const trizPrinciples = [
  { number: 1, name: 'Segmentation', description: 'Divide an object into independent parts' },
  { number: 2, name: 'Taking out', description: 'Separate interfering parts or properties' },
  { number: 3, name: 'Local quality', description: 'Change structure from uniform to non-uniform' },
  { number: 4, name: 'Asymmetry', description: 'Change shape from symmetrical to asymmetrical' },
  { number: 5, name: 'Merging', description: 'Bring closer or merge identical objects' },
  { number: 6, name: 'Universality', description: 'Make object perform multiple functions' },
  { number: 7, name: 'Nesting', description: 'Place one object inside another' },
  { number: 8, name: 'Anti-weight', description: 'Compensate for weight with aerodynamic or hydrodynamic forces' },
  { number: 9, name: 'Preliminary anti-action', description: 'Create stresses in object that oppose undesirable stresses' },
  { number: 10, name: 'Preliminary action', description: 'Perform required change in advance' },
  { number: 11, name: 'Beforehand cushioning', description: 'Prepare emergency means beforehand' },
  { number: 12, name: 'Equipotentiality', description: 'Limit position changes' },
  { number: 13, name: 'Inversion', description: 'Invert actions used to solve problem' },
  { number: 14, name: 'Spheroidality', description: 'Replace linear with curved, flat with spherical' },
  { number: 15, name: 'Dynamics', description: 'Allow object to change to be optimal' },
  { number: 16, name: 'Partial or excessive actions', description: 'If 100% is hard to achieve, use slightly less or more' },
  { number: 17, name: 'Another dimension', description: 'Move into new dimension' },
  { number: 18, name: 'Mechanical vibration', description: 'Cause object to oscillate or vibrate' },
  { number: 19, name: 'Periodic action', description: 'Make actions periodic' },
  { number: 20, name: 'Continuity of useful action', description: 'Work continuously, eliminate idle time' },
  { number: 21, name: 'Skipping', description: 'Conduct harmful process at high speed' },
  { number: 22, name: 'Blessing in disguise', description: 'Use harmful factors to achieve positive effect' },
  { number: 23, name: 'Feedback', description: 'Introduce feedback' },
  { number: 24, name: 'Intermediary', description: 'Use intermediary carrier or process' },
  { number: 25, name: 'Self-service', description: 'Make object serve itself' },
  { number: 26, name: 'Copying', description: 'Use simple, inexpensive copies' },
  { number: 27, name: 'Cheap short-living', description: 'Replace expensive object with cheap ones' },
  { number: 28, name: 'Mechanics substitution', description: 'Replace mechanical system' },
  { number: 29, name: 'Pneumatics and hydraulics', description: 'Use gas and liquid instead of solid' },
  { number: 30, name: 'Flexible shells', description: 'Use flexible shells and thin films' },
  { number: 31, name: 'Porous materials', description: 'Make object porous' },
  { number: 32, name: 'Color changes', description: 'Change color or transparency' },
  { number: 33, name: 'Homogeneity', description: 'Make interacting objects of same material' },
  { number: 34, name: 'Discarding and recovering', description: 'Discard parts that have fulfilled function' },
  { number: 35, name: 'Parameter changes', description: 'Change physical or chemical state' },
  { number: 36, name: 'Phase transitions', description: 'Use phenomena of phase transitions' },
  { number: 37, name: 'Thermal expansion', description: 'Use thermal expansion of materials' },
  { number: 38, name: 'Strong oxidants', description: 'Use strong oxidizers' },
  { number: 39, name: 'Inert atmosphere', description: 'Replace normal atmosphere with inert' },
  { number: 40, name: 'Composite materials', description: 'Change from uniform to composite materials' }
];

// 39 Engineering Parameters with categories
const engineeringParameters = [
  { number: 1, name: 'Weight of moving object', category: 'Physical', description: 'Mass of the object in motion' },
  { number: 2, name: 'Weight of stationary object', category: 'Physical', description: 'Mass of the object at rest' },
  { number: 3, name: 'Length of moving object', category: 'Geometric', description: 'Linear dimension of moving object' },
  { number: 4, name: 'Length of stationary object', category: 'Geometric', description: 'Linear dimension of stationary object' },
  { number: 5, name: 'Area of moving object', category: 'Geometric', description: 'Surface area of moving object' },
  { number: 6, name: 'Area of stationary object', category: 'Geometric', description: 'Surface area of stationary object' },
  { number: 7, name: 'Volume of moving object', category: 'Geometric', description: 'Cubic measure of moving object' },
  { number: 8, name: 'Volume of stationary object', category: 'Geometric', description: 'Cubic measure of stationary object' },
  { number: 9, name: 'Speed', category: 'Performance', description: 'Velocity of an object' },
  { number: 10, name: 'Force', category: 'Physical', description: 'Interaction that changes motion' },
  { number: 11, name: 'Stress or pressure', category: 'Physical', description: 'Force per unit area' },
  { number: 12, name: 'Shape', category: 'Geometric', description: 'External contour or appearance' },
  { number: 13, name: 'Stability of object composition', category: 'Structural', description: 'Integrity of system' },
  { number: 14, name: 'Strength', category: 'Structural', description: 'Ability to resist force' },
  { number: 15, name: 'Duration of action by moving object', category: 'Temporal', description: 'Time of action' },
  { number: 16, name: 'Duration of action by stationary object', category: 'Temporal', description: 'Time of action' },
  { number: 17, name: 'Temperature', category: 'Physical', description: 'Thermal condition' },
  { number: 18, name: 'Illumination intensity', category: 'Physical', description: 'Light flux per unit area' },
  { number: 19, name: 'Use of energy by moving object', category: 'Energy', description: 'Energy to do work' },
  { number: 20, name: 'Use of energy by stationary object', category: 'Energy', description: 'Energy to do work' },
  { number: 21, name: 'Power', category: 'Energy', description: 'Rate of energy use' },
  { number: 22, name: 'Loss of energy', category: 'Energy', description: 'Waste of energy' },
  { number: 23, name: 'Loss of substance', category: 'Resource', description: 'Waste of material' },
  { number: 24, name: 'Loss of information', category: 'Information', description: 'Loss of data' },
  { number: 25, name: 'Loss of time', category: 'Temporal', description: 'Time waste' },
  { number: 26, name: 'Quantity of substance', category: 'Resource', description: 'Amount of material' },
  { number: 27, name: 'Reliability', category: 'Quality', description: 'Ability to perform consistently' },
  { number: 28, name: 'Measurement accuracy', category: 'Quality', description: 'Closeness to true value' },
  { number: 29, name: 'Manufacturing precision', category: 'Quality', description: 'Consistency of characteristics' },
  { number: 30, name: 'External harm affects object', category: 'Harmful', description: 'Susceptibility to harmful effects' },
  { number: 31, name: 'Object-generated harmful factors', category: 'Harmful', description: 'Harmful effects generated' },
  { number: 32, name: 'Ease of manufacture', category: 'Operational', description: 'Simplicity of fabrication' },
  { number: 33, name: 'Ease of operation', category: 'Operational', description: 'Simplicity of use' },
  { number: 34, name: 'Ease of repair', category: 'Operational', description: 'Convenience of fixing' },
  { number: 35, name: 'Adaptability', category: 'Operational', description: 'Ability to respond to changes' },
  { number: 36, name: 'Device complexity', category: 'Structural', description: 'Number and diversity of elements' },
  { number: 37, name: 'Difficulty of detecting', category: 'Operational', description: 'Difficulty in measuring' },
  { number: 38, name: 'Extent of automation', category: 'Operational', description: 'Degree of automation' },
  { number: 39, name: 'Productivity', category: 'Performance', description: 'Output per unit time' }
];

// Sample materials
const materials = [
  {
    id: 'material-carbon-fiber',
    name: 'Carbon Fiber Composite',
    category: 'Composite',
    properties: {
      density: 1.6,
      tensileStrength: 3500,
      elasticModulus: 230,
      thermalExpansion: 0.5,
      maxTemp: 300
    }
  },
  {
    id: 'material-aluminum-7075',
    name: 'Aluminum 7075-T6',
    category: 'Metal',
    properties: {
      density: 2.81,
      tensileStrength: 572,
      elasticModulus: 71.7,
      thermalExpansion: 23.6,
      maxTemp: 200
    }
  },
  {
    id: 'material-titanium-gr5',
    name: 'Titanium Grade 5',
    category: 'Metal',
    properties: {
      density: 4.43,
      tensileStrength: 1170,
      elasticModulus: 113.8,
      thermalExpansion: 8.6,
      maxTemp: 400
    }
  }
];

// Sample problems
const sampleProblems = [
  {
    id: 'sample-problem-1',
    title: 'Reduce Weight While Maintaining Strength',
    description: 'Need to reduce component weight by 30% without compromising structural integrity',
    domain: 'Mechanical Engineering',
    industry: 'Aerospace',
    status: 'DRAFT',
    constraints: {
      technical: ['Must support 1000kg load', 'Operating temp -40 to +80°C'],
      economic: ['Budget $10,000', 'Production 1000 units'],
      environmental: ['Recyclable materials']
    }
  },
  {
    id: 'sample-problem-2',
    title: 'Increase Production Speed',
    description: 'Manufacturing line needs 50% speed increase without quality loss',
    domain: 'Manufacturing',
    industry: 'Electronics',
    status: 'DRAFT',
    constraints: {
      technical: ['Current: 100 units/hour', 'Defect rate < 0.1%'],
      economic: ['ROI within 12 months'],
      environmental: ['No energy increase']
    }
  }
];

async function seedDatabase() {
  console.log('🌱 Starting database seeding...\n');
  
  try {
    // Seed TRIZ Principles
    console.log('📚 Seeding TRIZ Principles...');
    let principleCount = 0;
    for (const principle of trizPrinciples) {
      await prisma.trizPrinciple.upsert({
        where: { id: principle.number },
        update: {
          name: principle.name,
          description: principle.description
        },
        create: {
          id: principle.number,
          name: principle.name,
          description: principle.description
        }
      });
      principleCount++;
    }
    console.log(`  ✅ ${principleCount} principles seeded`);
    
    // Seed Engineering Parameters
    console.log('\n📏 Seeding Engineering Parameters...');
    let paramCount = 0;
    for (const param of engineeringParameters) {
      await prisma.engineeringParameter.upsert({
        where: { id: param.number },
        update: {
          name: param.name,
          category: param.category,
          description: param.description
        },
        create: {
          id: param.number,
          name: param.name,
          category: param.category,
          description: param.description
        }
      });
      paramCount++;
    }
    console.log(`  ✅ ${paramCount} parameters seeded`);
    
    // Seed Materials
    console.log('\n🔧 Seeding Materials...');
    let materialCount = 0;
    for (const material of materials) {
      await prisma.material.upsert({
        where: { id: material.id },
        update: {
          name: material.name,
          category: material.category,
          properties: material.properties
        },
        create: {
          id: material.id,
          name: material.name,
          category: material.category,
          properties: material.properties
        }
      });
      materialCount++;
    }
    console.log(`  ✅ ${materialCount} materials seeded`);
    
    // Seed Sample Problems
    console.log('\n💡 Seeding Sample Problems...');
    let problemCount = 0;
    for (const problem of sampleProblems) {
      await prisma.problem.upsert({
        where: { id: problem.id },
        update: {
          title: problem.title,
          description: problem.description,
          status: problem.status,
          metadata: {
            domain: problem.domain,
            industry: problem.industry,
            constraints: problem.constraints
          }
        },
        create: {
          id: problem.id,
          title: problem.title,
          description: problem.description,
          status: problem.status,
          metadata: {
            domain: problem.domain,
            industry: problem.industry,
            constraints: problem.constraints
          }
        }
      });
      problemCount++;
    }
    console.log(`  ✅ ${problemCount} problems seeded`);
    
    // Create sample contradictions
    console.log('\n⚡ Creating Sample Contradictions...');
    const contradiction = await prisma.contradiction.upsert({
      where: { id: 'sample-contradiction-1' },
      update: {},
      create: {
        id: 'sample-contradiction-1',
        improvingParameterId: 1, // Weight of moving object
        worseningParameterId: 14, // Strength
        principles: [1, 8, 15, 40] // Segmentation, Anti-weight, Dynamics, Composite materials
      }
    });
    console.log('  ✅ Sample contradictions created');
    
    // Summary
    console.log('\n' + '='.repeat(50));
    console.log('✅ Database seeding completed successfully!');
    console.log('='.repeat(50));
    console.log('\n📊 Summary:');
    console.log(`  - TRIZ Principles: ${principleCount}`);
    console.log(`  - Engineering Parameters: ${paramCount}`);
    console.log(`  - Materials: ${materialCount}`);
    console.log(`  - Sample Problems: ${problemCount}`);
    console.log(`  - Contradictions: 1`);
    
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Execute seeding
seedDatabase().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});