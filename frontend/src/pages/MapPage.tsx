import { useState, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
import { DivIcon } from 'leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import { RefreshCw, Filter, Locate, Droplet, X, Users, MapPin } from 'lucide-react';
import { useMapStations } from '../hooks/useApi';
import { graphqlClient, queries } from '../lib/graphql';
import { useAppStore, STATE_DISTRICT_MAP } from '../store/appStore';
import { getWaterLevelStatus, statusColors, statusLabels, type MapStation } from '../types';
import 'leaflet/dist/leaflet.css';

// India center coordinates
const INDIA_CENTER: [number, number] = [20.5937, 78.9629];
const DEFAULT_ZOOM = 5;

interface NearbyWell {
    stationCode: string;
    name: string;
    distance: number;
    currentLevel: number | null;
    trend: string;
    coordinates: number[];
}

interface CollectiveUsage {
    totalStations: number;
    avgLevel: number;
    criticalCount: number;
    safeCount: number;
}

export default function MapPage() {
    const { data: stations, isLoading, refetch } = useMapStations();
    const { selectedState } = useAppStore();
    const [selectedStation, setSelectedStation] = useState<MapStation | null>(null);
    const [showFilter, setShowFilter] = useState(false);
    const [filterStatus, setFilterStatus] = useState<string>('all');

    // Community View state
    const [communityView, setCommunityView] = useState(false);
    const [nearbyWells, setNearbyWells] = useState<NearbyWell[]>([]);
    const [collectiveStats, setCollectiveStats] = useState<CollectiveUsage | null>(null);
    const [communityLoading, setCommunityLoading] = useState(false);

    // Toggle community view
    const toggleCommunityView = async () => {
        if (communityView) {
            setCommunityView(false);
            setNearbyWells([]);
            setCollectiveStats(null);
            return;
        }

        // Get user location or use state center
        const lat = 20.5937; // Default to India center
        const lng = 78.9629;
        const district = STATE_DISTRICT_MAP[selectedState] || '';

        setCommunityLoading(true);
        try {
            const data = await graphqlClient.request<{ nearbyWells: NearbyWell[] }>(
                queries.getNearbyWells,
                { lat, lng, radiusKm: 10, state: selectedState, district }
            );
            setNearbyWells(data.nearbyWells);

            // Get collective stats
            if (data.nearbyWells.length > 0) {
                const codes = data.nearbyWells.map(w => w.stationCode);
                const statsData = await graphqlClient.request<{ collectiveUsage: CollectiveUsage }>(
                    queries.getCollectiveUsage,
                    { stationCodes: codes }
                );
                setCollectiveStats(statsData.collectiveUsage);
            }

            setCommunityView(true);
        } catch (err) {
            console.error('Failed to load community data:', err);
        }
        setCommunityLoading(false);
    };

    // Filter stations
    const filteredStations = useMemo(() => {
        if (!stations) return [];
        if (filterStatus === 'all') return stations;
        return stations.filter(s => getWaterLevelStatus(s.level) === filterStatus);
    }, [stations, filterStatus]);

    return (
        <div className="page" style={{ paddingBottom: 0 }}>
            {/* Header */}
            <header className="page-header">
                <h1 className="text-lg font-bold">Water Stations</h1>
                <div className="flex gap-2">
                    <button
                        onClick={toggleCommunityView}
                        className={`btn-icon ${communityView ? 'active' : ''}`}
                        disabled={communityLoading}
                        title="Community View"
                    >
                        <Users size={20} className={communityLoading ? 'animate-pulse' : ''} />
                    </button>
                    <button onClick={() => setShowFilter(true)} className="btn-icon">
                        <Filter size={20} />
                    </button>
                    <button onClick={() => refetch()} className="btn-icon" disabled={isLoading}>
                        <RefreshCw size={20} className={isLoading ? 'animate-spin' : ''} />
                    </button>
                </div>
            </header>

            {/* Map Container */}
            <div style={{ height: 'calc(100vh - 64px - 64px)', position: 'relative' }}>
                {isLoading ? (
                    <div className="h-full flex flex-col items-center justify-center bg-surface-variant">
                        <div className="spinner mb-4" />
                        <p className="text-secondary">Loading stations from all states...</p>
                    </div>
                ) : (
                    <MapContainer
                        center={INDIA_CENTER}
                        zoom={DEFAULT_ZOOM}
                        style={{ height: '100%', width: '100%' }}
                        minZoom={4}
                        maxZoom={18}
                    >
                        <TileLayer
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                        />

                        <MarkerClusterGroup
                            chunkedLoading
                            iconCreateFunction={(cluster: any) => {
                                return new DivIcon({
                                    html: `<div class="cluster-marker">${cluster.getChildCount()}</div>`,
                                    className: 'custom-cluster',
                                    iconSize: [40, 40],
                                });
                            }}
                        >
                            {filteredStations.map((station) => (
                                <StationMarker
                                    key={station.code}
                                    station={station}
                                    onClick={() => setSelectedStation(station)}
                                />
                            ))}
                        </MarkerClusterGroup>

                        <ResetViewButton />
                    </MapContainer>
                )}

                {/* Legend */}
                <Legend />

                {/* Station count */}
                <div className="absolute top-4 right-4 z-[1000]">
                    <div className="card py-2 px-3">
                        <span className="text-sm font-medium">
                            {filteredStations.length} stations
                        </span>
                    </div>
                </div>

                {/* Selected Station Card */}
                {selectedStation && (
                    <StationCard
                        station={selectedStation}
                        onClose={() => setSelectedStation(null)}
                    />
                )}

                {/* Community View Panel */}
                {communityView && (
                    <div className="community-panel">
                        <div className="community-header">
                            <Users size={20} />
                            <h3>Community Water View</h3>
                            <button onClick={toggleCommunityView} className="btn-icon small">
                                <X size={16} />
                            </button>
                        </div>

                        {/* Collective Stats */}
                        {collectiveStats && (
                            <div className="collective-stats">
                                <div className="stat-item">
                                    <span className="stat-value">{collectiveStats.totalStations}</span>
                                    <span className="stat-label">Nearby Wells</span>
                                </div>
                                <div className="stat-item">
                                    <span className="stat-value">{collectiveStats.avgLevel.toFixed(1)}m</span>
                                    <span className="stat-label">Avg Level</span>
                                </div>
                                <div className="stat-item safe">
                                    <span className="stat-value">{collectiveStats.safeCount}</span>
                                    <span className="stat-label">Safe</span>
                                </div>
                                <div className="stat-item critical">
                                    <span className="stat-value">{collectiveStats.criticalCount}</span>
                                    <span className="stat-label">Critical</span>
                                </div>
                            </div>
                        )}

                        {/* Nearby Wells List */}
                        <div className="nearby-wells-list">
                            {nearbyWells.slice(0, 5).map(well => (
                                <div key={well.stationCode} className={`well-item ${well.trend.toLowerCase()}`}>
                                    <MapPin size={16} />
                                    <div className="well-info">
                                        <span className="well-name">{well.name}</span>
                                        <span className="well-distance">{well.distance}km away</span>
                                    </div>
                                    <div className="well-trend">
                                        {well.trend === 'RISING' && '📈'}
                                        {well.trend === 'FALLING' && '📉'}
                                        {well.trend === 'STABLE' && '➡️'}
                                    </div>
                                </div>
                            ))}
                            {nearbyWells.length === 0 && !communityLoading && (
                                <p className="no-wells">No nearby wells found</p>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* Filter Modal */}
            {showFilter && (
                <FilterModal
                    filterStatus={filterStatus}
                    setFilterStatus={setFilterStatus}
                    onClose={() => setShowFilter(false)}
                />
            )}

            {/* Report FAB */}
            <button
                className="fixed bottom-20 right-4 z-[1000] btn btn-primary shadow-lg"
                style={{ borderRadius: '24px' }}
            >
                <Droplet size={18} />
                Report
            </button>

            <style>{`
                .cluster-marker {
                    width: 40px;
                    height: 40px;
                    background: var(--color-primary);
                    color: white;
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-weight: bold;
                    font-size: 14px;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
                }
                .custom-cluster {
                    background: transparent !important;
                }
                .leaflet-marker-icon {
                    border: none !important;
                    background: transparent !important;
                }

                /* Community View Styles */
                .btn-icon.active {
                    background: var(--primary);
                    color: white;
                }
                .btn-icon.small {
                    padding: 0.25rem;
                }

                .community-panel {
                    position: absolute;
                    top: 60px;
                    right: 1rem;
                    width: 280px;
                    max-height: 400px;
                    background: var(--surface);
                    border-radius: 16px;
                    box-shadow: 0 4px 20px rgba(0,0,0,0.15);
                    z-index: 1000;
                    overflow: hidden;
                }
                .community-header {
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                    padding: 0.75rem 1rem;
                    background: linear-gradient(135deg, #8B5CF6 0%, #6366F1 100%);
                    color: white;
                }
                .community-header h3 {
                    flex: 1;
                    font-size: 0.875rem;
                    font-weight: 600;
                    margin: 0;
                }

                .collective-stats {
                    display: grid;
                    grid-template-columns: repeat(4, 1fr);
                    gap: 0.5rem;
                    padding: 0.75rem;
                    background: var(--background);
                }
                .stat-item {
                    text-align: center;
                }
                .stat-value {
                    display: block;
                    font-size: 1rem;
                    font-weight: 700;
                }
                .stat-label {
                    font-size: 0.6rem;
                    color: var(--text-secondary);
                }
                .stat-item.safe .stat-value { color: #22C55E; }
                .stat-item.critical .stat-value { color: #EF4444; }

                .nearby-wells-list {
                    max-height: 200px;
                    overflow-y: auto;
                    padding: 0.5rem;
                }
                .well-item {
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                    padding: 0.5rem;
                    border-radius: 8px;
                    margin-bottom: 0.25rem;
                    background: var(--background);
                    border-left: 3px solid var(--border);
                }
                .well-item.rising { border-left-color: #22C55E; }
                .well-item.falling { border-left-color: #EF4444; }
                .well-item.stable { border-left-color: #FFA500; }
                .well-info {
                    flex: 1;
                    display: flex;
                    flex-direction: column;
                }
                .well-name {
                    font-size: 0.75rem;
                    font-weight: 600;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    max-width: 140px;
                }
                .well-distance {
                    font-size: 0.65rem;
                    color: var(--text-secondary);
                }
                .well-trend {
                    font-size: 1rem;
                }
                .no-wells {
                    text-align: center;
                    color: var(--text-secondary);
                    font-size: 0.75rem;
                    padding: 1rem;
                }
            `}</style>
        </div>
    );
}

function StationMarker({ station, onClick }: { station: MapStation; onClick: () => void }) {
    const status = getWaterLevelStatus(station.level);
    const color = statusColors[status];

    const icon = new DivIcon({
        html: `
            <div style="
                width: 32px;
                height: 32px;
                background: ${color};
                border-radius: 50%;
                border: 3px solid white;
                box-shadow: 0 2px 8px rgba(0,0,0,0.3);
                display: flex;
                align-items: center;
                justify-content: center;
            ">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="white">
                    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                </svg>
            </div>
        `,
        className: '',
        iconSize: [32, 32],
        iconAnchor: [16, 16],
    });

    return (
        <Marker
            position={[station.latitude, station.longitude]}
            icon={icon}
            eventHandlers={{ click: onClick }}
        />
    );
}

function Legend() {
    return (
        <div className="absolute bottom-4 left-4 z-[1000] card p-3" style={{ minWidth: '140px' }}>
            <p className="text-xs font-semibold mb-2">Water Level (depth)</p>
            {(['good', 'normal', 'warning', 'critical'] as const).map((status) => (
                <div key={status} className="flex items-center gap-2 py-1">
                    <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: statusColors[status] }}
                    />
                    <span className="text-xs">{statusLabels[status]}</span>
                </div>
            ))}
        </div>
    );
}

function StationCard({ station, onClose }: { station: MapStation; onClose: () => void }) {
    const status = getWaterLevelStatus(station.level);
    const color = statusColors[status];

    return (
        <div className="absolute bottom-24 left-4 right-4 z-[1000] card p-4">
            <div className="flex items-start gap-3">
                <div
                    className="p-2 rounded-lg"
                    style={{ backgroundColor: `${color}15` }}
                >
                    <Droplet size={24} style={{ color }} />
                </div>
                <div className="flex-1 min-w-0">
                    <h3 className="font-semibold truncate">{station.name}</h3>
                    <p className="text-sm text-secondary">{station.state} • {station.district}</p>
                </div>
                <button onClick={onClose} className="btn-icon">
                    <X size={20} />
                </button>
            </div>

            <div className="flex gap-2 mt-4">
                <div className="flex-1 p-3 rounded-lg text-center" style={{ backgroundColor: `${color}15` }}>
                    <p className="text-xs text-secondary">Water Level</p>
                    <p className="font-bold" style={{ color }}>
                        {Math.abs(station.level).toFixed(1)}m
                    </p>
                </div>
                <div className="flex-1 p-3 rounded-lg text-center bg-surface-variant">
                    <p className="text-xs text-secondary">Code</p>
                    <p className="font-bold text-sm truncate">
                        {station.code.length > 12 ? station.code.slice(0, 12) + '...' : station.code}
                    </p>
                </div>
            </div>

            <p className="text-xs text-secondary mt-3">
                Last updated: {station.timestamp.toLocaleDateString()} {station.timestamp.toLocaleTimeString()}
            </p>
        </div>
    );
}

function FilterModal({ filterStatus, setFilterStatus, onClose }: {
    filterStatus: string;
    setFilterStatus: (s: string) => void;
    onClose: () => void;
}) {
    return (
        <div className="fixed inset-0 bg-black/50 z-[2000] flex items-end">
            <div className="w-full bg-surface rounded-t-2xl p-6">
                <h2 className="text-lg font-bold mb-4">Filter Stations</h2>

                <div className="flex flex-wrap gap-2 mb-6">
                    {['all', 'good', 'normal', 'warning', 'critical'].map((status) => (
                        <button
                            key={status}
                            onClick={() => setFilterStatus(status)}
                            className={`chip ${filterStatus === status ? 'active' : ''}`}
                        >
                            {status === 'all' ? 'All' : statusLabels[status as keyof typeof statusLabels]}
                        </button>
                    ))}
                </div>

                <button onClick={onClose} className="btn btn-primary w-full">
                    Apply
                </button>
            </div>
        </div>
    );
}

function ResetViewButton() {
    const map = useMap();

    return (
        <button
            onClick={() => map.setView(INDIA_CENTER, DEFAULT_ZOOM)}
            className="absolute top-4 left-4 z-[1000] btn-icon bg-surface shadow-md"
            style={{ borderRadius: '8px' }}
        >
            <Locate size={20} />
        </button>
    );
}
