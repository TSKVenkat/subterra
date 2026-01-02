/**
 * Smart Scraper for India-WRIS Groundwater Data
 * 
 * Features:
 * 1. Auto-discovers Districts: Fetches station metadata from NWIC to build a list of valid State/District pairs.
 * 2. Station Lookup: Can find a specific station by ID and fetch its data by resolving its district.
 * 3. Bulk Scrape: Can iterate through all discovered districts.
 * 
 * Run with: node smart_scraper.js [station_code]
 * If station_code is provided, it scrapes only that station.
 * Otherwise, it starts a bulk scrape of discovered districts.
 */

import axios from 'axios';

const NWIC_STATIONS_URL = 'https://gis.nwic.in/server/rest/services/NWIC/Groundwater_Stations/MapServer/0/query';
const WRIS_BASE_URL = 'https://indiawris.gov.in/Dataset';
const WRIS_ENDPOINT = 'Ground Water Level';

// Cache for metadata
let STATION_MAP = new Map(); // Code -> { state, district, name }
let DISTRICT_MAP = new Map(); // State -> Set(Districts)

async function fetchMetadata() {
    console.log('🔄 Fetching station metadata from NWIC to build district list...');

    let offset = 0;
    let hasMore = true;
    const BATCH_SIZE = 1000;
    let totalFetched = 0;

    // Safety limit to avoid infinite loops during testing
    const MAX_METADATA = 10000;

    while (hasMore && totalFetched < MAX_METADATA) {
        try {
            const params = {
                where: '1=1',
                outFields: 'station_code,station_name,state_name,district_name',
                f: 'json',
                returnGeometry: false,
                resultRecordCount: BATCH_SIZE,
                resultOffset: offset,
                outSR: 4326
            };

            const response = await axios.get(NWIC_STATIONS_URL, { params });
            const features = response.data.features || [];

            if (features.length === 0) {
                hasMore = false;
                break;
            }

            features.forEach(f => {
                const attrs = f.attributes;
                const code = attrs.station_code;
                const state = attrs.state_name;
                const district = attrs.district_name;

                if (code && state && district) {
                    // Store in Station Map
                    STATION_MAP.set(code, { state, district, name: attrs.station_name });

                    // Store in District Map
                    if (!DISTRICT_MAP.has(state)) {
                        DISTRICT_MAP.set(state, new Set());
                    }
                    DISTRICT_MAP.get(state).add(district);
                }
            });

            totalFetched += features.length;
            offset += features.length;
            process.stdout.write(`\r   Fetched ${totalFetched} stations...`);

            if (features.length < BATCH_SIZE) hasMore = false;

        } catch (error) {
            console.error(`\n❌ Error fetching metadata: ${error.message}`);
            hasMore = false;
        }
    }

    console.log(`\n✅ Metadata sync complete.`);
    console.log(`   Total Stations: ${STATION_MAP.size}`);
    console.log(`   Total States: ${DISTRICT_MAP.size}`);

    // Print summary of districts per state
    console.log('\n   Districts Discovered:');
    DISTRICT_MAP.forEach((districts, state) => {
        if (districts.size > 0) {
            console.log(`   - ${state}: ${districts.size} districts`);
        }
    });
    console.log('='.repeat(60));
}

async function scrapeDistrict(state, district, targetStationCode = null) {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30); // Last 30 days

    console.log(`\n📍 Scraping ${state} / ${district}...`);

    let page = 0;
    let hasMore = true;
    let recordsFound = 0;
    const MAX_PAGES = 20;

    while (hasMore && page < MAX_PAGES) {
        const params = new URLSearchParams({
            stateName: state,
            districtName: district,
            startdate: startDate.toISOString().split('T')[0],
            enddate: endDate.toISOString().split('T')[0],
            page: page.toString(),
            size: '100',
            download: 'false',
            agencyName: 'CGWB'
        });

        const url = `${WRIS_BASE_URL}/${encodeURIComponent(WRIS_ENDPOINT)}?${params}`;

        try {
            // Send null body and no Content-Type to match curl
            const response = await axios.post(url, null, {
                headers: {
                    'Accept': 'application/json',
                    'sec-ch-ua-platform': '"Android"',
                    'Referer': 'https://indiawris.gov.in/swagger-ui/index.html',
                    'User-Agent': 'Mozilla/5.0 (Linux; Android 6.0; Nexus 5 Build/MRA58N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36',
                    'sec-ch-ua': '"Chromium";v="142", "Google Chrome";v="142", "Not_A Brand";v="99"',
                    'sec-ch-ua-mobile': '?1'
                },
                timeout: 30000
            });

            const data = response.data?.data || [];

            if (data.length === 0) {
                hasMore = false;
            } else {
                recordsFound += data.length;

                // If looking for specific station, check if we found it
                if (targetStationCode) {
                    const match = data.find(r => r.stationCode === targetStationCode);
                    if (match) {
                        console.log(`\n🎯 FOUND TARGET STATION!`);
                        console.log(JSON.stringify(match, null, 2));
                        return match; // Return immediately if found
                    }
                } else {
                    // Bulk mode - just log sample
                    if (page === 0 && data.length > 0) {
                        const s = data[0];
                        console.log(`   ✅ Page ${page}: ${data.length} records. Sample: ${s.stationName} (${s.dataValue} m)`);
                    }
                }

                if (data.length < 100) hasMore = false;
                else page++;
            }
        } catch (error) {
            console.log(`   ⚠️ Page ${page} failed: ${error.message}`);
            hasMore = false;
        }
    }

    if (targetStationCode) {
        console.log(`   ❌ Target station ${targetStationCode} not found in its district readings.`);
    } else {
        console.log(`   Total records for district: ${recordsFound}`);
    }
}

async function main() {
    await fetchMetadata();

    const args = process.argv.slice(2);
    const targetStation = args[0];

    if (targetStation) {
        console.log(`\n🔍 Looking up station: ${targetStation}`);
        const info = STATION_MAP.get(targetStation);

        if (info) {
            console.log(`   Found in metadata: ${info.name} (${info.state}, ${info.district})`);
            await scrapeDistrict(info.state, info.district, targetStation);
        } else {
            console.log(`   ❌ Station code not found in metadata cache.`);
            console.log(`   (Note: Metadata fetch was limited to 10,000 records. Station might be in a later batch.)`);
        }
    } else {
        console.log(`\n🚀 Starting Bulk Scrape of ALL Discovered Districts...`);
        // Iterate through all discovered districts
        for (const [state, districts] of DISTRICT_MAP) {
            for (const district of districts) {
                await scrapeDistrict(state, district);
                await new Promise(r => setTimeout(r, 500)); // Delay
            }
        }
    }
}

main().catch(console.error);
