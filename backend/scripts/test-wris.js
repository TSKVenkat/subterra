/**
 * India-WRIS API Test Script
 * Run with: node test-wris.js
 */

import axios from 'axios';

const BASE_URL = 'https://indiawris.gov.in/Dataset';
const ENDPOINT = 'Ground Water Level';

async function testWrisApi() {
    const testCases = [
        { state: 'Karnataka', district: '' }, // Test state-wide
        { state: 'Maharashtra', district: '' },
        { state: 'Madhya Pradesh', district: '' },
        { state: 'Kerala', district: '' },
    ];

    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30);

    console.log('='.repeat(60));
    console.log('India-WRIS Groundwater API Test');
    console.log(`Date Range: ${startDate.toISOString().split('T')[0]} to ${endDate.toISOString().split('T')[0]}`);
    console.log('='.repeat(60));

    for (const { state, district } of testCases) {
        console.log(`\n--- Testing: ${state} / ${district} ---`);

        // Try different casing variations
        const casings = [
            { stateName: state, districtName: district, label: 'Title Case' },
            { stateName: state.toUpperCase(), districtName: district.toUpperCase(), label: 'UPPERCASE' },
        ];

        for (const { stateName, districtName, label } of casings) {
            const params = new URLSearchParams({
                stateName,
                districtName,
                startdate: startDate.toISOString().split('T')[0],
                enddate: endDate.toISOString().split('T')[0],
                page: '0',
                size: '10',
                download: 'false',
                agencyName: 'CGWB'
            });

            const url = `${BASE_URL}/${encodeURIComponent(ENDPOINT)}?${params}`;

            try {
                console.log(`  [${label}] Requesting...`);
                const response = await axios.post(url, '{}', {
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                        'Content-Length': '0'
                    },
                    timeout: 30000
                });

                const data = response.data;
                console.log(`  [${label}] Status: ${data.statusCode || response.status}`);
                console.log(`  [${label}] Record count: ${data.data?.length || 0}`);

                if (data.data && data.data.length > 0) {
                    console.log(`  [${label}] Sample record:`);
                    const sample = data.data[0];
                    console.log(JSON.stringify({
                        stationCode: sample.stationCode,
                        stationName: sample.stationName,
                        dataValue: sample.dataValue,
                        dataTime: sample.dataTime,
                        stateName: sample.stateName,
                        districtName: sample.districtName
                    }, null, 4));
                }
            } catch (error) {
                console.log(`  [${label}] ERROR: ${error.response?.status || error.message}`);
                if (error.response?.data) {
                    console.log(`  [${label}] Response: ${JSON.stringify(error.response.data).slice(0, 200)}`);
                }
            }
        }
    }

    console.log('\n' + '='.repeat(60));
    console.log('Test complete');
}

testWrisApi().catch(console.error);
