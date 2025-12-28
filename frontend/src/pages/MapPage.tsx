import { useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import { Filter, LocateFixed, Plus, Loader2 } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useStations } from '../hooks/useApi';
import { getWaterLevelStatus, statusColors, type Station } from '../types';

// Custom marker icon
const createIcon = (color: string) => {
    return L.divIcon({
        className: 'custom-marker',
        html: `<div style="
      width: 24px;
      height: 24px;
      background-color: ${color};
      border: 2px solid white;
      border-radius: 50%;
      box-shadow: 0 2px 6px rgba(0,0,0,0.3);
    "></div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
    });
};

function ResetView() {
    const map = useMap();

    const handleReset = () => {
        map.setView([20.5937, 78.9629], 5);
    };

    return (
        <button
            onClick={handleReset}
            className="absolute top-4 right-4 z-[1000] bg-white p-2 rounded-lg shadow-md hover:bg-gray-100"
        >
            <LocateFixed size={20} className="text-gray-600" />
        </button>
    );
}

export default function MapPage() {
    const [selectedStation, setSelectedStation] = useState<Station | null>(null);
    const [statusFilter, setStatusFilter] = useState<string | null>(null);

    // Fetch all stations from API
    const { data: stations, isLoading, error } = useStations();

    // Filter stations by status
    const filteredStations = stations?.filter(s => {
        if (!statusFilter) return true;
        const level = s.currentLevel || 0;
        return getWaterLevelStatus(level) === statusFilter;
    }) || [];

    return (
        <div className="relative h-[calc(100vh-4rem)]">
            {/* Loading overlay */}
            {isLoading && (
                <div className="absolute inset-0 z-[1001] bg-white bg-opacity-75 flex items-center justify-center">
                    <div className="flex flex-col items-center gap-2">
                        <Loader2 size={32} className="animate-spin text-[var(--color-primary)]" />
                        <p className="text-sm text-[var(--color-text-secondary)]">Loading stations...</p>
                    </div>
                </div>
            )}

            {/* Error message */}
            {error && (
                <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[1001] bg-red-100 text-red-700 px-4 py-2 rounded-lg">
                    Failed to load stations. Is the backend running?
                </div>
            )}

            {/* Map */}
            <MapContainer
                center={[20.5937, 78.9629]}
                zoom={5}
                className="h-full w-full z-0"
                zoomControl={false}
            >
                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                <ResetView />

                {filteredStations.map((station) => {
                    const level = station.currentLevel || 0;
                    const status = getWaterLevelStatus(level);
                    const color = statusColors[status];

                    return (
                        <Marker
                            key={station.id}
                            position={[station.location.latitude, station.location.longitude]}
                            icon={createIcon(color)}
                            eventHandlers={{
                                click: () => setSelectedStation(station),
                            }}
                        >
                            <Popup>
                                <div className="min-w-[200px]">
                                    <h3 className="font-semibold text-gray-900">{station.name}</h3>
                                    <p className="text-xs text-gray-500">Code: {station.code}</p>
                                    <p className="text-xs text-gray-500">{station.state}, {station.district}</p>
                                    <div className="mt-2 flex items-center gap-2">
                                        <span
                                            className="px-2 py-0.5 rounded text-xs font-medium text-white"
                                            style={{ backgroundColor: color }}
                                        >
                                            {status.toUpperCase()}
                                        </span>
                                        <span className="text-sm font-medium">{level.toFixed(1)}m</span>
                                    </div>
                                    {station.lastUpdated && (
                                        <p className="text-xs text-gray-400 mt-1">
                                            Updated: {new Date(station.lastUpdated).toLocaleDateString()}
                                        </p>
                                    )}
                                </div>
                            </Popup>
                        </Marker>
                    );
                })}
            </MapContainer>

            {/* Filter Button */}
            <div className="absolute top-4 left-4 z-[1000]">
                <button
                    onClick={() => setStatusFilter(null)}
                    className={`bg-white p-2 rounded-lg shadow-md hover:bg-gray-100 flex items-center gap-2 ${!statusFilter ? 'ring-2 ring-[var(--color-primary)]' : ''}`}
                >
                    <Filter size={20} className="text-gray-600" />
                    <span className="text-sm font-medium">
                        {statusFilter ? `${statusFilter.toUpperCase()} (${filteredStations.length})` : `All (${stations?.length || 0})`}
                    </span>
                </button>

                {/* Filter dropdown */}
                <div className="absolute top-12 left-0 bg-white rounded-lg shadow-lg overflow-hidden">
                    {['critical', 'warning', 'normal', 'good'].map(status => (
                        <button
                            key={status}
                            onClick={() => setStatusFilter(statusFilter === status ? null : status)}
                            className={`w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2 ${statusFilter === status ? 'bg-gray-100' : ''}`}
                        >
                            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: statusColors[status as keyof typeof statusColors] }} />
                            {status.charAt(0).toUpperCase() + status.slice(1)}
                        </button>
                    ))}
                </div>
            </div>

            {/* Legend */}
            <div className="absolute bottom-20 left-4 z-[1000] bg-white p-3 rounded-lg shadow-md">
                <p className="text-xs font-semibold text-gray-700 mb-2">Water Level</p>
                <div className="space-y-1">
                    <LegendItem color={statusColors.good} label="Good (> -5m)" />
                    <LegendItem color={statusColors.normal} label="Normal (-5 to -10m)" />
                    <LegendItem color={statusColors.warning} label="Warning (-10 to -15m)" />
                    <LegendItem color={statusColors.critical} label="Critical (< -15m)" />
                </div>
            </div>

            {/* Station count badge */}
            <div className="absolute bottom-20 right-4 z-[1000] bg-white px-3 py-2 rounded-lg shadow-md">
                <p className="text-sm font-medium text-[var(--color-text)]">
                    {filteredStations.length} stations
                </p>
            </div>

            {/* FAB */}
            <button className="absolute bottom-36 right-4 z-[1000] bg-[var(--color-primary)] text-white p-4 rounded-full shadow-lg hover:bg-[var(--color-primary-dark)] flex items-center gap-2">
                <Plus size={20} />
                <span className="text-sm font-medium">Report</span>
            </button>
        </div>
    );
}

function LegendItem({ color, label }: { color: string; label: string }) {
    return (
        <div className="flex items-center gap-2">
            <div
                className="w-3 h-3 rounded-full"
                style={{ backgroundColor: color }}
            />
            <span className="text-xs text-gray-600">{label}</span>
        </div>
    );
}
