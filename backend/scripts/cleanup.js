#!/usr/bin/env node
/**
 * Firestore Cleanup Script
 * Clears all collections and prepares for fresh start
 */

import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { existsSync, readFileSync } from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });

// Initialize Firebase Admin
const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
    path.join(__dirname, '../serviceAccountKey.json');

if (!existsSync(serviceAccountPath)) {
    console.error('❌ Service account key not found at:', serviceAccountPath);
    console.log('Please ensure FIREBASE_SERVICE_ACCOUNT_PATH is set in .env');
    process.exit(1);
}

const serviceAccount = JSON.parse(readFileSync(serviceAccountPath, 'utf8'));

initializeApp({
    credential: cert(serviceAccount),
    projectId: serviceAccount.project_id
});

const db = getFirestore();

const COLLECTIONS_TO_CLEAR = [
    'stations',
    'waterReadings',
    'predictions',
    'alerts',
    'userReports',
    'users',
    'smsSubscriptions'
];

async function deleteCollection(collectionPath, batchSize = 500) {
    const collectionRef = db.collection(collectionPath);
    const query = collectionRef.orderBy('__name__').limit(batchSize);

    return new Promise((resolve, reject) => {
        deleteQueryBatch(query, batchSize, resolve, reject);
    });
}

async function deleteQueryBatch(query, batchSize, resolve, reject) {
    try {
        const snapshot = await query.get();

        if (snapshot.size === 0) {
            resolve(0);
            return;
        }

        const batch = db.batch();
        snapshot.docs.forEach((doc) => {
            batch.delete(doc.ref);
        });
        await batch.commit();

        console.log(`  Deleted ${snapshot.size} documents`);

        if (snapshot.size < batchSize) {
            resolve(snapshot.size);
            return;
        }

        // Recurse to delete more
        process.nextTick(() => {
            deleteQueryBatch(query, batchSize, resolve, reject);
        });
    } catch (error) {
        reject(error);
    }
}

async function clearAllCollections() {
    console.log('🧹 Starting Firestore cleanup...\n');

    for (const collection of COLLECTIONS_TO_CLEAR) {
        console.log(`📂 Clearing collection: ${collection}`);
        try {
            const snapshot = await db.collection(collection).count().get();
            const count = snapshot.data().count;

            if (count === 0) {
                console.log('  (already empty)\n');
                continue;
            }

            console.log(`  Found ${count} documents`);
            await deleteCollection(collection);
            console.log(`  ✅ Cleared ${collection}\n`);
        } catch (error) {
            console.error(`  ❌ Error clearing ${collection}:`, error.message);
        }
    }

    console.log('🎉 Firestore cleanup complete!');
}

async function clearRedis() {
    try {
        const { createClient } = await import('redis');
        const client = createClient({
            url: process.env.REDIS_URL || 'redis://localhost:6379'
        });

        await client.connect();
        await client.flushAll();
        await client.disconnect();

        console.log('🗑️  Redis cache cleared!');
    } catch (error) {
        console.log('⚠️  Redis not available or already empty');
    }
}

async function main() {
    console.log('═══════════════════════════════════════');
    console.log('   SUBTERRA - DATABASE CLEANUP SCRIPT  ');
    console.log('═══════════════════════════════════════\n');

    await clearRedis();
    await clearAllCollections();

    console.log('\n✨ Ready for fresh start!');
    process.exit(0);
}

main().catch(console.error);
