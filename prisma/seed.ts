import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// TRIZ 40 Inventive Principles
const trizPrinciples = [
  { id: 1, name: 'Segmentation', description: 'Divide an object into independent parts; make an object easy to disassemble; increase the degree of fragmentation or segmentation.' },
  { id: 2, name: 'Taking out', description: 'Separate an interfering part or property from an object, or single out the only useful part (or property) of an object.' },
  { id: 3, name: 'Local quality', description: 'Change the structure of an object from uniform to non-uniform; make each part of an object function in conditions most suitable for its operation.' },
  { id: 4, name: 'Asymmetry', description: 'Change the shape of an object from symmetrical to asymmetrical; if an object is asymmetrical, increase its degree of asymmetry.' },
  { id: 5, name: 'Merging', description: 'Bring closer together (or merge) identical or similar objects; assemble identical or similar parts to perform parallel operations.' },
  { id: 6, name: 'Universality', description: 'Make an object or system perform multiple functions; eliminate the need for other objects.' },
  { id: 7, name: 'Nesting', description: 'Place one object inside another; place multiple objects inside others; make one part pass through a cavity in another.' },
  { id: 8, name: 'Anti-weight', description: 'To compensate for the weight of an object, merge it with other objects that provide lift; use aerodynamic, hydrodynamic, and other forces.' },
  { id: 9, name: 'Preliminary anti-action', description: 'If it is necessary to perform an action with both harmful and useful effects, this action should be replaced with anti-actions.' },
  { id: 10, name: 'Preliminary action', description: 'Perform the required change of an object in advance; pre-arrange objects so they can come into action without delays.' },
  { id: 11, name: 'Beforehand cushioning', description: 'Prepare emergency means beforehand to compensate for the relatively low reliability of an object.' },
  { id: 12, name: 'Equipotentiality', description: 'In a potential field, limit position changes; change operating conditions to eliminate the need to raise or lower objects.' },
  { id: 13, name: 'The other way round', description: 'Invert the action used to solve the problem; make movable parts fixed, and fixed parts movable; turn the object upside down.' },
  { id: 14, name: 'Spheroidality', description: 'Replace linear parts with curved ones; use rollers, balls, spirals, domes; go from linear to rotary motion.' },
  { id: 15, name: 'Dynamics', description: 'Allow characteristics of an object to change to be optimal; divide an object into parts capable of movement relative to each other.' },
  { id: 16, name: 'Partial or excessive actions', description: 'If 100% of an objective is hard to achieve, achieve slightly less or slightly more to simplify the problem.' },
  { id: 17, name: 'Another dimension', description: 'Move objects in 2D or 3D space; use multi-story arrangement; tilt or re-orient; use another side.' },
  { id: 18, name: 'Mechanical vibration', description: 'Cause an object to oscillate or vibrate; increase frequency; use resonant frequency; use piezoelectric vibrators.' },
  { id: 19, name: 'Periodic action', description: 'Instead of continuous action, use periodic or pulsating actions; change frequency; use pauses between impulses.' },
  { id: 20, name: 'Continuity of useful action', description: 'Carry on work continuously; eliminate idle or intermittent actions; transition from reciprocating to rotary action.' },
  { id: 21, name: 'Skipping', description: 'Conduct a process at high speed to eliminate negative effects; rush through harmful stages.' },
  { id: 22, name: 'Blessing in disguise', description: 'Use harmful factors to achieve a positive effect; eliminate harmful factors by combining with other harmful factors.' },
  { id: 23, name: 'Feedback', description: 'Introduce feedback; if feedback exists, change its magnitude or influence; use positive and negative feedback.' },
  { id: 24, name: 'Intermediary', description: 'Use an intermediary carrier or process; temporarily merge one object with another.' },
  { id: 25, name: 'Self-service', description: 'Make an object serve itself by performing auxiliary functions; use waste resources, energy, or substances.' },
  { id: 26, name: 'Copying', description: 'Use simpler, inexpensive copies; replace expensive objects with inexpensive copies; use optical, acoustic, or other copies.' },
  { id: 27, name: 'Cheap short-living', description: 'Replace expensive objects with multiple inexpensive ones, compromising certain qualities.' },
  { id: 28, name: 'Mechanics substitution', description: 'Replace mechanical systems with sensory ones; use electric, magnetic, or electromagnetic fields; use moving fields.' },
  { id: 29, name: 'Pneumatics and hydraulics', description: 'Use gas and liquid parts instead of solid parts; use inflatable or hydraulic cushions; use air or water for energy storage.' },
  { id: 30, name: 'Flexible shells and films', description: 'Use flexible shells and thin films instead of solid structures; isolate objects from external environment using films.' },
  { id: 31, name: 'Porous materials', description: 'Make an object porous or add porous elements; fill pores with useful substances.' },
  { id: 32, name: 'Color changes', description: 'Change the color of an object or its environment; change transparency; use colored additives; use luminescent traces.' },
  { id: 33, name: 'Homogeneity', description: 'Make objects interact with objects of the same material; use materials with similar properties.' },
  { id: 34, name: 'Discarding and recovering', description: 'Make portions of an object disappear after use; restore consumable parts during operation.' },
  { id: 35, name: 'Parameter changes', description: 'Change physical state; change concentration or density; change flexibility; change temperature.' },
  { id: 36, name: 'Phase transitions', description: 'Use phenomena occurring during phase transitions; exploit volume changes, heat absorption, or release.' },
  { id: 37, name: 'Thermal expansion', description: 'Use thermal expansion of materials; use materials with different coefficients of thermal expansion.' },
  { id: 38, name: 'Strong oxidants', description: 'Replace common air with oxygen-enriched air; expose air or oxygen to ionizing radiation; use ozone.' },
  { id: 39, name: 'Inert atmosphere', description: 'Replace normal environment with an inert one; add neutral or inert parts.' },
  { id: 40, name: 'Composite materials', description: 'Change from uniform to composite materials; use different materials for different functions.' }
];

// TRIZ 39 Engineering Parameters
const engineeringParameters = [
  { id: 1, name: 'Weight of moving object', description: 'The mass of the object in motion' },
  { id: 2, name: 'Weight of stationary object', description: 'The mass of the object at rest' },
  { id: 3, name: 'Length of moving object', description: 'Linear dimension of moving object' },
  { id: 4, name: 'Length of stationary object', description: 'Linear dimension of stationary object' },
  { id: 5, name: 'Area of moving object', description: 'Surface area of moving object' },
  { id: 6, name: 'Area of stationary object', description: 'Surface area of stationary object' },
  { id: 7, name: 'Volume of moving object', description: 'Cubic measure of moving object' },
  { id: 8, name: 'Volume of stationary object', description: 'Cubic measure of stationary object' },
  { id: 9, name: 'Speed', description: 'Velocity of an object' },
  { id: 10, name: 'Force', description: 'Interaction that changes motion' },
  { id: 11, name: 'Stress or pressure', description: 'Force per unit area' },
  { id: 12, name: 'Shape', description: 'External contour of an object' },
  { id: 13, name: 'Stability of object composition', description: 'Integrity of the system' },
  { id: 14, name: 'Strength', description: 'Ability to resist force' },
  { id: 15, name: 'Duration of action by moving object', description: 'Time of operation' },
  { id: 16, name: 'Duration of action by stationary object', description: 'Service life' },
  { id: 17, name: 'Temperature', description: 'Thermal condition' },
  { id: 18, name: 'Illumination intensity', description: 'Light flux per unit area' },
  { id: 19, name: 'Use of energy by moving object', description: 'Energy efficiency in motion' },
  { id: 20, name: 'Use of energy by stationary object', description: 'Energy efficiency at rest' },
  { id: 21, name: 'Power', description: 'Rate of energy use' },
  { id: 22, name: 'Loss of energy', description: 'Waste of energy' },
  { id: 23, name: 'Loss of substance', description: 'Waste of material' },
  { id: 24, name: 'Loss of information', description: 'Loss of data' },
  { id: 25, name: 'Loss of time', description: 'Time waste' },
  { id: 26, name: 'Quantity of substance', description: 'Amount of material' },
  { id: 27, name: 'Reliability', description: 'Ability to perform consistently' },
  { id: 28, name: 'Measurement accuracy', description: 'Precision of measurement' },
  { id: 29, name: 'Manufacturing precision', description: 'Accuracy in production' },
  { id: 30, name: 'External harm affects object', description: 'Susceptibility to external factors' },
  { id: 31, name: 'Object-generated harmful factors', description: 'Side effects produced' },
  { id: 32, name: 'Ease of manufacture', description: 'Simplicity of production' },
  { id: 33, name: 'Ease of operation', description: 'User-friendliness' },
  { id: 34, name: 'Ease of repair', description: 'Maintainability' },
  { id: 35, name: 'Adaptability', description: 'Versatility' },
  { id: 36, name: 'Device complexity', description: 'System complexity' },
  { id: 37, name: 'Difficulty of detecting', description: 'Measurement difficulty' },
  { id: 38, name: 'Extent of automation', description: 'Level of automation' },
  { id: 39, name: 'Productivity', description: 'Output per unit time' }
];

// Sample contradiction matrix entries (subset for demonstration)
const contradictionMatrix = [
  // Weight of moving object (1) vs other parameters
  { improvingId: 1, degradingId: 2, principleIds: [2, 8, 15, 34] },
  { improvingId: 1, degradingId: 3, principleIds: [8, 15, 29, 34] },
  { improvingId: 1, degradingId: 5, principleIds: [2, 14, 18, 40] },
  { improvingId: 1, degradingId: 9, principleIds: [2, 14, 29, 30] },
  { improvingId: 1, degradingId: 14, principleIds: [1, 8, 40, 15] },
  
  // Strength (14) vs other parameters
  { improvingId: 14, degradingId: 1, principleIds: [1, 8, 40, 15] },
  { improvingId: 14, degradingId: 2, principleIds: [40, 26, 27, 1] },
  { improvingId: 14, degradingId: 3, principleIds: [1, 14, 35] },
  { improvingId: 14, degradingId: 7, principleIds: [9, 14, 17, 15] },
  { improvingId: 14, degradingId: 10, principleIds: [35, 10, 21] },
  
  // Speed (9) vs other parameters
  { improvingId: 9, degradingId: 1, principleIds: [2, 14, 29, 30] },
  { improvingId: 9, degradingId: 2, principleIds: [35, 13, 2, 14] },
  { improvingId: 9, degradingId: 14, principleIds: [11, 35, 27, 28] },
  { improvingId: 9, degradingId: 17, principleIds: [28, 30, 36, 2] },
  { improvingId: 9, degradingId: 21, principleIds: [15, 35, 2] },
  
  // Temperature (17) vs other parameters
  { improvingId: 17, degradingId: 1, principleIds: [35, 6, 22, 32] },
  { improvingId: 17, degradingId: 14, principleIds: [35, 24] },
  { improvingId: 17, degradingId: 21, principleIds: [19, 24, 3, 14] },
  { improvingId: 17, degradingId: 27, principleIds: [3, 35, 39] },
  { improvingId: 17, degradingId: 39, principleIds: [35, 38, 19, 18] }
];

// Sample materials
const materials = [
  {
    name: 'Carbon Fiber Composite',
    category: 'Composites',
    properties: {
      density: { value: 1.6, unit: 'g/cm³' },
      strength: { value: 3500, unit: 'MPa' },
      temperature: { max: 400, unit: '°C' }
    },
    applications: ['Aerospace structures', 'Racing cars', 'Sports equipment']
  },
  {
    name: 'Titanium Alloy Ti-6Al-4V',
    category: 'Metals',
    properties: {
      density: { value: 4.43, unit: 'g/cm³' },
      strength: { value: 950, unit: 'MPa' },
      temperature: { max: 600, unit: '°C' }
    },
    applications: ['Aircraft components', 'Medical implants', 'Marine applications']
  },
  {
    name: 'Shape Memory Alloy (Nitinol)',
    category: 'Smart Materials',
    properties: {
      density: { value: 6.45, unit: 'g/cm³' },
      transformation_temp: { value: 45, unit: '°C' },
      strain_recovery: { value: 8, unit: '%' }
    },
    applications: ['Actuators', 'Medical devices', 'Aerospace mechanisms']
  },
  {
    name: 'Aerogel',
    category: 'Ceramics',
    properties: {
      density: { value: 0.003, unit: 'g/cm³' },
      thermal_conductivity: { value: 0.013, unit: 'W/mK' },
      temperature: { max: 650, unit: '°C' }
    },
    applications: ['Thermal insulation', 'Aerospace', 'Energy storage']
  },
  {
    name: 'Graphene',
    category: 'Nanomaterials',
    properties: {
      thickness: { value: 0.345, unit: 'nm' },
      strength: { value: 130000, unit: 'MPa' },
      conductivity: { value: 'Excellent', unit: '' }
    },
    applications: ['Electronics', 'Composites', 'Energy storage', 'Sensors']
  }
];

// Sample patents
const patents = [
  {
    title: 'Lightweight High-Strength Composite Structure',
    abstract: 'A composite structure using carbon nanotubes for enhanced strength-to-weight ratio',
    inventorName: 'Example Inventor',
    filingDate: new Date('2023-01-15'),
    patentNumber: 'US12345678',
    principles: [1, 5, 40],
    relevanceScore: 0.95
  },
  {
    title: 'Self-Healing Material System',
    abstract: 'Material that automatically repairs micro-cracks using embedded microcapsules',
    inventorName: 'Example Inventor',
    filingDate: new Date('2023-03-20'),
    patentNumber: 'US87654321',
    principles: [25, 34, 35],
    relevanceScore: 0.88
  },
  {
    title: 'Adaptive Thermal Management System',
    abstract: 'Phase change material system for temperature regulation',
    inventorName: 'Example Inventor',
    filingDate: new Date('2023-06-10'),
    patentNumber: 'EP1234567',
    principles: [35, 36, 3],
    relevanceScore: 0.92
  }
];

// Sample cross-industry patterns
const crossIndustryPatterns = [
  {
    sourceIndustry: 'Aerospace',
    targetIndustry: 'Automotive',
    pattern: 'Lightweight structures',
    description: 'Honeycomb panels from aircraft adapted for car bodies',
    principles: [1, 7, 31, 40],
    successRate: 0.85
  },
  {
    sourceIndustry: 'Medical',
    targetIndustry: 'Consumer Products',
    pattern: 'Non-invasive monitoring',
    description: 'Medical sensors adapted for fitness wearables',
    principles: [25, 26, 28],
    successRate: 0.90
  },
  {
    sourceIndustry: 'Military',
    targetIndustry: 'Civilian',
    pattern: 'Advanced materials',
    description: 'Armor materials adapted for protective sports equipment',
    principles: [40, 14, 31],
    successRate: 0.78
  }
];

async function main() {
  console.log('🌱 Starting TRIZ database seed...');

  try {
    // Clear existing data
    await prisma.contradictionMatrix.deleteMany();
    await prisma.principleExample.deleteMany();
    await prisma.trizPrinciple.deleteMany();
    await prisma.engineeringParameter.deleteMany();
    await prisma.material.deleteMany();
    await prisma.patent.deleteMany();
    await prisma.crossIndustryPattern.deleteMany();

    // Insert TRIZ Principles
    console.log('📚 Inserting TRIZ principles...');
    for (const principle of trizPrinciples) {
      await prisma.trizPrinciple.create({
        data: principle
      });
    }

    // Insert Engineering Parameters
    console.log('⚙️ Inserting engineering parameters...');
    for (const parameter of engineeringParameters) {
      await prisma.engineeringParameter.create({
        data: parameter
      });
    }

    // Insert Contradiction Matrix entries
    console.log('🔄 Inserting contradiction matrix...');
    for (const entry of contradictionMatrix) {
      await prisma.contradictionMatrix.create({
        data: entry
      });
    }

    // Insert Materials
    console.log('🧪 Inserting materials...');
    for (const material of materials) {
      await prisma.material.create({
        data: {
          ...material,
          properties: JSON.stringify(material.properties),
          applications: material.applications
        }
      });
    }

    // Insert Patents
    console.log('📋 Inserting patents...');
    for (const patent of patents) {
      await prisma.patent.create({
        data: patent
      });
    }

    // Insert Cross-Industry Patterns
    console.log('🔗 Inserting cross-industry patterns...');
    for (const pattern of crossIndustryPatterns) {
      await prisma.crossIndustryPattern.create({
        data: pattern
      });
    }

    // Insert Principle Examples
    console.log('💡 Inserting principle examples...');
    const examples = [
      { principleId: 1, description: 'Modular furniture', industry: 'Furniture' },
      { principleId: 1, description: 'Segmented computer programs', industry: 'Software' },
      { principleId: 2, description: 'Noise cancellation headphones', industry: 'Electronics' },
      { principleId: 3, description: 'Ergonomic tools', industry: 'Tools' },
      { principleId: 5, description: 'Multi-core processors', industry: 'Computing' },
      { principleId: 7, description: 'Telescoping antenna', industry: 'Communications' },
      { principleId: 35, description: 'Phase change cooling', industry: 'Thermal Management' },
      { principleId: 40, description: 'Carbon fiber composites', industry: 'Materials' }
    ];

    for (const example of examples) {
      await prisma.principleExample.create({
        data: example
      });
    }

    console.log('✅ Seed completed successfully!');
    console.log(`
    Summary:
    - ${trizPrinciples.length} TRIZ principles
    - ${engineeringParameters.length} engineering parameters
    - ${contradictionMatrix.length} contradiction matrix entries
    - ${materials.length} materials
    - ${patents.length} patents
    - ${crossIndustryPatterns.length} cross-industry patterns
    - ${examples.length} principle examples
    `);

  } catch (error) {
    console.error('❌ Seed failed:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });