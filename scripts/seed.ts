/**
 * Seeds DaawatDropTable with sample NGOs and winter wedding events in Jabalpur.
 * Safe to re-run (uses fixed IDs so PutCommand overwrites cleanly instead of duplicating).
 *
 * Run from orchestrator/:
 *   npx tsx ../scripts/seed.ts
 * Or with custom table/region:
 *   TABLE_NAME=DaawatDropTable AWS_REGION=ap-south-1 npx tsx ../scripts/seed.ts
 */

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';

const REGION = process.env.AWS_REGION ?? 'ap-south-1';
const TABLE_NAME = process.env.TABLE_NAME ?? 'DaawatDropTable';

const dynamo = new DynamoDBClient({ region: REGION });
const docClient = DynamoDBDocumentClient.from(dynamo, {
  marshallOptions: { removeUndefinedValues: true },
});

const now = new Date().toISOString();

const seedNgos = [
  {
    PK: 'NGO#ngo-jbp-001',
    SK: 'METADATA',
    GSI1PK: 'NGO#Jabalpur',
    GSI1SK: 'PRIMARY#ngo-jbp-001',
    ngoId: 'ngo-jbp-001',
    name: 'Narmada Annadaan Trust',
    city: 'Jabalpur',
    tier: 'PRIMARY',
    location: { lat: 23.1686, lng: 79.9339 }, // Near Civic Centre
    contactPhone: '+91-98260-11221',
    contactEmail: 'rescue@narmadaannadaan.org',
    isActive: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    PK: 'NGO#ngo-jbp-002',
    SK: 'METADATA',
    GSI1PK: 'NGO#Jabalpur',
    GSI1SK: 'PRIMARY#ngo-jbp-002',
    ngoId: 'ngo-jbp-002',
    name: 'Robin Hood Army - Jabalpur',
    city: 'Jabalpur',
    tier: 'PRIMARY',
    location: { lat: 23.1765, lng: 79.9508 }, // Near Civil Lines
    contactPhone: '+91-98260-33445',
    contactEmail: 'jabalpur@robinhoodarmy.org',
    isActive: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    PK: 'NGO#ngo-jbp-003',
    SK: 'METADATA',
    GSI1PK: 'NGO#Jabalpur',
    GSI1SK: 'BACKUP#ngo-jbp-003',
    ngoId: 'ngo-jbp-003',
    name: 'Sanskar Seva Foundation',
    city: 'Jabalpur',
    tier: 'BACKUP',
    location: { lat: 23.1538, lng: 79.9217 }, // Near Madan Mahal
    contactPhone: '+91-98260-55667',
    contactEmail: 'alerts@sanskarseva.org',
    isActive: true,
    createdAt: now,
    updatedAt: now,
  },
  {
    PK: 'NGO#ngo-jbp-004',
    SK: 'METADATA',
    GSI1PK: 'NGO#Jabalpur',
    GSI1SK: 'BACKUP#ngo-jbp-004',
    ngoId: 'ngo-jbp-004',
    name: 'Mahakaushal Food Bank',
    city: 'Jabalpur',
    tier: 'BACKUP',
    location: { lat: 23.1912, lng: 79.9145 }, // Near Vijay Nagar
    contactPhone: '+91-98260-77889',
    contactEmail: 'dispatch@mahakaushalfoodbank.org',
    isActive: true,
    createdAt: now,
    updatedAt: now,
  },
];

const seedEvents = [
  {
    PK: 'EVENT#evt-jbp-101',
    SK: 'METADATA',
    GSI1PK: 'EVENT#ALL',
    GSI1SK: now,
    eventId: 'evt-jbp-101',
    name: 'Sharma–Verma Winter Reception',
    venue: 'Spandan Lawns, Tilwara Road',
    city: 'Jabalpur',
    location: { lat: 23.1332, lng: 79.8825 },
    expectedHeadcount: 350,
    actualHeadcount: 260,
    tempC: 9,
    plannedItems: [
      { name: 'Dal Makhani', preparedKg: 45, isVeg: true },
      { name: 'Paneer Butter Masala', preparedKg: 40, isVeg: true },
      { name: 'Jeera Rice', preparedKg: 50, isVeg: true },
      { name: 'Gulab Jamun', preparedKg: 25, isVeg: true },
    ],
    createdAt: now,
    updatedAt: now,
  },
  {
    PK: 'EVENT#evt-jbp-102',
    SK: 'METADATA',
    GSI1PK: 'EVENT#ALL',
    GSI1SK: now,
    eventId: 'evt-jbp-102',
    name: 'Mishra Family Sangeet Dinner',
    venue: 'Vijan Mahal Banquet, Civil Lines',
    city: 'Jabalpur',
    location: { lat: 23.1636, lng: 79.9554 },
    expectedHeadcount: 200,
    actualHeadcount: 145,
    tempC: 10,
    plannedItems: [
      { name: 'Veg Biryani', preparedKg: 35, isVeg: true },
      { name: 'Chole Masala', preparedKg: 25, isVeg: true },
      { name: 'Butter Naan & Roti', preparedKg: 20, isVeg: true },
    ],
    createdAt: now,
    updatedAt: now,
  },
];

async function main() {
  console.log(`Seeding ${TABLE_NAME} in ${REGION}...`);

  for (const ngo of seedNgos) {
    await docClient.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: ngo,
      }),
    );
    console.log(`  ✔ NGO: ${ngo.name} (${ngo.tier})`);
  }

  for (const event of seedEvents) {
    await docClient.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: event,
      }),
    );
    console.log(`  ✔ Event: ${event.name}`);
  }

  console.log('\nDone! Seeded 4 NGOs and 2 Events.');
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
