import { useState } from 'react';
import { Bell, Plus, X, AlertTriangle, Sparkles, Info, ToggleLeft, ToggleRight, MessageSquare, Trash2, Edit2 } from 'lucide-react';

// Mock data
const mockAlerts = [
    { id: 1, title: 'Critical level in Ludhiana', message: 'Water level dropped below -15m threshold', time: '2h ago', severity: 'critical', read: false },
    { id: 2, title: 'Warning in Amritsar district', message: 'Approaching critical threshold (-12.3m)', time: '5h ago', severity: 'warning', read: false },
    { id: 3, title: 'Prediction: Karnal at risk', message: 'AI predicts critical levels in 14 days', time: '1d ago', severity: 'prediction', read: true },
    { id: 4, title: 'Recharge opportunity', message: 'Heavy rainfall expected - prepare harvesting', time: '2d ago', severity: 'info', read: true },
];

const mockSubscriptions = [
    { id: 1, name: 'Punjab - All Districts', type: 'State-wide', threshold: -10, sms: true, push: true, active: true },
    { id: 2, name: 'Ludhiana DWLR', type: 'Station', threshold: -12, sms: true, push: true, active: true },
    { id: 3, name: 'Rajasthan Critical', type: 'State-wide', threshold: -15, sms: false, push: true, active: false },
];

export default function AlertsPage() {
    const [activeTab, setActiveTab] = useState<'alerts' | 'subscriptions'>('alerts');
    const [showCreateModal, setShowCreateModal] = useState(false);

    return (
        <div className="min-h-screen bg-[var(--color-background)]">
            {/* Header */}
            <header className="bg-[var(--color-surface)] p-4 shadow-sm">
                <h1 className="text-xl font-bold text-[var(--color-text)]">Alerts</h1>
            </header>

            {/* Tabs */}
            <div className="flex border-b border-gray-200 bg-[var(--color-surface)]">
                <button
                    onClick={() => setActiveTab('alerts')}
                    className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === 'alerts'
                            ? 'border-[var(--color-primary)] text-[var(--color-primary)]'
                            : 'border-transparent text-[var(--color-text-secondary)]'
                        }`}
                >
                    Active Alerts
                </button>
                <button
                    onClick={() => setActiveTab('subscriptions')}
                    className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === 'subscriptions'
                            ? 'border-[var(--color-primary)] text-[var(--color-primary)]'
                            : 'border-transparent text-[var(--color-text-secondary)]'
                        }`}
                >
                    My Subscriptions
                </button>
            </div>

            <div className="p-4">
                {activeTab === 'alerts' ? (
                    <div className="space-y-2">
                        {mockAlerts.map((alert) => (
                            <AlertCard key={alert.id} {...alert} />
                        ))}
                    </div>
                ) : (
                    <div className="space-y-4">
                        {/* SMS Toggle */}
                        <div className="bg-[var(--color-primary)] bg-opacity-5 rounded-xl p-4 flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-[var(--color-primary)] bg-opacity-10 flex items-center justify-center">
                                <MessageSquare className="text-[var(--color-primary)]" size={24} />
                            </div>
                            <div className="flex-1">
                                <p className="font-semibold text-[var(--color-text)]">SMS Alerts</p>
                                <p className="text-xs text-[var(--color-text-secondary)]">Receive critical alerts via SMS</p>
                            </div>
                            <button className="text-[var(--color-primary)]">
                                <ToggleRight size={32} />
                            </button>
                        </div>

                        {/* Subscriptions */}
                        <h2 className="font-semibold text-[var(--color-text)]">Alert Subscriptions</h2>
                        <div className="space-y-2">
                            {mockSubscriptions.map((sub) => (
                                <SubscriptionCard key={sub.id} {...sub} />
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* FAB */}
            <button
                onClick={() => setShowCreateModal(true)}
                className="fixed bottom-20 right-4 bg-[var(--color-primary)] text-white p-4 rounded-full shadow-lg flex items-center gap-2"
            >
                <Plus size={20} />
                <span className="text-sm font-medium">New Alert</span>
            </button>

            {/* Create Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-end">
                    <div className="bg-[var(--color-surface)] w-full rounded-t-2xl p-6 animate-slide-up">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-lg font-bold text-[var(--color-text)]">Create Alert</h2>
                            <button onClick={() => setShowCreateModal(false)}>
                                <X size={24} className="text-[var(--color-text-secondary)]" />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="text-sm font-medium text-[var(--color-text)]">State</label>
                                <select className="w-full mt-1 p-3 bg-[var(--color-surface-variant)] rounded-xl outline-none">
                                    <option>Punjab</option>
                                    <option>Haryana</option>
                                    <option>Rajasthan</option>
                                </select>
                            </div>

                            <div>
                                <label className="text-sm font-medium text-[var(--color-text)]">Threshold (meters)</label>
                                <input
                                    type="number"
                                    placeholder="e.g., -10"
                                    className="w-full mt-1 p-3 bg-[var(--color-surface-variant)] rounded-xl outline-none"
                                />
                            </div>

                            <div className="flex gap-4">
                                <label className="flex items-center gap-2">
                                    <input type="checkbox" defaultChecked className="w-4 h-4" />
                                    <span className="text-sm text-[var(--color-text)]">Push</span>
                                </label>
                                <label className="flex items-center gap-2">
                                    <input type="checkbox" className="w-4 h-4" />
                                    <span className="text-sm text-[var(--color-text)]">SMS</span>
                                </label>
                            </div>

                            <button className="w-full p-4 bg-[var(--color-primary)] text-white rounded-xl font-medium">
                                Create Alert
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function AlertCard({ title, message, time, severity, read }: { title: string; message: string; time: string; severity: string; read: boolean }) {
    const getIcon = () => {
        switch (severity) {
            case 'critical': return <AlertTriangle size={20} />;
            case 'warning': return <AlertTriangle size={20} />;
            case 'prediction': return <Sparkles size={20} />;
            default: return <Info size={20} />;
        }
    };

    const getColor = () => {
        switch (severity) {
            case 'critical': return 'var(--color-critical)';
            case 'warning': return 'var(--color-warning)';
            case 'prediction': return 'var(--color-primary)';
            default: return 'var(--color-safe)';
        }
    };

    const color = getColor();

    return (
        <div
            className={`bg-[var(--color-surface)] rounded-xl p-3 shadow-sm flex items-center gap-3 ${!read ? 'border-l-4' : ''}`}
            style={{ borderColor: !read ? color : undefined }}
        >
            <div
                className="w-10 h-10 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: `${color}20`, color }}
            >
                {getIcon()}
            </div>
            <div className="flex-1 min-w-0">
                <p className={`text-sm text-[var(--color-text)] truncate ${!read ? 'font-semibold' : ''}`}>{title}</p>
                <p className="text-xs text-[var(--color-text-secondary)] truncate">{message}</p>
            </div>
            <div className="text-right">
                <p className="text-xs text-[var(--color-text-secondary)]">{time}</p>
                {!read && <div className="w-2 h-2 rounded-full mt-1 ml-auto" style={{ backgroundColor: color }} />}
            </div>
        </div>
    );
}

function SubscriptionCard({ name, type, threshold, sms, push, active }: { name: string; type: string; threshold: number; sms: boolean; push: boolean; active: boolean }) {
    return (
        <div className="bg-[var(--color-surface)] rounded-xl p-4 shadow-sm">
            <div className="flex justify-between items-start mb-3">
                <div>
                    <p className="font-semibold text-[var(--color-text)]">{name}</p>
                    <p className="text-xs text-[var(--color-text-secondary)]">{type} • Threshold: {threshold}m</p>
                </div>
                <button className="text-[var(--color-primary)]">
                    {active ? <ToggleRight size={28} /> : <ToggleLeft size={28} />}
                </button>
            </div>

            <div className="flex items-center gap-2">
                {push && (
                    <span className="flex items-center gap-1 px-2 py-1 bg-[var(--color-primary)] bg-opacity-10 rounded text-xs text-[var(--color-primary)]">
                        <Bell size={12} /> Push
                    </span>
                )}
                {sms && (
                    <span className="flex items-center gap-1 px-2 py-1 bg-[var(--color-secondary)] bg-opacity-10 rounded text-xs text-[var(--color-secondary)]">
                        <MessageSquare size={12} /> SMS
                    </span>
                )}
                <div className="flex-1" />
                <button className="p-1 hover:bg-gray-100 rounded">
                    <Edit2 size={16} className="text-[var(--color-text-secondary)]" />
                </button>
                <button className="p-1 hover:bg-gray-100 rounded">
                    <Trash2 size={16} className="text-[var(--color-critical)]" />
                </button>
            </div>
        </div>
    );
}
