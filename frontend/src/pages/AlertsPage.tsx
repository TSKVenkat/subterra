import { useState } from 'react';
import { Bell, Plus, X, AlertTriangle, Sparkles, Info, ToggleLeft, ToggleRight, MessageSquare, Trash2, Edit2, Loader2 } from 'lucide-react';
import { useAlerts, useCreateAlert, useDeleteAlert } from '../hooks/useApi';
import { useAppStore } from '../store/appStore';
import type { Alert } from '../types';

export default function AlertsPage() {
    const [activeTab, setActiveTab] = useState<'alerts' | 'subscriptions'>('alerts');
    const [showCreateModal, setShowCreateModal] = useState(false);
    const { userId, smsNotifications, toggleSmsNotifications } = useAppStore();

    // Fetch user alerts from API
    const { data: alerts, isLoading, error } = useAlerts(userId || 'guest');
    const deleteAlertMutation = useDeleteAlert();

    const handleDelete = (id: string) => {
        if (confirm('Delete this alert subscription?')) {
            deleteAlertMutation.mutate(id);
        }
    };

    // Separate active alerts (triggered) and subscriptions
    const activeAlerts = alerts?.filter(a => a.lastTriggered) || [];
    const subscriptions = alerts?.filter(a => !a.lastTriggered) || [];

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
                    Active Alerts ({activeAlerts.length})
                </button>
                <button
                    onClick={() => setActiveTab('subscriptions')}
                    className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === 'subscriptions'
                            ? 'border-[var(--color-primary)] text-[var(--color-primary)]'
                            : 'border-transparent text-[var(--color-text-secondary)]'
                        }`}
                >
                    Subscriptions ({subscriptions.length})
                </button>
            </div>

            <div className="p-4">
                {isLoading ? (
                    <div className="flex justify-center py-12">
                        <Loader2 className="animate-spin text-[var(--color-primary)]" size={32} />
                    </div>
                ) : error ? (
                    <div className="bg-red-50 text-red-700 p-4 rounded-xl text-center">
                        Failed to load alerts. Is the backend running?
                    </div>
                ) : activeTab === 'alerts' ? (
                    <div className="space-y-2">
                        {activeAlerts.length > 0 ? (
                            activeAlerts.map((alert) => (
                                <AlertCard key={alert.id} alert={alert} />
                            ))
                        ) : (
                            <div className="text-center py-12">
                                <Bell size={48} className="mx-auto text-gray-300 mb-4" />
                                <p className="text-[var(--color-text-secondary)]">No active alerts</p>
                                <p className="text-sm text-gray-400">You'll see alerts here when thresholds are crossed</p>
                            </div>
                        )}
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
                            <button onClick={toggleSmsNotifications} className="text-[var(--color-primary)]">
                                {smsNotifications ? <ToggleRight size={32} /> : <ToggleLeft size={32} />}
                            </button>
                        </div>

                        {/* Subscriptions */}
                        <h2 className="font-semibold text-[var(--color-text)]">Alert Subscriptions</h2>
                        <div className="space-y-2">
                            {subscriptions.length > 0 ? (
                                subscriptions.map((sub) => (
                                    <SubscriptionCard
                                        key={sub.id}
                                        alert={sub}
                                        onDelete={() => handleDelete(sub.id)}
                                    />
                                ))
                            ) : (
                                <div className="text-center py-8 bg-[var(--color-surface)] rounded-xl">
                                    <p className="text-[var(--color-text-secondary)]">No subscriptions yet</p>
                                    <button
                                        onClick={() => setShowCreateModal(true)}
                                        className="mt-2 text-[var(--color-primary)] font-medium"
                                    >
                                        Create your first alert
                                    </button>
                                </div>
                            )}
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
                <CreateAlertModal onClose={() => setShowCreateModal(false)} />
            )}
        </div>
    );
}

function AlertCard({ alert }: { alert: Alert }) {
    const getIcon = () => {
        switch (alert.alertType) {
            case 'CRITICAL': return <AlertTriangle size={20} />;
            case 'PREDICTION': return <Sparkles size={20} />;
            default: return <Info size={20} />;
        }
    };

    const getColor = () => {
        switch (alert.alertType) {
            case 'CRITICAL': return 'var(--color-critical)';
            case 'LOW_LEVEL': return 'var(--color-warning)';
            case 'PREDICTION': return 'var(--color-primary)';
            default: return 'var(--color-safe)';
        }
    };

    const color = getColor();
    const timeAgo = alert.lastTriggered ? formatTimeAgo(new Date(alert.lastTriggered)) : '';

    return (
        <div
            className="bg-[var(--color-surface)] rounded-xl p-3 shadow-sm flex items-center gap-3 border-l-4"
            style={{ borderColor: color }}
        >
            <div
                className="w-10 h-10 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: `${color}20`, color }}
            >
                {getIcon()}
            </div>
            <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[var(--color-text)] truncate">
                    {alert.state || alert.stationCode} - {alert.alertType}
                </p>
                <p className="text-xs text-[var(--color-text-secondary)] truncate">
                    Threshold: {alert.threshold}m
                </p>
            </div>
            <div className="text-right">
                <p className="text-xs text-[var(--color-text-secondary)]">{timeAgo}</p>
                <div className="w-2 h-2 rounded-full mt-1 ml-auto" style={{ backgroundColor: color }} />
            </div>
        </div>
    );
}

function SubscriptionCard({ alert, onDelete }: { alert: Alert; onDelete: () => void }) {
    return (
        <div className="bg-[var(--color-surface)] rounded-xl p-4 shadow-sm">
            <div className="flex justify-between items-start mb-3">
                <div>
                    <p className="font-semibold text-[var(--color-text)]">
                        {alert.state || alert.stationCode || 'All States'}
                    </p>
                    <p className="text-xs text-[var(--color-text-secondary)]">
                        {alert.alertType} • Threshold: {alert.threshold}m
                    </p>
                </div>
                <button className="text-[var(--color-primary)]">
                    {alert.active ? <ToggleRight size={28} /> : <ToggleLeft size={28} />}
                </button>
            </div>

            <div className="flex items-center gap-2">
                <span className="flex items-center gap-1 px-2 py-1 bg-[var(--color-primary)] bg-opacity-10 rounded text-xs text-[var(--color-primary)]">
                    <Bell size={12} /> Push
                </span>
                <div className="flex-1" />
                <button className="p-1 hover:bg-gray-100 rounded">
                    <Edit2 size={16} className="text-[var(--color-text-secondary)]" />
                </button>
                <button onClick={onDelete} className="p-1 hover:bg-gray-100 rounded">
                    <Trash2 size={16} className="text-[var(--color-critical)]" />
                </button>
            </div>
        </div>
    );
}

function CreateAlertModal({ onClose }: { onClose: () => void }) {
    const { userId } = useAppStore();
    const createAlert = useCreateAlert();
    const [state, setState] = useState('PUNJAB');
    const [threshold, setThreshold] = useState('-10');
    const [alertType, setAlertType] = useState('CRITICAL');

    const handleSubmit = () => {
        createAlert.mutate({
            userId: userId || 'guest',
            input: {
                state,
                threshold: parseFloat(threshold),
                alertType,
                active: true,
            },
        }, {
            onSuccess: () => onClose(),
        });
    };

    return (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-end">
            <div className="bg-[var(--color-surface)] w-full rounded-t-2xl p-6">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-lg font-bold text-[var(--color-text)]">Create Alert</h2>
                    <button onClick={onClose}>
                        <X size={24} className="text-[var(--color-text-secondary)]" />
                    </button>
                </div>

                <div className="space-y-4">
                    <div>
                        <label className="text-sm font-medium text-[var(--color-text)]">State</label>
                        <select
                            value={state}
                            onChange={(e) => setState(e.target.value)}
                            className="w-full mt-1 p-3 bg-[var(--color-surface-variant)] rounded-xl outline-none"
                        >
                            <option value="PUNJAB">Punjab</option>
                            <option value="HARYANA">Haryana</option>
                            <option value="RAJASTHAN">Rajasthan</option>
                            <option value="UTTAR PRADESH">Uttar Pradesh</option>
                        </select>
                    </div>

                    <div>
                        <label className="text-sm font-medium text-[var(--color-text)]">Threshold (meters)</label>
                        <input
                            type="number"
                            value={threshold}
                            onChange={(e) => setThreshold(e.target.value)}
                            placeholder="e.g., -10"
                            className="w-full mt-1 p-3 bg-[var(--color-surface-variant)] rounded-xl outline-none"
                        />
                    </div>

                    <div>
                        <label className="text-sm font-medium text-[var(--color-text)]">Alert Type</label>
                        <select
                            value={alertType}
                            onChange={(e) => setAlertType(e.target.value)}
                            className="w-full mt-1 p-3 bg-[var(--color-surface-variant)] rounded-xl outline-none"
                        >
                            <option value="CRITICAL">Critical Level</option>
                            <option value="LOW_LEVEL">Low Level Warning</option>
                            <option value="PREDICTION">Prediction Alert</option>
                        </select>
                    </div>

                    <button
                        onClick={handleSubmit}
                        disabled={createAlert.isPending}
                        className="w-full p-4 bg-[var(--color-primary)] text-white rounded-xl font-medium disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                        {createAlert.isPending ? (
                            <>
                                <Loader2 size={20} className="animate-spin" />
                                Creating...
                            </>
                        ) : (
                            'Create Alert'
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
}

function formatTimeAgo(date: Date): string {
    const diff = Date.now() - date.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    if (hours < 1) return 'Just now';
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
}
