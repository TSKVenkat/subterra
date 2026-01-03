import { useState } from 'react';
import { Bell, Plus, Trash2, Edit2, MessageSquare, Smartphone, X, ChevronDown, AlertTriangle, Info, Sparkles } from 'lucide-react';
import { useAlerts, useCreateAlert, useDeleteAlert, useUpdateAlert } from '../hooks/useApi';
import { useAppStore, STATE_DISTRICT_MAP } from '../store/appStore';
import type { Alert } from '../types';

type TabType = 'active' | 'subscriptions';

export default function AlertsPage() {
    const { userId } = useAppStore();
    const [activeTab, setActiveTab] = useState<TabType>('active');
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [editAlert, setEditAlert] = useState<Alert | null>(null);

    const { data: alerts, isLoading, refetch } = useAlerts(userId || 'anonymous');
    const deleteAlert = useDeleteAlert();
    const updateAlert = useUpdateAlert();

    const handleDelete = async (id: string) => {
        if (confirm('Are you sure you want to delete this alert?')) {
            await deleteAlert.mutateAsync(id);
        }
    };

    const handleToggle = async (id: string, active: boolean) => {
        await updateAlert.mutateAsync({ id, active });
    };

    return (
        <div className="page">
            {/* Header */}
            <header className="page-header">
                <h1 className="text-lg font-bold">Alerts</h1>
            </header>

            {/* Tabs */}
            <div className="tabs">
                <button
                    onClick={() => setActiveTab('active')}
                    className={`tab ${activeTab === 'active' ? 'active' : ''}`}
                >
                    Active Alerts
                </button>
                <button
                    onClick={() => setActiveTab('subscriptions')}
                    className={`tab ${activeTab === 'subscriptions' ? 'active' : ''}`}
                >
                    My Subscriptions
                </button>
            </div>

            <div className="page-content">
                {activeTab === 'active' ? (
                    <ActiveAlertsTab
                        alerts={alerts}
                        isLoading={isLoading}
                        onDelete={handleDelete}
                        onCreate={() => setShowCreateModal(true)}
                    />
                ) : (
                    <SubscriptionsTab
                        alerts={alerts}
                        isLoading={isLoading}
                        onToggle={handleToggle}
                        onEdit={setEditAlert}
                        onDelete={handleDelete}
                        onCreate={() => setShowCreateModal(true)}
                    />
                )}
            </div>

            {/* FAB */}
            <button
                onClick={() => setShowCreateModal(true)}
                className="fixed bottom-20 right-4 z-[1000] btn btn-primary shadow-lg"
                style={{ borderRadius: '24px' }}
            >
                <Plus size={18} />
                New Alert
            </button>

            {/* Create/Edit Modal */}
            {(showCreateModal || editAlert) && (
                <CreateAlertModal
                    editAlert={editAlert}
                    onClose={() => {
                        setShowCreateModal(false);
                        setEditAlert(null);
                    }}
                    onSuccess={() => {
                        setShowCreateModal(false);
                        setEditAlert(null);
                        refetch();
                    }}
                />
            )}
        </div>
    );
}

function ActiveAlertsTab({ alerts, isLoading, onDelete, onCreate }: {
    alerts?: Alert[];
    isLoading: boolean;
    onDelete: (id: string) => void;
    onCreate: () => void;
}) {
    if (isLoading) {
        return (
            <div className="space-y-3">
                <LoadingAlertCard />
                <LoadingAlertCard />
            </div>
        );
    }

    if (!alerts || alerts.length === 0) {
        return (
            <EmptyState
                icon={Bell}
                title="No active alerts"
                description="Set up alerts to get notified about water level changes"
                actionLabel="Create Alert"
                onAction={onCreate}
            />
        );
    }

    return (
        <div className="space-y-3">
            {alerts.map((alert) => (
                <AlertCard
                    key={alert.id}
                    alert={alert}
                    onDelete={() => onDelete(alert.id)}
                />
            ))}
        </div>
    );
}

function SubscriptionsTab({ alerts, isLoading, onToggle, onEdit, onDelete, onCreate }: {
    alerts?: Alert[];
    isLoading: boolean;
    onToggle: (id: string, active: boolean) => void;
    onEdit: (alert: Alert) => void;
    onDelete: (id: string) => void;
    onCreate: () => void;
}) {
    if (isLoading) {
        return (
            <div className="space-y-3">
                <LoadingAlertCard />
                <LoadingAlertCard />
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* SMS Toggle Card */}
            <div className="card p-4" style={{ background: 'var(--color-primary-light)', opacity: 0.1 }}>
                <div className="flex items-center gap-3">
                    <div className="p-3 rounded-xl bg-primary/10">
                        <MessageSquare size={24} className="text-primary" />
                    </div>
                    <div className="flex-1">
                        <h3 className="font-semibold">SMS Alerts</h3>
                        <p className="text-sm text-secondary">Receive critical alerts via SMS</p>
                    </div>
                    <ToggleSwitch checked={true} onChange={() => { }} />
                </div>
            </div>

            <h3 className="font-semibold">Alert Subscriptions</h3>

            {(!alerts || alerts.length === 0) ? (
                <p className="text-secondary text-center py-4">No subscriptions yet</p>
            ) : (
                <div className="space-y-3">
                    {alerts.map((alert) => (
                        <SubscriptionCard
                            key={alert.id}
                            alert={alert}
                            onToggle={(active) => onToggle(alert.id, active)}
                            onEdit={() => onEdit(alert)}
                            onDelete={() => onDelete(alert.id)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

function AlertCard({ alert, onDelete }: { alert: Alert; onDelete: () => void }) {
    const severityConfig: Record<string, { color: string; icon: typeof AlertTriangle }> = {
        CRITICAL: { color: 'var(--color-critical)', icon: AlertTriangle },
        LOW_LEVEL: { color: 'var(--color-warning)', icon: AlertTriangle },
        PREDICTION: { color: 'var(--color-primary)', icon: Sparkles },
        WEATHER: { color: 'var(--color-safe)', icon: Info },
    };

    const config = severityConfig[alert.alertType] || severityConfig.LOW_LEVEL;
    const Icon = config.icon;

    const formatTime = (date?: string) => {
        if (!date) return 'Unknown';
        const d = new Date(date);
        const diff = Date.now() - d.getTime();
        const mins = Math.floor(diff / 60000);
        if (mins < 60) return `${mins} min ago`;
        const hours = Math.floor(mins / 60);
        if (hours < 24) return `${hours} hours ago`;
        return `${Math.floor(hours / 24)} days ago`;
    };

    return (
        <div
            className="alert-card"
            style={{ borderLeft: `4px solid ${config.color}` }}
        >
            <div
                className="icon-box"
                style={{ backgroundColor: `${config.color}15` }}
            >
                <Icon size={20} style={{ color: config.color }} />
            </div>
            <div className="content">
                <p className="title">{alert.alertType} Alert - {alert.state}</p>
                <p className="subtitle">
                    {alert.district
                        ? `Monitoring ${alert.district} at ${alert.threshold}m threshold`
                        : `State-wide monitoring at ${alert.threshold}m threshold`
                    }
                </p>
            </div>
            <div className="flex flex-col items-end gap-1">
                <span className="text-xs text-secondary">
                    {formatTime(alert.lastTriggered || alert.createdAt)}
                </span>
                <button onClick={onDelete} className="btn-icon text-critical">
                    <Trash2 size={16} />
                </button>
            </div>
        </div>
    );
}

function SubscriptionCard({ alert, onToggle, onEdit, onDelete }: {
    alert: Alert;
    onToggle: (active: boolean) => void;
    onEdit: () => void;
    onDelete: () => void;
}) {
    return (
        <div className="card p-4">
            <div className="flex items-center justify-between mb-3">
                <div>
                    <p className="font-semibold">
                        {alert.district
                            ? `${alert.district}, ${alert.state}`
                            : `${alert.state} (State-wide)`
                        }
                    </p>
                    <p className="text-sm text-secondary">
                        {alert.district ? 'District' : 'State-wide'} • Threshold: {alert.threshold}m
                    </p>
                </div>
                <ToggleSwitch
                    checked={alert.active}
                    onChange={() => onToggle(!alert.active)}
                />
            </div>

            <div className="flex items-center gap-2">
                <span className="badge badge-info">
                    <Smartphone size={12} className="mr-1" /> Push
                </span>
                {alert.smsEnabled && (
                    <span className="badge badge-safe">
                        <MessageSquare size={12} className="mr-1" /> SMS
                    </span>
                )}

                <div className="flex-1" />

                <button onClick={onEdit} className="btn-icon">
                    <Edit2 size={18} />
                </button>
                <button onClick={onDelete} className="btn-icon text-critical">
                    <Trash2 size={18} />
                </button>
            </div>
        </div>
    );
}

function CreateAlertModal({ editAlert, onClose, onSuccess }: {
    editAlert?: Alert | null;
    onClose: () => void;
    onSuccess: () => void;
}) {
    const { userId } = useAppStore();
    const createAlert = useCreateAlert();

    const [state, setState] = useState(editAlert?.state || '');
    const [district, setDistrict] = useState(editAlert?.district || '');
    const [alertType, setAlertType] = useState(editAlert?.alertType || 'LOW_LEVEL');
    const [threshold, setThreshold] = useState(editAlert?.threshold?.toString() || '-10');
    const [pushEnabled, setPushEnabled] = useState(true);
    const [smsEnabled, setSmsEnabled] = useState(editAlert?.smsEnabled || false);
    const [isLoading, setIsLoading] = useState(false);

    const states = Object.keys(STATE_DISTRICT_MAP);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!state || !threshold) return;

        setIsLoading(true);
        try {
            await createAlert.mutateAsync({
                userId: userId || 'anonymous',
                input: {
                    state,
                    district: district || undefined,
                    threshold: parseFloat(threshold),
                    alertType,
                    smsEnabled,
                },
            });
            onSuccess();
        } catch (err) {
            console.error(err);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 bg-black/50 z-[2000] flex items-end" onClick={onClose}>
            <div className="w-full bg-surface rounded-t-2xl p-6 max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-bold">
                        {editAlert ? 'Edit Alert' : 'Create Alert'}
                    </h2>
                    <button onClick={onClose} className="btn-icon">
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* State */}
                    <div>
                        <label className="block text-sm font-medium mb-1">State *</label>
                        <div className="relative">
                            <select
                                value={state}
                                onChange={(e) => {
                                    setState(e.target.value);
                                    setDistrict(STATE_DISTRICT_MAP[e.target.value] || '');
                                }}
                                className="select"
                                required
                            >
                                <option value="">Select State</option>
                                {states.map((s) => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                            <ChevronDown size={20} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                    </div>

                    {/* District */}
                    {state && (
                        <div>
                            <label className="block text-sm font-medium mb-1">District</label>
                            <input
                                type="text"
                                value={district}
                                onChange={(e) => setDistrict(e.target.value)}
                                className="input"
                                placeholder="Optional district filter"
                            />
                        </div>
                    )}

                    {/* Alert Type */}
                    <div>
                        <label className="block text-sm font-medium mb-1">Alert Type</label>
                        <div className="relative">
                            <select
                                value={alertType}
                                onChange={(e) => setAlertType(e.target.value as any)}
                                className="select"
                            >
                                <option value="LOW_LEVEL">Low Water Level</option>
                                <option value="RAPID_DECLINE">Rapid Decline</option>
                                <option value="PREDICTION_CRITICAL">Critical Prediction</option>
                            </select>
                            <ChevronDown size={20} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                    </div>

                    {/* Threshold */}
                    <div>
                        <label className="block text-sm font-medium mb-1">Threshold (meters) *</label>
                        <input
                            type="number"
                            value={threshold}
                            onChange={(e) => setThreshold(e.target.value)}
                            className="input"
                            placeholder="e.g., -10"
                            step="0.1"
                            required
                        />
                    </div>

                    {/* Notification Channels */}
                    <div className="flex gap-4">
                        <label className="flex items-center gap-2 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={pushEnabled}
                                onChange={(e) => setPushEnabled(e.target.checked)}
                                className="w-4 h-4"
                            />
                            <span>Push</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={smsEnabled}
                                onChange={(e) => setSmsEnabled(e.target.checked)}
                                className="w-4 h-4"
                            />
                            <span>SMS</span>
                        </label>
                    </div>

                    <button
                        type="submit"
                        disabled={isLoading || !state || !threshold}
                        className="btn btn-primary w-full"
                    >
                        {isLoading ? (
                            <div className="spinner" style={{ borderTopColor: 'white' }} />
                        ) : editAlert ? 'Update Alert' : 'Create Alert'}
                    </button>
                </form>
            </div>
        </div>
    );
}

function EmptyState({ icon: Icon, title, description, actionLabel, onAction }: {
    icon: typeof Bell;
    title: string;
    description: string;
    actionLabel: string;
    onAction: () => void;
}) {
    return (
        <div className="flex flex-col items-center justify-center py-12 text-center">
            <Icon size={64} className="text-secondary opacity-40 mb-4" />
            <h3 className="font-semibold mb-2">{title}</h3>
            <p className="text-sm text-secondary mb-4">{description}</p>
            <button onClick={onAction} className="btn btn-primary">
                <Plus size={18} />
                {actionLabel}
            </button>
        </div>
    );
}

function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: () => void }) {
    return (
        <button
            onClick={onChange}
            className={`w-12 h-6 rounded-full transition-colors relative ${checked ? 'bg-primary' : 'bg-gray-300'
                }`}
        >
            <div
                className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${checked ? 'translate-x-7' : 'translate-x-1'
                    }`}
            />
        </button>
    );
}

function LoadingAlertCard() {
    return (
        <div className="alert-card">
            <div className="skeleton w-10 h-10 rounded-lg" />
            <div className="flex-1">
                <div className="skeleton w-32 h-4 mb-2 rounded" />
                <div className="skeleton w-48 h-3 rounded" />
            </div>
        </div>
    );
}
