import { useState } from 'react';
import { RefreshCw, ChevronDown, Droplet, BarChart3, Waves, Activity, Map as MapIcon, Bell, FileText } from 'lucide-react';
import { useStations, useReadingsBySource } from '../hooks/useApi';
import { useAppStore, STATE_DISTRICT_MAP, WaterSource } from '../store/appStore';
import { getWaterLevelStatus, statusColors, WaterReading } from '../types';
import { Link } from 'react-router-dom';

// Source icons and colors
const sourceConfig: Record<WaterSource, { label: string; icon: typeof Droplet; color: string }> = {
    groundwater: { label: 'Groundwater', icon: Droplet, color: '#2196F3' },
    reservoir: { label: 'Reservoir', icon: Waves, color: '#4CAF50' },
    river: { label: 'River', icon: Activity, color: '#00BCD4' },
};

export default function HomePage() {
    const { selectedState, setSelectedState, selectedSource, setSelectedSource } = useAppStore();
    const [isRefreshing, setIsRefreshing] = useState(false);

    const states = Object.keys(STATE_DISTRICT_MAP);
    const district = STATE_DISTRICT_MAP[selectedState] || '';

    // Fetch stations for the selected state
    const { data: stations, isLoading: stationsLoading, refetch: refetchStations } = useStations(selectedState);

    // Fetch readings by source type
    const { data: readings, isLoading: readingsLoading, refetch: refetchReadings } = useReadingsBySource(
        selectedState,
        selectedSource,
        district,
        7
    );

    const handleRefresh = async () => {
        setIsRefreshing(true);
        await Promise.all([refetchStations(), refetchReadings()]);
        setIsRefreshing(false);
    };

    // Calculate stats from readings
    const uniqueStations = readings ? new Set(readings.map(r => r.stationCode)).size : 0;
    const totalReadings = readings?.length || 0;
    const avgLevel = readings && readings.length > 0
        ? readings.reduce((sum, r) => sum + Math.abs(r.level), 0) / readings.length
        : 0;

    // Get recent/unique station readings for the list
    const stationReadings = getUniqueStationReadings(readings || []);

    return (
        <div className="page">
            {/* Header */}
            <header className="page-header">
                <h1 className="text-xl font-bold text-primary">Subterra</h1>
                <button
                    onClick={handleRefresh}
                    className="btn-icon"
                    disabled={isRefreshing}
                >
                    <RefreshCw
                        size={20}
                        className={`text-secondary ${isRefreshing ? 'animate-spin' : ''}`}
                    />
                </button>
            </header>

            <div className="page-content">
                {/* State Selector */}
                <div className="mb-4">
                    <div className="relative">
                        <select
                            value={selectedState}
                            onChange={(e) => setSelectedState(e.target.value)}
                            className="select"
                        >
                            {states.map((state) => (
                                <option key={state} value={state}>{state}</option>
                            ))}
                        </select>
                        <ChevronDown
                            size={20}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary pointer-events-none"
                        />
                    </div>
                </div>

                {/* Source Selector */}
                <div className="flex gap-2 mb-6 overflow-x-auto pb-1">
                    {(Object.keys(sourceConfig) as WaterSource[]).map((source) => {
                        const config = sourceConfig[source];
                        const Icon = config.icon;
                        const isActive = selectedSource === source;

                        return (
                            <button
                                key={source}
                                onClick={() => setSelectedSource(source)}
                                className={`chip ${isActive ? 'active' : ''}`}
                                style={isActive ? {
                                    borderColor: config.color,
                                    color: config.color,
                                    background: `${config.color}15`
                                } : {}}
                            >
                                <Icon size={16} />
                                <span>{config.label}</span>
                            </button>
                        );
                    })}
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-3 gap-3 mb-6">
                    {stationsLoading || readingsLoading ? (
                        <>
                            <LoadingCard />
                            <LoadingCard />
                            <LoadingCard />
                        </>
                    ) : (
                        <>
                            <StatCard
                                icon={<Droplet size={20} />}
                                value={uniqueStations.toString()}
                                label="Stations"
                                color="var(--color-primary)"
                            />
                            <StatCard
                                icon={<BarChart3 size={20} />}
                                value={totalReadings.toString()}
                                label="Readings"
                                color="var(--color-safe)"
                            />
                            <StatCard
                                icon={<Activity size={20} />}
                                value={readings?.length ? `${avgLevel.toFixed(1)}m` : 'N/A'}
                                label="Avg Level"
                                color="var(--color-primary)"
                            />
                        </>
                    )}
                </div>

                {/* Water Level Chart */}
                <div className="card mb-6">
                    <div className="card-header">
                        <div>
                            <h2 className="font-semibold">Water Level Trend</h2>
                            <p className="text-xs text-secondary">
                                {readings?.length || 0} readings from {selectedState}
                            </p>
                        </div>
                        {readings && readings.length > 0 && (
                            <span className="badge badge-safe">
                                {uniqueStations} stations
                            </span>
                        )}
                    </div>

                    {readingsLoading ? (
                        <div className="h-40 flex items-center justify-center">
                            <div className="spinner" />
                        </div>
                    ) : readings && readings.length > 0 ? (
                        <SimpleChart readings={readings} />
                    ) : (
                        <div className="h-40 flex flex-col items-center justify-center text-secondary">
                            <Activity size={40} className="opacity-40 mb-2" />
                            <p>No readings available</p>
                        </div>
                    )}
                </div>

                {/* Station List */}
                <div className="mb-6">
                    <div className="flex justify-between items-center mb-3">
                        <h2 className="font-semibold">Stations ({stationReadings.length})</h2>
                        <Link to="/map" className="text-sm text-primary font-medium">
                            View all on map
                        </Link>
                    </div>

                    {readingsLoading ? (
                        <div className="space-y-2">
                            <LoadingStationCard />
                            <LoadingStationCard />
                        </div>
                    ) : stationReadings.length > 0 ? (
                        <div className="space-y-2">
                            {stationReadings.slice(0, 5).map((reading) => (
                                <StationCard key={reading.stationCode} reading={reading} />
                            ))}
                            {stationReadings.length > 5 && (
                                <Link
                                    to="/map"
                                    className="block text-center py-3 text-primary font-medium"
                                >
                                    <span className="flex items-center justify-center gap-2">
                                        <MapIcon size={16} />
                                        View all {stationReadings.length} stations on map
                                    </span>
                                </Link>
                            )}
                        </div>
                    ) : (
                        <div className="card p-6 text-center text-secondary">
                            No stations found for {selectedState}
                        </div>
                    )}
                </div>

                {/* Quick Actions */}
                <div className="mb-6">
                    <h2 className="font-semibold mb-3">Quick Actions</h2>
                    <div className="grid grid-cols-3 gap-3">
                        <Link to="/alerts" className="action-btn">
                            <Bell size={20} />
                            <span>Set Alert</span>
                        </Link>
                        <button className="action-btn">
                            <FileText size={20} />
                            <span>Report</span>
                        </button>
                        <button className="action-btn">
                            <BarChart3 size={20} />
                            <span>Export</span>
                        </button>
                    </div>
                </div>

                {/* Data source info */}
                <p className="text-xs text-center text-secondary pb-4">
                    Data from India-WRIS DWLR Network • Updated every 6 hours
                </p>
            </div>

            <style>{`
                .action-btn {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    gap: 0.5rem;
                    padding: 1rem;
                    background: var(--color-surface-variant);
                    border-radius: var(--radius-lg);
                    border: none;
                    cursor: pointer;
                    color: var(--color-text);
                    font-size: 0.75rem;
                    font-weight: 500;
                    text-decoration: none;
                    transition: background var(--transition-fast);
                }
                .action-btn:hover {
                    background: var(--color-border);
                }
            `}</style>
        </div>
    );
}

// Helper function to get unique latest readings per station
function getUniqueStationReadings(readings: WaterReading[]): WaterReading[] {
    const map = new Map<string, WaterReading>();

    for (const reading of readings) {
        const existing = map.get(reading.stationCode);
        if (!existing || new Date(reading.timestamp) > new Date(existing.timestamp)) {
            map.set(reading.stationCode, reading);
        }
    }

    return Array.from(map.values())
        .sort((a, b) => (a.stationName || a.stationCode).localeCompare(b.stationName || b.stationCode));
}

// Simple chart component
function SimpleChart({ readings }: { readings: WaterReading[] }) {
    const sortedReadings = [...readings]
        .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
        .slice(-20);

    if (sortedReadings.length === 0) return null;

    const levels = sortedReadings.map(r => Math.abs(r.level));
    const maxLevel = Math.max(...levels);
    const minLevel = Math.min(...levels);
    const range = maxLevel - minLevel || 1;

    return (
        <div className="h-40 flex items-end gap-1 px-2">
            {sortedReadings.map((reading, i) => {
                const height = ((Math.abs(reading.level) - minLevel) / range) * 100;
                const status = getWaterLevelStatus(reading.level);

                return (
                    <div
                        key={i}
                        className="flex-1 rounded-t transition-all hover:opacity-80"
                        style={{
                            height: `${Math.max(10, height)}%`,
                            backgroundColor: statusColors[status],
                        }}
                        title={`${reading.stationName || reading.stationCode}: ${reading.level.toFixed(1)}m`}
                    />
                );
            })}
        </div>
    );
}

// Components
function LoadingCard() {
    return (
        <div className="stat-card">
            <div className="skeleton w-6 h-6 mx-auto mb-2 rounded-full" />
            <div className="skeleton w-12 h-5 mx-auto mb-1 rounded" />
            <div className="skeleton w-10 h-3 mx-auto rounded" />
        </div>
    );
}

function LoadingStationCard() {
    return (
        <div className="card flex gap-3 items-center">
            <div className="skeleton w-10 h-10 rounded-lg" />
            <div className="flex-1">
                <div className="skeleton w-32 h-4 mb-2 rounded" />
                <div className="skeleton w-24 h-3 rounded" />
            </div>
        </div>
    );
}

function StatCard({ icon, value, label, color }: {
    icon: React.ReactNode;
    value: string;
    label: string;
    color: string;
}) {
    return (
        <div className="stat-card">
            <div className="icon" style={{ color }}>{icon}</div>
            <p className="value" style={{ color }}>{value}</p>
            <p className="label">{label}</p>
        </div>
    );
}

function StationCard({ reading }: { reading: WaterReading }) {
    const status = getWaterLevelStatus(reading.level);
    const color = statusColors[status];
    const timestamp = new Date(reading.timestamp);

    return (
        <div className="card flex items-center gap-3">
            <div
                className="w-10 h-10 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: `${color}15` }}
            >
                <Droplet size={20} style={{ color }} />
            </div>
            <div className="flex-1 min-w-0">
                <p className="font-medium text-sm truncate">
                    {reading.stationName || reading.stationCode}
                </p>
                <p className="text-xs text-secondary truncate">
                    Code: {reading.stationCode}
                </p>
            </div>
            <div className="text-right">
                <p className="font-bold text-sm" style={{ color }}>
                    {Math.abs(reading.level).toFixed(1)}m
                </p>
                <p className="text-xs text-secondary">
                    {timestamp.getDate()}/{timestamp.getMonth() + 1} {timestamp.getHours().toString().padStart(2, '0')}:{timestamp.getMinutes().toString().padStart(2, '0')}
                </p>
            </div>
        </div>
    );
}
