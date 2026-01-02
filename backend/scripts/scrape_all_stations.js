/**
 * Bulk Scraper for India-WRIS Groundwater Data
 * Fetches data for multiple districts across states.
 * 
 * Run with: node scrape_all_stations.js
 */

import axios from 'axios';

const BASE_URL = 'https://indiawris.gov.in/Dataset';
const ENDPOINT = 'Ground Water Level';

// List of State -> Districts to scrape
// Add more districts as needed
const LOCATIONS = {
    'Karnataka': ['Bangalore Urban', 'Bangalore Rural', 'Mysore', 'Chikmagalur', 'Ramanagara'],
    'Maharashtra': ['Pune', 'Mumbai', 'Nagpur', 'Nashik', 'Thane'],
    'Madhya Pradesh': ['Indore', 'Bhopal', 'Gwalior'],
    'Kerala': ['Thiruvananthapuram', 'Ernakulam', 'Kozhikode'],
    'Tamil Nadu': ['Chennai', 'Coimbatore', 'Madurai'],
    'Uttar Pradesh': ['Lucknow', 'Kanpur', 'Varanasi', 'Sonbhadra', 'Agra'],
    'Rajasthan': ['Udaipur', 'Jaipur', 'Jodhpur'],
    'West Bengal': ['Kolkata', 'Howrah'],
    'Andhra Pradesh': ['Visakhapatnam', 'Vijayawada'],
    'Gujarat': ['Ahmedabad', 'Surat'],
    'Odisha': ['Baleshwar', 'Bhubaneswar'],
    'Bihar': ['Patna', 'Gaya'],
    'Punjab': ['Ludhiana', 'Amritsar'],
    'Haryana': ['Panipat', 'Gurgaon']
};

async function scrapeAll() {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30); // Last 30 days

    console.log('='.repeat(80));
    console.log('STARTING BULK SCRAPE - INDIA WRIS');
    console.log(`Period: ${startDate.toISOString().split('T')[0]} to ${endDate.toISOString().split('T')[0]}`);
    console.log('='.repeat(80));

    let totalRecords = 0;
    let successDistricts = 0;
    let failedDistricts = 0;

    for (const [state, districts] of Object.entries(LOCATIONS)) {
        console.log(`\n>>> Processing State: ${state}`);

        for (const district of districts) {
            console.log(`   Fetching ${district}...`);

            try {
                const records = await fetchDistrictData(state, district, startDate, endDate);

                if (records.length > 0) {
                    console.log(`   ✅ Success: ${records.length} records found`);
                    totalRecords += records.length;
                    successDistricts++;

                    // Log first record as sample
                    const sample = records[0];
                    console.log(`      Sample: ${sample.stationName} (${sample.stationCode}) - ${sample.dataValue} m`);
                } else {
                    console.log(`   ⚠️  No data found (0 records)`);
                }
            } catch (error) {
                console.log(`   ❌ Failed: ${error.message}`);
                failedDistricts++;
            }

            // Small delay to be nice to the API
            await new Promise(resolve => setTimeout(resolve, 500));
        }
    }

    console.log('\n' + '='.repeat(80));
    console.log('SCRAPE COMPLETE');
    console.log(`Total Records: ${totalRecords}`);
    console.log(`Successful Districts: ${successDistricts}`);
    console.log(`Failed Districts: ${failedDistricts}`);
    console.log('='.repeat(80));
}

async function fetchDistrictData(state, district, startDate, endDate) {
    let page = 0;
    let hasMore = true;
    let allRecords = [];
    const MAX_PAGES = 20; // Limit to 2000 records per district

    while (hasMore && page < MAX_PAGES) {
        const params = new URLSearchParams({
            stateName: state,
            districtName: district,
            startdate: startDate.toISOString().split('T')[0],
            enddate: endDate.toISOString().split('T')[0],
            page: page.toString(),
            size: '100', // Fetch 100 at a time
            download: 'false',
            agencyName: 'CGWB'
        });

        const url = `${BASE_URL}/${encodeURIComponent(ENDPOINT)}?${params}`;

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
                allRecords = allRecords.concat(data);
                if (data.length < 100) {
                    hasMore = false;
                } else {
                    page++;
                }
            }
        } catch (error) {
            // If page 0 fails, throw error. If subsequent page fails, stop and return what we have.
            if (page === 0) throw error;
            console.log(`      Warning: Page ${page} failed, stopping fetch for this district.`);
            hasMore = false;
        }
    }

    return allRecords;
}

scrapeAll().catch(console.error);
