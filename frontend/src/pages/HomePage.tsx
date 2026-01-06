import { useState } from 'react';
import { RefreshCw, ChevronDown, Droplet, BarChart3, Waves, Activity, Map as MapIcon, Bell, FileText, ChevronRight, Sprout } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area } from 'recharts';
import { useStations, useReadingsBySource } from '../hooks/useApi';
import { useAppStore, STATE_DISTRICT_MAP, type WaterSource } from '../store/appStore';
import { getWaterLevelStatus, statusColors, type WaterReading } from '../types';
import { Link, useNavigate } from 'react-router-dom';

// Source icons and colors
const sourceConfig: Record<WaterSource, { label: string; icon: typeof Droplet; color: string }> = {
    groundwater: { label: 'Groundwater', icon: Droplet, color: '#0077B6' },
    reservoir: { label: 'Reservoir', icon: Waves, color: '#2D6A4F' },
    river: { label: 'River', icon: Activity, color: '#00B4D8' },
};

export default function HomePage() {
    const navigate = useNavigate();
    const { selectedState, setSelectedState, selectedSource, setSelectedSource, userRole } = useAppStore();
    const [isRefreshing, setIsRefreshing] = useState(false);

    const states = Object.keys(STATE_DISTRICT_MAP);
    const district = STATE_DISTRICT_MAP[selectedState] || '';

    // Fetch stations for the selected state
    const { isLoading: stationsLoading, refetch: refetchStations } = useStations(selectedState);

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
    const uniqueStations = readings ? new Set(readings.map((r: WaterReading) => r.stationCode)).size : 0;
    const totalReadings = readings?.length || 0;
    const avgLevel = readings && readings.length > 0
        ? readings.reduce((sum: number, r: WaterReading) => sum + Math.abs(r.level), 0) / readings.length
        : 0;

    // Get recent/unique station readings for the list
    const stationReadings = getUniqueStationReadings(readings || []);

    // Prepare chart data
    const chartData = prepareChartData(readings || []);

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
                        className={`text-text-secondary ${isRefreshing ? 'animate-spin' : ''}`}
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
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary pointer-events-none"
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
                                color="rgb(0 119 182)"
                            />
                            <StatCard
                                icon={<BarChart3 size={20} />}
                                value={totalReadings.toString()}
                                label="Readings"
                                color="rgb(82 183 136)"
                            />
                            <StatCard
                                icon={<Activity size={20} />}
                                value={readings?.length ? `${avgLevel.toFixed(1)}m` : 'N/A'}
                                label="Avg Level"
                                color="rgb(0 119 182)"
                            />
                        </>
                    )}
                </div>

                {/* Water Level Chart - Now using Recharts Line Chart */}
                <div className="card mb-6 p-4">
                    <div className="flex justify-between items-start mb-4">
                        <div>
                            <h2 className="font-semibold text-lg">Water Level Trend</h2>
                            <p className="text-xs text-text-secondary">
                                {readings?.length || 0} readings from {selectedState}
                            </p>
                        </div>
                        {readings && readings.length > 0 && (
                            <span className="px-2 py-1 rounded-lg text-xs font-medium bg-safe/10 text-safe">
                                {uniqueStations} stations
                            </span>
                        )}
                    </div>

                    {readingsLoading ? (
                        <div className="h-48 flex items-center justify-center">
                            <div className="spinner" />
                        </div>
                    ) : chartData.length > 0 ? (
                        <div className="h-48">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
                                    <defs>
                                        <linearGradient id="colorLevel" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#0077B6" stopOpacity={0.3} />
                                            <stop offset="95%" stopColor="#0077B6" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.1)" />
                                    <XAxis
                                        dataKey="time"
                                        tick={{ fontSize: 10 }}
                                        stroke="rgb(108 117 125)"
                                        tickLine={false}
                                    />
                                    <YAxis
                                        tick={{ fontSize: 10 }}
                                        stroke="rgb(108 117 125)"
                                        tickLine={false}
                                        tickFormatter={(value) => `${value}m`}
                                    />
                                    <Tooltip
                                        contentStyle={{
                                            background: 'rgb(255 255 255)',
                                            border: '1px solid rgb(222 226 230)',
                                            borderRadius: '8px',
                                            fontSize: '12px'
                                        }}
                                        formatter={(value) => [`${(value as number)?.toFixed(2) ?? 0}m`, 'Level']}
                                        labelFormatter={(label) => `Time: ${label}`}
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="level"
                                        stroke="transparent"
                                        fill="url(#colorLevel)"
                                    />
                                    <Line
                                        type="monotone"
                                        dataKey="level"
                                        stroke="#0077B6"
                                        strokeWidth={2}
                                        dot={{ r: 3, fill: '#0077B6', strokeWidth: 0 }}
                                        activeDot={{ r: 5, fill: '#0077B6', stroke: '#fff', strokeWidth: 2 }}
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    ) : (
                        <div className="h-48 flex flex-col items-center justify-center text-text-secondary">
                            <Activity size={40} className="opacity-40 mb-2" />
                            <p>No readings available</p>
                        </div>
                    )}
                </div>

                {/* Station List */}
                <div className="mb-6">
                    <div className="flex justify-between items-center mb-3">
                        <h2 className="font-semibold">Stations ({stationReadings.length})</h2>
                        <Link to="/map" className="text-sm text-primary font-medium flex items-center gap-1">
                            View all on map
                            <ChevronRight size={16} />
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
                                <StationCard
                                    key={reading.stationCode}
                                    reading={reading}
                                    onClick={() => navigate(`/station/${reading.stationCode}`)}
                                />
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
                        <div className="card p-6 text-center text-text-secondary">
                            No stations found for {selectedState}
                        </div>
                    )}
                </div>

                {/* Quick Actions */}
                <div className="mb-6">
                    <h2 className="font-semibold mb-3">Quick Actions</h2>

                    {/* Featured: Crop Planner - Prominent for farmers */}
                    <Link to="/crop-planner" className="crop-planner-featured">
                        <div className="featured-icon">
                            <Sprout size={28} />
                        </div>
                        <div className="featured-content">
                            <h3>Crop Irrigation Planner</h3>
                            <p>Plan your irrigation, save water, boost yields</p>
                        </div>
                        <ChevronRight size={20} className="featured-arrow" />
                    </Link>

                    {/* Featured: Water Budget Tool */}
                    <Link to="/water-budget" className="water-budget-featured">
                        <div className="featured-icon budget">
                            <Droplet size={28} />
                        </div>
                        <div className="featured-content">
                            <h3>Water Budget Tool</h3>
                            <p>Track usage, stay sustainable</p>
                        </div>
                        <ChevronRight size={20} className="featured-arrow" />
                    </Link>

                    <div className="grid grid-cols-3 gap-3 mt-3">
                        <Link to="/alerts" className="quick-action-btn">
                            <div className="w-10 h-10 rounded-xl bg-warning/10 flex items-center justify-center mb-2">
                                <Bell size={20} className="text-warning" />
                            </div>
                            <span>Set Alert</span>
                        </Link>
                        <Link to="/contribute" className="quick-action-btn">
                            <div className="w-10 h-10 rounded-xl bg-safe/10 flex items-center justify-center mb-2">
                                <FileText size={20} className="text-safe" />
                            </div>
                            <span>Report</span>
                        </Link>
                        {(userRole === 'POLICYMAKER' || userRole === 'RESEARCHER') && (
                            <Link to={userRole === 'POLICYMAKER' ? '/policy' : '/research'} className="quick-action-btn">
                                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center mb-2">
                                    <BarChart3 size={20} className="text-primary" />
                                </div>
                                <span>Portal</span>
                            </Link>
                        )}
                        {userRole === 'CITIZEN' && (
                            <Link to="/insights" className="quick-action-btn">
                                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center mb-2">
                                    <BarChart3 size={20} className="text-primary" />
                                </div>
                                <span>Insights</span>
                            </Link>
                        )}
                    </div>
                </div>

                {/* Data source info */}
                <p className="text-xs text-center text-text-secondary pb-4">
                    Data from India-WRIS DWLR Network • Updated every 6 hours
                </p>
            </div>

            <style>{`
                .crop-planner-featured {
                    display: flex;
                    align-items: center;
                    gap: 1rem;
                    padding: 1rem;
                    background: linear-gradient(135deg, #2D6A4F 0%, #40916C 100%);
                    border-radius: 16px;
                    color: white;
                    text-decoration: none;
                    transition: all 0.3s ease;
                    box-shadow: 0 4px 15px rgba(45, 106, 79, 0.3);
                }
                .crop-planner-featured:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 6px 20px rgba(45, 106, 79, 0.4);
                }
                .water-budget-featured {
                    display: flex;
                    align-items: center;
                    gap: 1rem;
                    padding: 1rem;
                    background: linear-gradient(135deg, #0077B6 0%, #00B4D8 100%);
                    border-radius: 16px;
                    color: white;
                    text-decoration: none;
                    transition: all 0.3s ease;
                    box-shadow: 0 4px 15px rgba(0, 119, 182, 0.3);
                    margin-top: 0.75rem;
                }
                .water-budget-featured:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 6px 20px rgba(0, 119, 182, 0.4);
                }
                .featured-icon.budget {
                    background: rgba(255,255,255,0.25);
                }
                .featured-icon {
                    width: 52px;
                    height: 52px;
                    background: rgba(255,255,255,0.2);
                    border-radius: 14px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    flex-shrink: 0;
                }
                .featured-content {
                    flex: 1;
                }
                .featured-content h3 {
                    font-size: 1rem;
                    font-weight: 700;
                    margin: 0 0 0.25rem 0;
                }
                .featured-content p {
                    font-size: 0.75rem;
                    opacity: 0.9;
                    margin: 0;
                }
                .featured-arrow {
                    opacity: 0.7;
                }
                .quick-action-btn {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    padding: 1rem;
                    background: rgb(var(--color-surface));
                    border-radius: 16px;
                    border: none;
                    cursor: pointer;
                    color: rgb(var(--color-text));
                    font-size: 0.75rem;
                    font-weight: 500;
                    text-decoration: none;
                    transition: all 0.2s ease;
                    box-shadow: 0 1px 3px rgba(0,0,0,0.08);
                }
                .quick-action-btn:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 4px 12px rgba(0,0,0,0.12);
                }
            `}</style>
        </div>
    );
}

// Helper function to safely parse dates
function safeDate(val: any): Date {
    if (!val) return new Date();
    const d = new Date(val);
    if (isNaN(d.getTime())) {
        console.warn('Invalid date:', val);
        return new Date(); // Fallback to current time
    }
    return d;
}

// Helper function to prepare chart data
function prepareChartData(readings: WaterReading[]) {
    const sorted = [...readings]
        .sort((a, b) => safeDate(a.timestamp).getTime() - safeDate(b.timestamp).getTime())
        .slice(-20);

    return sorted.map((r) => {
        const date = safeDate(r.timestamp);
        return {
            time: `${date.getDate()}/${date.getMonth() + 1} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`,
            level: Math.abs(r.level),
            station: r.stationName || r.stationCode,
        };
    });
}

// Helper function to get unique latest readings per station
function getUniqueStationReadings(readings: WaterReading[]): WaterReading[] {
    const map = new Map<string, WaterReading>();

    for (const reading of readings) {
        const existing = map.get(reading.stationCode);
        if (!existing || safeDate(reading.timestamp) > safeDate(existing.timestamp)) {
            map.set(reading.stationCode, reading);
        }
    }

    return Array.from(map.values())
        .sort((a, b) => (a.stationName || a.stationCode).localeCompare(b.stationName || b.stationCode));
}

// Components
function LoadingCard() {
    return (
        <div className="bg-surface rounded-2xl p-4 shadow-sm">
            <div className="skeleton w-6 h-6 mx-auto mb-2 rounded-full" />
            <div className="skeleton w-12 h-5 mx-auto mb-1 rounded" />
            <div className="skeleton w-10 h-3 mx-auto rounded" />
        </div>
    );
}

function LoadingStationCard() {
    return (
        <div className="card flex gap-3 items-center p-3">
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
        <div className="bg-surface rounded-2xl p-4 shadow-sm text-center">
            <div className="flex justify-center mb-2" style={{ color }}>{icon}</div>
            <p className="text-xl font-bold" style={{ color }}>{value}</p>
            <p className="text-xs text-text-secondary">{label}</p>
        </div>
    );
}

function StationCard({ reading, onClick }: { reading: WaterReading; onClick?: () => void }) {
    const status = getWaterLevelStatus(reading.level);
    const color = statusColors[status];
    const timestamp = safeDate(reading.timestamp);

    return (
        <div
            className="card flex items-center gap-3 p-3 cursor-pointer hover:shadow-md transition-shadow"
            onClick={onClick}
        >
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
                <p className="text-xs text-text-secondary truncate">
                    Code: {reading.stationCode}
                </p>
            </div>
            <div className="text-right flex items-center gap-2">
                <div>
                    <p className="font-bold text-sm" style={{ color }}>
                        {Math.abs(reading.level).toFixed(1)}m
                    </p>
                    <p className="text-xs text-text-secondary">
                        {timestamp.getDate()}/{timestamp.getMonth() + 1} {timestamp.getHours().toString().padStart(2, '0')}:{timestamp.getMinutes().toString().padStart(2, '0')}
                    </p>
                </div>
                <ChevronRight size={16} className="text-text-secondary" />
            </div>
        </div>
    );
}
