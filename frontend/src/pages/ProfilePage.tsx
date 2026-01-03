import { User, Moon, Wifi, Bell, Database, Trash2, ChevronRight, LogOut, Info, Shield, FileText } from 'lucide-react';
import { useAppStore, RoleFeatures, UserRole, LANGUAGE_NAMES } from '../store/appStore';

const roles: { id: UserRole; label: string; description: string }[] = [
    { id: 'CITIZEN', label: 'Citizen', description: 'Basic water monitoring' },
    { id: 'RESEARCHER', label: 'Researcher', description: 'Data analysis & export' },
    { id: 'POLICY_MAKER', label: 'Policy Maker', description: 'Full access + scenarios' },
];

export default function ProfilePage() {
    const {
        userRole, setUserRole,
        darkMode, toggleDarkMode,
        offlineMode, toggleOfflineMode,
        selectedLanguage,
    } = useAppStore();

    return (
        <div className="page">
            {/* Header */}
            <header className="page-header">
                <h1 className="text-lg font-bold">Profile</h1>
            </header>

            <div className="page-content">
                {/* User Info Card */}
                <div className="card p-4 mb-6">
                    <div className="flex items-center gap-4">
                        <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                            <User size={32} className="text-primary" />
                        </div>
                        <div>
                            <h2 className="font-bold text-lg">Guest User</h2>
                            <p className="text-sm text-secondary">Anonymous • {LANGUAGE_NAMES[selectedLanguage]}</p>
                            <span className="badge badge-info mt-1">{userRole}</span>
                        </div>
                    </div>
                </div>

                {/* Role Selection */}
                <div className="mb-6">
                    <h3 className="font-semibold mb-3">Select Role</h3>
                    <div className="space-y-2">
                        {roles.map((role) => (
                            <button
                                key={role.id}
                                onClick={() => setUserRole(role.id)}
                                className={`w-full card p-4 flex items-center gap-3 text-left transition-all ${userRole === role.id
                                        ? 'border-2 border-primary bg-primary/5'
                                        : 'border-2 border-transparent'
                                    }`}
                            >
                                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${userRole === role.id
                                        ? 'border-primary bg-primary'
                                        : 'border-gray-300'
                                    }`}>
                                    {userRole === role.id && (
                                        <div className="w-2 h-2 rounded-full bg-white" />
                                    )}
                                </div>
                                <div className="flex-1">
                                    <p className="font-medium">{role.label}</p>
                                    <p className="text-sm text-secondary">{role.description}</p>
                                </div>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Feature Access Info */}
                <div className="card p-4 mb-6">
                    <h3 className="font-semibold mb-3">Your Access</h3>
                    <div className="space-y-2 text-sm">
                        <FeatureRow
                            label="View Stations & Readings"
                            enabled={true}
                        />
                        <FeatureRow
                            label="AI Insights"
                            enabled={true}
                        />
                        <FeatureRow
                            label="Create Alerts"
                            enabled={true}
                        />
                        <FeatureRow
                            label="Data Export"
                            enabled={RoleFeatures.showExportFeatures(userRole)}
                        />
                        <FeatureRow
                            label="Policy Scenarios"
                            enabled={RoleFeatures.showPolicyFeatures(userRole)}
                        />
                        <FeatureRow
                            label="Research Analytics"
                            enabled={RoleFeatures.showResearchFeatures(userRole)}
                        />
                    </div>
                </div>

                {/* Settings */}
                <div className="mb-6">
                    <h3 className="font-semibold mb-3">Settings</h3>
                    <div className="card divide-y divide-gray-100 dark:divide-gray-800">
                        <SettingRow
                            icon={Moon}
                            label="Dark Mode"
                            rightElement={
                                <ToggleSwitch checked={darkMode} onChange={toggleDarkMode} />
                            }
                        />
                        <SettingRow
                            icon={Wifi}
                            label="Offline Mode"
                            rightElement={
                                <ToggleSwitch checked={offlineMode} onChange={toggleOfflineMode} />
                            }
                        />
                        <SettingRow
                            icon={Bell}
                            label="Notifications"
                            rightElement={
                                <ToggleSwitch checked={true} onChange={() => { }} />
                            }
                        />
                    </div>
                </div>

                {/* Cache Management */}
                <div className="mb-6">
                    <h3 className="font-semibold mb-3">Data & Storage</h3>
                    <div className="card divide-y divide-gray-100 dark:divide-gray-800">
                        <SettingRow
                            icon={Database}
                            label="Cached Data"
                            description="~2.5 MB"
                            rightElement={<ChevronRight size={20} className="text-secondary" />}
                        />
                        <SettingRow
                            icon={Trash2}
                            label="Clear Cache"
                            description="Remove all cached data"
                            rightElement={<ChevronRight size={20} className="text-secondary" />}
                            onClick={() => {
                                if (confirm('Clear all cached data?')) {
                                    localStorage.clear();
                                    window.location.reload();
                                }
                            }}
                        />
                    </div>
                </div>

                {/* About */}
                <div className="mb-6">
                    <h3 className="font-semibold mb-3">About</h3>
                    <div className="card divide-y divide-gray-100 dark:divide-gray-800">
                        <SettingRow
                            icon={Info}
                            label="About Subterra"
                            description="Version 1.0.0"
                            rightElement={<ChevronRight size={20} className="text-secondary" />}
                        />
                        <SettingRow
                            icon={Shield}
                            label="Privacy Policy"
                            rightElement={<ChevronRight size={20} className="text-secondary" />}
                        />
                        <SettingRow
                            icon={FileText}
                            label="Terms of Service"
                            rightElement={<ChevronRight size={20} className="text-secondary" />}
                        />
                    </div>
                </div>

                {/* Sign Out */}
                <button className="w-full card p-4 flex items-center gap-3 text-critical">
                    <LogOut size={20} />
                    <span className="font-medium">Sign Out</span>
                </button>

                {/* Credits */}
                <p className="text-xs text-center text-secondary mt-6 pb-4">
                    Data powered by India-WRIS & CGWB<br />
                    AI insights by Google Gemini
                </p>
            </div>
        </div>
    );
}

function FeatureRow({ label, enabled }: { label: string; enabled: boolean }) {
    return (
        <div className="flex items-center justify-between">
            <span className={enabled ? '' : 'text-secondary'}>{label}</span>
            {enabled ? (
                <span className="text-safe">✓</span>
            ) : (
                <span className="text-secondary">—</span>
            )}
        </div>
    );
}

function SettingRow({ icon: Icon, label, description, rightElement, onClick }: {
    icon: typeof Moon;
    label: string;
    description?: string;
    rightElement: React.ReactNode;
    onClick?: () => void;
}) {
    return (
        <button
            onClick={onClick}
            className="w-full p-4 flex items-center gap-3 text-left hover:bg-surface-variant transition-colors"
            disabled={!onClick}
        >
            <Icon size={20} className="text-secondary" />
            <div className="flex-1">
                <p className="font-medium">{label}</p>
                {description && <p className="text-sm text-secondary">{description}</p>}
            </div>
            {rightElement}
        </button>
    );
}

function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: () => void }) {
    return (
        <button
            onClick={(e) => { e.stopPropagation(); onChange(); }}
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
