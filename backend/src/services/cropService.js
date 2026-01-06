import { logger } from '../utils/logger.js';

/**
 * Crop Data Service
 * Contains ICAR/FAO-based crop water requirements and soil detection
 */

// Crop water requirements (mm per season) based on ICAR/FAO data
const CROPS = {
    rice: {
        id: 'rice',
        name: 'Rice (Paddy)',
        nameHi: 'धान',
        icon: '🌾',
        waterNeed: 1200,  // mm per season (range: 1200-1500)
        growthDays: 120,
        seasons: ['kharif'],
        criticalStages: [
            { week: 1, name: 'Transplanting', waterPercent: 15 },
            { week: 3, name: 'Tillering', waterPercent: 25 },
            { week: 6, name: 'Panicle Initiation', waterPercent: 30 },
            { week: 10, name: 'Flowering', waterPercent: 20 },
            { week: 14, name: 'Grain Filling', waterPercent: 10 }
        ],
        soilFactors: { alluvial: 1.0, black: 0.9, red: 1.1, laterite: 1.2, sandy: 1.3 },
        isHighWater: true
    },
    wheat: {
        id: 'wheat',
        name: 'Wheat',
        nameHi: 'गेहूं',
        icon: '🌾',
        waterNeed: 450,
        growthDays: 140,
        seasons: ['rabi'],
        criticalStages: [
            { week: 1, name: 'Sowing', waterPercent: 10 },
            { week: 3, name: 'Crown Root', waterPercent: 15 },
            { week: 6, name: 'Tillering', waterPercent: 20 },
            { week: 10, name: 'Flowering', waterPercent: 30 },
            { week: 14, name: 'Grain Filling', waterPercent: 25 }
        ],
        soilFactors: { alluvial: 1.0, black: 0.9, red: 1.05, laterite: 1.1, sandy: 1.2 },
        isHighWater: false
    },
    sugarcane: {
        id: 'sugarcane',
        name: 'Sugarcane',
        nameHi: 'गन्ना',
        icon: '🎋',
        waterNeed: 2000,
        growthDays: 365,
        seasons: ['annual'],
        criticalStages: [
            { week: 4, name: 'Germination', waterPercent: 10 },
            { week: 12, name: 'Tillering', waterPercent: 25 },
            { week: 26, name: 'Grand Growth', waterPercent: 40 },
            { week: 40, name: 'Maturation', waterPercent: 25 }
        ],
        soilFactors: { alluvial: 1.0, black: 0.85, red: 1.1, laterite: 1.15, sandy: 1.25 },
        isHighWater: true
    },
    cotton: {
        id: 'cotton',
        name: 'Cotton',
        nameHi: 'कपास',
        icon: '🌿',
        waterNeed: 700,
        growthDays: 180,
        seasons: ['kharif'],
        criticalStages: [
            { week: 2, name: 'Establishment', waterPercent: 10 },
            { week: 6, name: 'Square Formation', waterPercent: 20 },
            { week: 10, name: 'Flowering', waterPercent: 35 },
            { week: 16, name: 'Boll Development', waterPercent: 25 },
            { week: 22, name: 'Maturation', waterPercent: 10 }
        ],
        soilFactors: { alluvial: 1.05, black: 0.9, red: 1.0, laterite: 1.1, sandy: 1.2 },
        isHighWater: true
    },
    maize: {
        id: 'maize',
        name: 'Maize (Corn)',
        nameHi: 'मक्का',
        icon: '🌽',
        waterNeed: 500,
        growthDays: 100,
        seasons: ['kharif', 'rabi'],
        criticalStages: [
            { week: 1, name: 'Germination', waterPercent: 10 },
            { week: 4, name: 'Vegetative', waterPercent: 25 },
            { week: 7, name: 'Tasseling', waterPercent: 35 },
            { week: 10, name: 'Grain Filling', waterPercent: 30 }
        ],
        soilFactors: { alluvial: 1.0, black: 0.95, red: 1.05, laterite: 1.1, sandy: 1.15 },
        isHighWater: false
    },
    chickpea: {
        id: 'chickpea',
        name: 'Chickpea (Gram)',
        nameHi: 'चना',
        icon: '🫘',
        waterNeed: 350,
        growthDays: 110,
        seasons: ['rabi'],
        criticalStages: [
            { week: 2, name: 'Establishment', waterPercent: 15 },
            { week: 5, name: 'Branching', waterPercent: 25 },
            { week: 8, name: 'Flowering', waterPercent: 35 },
            { week: 12, name: 'Pod Filling', waterPercent: 25 }
        ],
        soilFactors: { alluvial: 1.0, black: 0.85, red: 1.0, laterite: 1.05, sandy: 1.1 },
        isHighWater: false
    },
    lentil: {
        id: 'lentil',
        name: 'Lentil (Masoor)',
        nameHi: 'मसूर',
        icon: '🫘',
        waterNeed: 300,
        growthDays: 100,
        seasons: ['rabi'],
        criticalStages: [
            { week: 2, name: 'Establishment', waterPercent: 20 },
            { week: 5, name: 'Vegetative', waterPercent: 25 },
            { week: 8, name: 'Flowering', waterPercent: 35 },
            { week: 11, name: 'Pod Filling', waterPercent: 20 }
        ],
        soilFactors: { alluvial: 1.0, black: 0.9, red: 1.0, laterite: 1.05, sandy: 1.1 },
        isHighWater: false
    },
    bajra: {
        id: 'bajra',
        name: 'Pearl Millet (Bajra)',
        nameHi: 'बाजरा',
        icon: '🌿',
        waterNeed: 400,
        growthDays: 90,
        seasons: ['kharif'],
        criticalStages: [
            { week: 1, name: 'Germination', waterPercent: 15 },
            { week: 4, name: 'Vegetative', waterPercent: 30 },
            { week: 7, name: 'Flowering', waterPercent: 35 },
            { week: 10, name: 'Grain Filling', waterPercent: 20 }
        ],
        soilFactors: { alluvial: 1.0, black: 0.95, red: 0.95, laterite: 1.0, sandy: 1.0 },
        isHighWater: false
    },
    groundnut: {
        id: 'groundnut',
        name: 'Groundnut (Peanut)',
        nameHi: 'मूंगफली',
        icon: '🥜',
        waterNeed: 500,
        growthDays: 120,
        seasons: ['kharif', 'rabi'],
        criticalStages: [
            { week: 2, name: 'Establishment', waterPercent: 15 },
            { week: 5, name: 'Flowering', waterPercent: 30 },
            { week: 9, name: 'Pegging', waterPercent: 35 },
            { week: 14, name: 'Maturation', waterPercent: 20 }
        ],
        soilFactors: { alluvial: 1.0, black: 0.9, red: 0.95, laterite: 1.05, sandy: 1.0 },
        isHighWater: false
    },
    soybean: {
        id: 'soybean',
        name: 'Soybean',
        nameHi: 'सोयाबीन',
        icon: '🫛',
        waterNeed: 450,
        growthDays: 100,
        seasons: ['kharif'],
        criticalStages: [
            { week: 2, name: 'Establishment', waterPercent: 15 },
            { week: 5, name: 'Vegetative', waterPercent: 25 },
            { week: 8, name: 'Flowering', waterPercent: 35 },
            { week: 12, name: 'Pod Filling', waterPercent: 25 }
        ],
        soilFactors: { alluvial: 1.0, black: 0.85, red: 1.0, laterite: 1.05, sandy: 1.1 },
        isHighWater: false
    }
};

// District-wise soil type mapping (based on NABARD/ICAR data)
// Primary soil type by state/region
const SOIL_BY_STATE = {
    'Punjab': 'alluvial',
    'Haryana': 'alluvial',
    'Uttar Pradesh': 'alluvial',
    'Bihar': 'alluvial',
    'West Bengal': 'alluvial',
    'Assam': 'alluvial',
    'Maharashtra': 'black',
    'Madhya Pradesh': 'black',
    'Gujarat': 'black',
    'Andhra Pradesh': 'black',
    'Telangana': 'black',
    'Karnataka': 'red',
    'Tamil Nadu': 'red',
    'Odisha': 'red',
    'Jharkhand': 'red',
    'Chhattisgarh': 'red',
    'Kerala': 'laterite',
    'Goa': 'laterite',
    'Rajasthan': 'sandy',
    'Delhi': 'alluvial',
    'Uttarakhand': 'alluvial',
    'Himachal Pradesh': 'alluvial'
};

// More specific district overrides where needed
const SOIL_BY_DISTRICT = {
    // Maharashtra specifics
    'Vidarbha': 'black',
    'Marathwada': 'black',
    'Pune': 'red',
    'Kolhapur': 'laterite',
    // Karnataka specifics
    'Belgaum': 'black',
    'Dharwad': 'black',
    'Mangalore': 'laterite',
    // Add more as needed
};

const SOIL_TYPES = {
    alluvial: { name: 'Alluvial', waterRetention: 'Medium', description: 'Common in river plains, good for most crops' },
    black: { name: 'Black (Regur)', waterRetention: 'High', description: 'Excellent for cotton, holds moisture well' },
    red: { name: 'Red', waterRetention: 'Low-Medium', description: 'Common in peninsular India, needs more irrigation' },
    laterite: { name: 'Laterite', waterRetention: 'Low', description: 'Found in coastal areas, drains quickly' },
    sandy: { name: 'Sandy', waterRetention: 'Very Low', description: 'Arid regions, requires frequent irrigation' }
};

class CropService {
    /**
     * Get all available crops
     */
    getCropList() {
        return Object.values(CROPS).map(crop => ({
            id: crop.id,
            name: crop.name,
            nameHi: crop.nameHi,
            icon: crop.icon,
            waterNeed: crop.waterNeed,
            growthDays: crop.growthDays,
            seasons: crop.seasons,
            isHighWater: crop.isHighWater
        }));
    }

    /**
     * Get crop by ID with full details
     */
    getCropById(cropId) {
        return CROPS[cropId] || null;
    }

    /**
     * Get all soil types
     */
    getSoilTypes() {
        return Object.entries(SOIL_TYPES).map(([id, info]) => ({
            id,
            ...info
        }));
    }

    /**
     * Auto-detect soil type from state/district
     */
    detectSoilType(state, district = null) {
        // Check district override first
        if (district && SOIL_BY_DISTRICT[district]) {
            return SOIL_BY_DISTRICT[district];
        }
        // Fall back to state
        return SOIL_BY_STATE[state] || 'alluvial';
    }

    /**
     * Calculate total water requirement for a crop
     * @param {string} cropId - Crop identifier
     * @param {number} farmSizeHa - Farm size in hectares
     * @param {string} soilType - Soil type (alluvial, black, red, laterite, sandy)
     * @returns {object} Water requirement details
     */
    calculateWaterRequirement(cropId, farmSizeHa, soilType = 'alluvial') {
        const crop = CROPS[cropId];
        if (!crop) {
            throw new Error(`Unknown crop: ${cropId}`);
        }

        const soilFactor = crop.soilFactors[soilType] || 1.0;
        const baseWaterMm = crop.waterNeed * soilFactor;

        // Convert mm to cubic meters (1mm over 1ha = 10 cubic meters)
        const totalWaterM3 = baseWaterMm * farmSizeHa * 10;

        // Estimate pumping hours (assuming 15 m³/hour yield - typical for bore wells)
        const pumpingHours = Math.round(totalWaterM3 / 15);

        return {
            cropId,
            cropName: crop.name,
            farmSizeHa,
            soilType,
            soilFactor,
            baseWaterMm: crop.waterNeed,
            adjustedWaterMm: Math.round(baseWaterMm),
            totalWaterM3: Math.round(totalWaterM3),
            pumpingHours,
            growthDays: crop.growthDays
        };
    }

    /**
     * Generate weekly irrigation schedule
     * @param {string} cropId - Crop identifier
     * @param {string} sowDate - Sowing date (ISO string)
     * @param {number} farmSizeHa - Farm size in hectares
     * @param {string} soilType - Soil type
     * @param {Array} waterPredictions - TFT predictions for water availability (optional)
     * @returns {object} Irrigation schedule with weekly events
     */
    generateIrrigationSchedule(cropId, sowDate, farmSizeHa, soilType, waterPredictions = []) {
        const crop = CROPS[cropId];
        if (!crop) {
            throw new Error(`Unknown crop: ${cropId}`);
        }

        const waterReq = this.calculateWaterRequirement(cropId, farmSizeHa, soilType);
        const startDate = new Date(sowDate);
        const schedule = [];

        // Total weeks of crop growth
        const totalWeeks = Math.ceil(crop.growthDays / 7);

        // Distribute water across critical stages
        for (const stage of crop.criticalStages) {
            const weekStart = stage.week;
            const waterForStage = (stage.waterPercent / 100) * waterReq.adjustedWaterMm;
            const waterPerWeek = waterForStage / 2; // Distribute over ~2 weeks per stage

            // Add 2 irrigation events per critical stage
            for (let i = 0; i < 2; i++) {
                const weekNum = weekStart + i;
                if (weekNum > totalWeeks) break;

                const eventDate = new Date(startDate);
                eventDate.setDate(eventDate.getDate() + (weekNum * 7));

                // Check water availability from predictions
                let availabilityNote = '';
                let isCritical = false;
                if (waterPredictions.length > 0) {
                    const predIndex = Math.min(weekNum * 7, waterPredictions.length - 1);
                    const prediction = waterPredictions[predIndex];
                    if (prediction && prediction.predictedLevel < -10) {
                        availabilityNote = ' ⚠️ Water level low';
                        isCritical = true;
                    }
                }

                schedule.push({
                    week: weekNum,
                    date: eventDate.toISOString().split('T')[0],
                    stageName: stage.name,
                    waterAmount: Math.round(waterPerWeek),
                    description: `${stage.name} phase - Apply ${Math.round(waterPerWeek)}mm${availabilityNote}`,
                    critical: isCritical || stage.waterPercent >= 30,
                    waterM3: Math.round(waterPerWeek * farmSizeHa * 10)
                });
            }
        }

        // Sort by week
        schedule.sort((a, b) => a.week - b.week);

        // Calculate water savings vs traditional flood irrigation
        const traditionalWaterMm = crop.waterNeed * 1.3; // Traditional uses ~30% more
        const waterSavingsPercent = Math.round(((traditionalWaterMm - waterReq.adjustedWaterMm) / traditionalWaterMm) * 100);

        return {
            cropId,
            cropName: crop.name,
            farmSizeHa,
            soilType,
            sowDate,
            harvestDate: this.calculateHarvestDate(sowDate, crop.growthDays),
            schedule,
            totalWaterNeed: waterReq.adjustedWaterMm,
            totalWaterM3: waterReq.totalWaterM3,
            pumpingHours: waterReq.pumpingHours,
            waterSavings: waterSavingsPercent,
            totalWeeks,
            irrigationCount: schedule.length
        };
    }

    /**
     * Calculate harvest date
     */
    calculateHarvestDate(sowDate, growthDays) {
        const harvestDate = new Date(sowDate);
        harvestDate.setDate(harvestDate.getDate() + growthDays);
        return harvestDate.toISOString().split('T')[0];
    }

    /**
     * Get crop recommendations based on water availability
     * @param {number} availableWaterMm - Available water in mm
     * @param {string} season - Current/target season (kharif, rabi, annual)
     * @param {string} soilType - Soil type
     * @returns {Array} Recommended crops sorted by suitability
     */
    getCropRecommendations(availableWaterMm, season = 'kharif', soilType = 'alluvial') {
        const recommendations = [];

        for (const crop of Object.values(CROPS)) {
            // Filter by season
            if (!crop.seasons.includes(season) && !crop.seasons.includes('annual')) {
                continue;
            }

            const adjustedNeed = crop.waterNeed * (crop.soilFactors[soilType] || 1.0);
            const suitabilityScore = Math.min(100, Math.round((availableWaterMm / adjustedNeed) * 100));

            recommendations.push({
                cropId: crop.id,
                cropName: crop.name,
                icon: crop.icon,
                waterNeed: Math.round(adjustedNeed),
                availableWater: availableWaterMm,
                suitabilityScore,
                canGrow: suitabilityScore >= 80,
                isLowWater: !crop.isHighWater,
                recommendation: suitabilityScore >= 100
                    ? 'Excellent choice - sufficient water available'
                    : suitabilityScore >= 80
                        ? 'Good choice - may need careful water management'
                        : suitabilityScore >= 50
                            ? 'Risky - consider low-water alternative'
                            : 'Not recommended - insufficient water'
            });
        }

        // Sort by suitability, prefer low-water crops when water is scarce
        return recommendations.sort((a, b) => {
            if (availableWaterMm < 600) {
                // Prefer low-water crops
                if (a.isLowWater !== b.isLowWater) return a.isLowWater ? -1 : 1;
            }
            return b.suitabilityScore - a.suitabilityScore;
        });
    }
}

export const cropService = new CropService();
