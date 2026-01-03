import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { graphqlClient, queries, mutations } from '../lib/graphql';
import type { Station, WaterReading, Prediction, AIInsight, Alert, StateStats, MapStation } from '../types';

// Stations
export function useStations(state?: string, district?: string) {
    return useQuery({
        queryKey: ['stations', state, district],
        queryFn: async () => {
            const data = await graphqlClient.request<{ stations: Station[] }>(queries.getStations, {
                state,
                district,
                limit: 200,
            });
            return data.stations;
        },
    });
}

// Station by code
export function useStation(code: string) {
    return useQuery({
        queryKey: ['station', code],
        queryFn: async () => {
            const data = await graphqlClient.request<{ stationByCode: Station }>(queries.getStationByCode, {
                code,
            });
            return data.stationByCode;
        },
        enabled: !!code,
    });
}

// Water Readings for a specific station
export function useReadings(stationCode: string, days = 30) {
    return useQuery({
        queryKey: ['readings', stationCode, days],
        queryFn: async () => {
            const data = await graphqlClient.request<{ readings: WaterReading[] }>(queries.getReadings, {
                stationCode,
                days,
            });
            return data.readings;
        },
        enabled: !!stationCode,
    });
}

// Readings by water source type (groundwater/reservoir/river)
export function useReadingsBySource(state: string, source: string, district?: string, days = 7) {
    return useQuery({
        queryKey: ['readingsBySource', state, source, district, days],
        queryFn: async () => {
            const data = await graphqlClient.request<{ readingsBySource: WaterReading[] }>(queries.getReadingsBySource, {
                state,
                district,
                source,
                days,
            });
            return data.readingsBySource;
        },
        enabled: !!state && !!source,
    });
}

// Map stations from multiple states
export function useMapStations() {
    const states = [
        'Karnataka', 'Maharashtra', 'Gujarat', 'Tamil Nadu', 'Kerala',
        'West Bengal', 'Andhra Pradesh', 'Uttar Pradesh', 'Rajasthan',
        'Madhya Pradesh', 'Telangana', 'Delhi'
    ];

    return useQuery({
        queryKey: ['mapStations'],
        queryFn: async () => {
            const allStations: MapStation[] = [];

            for (const state of states) {
                try {
                    const data = await graphqlClient.request<{ stations: Station[] }>(queries.getStations, {
                        state,
                        limit: 20,
                    });

                    data.stations.forEach((s: Station) => {
                        if (s.location?.latitude && s.location?.longitude) {
                            allStations.push({
                                code: s.code,
                                name: s.name,
                                level: s.currentLevel || 0,
                                timestamp: s.lastUpdated ? new Date(s.lastUpdated) : new Date(),
                                state: s.state,
                                district: s.district,
                                latitude: s.location.latitude,
                                longitude: s.location.longitude,
                            });
                        }
                    });
                } catch (e) {
                    console.warn(`Failed to fetch stations for ${state}:`, e);
                }
            }

            return allStations;
        },
        staleTime: 1000 * 60 * 10,
    });
}

// Predictions
export function usePredictions(stationCode: string, horizon = 14) {
    return useQuery({
        queryKey: ['predictions', stationCode, horizon],
        queryFn: async () => {
            const data = await graphqlClient.request<{ predictions: Prediction[] }>(queries.getPredictions, {
                stationCode,
                horizon,
            });
            return data.predictions;
        },
        enabled: !!stationCode,
    });
}

// AI Insights
export function useInsight(stateCode: string, language = 'en') {
    return useQuery({
        queryKey: ['insight', stateCode, language],
        queryFn: async () => {
            const data = await graphqlClient.request<{ insight: AIInsight }>(queries.getInsight, {
                stateCode,
                language,
            });
            return data.insight;
        },
        enabled: !!stateCode,
    });
}

// Seasonal Report
export function useSeasonalReport(stateCode: string, language = 'en') {
    return useQuery({
        queryKey: ['seasonalReport', stateCode, language],
        queryFn: async () => {
            const data = await graphqlClient.request<{ seasonalReport: AIInsight }>(queries.getSeasonalReport, {
                stateCode,
                language,
            });
            return data.seasonalReport;
        },
        enabled: !!stateCode,
    });
}

// Policy Recommendations
export function usePolicyRecommendations(stateCode: string, language = 'en') {
    return useQuery({
        queryKey: ['policyRecommendations', stateCode, language],
        queryFn: async () => {
            const data = await graphqlClient.request<{ policyRecommendations: AIInsight }>(queries.getPolicyRecommendations, {
                stateCode,
                language,
            });
            return data.policyRecommendations;
        },
        enabled: !!stateCode,
    });
}

// State Statistics
export function useStateStats(stateCode: string) {
    return useQuery({
        queryKey: ['stateStats', stateCode],
        queryFn: async () => {
            const data = await graphqlClient.request<{ stateStats: StateStats }>(queries.getStateStats, {
                stateCode,
            });
            return data.stateStats;
        },
        enabled: !!stateCode,
    });
}

// User Alerts
export function useAlerts(userId: string) {
    return useQuery({
        queryKey: ['alerts', userId],
        queryFn: async () => {
            const data = await graphqlClient.request<{ alerts: Alert[] }>(queries.getAlerts, {
                userId,
            });
            return data.alerts;
        },
        enabled: !!userId,
    });
}

// ============ POLICY MAKER HOOKS ============

// Region Stats
export function useRegionStats(level: string, code: string) {
    return useQuery({
        queryKey: ['regionStats', level, code],
        queryFn: async () => {
            const data = await graphqlClient.request<{ regionStats: any }>(queries.getRegionStats, {
                level,
                code,
            });
            return data.regionStats;
        },
        enabled: !!level && !!code,
    });
}

// Heatmap Data
export function useHeatmapData(stateCode: string) {
    return useQuery({
        queryKey: ['heatmapData', stateCode],
        queryFn: async () => {
            const data = await graphqlClient.request<{ heatmapData: any[] }>(queries.getHeatmapData, {
                stateCode,
            });
            return data.heatmapData;
        },
        enabled: !!stateCode,
    });
}

// District Comparison
export function useDistrictComparison(stateCode: string) {
    return useQuery({
        queryKey: ['districtComparison', stateCode],
        queryFn: async () => {
            const data = await graphqlClient.request<{ districtComparison: any[] }>(queries.getDistrictComparison, {
                stateCode,
            });
            return data.districtComparison;
        },
        enabled: !!stateCode,
    });
}

// Bulk Alerts
export function useBulkAlerts(regionCode: string, status = 'ACTIVE') {
    return useQuery({
        queryKey: ['bulkAlerts', regionCode, status],
        queryFn: async () => {
            const data = await graphqlClient.request<{ bulkAlerts: any[] }>(queries.getBulkAlerts, {
                regionCode,
                status,
            });
            return data.bulkAlerts;
        },
        enabled: !!regionCode,
    });
}

// User Reports
export function useReports(state?: string, status?: string, userId?: string) {
    return useQuery({
        queryKey: ['reports', state, status, userId],
        queryFn: async () => {
            const data = await graphqlClient.request<{ reports: any[] }>(queries.getReports, {
                state,
                status,
                userId,
            });
            return data.reports;
        },
    });
}

// ============ RESEARCHER HOOKS ============

// Dataset
export function useDataset(states?: string[], districts?: string[], dateFrom?: string, dateTo?: string, limit = 500) {
    return useQuery({
        queryKey: ['dataset', states, districts, dateFrom, dateTo, limit],
        queryFn: async () => {
            const data = await graphqlClient.request<{ dataset: WaterReading[] }>(queries.getDataset, {
                states,
                districts,
                dateFrom,
                dateTo,
                limit,
            });
            return data.dataset;
        },
    });
}

// Data Stats
export function useDataStats(states?: string[], dateFrom?: string, dateTo?: string) {
    return useQuery({
        queryKey: ['dataStats', states, dateFrom, dateTo],
        queryFn: async () => {
            const data = await graphqlClient.request<{ dataStats: any }>(queries.getDataStats, {
                states,
                dateFrom,
                dateTo,
            });
            return data.dataStats;
        },
    });
}

// Correlations
export function useCorrelations(state?: string) {
    return useQuery({
        queryKey: ['correlations', state],
        queryFn: async () => {
            const data = await graphqlClient.request<{ correlations: { level_rainfall: number; level_temperature: number; level_month: number; rainfall_temperature: number } }>(queries.getCorrelations, {
                state,
            });
            return data.correlations;
        },
    });
}

// Anomalies
export function useAnomalies(state?: string, threshold = 2.5) {
    return useQuery({
        queryKey: ['anomalies', state, threshold],
        queryFn: async () => {
            const data = await graphqlClient.request<{ anomalies: any[] }>(queries.getAnomalies, {
                state,
                threshold,
            });
            return data.anomalies;
        },
    });
}

// ============ MUTATIONS ============

// Create Alert
export function useCreateAlert() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ userId, input }: { userId: string; input: any }) => {
            const data = await graphqlClient.request<{ createAlert: Alert }>(mutations.createAlert, {
                userId,
                input,
            });
            return data.createAlert;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['alerts'] });
        },
    });
}

// Update Alert
export function useUpdateAlert() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
            const data = await graphqlClient.request<{ updateAlert: Alert }>(mutations.updateAlert, {
                id,
                active,
            });
            return data.updateAlert;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['alerts'] });
        },
    });
}

// Delete Alert
export function useDeleteAlert() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async (id: string) => {
            await graphqlClient.request(mutations.deleteAlert, { id });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['alerts'] });
        },
    });
}

// Submit Report
export function useSubmitReport() {
    return useMutation({
        mutationFn: async ({ userId, input }: { userId: string; input: any }) => {
            const data = await graphqlClient.request(mutations.submitReport, {
                userId,
                input,
            });
            return data;
        },
    });
}

// Run Scenario
export function useRunScenario() {
    return useMutation({
        mutationFn: async (input: any) => {
            const data = await graphqlClient.request<{ runScenario: any }>(mutations.runScenario, {
                input,
            });
            return data.runScenario;
        },
    });
}

// Create Bulk Alert
export function useCreateBulkAlert() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ userId, input }: { userId: string; input: any }) => {
            const data = await graphqlClient.request<{ createBulkAlert: any }>(mutations.createBulkAlert, {
                userId,
                input,
            });
            return data.createBulkAlert;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['bulkAlerts'] });
        },
    });
}

// Generate Policy Brief
export function useGeneratePolicyBrief() {
    return useMutation({
        mutationFn: async (regionCode: string) => {
            const data = await graphqlClient.request<{ generatePolicyBrief: string }>(mutations.generatePolicyBrief, {
                regionCode,
            });
            return data.generatePolicyBrief;
        },
    });
}

// Policy Agent Chat
export function usePolicyAgentChat() {
    return useMutation({
        mutationFn: async ({ message, context }: { message: string; context?: string }) => {
            const data = await graphqlClient.request<{ policyAgentChat: any }>(mutations.policyAgentChat, {
                message,
                context,
            });
            return data.policyAgentChat;
        },
    });
}

// Generate API Key
export function useGenerateAPIKey() {
    return useMutation({
        mutationFn: async (userId: string) => {
            const data = await graphqlClient.request<{ generateAPIKey: any }>(mutations.generateAPIKey, {
                userId,
            });
            return data.generateAPIKey;
        },
    });
}

// Revoke API Key
export function useRevokeAPIKey() {
    return useMutation({
        mutationFn: async ({ apiKey, userId }: { apiKey: string; userId: string }) => {
            const data = await graphqlClient.request<{ revokeAPIKey: boolean }>(mutations.revokeAPIKey, {
                apiKey,
                userId,
            });
            return data.revokeAPIKey;
        },
    });
}

// Research Agent Chat
export function useResearchAgentChat() {
    return useMutation({
        mutationFn: async ({ message, context }: { message: string; context?: string }) => {
            const data = await graphqlClient.request<{ researchAgentChat: any }>(mutations.researchAgentChat, {
                message,
                context,
            });
            return data.researchAgentChat;
        },
    });
}
