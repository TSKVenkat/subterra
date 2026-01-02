import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { graphqlClient, queries, mutations } from '../lib/graphql';
import type { Station, WaterReading, Prediction, AIInsight, Alert, StateStats } from '../types';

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

// Water Readings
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
