#!/usr/bin/env node
/**
 * Sync Script - Populate Firestore with WRIS groundwater data
 * 
 * Fetches last 1000 readings per state/district from WRIS API
 * Stores unique stations and readings to Firestore
 * Run manually or via cron every 2 hours
 */

import 'dotenv/config';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import axios from 'axios';

// Initialize Firebase
// Initialize Firebase
const serviceAccount = process.env.GOOGLE_APPLICATION_CREDENTIALS
    ? JSON.parse(await import('fs').then(fs => fs.promises.readFile(process.env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8')))
    : (process.env.FIREBASE_PRIVATE_KEY && process.env.FIREBASE_CLIENT_EMAIL)
        ? {
            projectId: process.env.FIREBASE_PROJECT_ID,
            clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
            privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
        }
        : null;

if (serviceAccount) {
    initializeApp({ credential: cert(serviceAccount) });
} else {
    initializeApp();
}

const db = getFirestore();

// Verify DB connection
try {
    console.log('🔌 Verifying Firestore connection...');
    const collections = await db.listCollections();
    console.log(`✅ Connected! Found ${collections.length} collections.`);
} catch (e) {
    console.error(`❌ Firestore connection failed: ${e.message}`);
    process.exit(1);
}

// WRIS API config
const WRIS_BASE = 'https://indiawris.gov.in/Dataset';
const STATES_JSON_URL = 'https://raw.githubusercontent.com/sab99r/Indian-States-And-Districts/master/states-and-districts.json';

// Priority states removed - fetching ALL states

async function fetchStatesData() {
    console.log('📥 Fetching states/districts from GitHub...');
    const response = await axios.get(STATES_JSON_URL);
    return response.data.states;
}

async function fetchWRISReadings(state, district, size = 200) {
    // 30-day interval from current date (to limit data volume)
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30);

    const endpoint = 'Ground%20Water%20Level';

    // Build query string manually to use %20 encoding (not + like URLSearchParams)
    const params = [
        `stateName=${encodeURIComponent(state)}`,
        `districtName=${encodeURIComponent(district)}`,
        `agencyName=CGWB`,
        `startdate=${startDate.toISOString().split('T')[0]}`,
        `enddate=${endDate.toISOString().split('T')[0]}`,
        `download=false`,
        `page=2`,
        `size=${size}`
    ].join('&');

    const url = `${WRIS_BASE}/${endpoint}?${params}`;

    try {
        // Match EXACTLY what the working curl command does
        const response = await axios.post(url, null, {
            headers: {
                'sec-ch-ua-platform': '"Android"',
                'Referer': 'https://indiawris.gov.in/swagger-ui/index.html',
                'User-Agent': 'Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36',
                'accept': 'application/json',
                'sec-ch-ua': '"Chromium";v="142", "Google Chrome";v="142", "Not_A Brand";v="99"',
                'sec-ch-ua-mobile': '?1'
            },
            timeout: 30000
        });

        if (response.data?.statusCode === 200) {
            return response.data.data || [];
        }
        return [];
    } catch (error) {
        console.log(`   ⚠️ API error: ${error.message.substring(0, 40)}`);
        return [];
    }
}


async function storeToFirestore(readings, state, district) {
    console.log(`   📝 Storing ${readings.length} readings for ${district}...`);
    if (readings.length === 0) return { stations: 0, readings: 0 };

    const BATCH_LIMIT = 450; // Safety margin below 500
    let batch = db.batch();
    let opCount = 0;
    const stationsMap = new Map();
    let count = 0;

    // Process readings and extract unique stations
    for (const r of readings) {
        const stationCode = (r.stationCode || 'UNKNOWN').replace(/[\/\s.#$\[\]]/g, '_');
        const timestamp = new Date(r.dataTime).getTime();

        // Store station (unique by code)
        if (!stationsMap.has(stationCode)) {
            stationsMap.set(stationCode, {
                id: stationCode,
                code: stationCode,
                name: r.stationName || 'Unknown',
                state: state,
                district: district,
                location: {
                    latitude: r.latitude || 0,
                    longitude: r.longitude || 0
                },
                wellType: r.wellType || null,
                wellDepth: r.wellDepth || null,
                aquiferType: r.wellAquiferType || null,
                currentLevel: r.dataValue,
                lastUpdated: new Date(),
                source: 'WRIS'
            });
        }

        // Store reading
        const readingId = `${stationCode}_${timestamp}`;
        const readingRef = db.collection('readings').doc(readingId);
        batch.set(readingRef, {
            stationCode,
            stationName: r.stationName || 'Unknown',
            state,
            district,
            level: r.dataValue,
            unit: r.unit || 'm',
            timestamp: new Date(r.dataTime),
            latitude: r.latitude || 0,
            longitude: r.longitude || 0,
            source: 'GROUNDWATER'
        }, { merge: true });

        opCount++;
        if (opCount >= BATCH_LIMIT) {
            await batch.commit();
            batch = db.batch();
            opCount = 0;
        }
    }
    console.log('');

    // Add stations to batch
    for (const [code, station] of stationsMap) {
        const stationRef = db.collection('stations').doc(code);
        batch.set(stationRef, station, { merge: true });

        opCount++;
        if (opCount >= BATCH_LIMIT) {
            await batch.commit();
            batch = db.batch();
            opCount = 0;
        }
    }

    // Commit remaining
    if (opCount > 0) {
        await batch.commit();
    }

    return { stations: stationsMap.size, readings: readings.length };
}

async function runSync() {
    console.log('═'.repeat(60));
    console.log('SUBTERRA DATA SYNC - WRIS → FIRESTORE');
    console.log('═'.repeat(60));
    console.log(`Started at: ${new Date().toISOString()}\n`);

    let totalStations = 0;
    let totalReadings = 0;
    let errors = 0;

    try {
        const allStates = await fetchStatesData();
        // Fetch ALL states
        const statesToSync = allStates;

        console.log(`\n📊 Syncing ALL ${statesToSync.length} states\n`);

        for (const stateData of statesToSync) {
            const stateName = stateData.state;
            // Limit to 5 districts per state to stay within Firebase limits
            const districts = stateData.districts.slice(0, 5);

            console.log(`\n📍 ${stateName} (${districts.length} districts)`);

            for (const district of districts) {
                const cleanDistrict = district.split('(')[0].trim();
                process.stdout.write(`   → ${cleanDistrict}... `);

                try {
                    const readings = await fetchWRISReadings(stateName, cleanDistrict, 200);

                    if (readings.length > 0) {
                        const result = await storeToFirestore(readings, stateName, cleanDistrict);
                        totalStations += result.stations;
                        totalReadings += result.readings;
                        console.log(`✅ ${result.stations} stations, ${result.readings} readings`);
                    } else {
                        console.log('⚪ No data');
                    }
                } catch (err) {
                    errors++;
                    console.log(`❌ ${err.message.substring(0, 30)}`);
                }

                // Rate limiting
                await new Promise(r => setTimeout(r, 500));
            }
        }

        // Update sync status
        await db.collection('sync_status').doc('latest').set({
            lastRun: new Date(),
            statesProcessed: statesToSync.length,
            totalStations,
            totalReadings,
            errors,
            success: true
        });

    } catch (err) {
        console.error('\n❌ Fatal error:', err.message);
        await db.collection('sync_status').doc('latest').set({
            lastRun: new Date(),
            error: err.message,
            success: false
        });
    }

    console.log('\n' + '═'.repeat(60));
    console.log('SYNC COMPLETE');
    console.log(`Stations: ${totalStations} | Readings: ${totalReadings} | Errors: ${errors}`);
    console.log('═'.repeat(60));
}

runSync().catch(console.error);
