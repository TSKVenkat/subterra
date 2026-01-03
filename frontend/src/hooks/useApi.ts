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
            // Fetch stations from multiple states
            const allStations: MapStation[] = [];

            for (const state of states) {
                try {
                    const data = await graphqlClient.request<{ stations: Station[] }>(queries.getStations, {
                        state,
                        limit: 20,
                    });

                    // Convert to MapStation format
                    data.stations.forEach(s => {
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
        staleTime: 1000 * 60 * 10, // 10 minutes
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

// AI Insights with type support
export function useInsight(stateCode: string, type = 'state', language = 'en') {
    return useQuery({
        queryKey: ['insight', stateCode, type, language],
        queryFn: async () => {
            const data = await graphqlClient.request<{ insight: AIInsight }>(queries.getInsight, {
                stateCode,
                language,
                type,
            });
            return data.insight;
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

// Create Alert Mutation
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

// Update Alert Mutation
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

// Delete Alert Mutation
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

// Submit Report Mutation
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
