import { useState } from 'react';
import { RefreshCw, ChevronDown, Droplet, AlertTriangle, BarChart3, Loader2 } from 'lucide-react';
import { useStations, useStateStats } from '../hooks/useApi';
import { getWaterLevelStatus, statusColors } from '../types';

const states = [
    { code: 'PUNJAB', name: 'Punjab' },
    { code: 'HARYANA', name: 'Haryana' },
    { code: 'RAJASTHAN', name: 'Rajasthan' },
    { code: 'UTTAR PRADESH', name: 'Uttar Pradesh' },
    { code: 'MAHARASHTRA', name: 'Maharashtra' },
    { code: 'GUJARAT', name: 'Gujarat' },
    { code: 'KARNATAKA', name: 'Karnataka' },
    { code: 'TAMIL NADU', name: 'Tamil Nadu' },
];

export default function HomePage() {
    const [selectedState, setSelectedState] = useState('PUNJAB');

    // Fetch real data from API
    const { data: stations, isLoading: stationsLoading, refetch: refetchStations } = useStations(selectedState);
    const { data: stats, isLoading: statsLoading, refetch: refetchStats } = useStateStats(selectedState);

    const totalStations = stats?.totalStations || stations?.length || 0;
    const criticalStations = stats?.criticalStations ||
        stations?.filter(s => s.currentLevel && s.currentLevel < -15).length || 0;
    const avgLevel = stats?.averageLevel ||
        (stations?.length ? stations.reduce((sum, s) => sum + (s.currentLevel || 0), 0) / stations.length : 0);

    const handleRefresh = () => {
        refetchStations();
        refetchStats();
    };

    // Get recent alerts from critical stations
    const criticalAlerts = stations
        ?.filter(s => s.currentLevel && s.currentLevel < -10)
        .slice(0, 3)
        .map(s => ({
            id: s.id,
            title: `${getWaterLevelStatus(s.currentLevel!).toUpperCase()} in ${s.district || s.name}`,
            subtitle: `Water level at ${s.currentLevel?.toFixed(1)}m`,
            time: s.lastUpdated ? formatTimeAgo(new Date(s.lastUpdated)) : 'Recently',
            severity: getWaterLevelStatus(s.currentLevel!),
        })) || [];

    return (
        <div className="min-h-screen bg-[var(--color-background)]">
            {/* Header */}
            <header className="bg-[var(--color-surface)] p-4 shadow-sm">
                <div className="flex justify-between items-center">
                    <h1 className="text-xl font-bold text-[var(--color-primary)]">Subterra</h1>
                    <button
                        onClick={handleRefresh}
                        className="p-2 rounded-full hover:bg-gray-100 transition-colors"
                        disabled={stationsLoading || statsLoading}
                    >
                        <RefreshCw size={20} className={`text-[var(--color-text-secondary)] ${stationsLoading ? 'animate-spin' : ''}`} />
                    </button>
                </div>
            </header>

            <div className="p-4 space-y-6">
                {/* State Selector */}
                <div className="relative">
                    <select
                        value={selectedState}
                        onChange={(e) => setSelectedState(e.target.value)}
                        className="w-full p-3 pr-10 bg-[var(--color-surface-variant)] rounded-xl border-none appearance-none text-[var(--color-text)] font-medium focus:ring-2 focus:ring-[var(--color-primary)] outline-none"
                    >
                        {states.map((state) => (
                            <option key={state.code} value={state.code}>{state.name}</option>
                        ))}
                    </select>
                    <ChevronDown size={20} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)] pointer-events-none" />
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-3 gap-3">
                    {stationsLoading || statsLoading ? (
                        <>
                            <LoadingCard />
                            <LoadingCard />
                            <LoadingCard />
                        </>
                    ) : (
                        <>
                            <StatCard
                                icon={<Droplet />}
                                value={totalStations.toString()}
                                label="Stations"
                                color="var(--color-primary)"
                            />
                            <StatCard
                                icon={<AlertTriangle />}
                                value={criticalStations.toString()}
                                label="Critical"
                                color="var(--color-critical)"
                            />
                            <StatCard
                                icon={<BarChart3 />}
                                value={`${avgLevel.toFixed(1)}m`}
                                label="Avg Level"
                                color="var(--color-warning)"
                            />
                        </>
                    )}
                </div>

                {/* Water Level Chart */}
                <div className="bg-[var(--color-surface)] rounded-2xl p-4 shadow-sm">
                    <h2 className="text-base font-semibold text-[var(--color-text)]">Water Level Distribution</h2>
                    <p className="text-xs text-[var(--color-text-secondary)] mb-4">{selectedState}</p>

                    {stationsLoading ? (
                        <div className="h-40 flex items-center justify-center">
                            <Loader2 className="animate-spin text-[var(--color-primary)]" />
                        </div>
                    ) : (
                        <div className="h-40">
                            {/* Distribution bars */}
                            <div className="flex items-end h-32 gap-1">
                                {getLevelDistribution(stations || []).map((count, i) => (
                                    <div
                                        key={i}
                                        className="flex-1 rounded-t transition-all"
                                        style={{
                                            height: `${Math.max(10, (count / Math.max(...getLevelDistribution(stations || []))) * 100)}%`,
                                            backgroundColor: getBarColor(i),
                                        }}
                                    />
                                ))}
                            </div>
                            <div className="flex justify-between text-xs text-[var(--color-text-secondary)] mt-2">
                                <span>&lt;-20m</span>
                                <span>-15m</span>
                                <span>-10m</span>
                                <span>-5m</span>
                                <span>&gt;0m</span>
                            </div>
                        </div>
                    )}
                </div>

                {/* Recent Alerts */}
                <div>
                    <div className="flex justify-between items-center mb-3">
                        <h2 className="text-base font-semibold text-[var(--color-text)]">Stations Needing Attention</h2>
                        <button className="text-sm text-[var(--color-primary)] font-medium">View All</button>
                    </div>

                    {stationsLoading ? (
                        <div className="space-y-2">
                            <LoadingAlert />
                            <LoadingAlert />
                        </div>
                    ) : criticalAlerts.length > 0 ? (
                        <div className="space-y-2">
                            {criticalAlerts.map((alert) => (
                                <AlertCard key={alert.id} {...alert} />
                            ))}
                        </div>
                    ) : (
                        <div className="bg-[var(--color-surface)] rounded-xl p-6 text-center">
                            <p className="text-[var(--color-text-secondary)]">All stations in normal range 🎉</p>
                        </div>
                    )}
                </div>

                {/* Quick Actions */}
                <div>
                    <h2 className="text-base font-semibold text-[var(--color-text)] mb-3">Quick Actions</h2>
                    <div className="grid grid-cols-3 gap-3">
                        <ActionButton icon="🔔" label="Set Alert" />
                        <ActionButton icon="📝" label="Report" />
                        <ActionButton icon="📊" label="Export" />
                    </div>
                </div>

                {/* Data source info */}
                <p className="text-xs text-center text-[var(--color-text-secondary)]">
                    Data from India-WRIS DWLR Network • Updated every 6 hours
                </p>
            </div>
        </div>
    );
}

function getLevelDistribution(stations: any[]): number[] {
    const buckets = [0, 0, 0, 0, 0]; // <-20, -20 to -15, -15 to -10, -10 to -5, >-5
    stations.forEach(s => {
        const level = s.currentLevel || 0;
        if (level < -20) buckets[0]++;
        else if (level < -15) buckets[1]++;
        else if (level < -10) buckets[2]++;
        else if (level < -5) buckets[3]++;
        else buckets[4]++;
    });
    return buckets;
}

function getBarColor(index: number): string {
    const colors = ['#E63946', '#F4A261', '#E9C46A', '#52B788', '#2D6A4F'];
    return colors[index];
}

function formatTimeAgo(date: Date): string {
    const diff = Date.now() - date.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    if (hours < 1) return 'Just now';
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
}

function LoadingCard() {
    return (
        <div className="bg-[var(--color-surface)] rounded-xl p-3 shadow-sm animate-pulse">
            <div className="w-6 h-6 bg-gray-200 rounded mx-auto mb-2" />
            <div className="w-12 h-5 bg-gray-200 rounded mx-auto mb-1" />
            <div className="w-10 h-3 bg-gray-200 rounded mx-auto" />
        </div>
    );
}

function LoadingAlert() {
    return (
        <div className="bg-[var(--color-surface)] rounded-xl p-3 shadow-sm animate-pulse flex gap-3">
            <div className="w-10 h-10 bg-gray-200 rounded-lg" />
            <div className="flex-1">
                <div className="w-32 h-4 bg-gray-200 rounded mb-2" />
                <div className="w-24 h-3 bg-gray-200 rounded" />
            </div>
        </div>
    );
}

function StatCard({ icon, value, label, color }: { icon: React.ReactNode; value: string; label: string; color: string }) {
    return (
        <div className="bg-[var(--color-surface)] rounded-xl p-3 shadow-sm text-center">
            <div className="flex justify-center mb-2" style={{ color }}>
                {icon}
            </div>
            <p className="text-lg font-bold" style={{ color }}>{value}</p>
            <p className="text-xs text-[var(--color-text-secondary)]">{label}</p>
        </div>
    );
}

function AlertCard({ title, subtitle, time, severity }: { title: string; subtitle: string; time: string; severity: string }) {
    const color = statusColors[severity as keyof typeof statusColors] || 'var(--color-warning)';

    return (
        <div className="bg-[var(--color-surface)] rounded-xl p-3 shadow-sm flex items-center gap-3">
            <div
                className="w-10 h-10 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: `${color}20` }}
            >
                <AlertTriangle size={20} style={{ color }} />
            </div>
            <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-[var(--color-text)] truncate">{title}</p>
                <p className="text-xs text-[var(--color-text-secondary)] truncate">{subtitle}</p>
            </div>
            <span className="text-xs text-[var(--color-text-secondary)] whitespace-nowrap">{time}</span>
        </div>
    );
}

function ActionButton({ icon, label }: { icon: string; label: string }) {
    return (
        <button className="bg-[var(--color-surface-variant)] rounded-xl p-4 flex flex-col items-center gap-2 hover:bg-gray-200 transition-colors">
            <span className="text-xl">{icon}</span>
            <span className="text-xs font-medium text-[var(--color-text)]">{label}</span>
        </button>
    );
}
