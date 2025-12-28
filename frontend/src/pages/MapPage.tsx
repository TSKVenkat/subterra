import { useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import { Filter, LocateFixed, Plus } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix for default markers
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
      display: flex;
      align-items: center;
      justify-content: center;
    ">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="white">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/>
      </svg>
    </div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
    });
};

// Mock station data
const stations = [
    { code: 'PB001', name: 'Ludhiana DWLR', lat: 30.901, lng: 75.857, level: -12.5, status: 'critical' },
    { code: 'PB002', name: 'Amritsar DWLR', lat: 31.634, lng: 74.872, level: -8.2, status: 'warning' },
    { code: 'PB003', name: 'Patiala DWLR', lat: 30.340, lng: 76.387, level: -5.1, status: 'normal' },
    { code: 'HR001', name: 'Karnal DWLR', lat: 29.686, lng: 76.991, level: -9.8, status: 'warning' },
    { code: 'RJ001', name: 'Jaipur DWLR', lat: 26.912, lng: 75.787, level: -15.3, status: 'critical' },
    { code: 'RJ002', name: 'Jodhpur DWLR', lat: 26.239, lng: 73.024, level: -18.7, status: 'critical' },
    { code: 'UP001', name: 'Lucknow DWLR', lat: 26.847, lng: 80.946, level: -6.4, status: 'normal' },
    { code: 'MH001', name: 'Pune DWLR', lat: 18.520, lng: 73.857, level: -4.2, status: 'good' },
];

const statusColors: Record<string, string> = {
    critical: '#E63946',
    warning: '#F4A261',
    normal: '#52B788',
    good: '#2D6A4F',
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
    const [selectedStation, setSelectedStation] = useState<string | null>(null);

    return (
        <div className="relative h-[calc(100vh-4rem)]">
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

                {stations.map((station) => (
                    <Marker
                        key={station.code}
                        position={[station.lat, station.lng]}
                        icon={createIcon(statusColors[station.status])}
                        eventHandlers={{
                            click: () => setSelectedStation(station.code),
                        }}
                    >
                        <Popup>
                            <div className="min-w-[200px]">
                                <h3 className="font-semibold text-gray-900">{station.name}</h3>
                                <p className="text-xs text-gray-500">Code: {station.code}</p>
                                <div className="mt-2 flex items-center gap-2">
                                    <span
                                        className="px-2 py-0.5 rounded text-xs font-medium text-white"
                                        style={{ backgroundColor: statusColors[station.status] }}
                                    >
                                        {station.status.toUpperCase()}
                                    </span>
                                    <span className="text-sm font-medium">{station.level}m</span>
                                </div>
                            </div>
                        </Popup>
                    </Marker>
                ))}
            </MapContainer>

            {/* Filter Button */}
            <button className="absolute top-4 left-4 z-[1000] bg-white p-2 rounded-lg shadow-md hover:bg-gray-100 flex items-center gap-2">
                <Filter size={20} className="text-gray-600" />
                <span className="text-sm font-medium">Filter</span>
            </button>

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

            {/* FAB */}
            <button className="absolute bottom-20 right-4 z-[1000] bg-[var(--color-primary)] text-white p-4 rounded-full shadow-lg hover:bg-[var(--color-primary-dark)] flex items-center gap-2">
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
