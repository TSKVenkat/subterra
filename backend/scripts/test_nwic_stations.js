/**
 * Test NWIC Stations API
 * Fetches station metadata to extract districts and station details.
 */

import axios from 'axios';

const NWIC_STATIONS_URL = 'https://gis.nwic.in/server/rest/services/NWIC/Groundwater_Stations/MapServer/0/query';

async function fetchStations() {
    console.log('Fetching stations from NWIC...');

    const params = {
        where: '1=1',
        outFields: 'station_code,station_name,state_name,district_name',
        f: 'json',
        returnGeometry: false,
        resultRecordCount: 100,
        resultOffset: 0,
        outSR: 4326
    };

    try {
        const response = await axios.get(NWIC_STATIONS_URL, { params });
        const features = response.data.features || [];

        console.log(`Fetched ${features.length} stations.`);

        if (features.length > 0) {
            const sample = features[0].attributes;
            console.log('Sample Station:', JSON.stringify(sample, null, 2));

            // Extract unique districts
            const districts = new Set();
            features.forEach(f => {
                const s = f.attributes.state_name;
                const d = f.attributes.district_name;
                if (s && d) districts.add(`${s}|${d}`);
            });

            console.log(`\nUnique Districts in this batch: ${districts.size}`);
            console.log(Array.from(districts).slice(0, 5));
        }

    } catch (error) {
        console.error('Error:', error.message);
    }
}

fetchStations();
