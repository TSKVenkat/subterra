import { useState } from 'react';
import { RefreshCw, ChevronDown, Droplet, AlertTriangle, BarChart3 } from 'lucide-react';

const states = [
    'Punjab', 'Haryana', 'Rajasthan', 'Uttar Pradesh',
    'Maharashtra', 'Gujarat', 'Karnataka', 'Tamil Nadu'
];

// Mock data - will be replaced with API calls
const mockStats = {
    stations: 127,
    critical: 23,
    avgLevel: -8.5,
};

const mockAlerts = [
    { id: 1, title: 'Critical level in Ludhiana', subtitle: 'Water level dropped below -15m', time: '2h ago', severity: 'critical' },
    { id: 2, title: 'Low level warning in Amritsar', subtitle: 'Approaching critical threshold', time: '5h ago', severity: 'warning' },
];

export default function HomePage() {
    const [selectedState, setSelectedState] = useState('Punjab');

    return (
        <div className="min-h-screen bg-[var(--color-background)]">
            {/* Header */}
            <header className="bg-[var(--color-surface)] p-4 shadow-sm">
                <div className="flex justify-between items-center">
                    <h1 className="text-xl font-bold text-[var(--color-primary)]">Subterra</h1>
                    <button className="p-2 rounded-full hover:bg-gray-100 transition-colors">
                        <RefreshCw size={20} className="text-[var(--color-text-secondary)]" />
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
                            <option key={state} value={state}>{state}</option>
                        ))}
                    </select>
                    <ChevronDown size={20} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)] pointer-events-none" />
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-3 gap-3">
                    <StatCard
                        icon={<Droplet />}
                        value={mockStats.stations.toString()}
                        label="Stations"
                        color="var(--color-primary)"
                    />
                    <StatCard
                        icon={<AlertTriangle />}
                        value={mockStats.critical.toString()}
                        label="Critical"
                        color="var(--color-critical)"
                    />
                    <StatCard
                        icon={<BarChart3 />}
                        value={`${mockStats.avgLevel}m`}
                        label="Avg Level"
                        color="var(--color-warning)"
                    />
                </div>

                {/* Water Level Chart */}
                <div className="bg-[var(--color-surface)] rounded-2xl p-4 shadow-sm">
                    <h2 className="text-base font-semibold text-[var(--color-text)]">Water Level Trend</h2>
                    <p className="text-xs text-[var(--color-text-secondary)] mb-4">Last 30 days</p>

                    {/* Simple SVG Chart */}
                    <div className="h-40">
                        <svg viewBox="0 0 300 100" className="w-full h-full">
                            <defs>
                                <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="var(--color-primary)" stopOpacity="0.2" />
                                    <stop offset="100%" stopColor="var(--color-primary)" stopOpacity="0" />
                                </linearGradient>
                            </defs>
                            <path
                                d="M 0 70 Q 50 60, 75 65 T 150 75 T 225 70 T 300 80"
                                fill="none"
                                stroke="var(--color-primary)"
                                strokeWidth="2"
                            />
                            <path
                                d="M 0 70 Q 50 60, 75 65 T 150 75 T 225 70 T 300 80 L 300 100 L 0 100 Z"
                                fill="url(#chartGradient)"
                            />
                        </svg>
                    </div>
                </div>

                {/* Recent Alerts */}
                <div>
                    <div className="flex justify-between items-center mb-3">
                        <h2 className="text-base font-semibold text-[var(--color-text)]">Recent Alerts</h2>
                        <button className="text-sm text-[var(--color-primary)] font-medium">View All</button>
                    </div>

                    <div className="space-y-2">
                        {mockAlerts.map((alert) => (
                            <AlertCard key={alert.id} {...alert} />
                        ))}
                    </div>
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
    const color = severity === 'critical' ? 'var(--color-critical)' : 'var(--color-warning)';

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
