import { User, Moon, Wifi, Bell, Database, Trash2, ChevronRight, LogOut, Info, Shield, FileText, Settings, BarChart3, Beaker, MessageSquare, RefreshCw, HelpCircle } from 'lucide-react';
import { useAppStore, type UserRole, LANGUAGE_NAMES } from '../store/appStore';
import { Link } from 'react-router-dom';

const roles: { id: UserRole; label: string; description: string; icon: typeof User }[] = [
    { id: 'CITIZEN', label: 'Citizen', description: 'Basic water monitoring', icon: User },
    { id: 'RESEARCHER', label: 'Researcher', description: 'Data analysis & export', icon: Beaker },
    { id: 'POLICYMAKER', label: 'Policymaker', description: 'Full access + scenarios', icon: BarChart3 },
];

export default function ProfilePage() {
    const {
        userRole, setUserRole,
        darkMode, toggleDarkMode,
        offlineMode, toggleOfflineMode,
        pushNotifications, togglePushNotifications,
        smsNotifications, toggleSmsNotifications,
        selectedLanguage,
        lastSyncTime,
        syncData,
    } = useAppStore();

    // Calculate stats (mock data for now)
    const activeAlerts = 3;
    const reports = 12;
    const impactScore = (reports * 10) + (activeAlerts * 5);

    // Get user initials
    const userName = 'Guest User';
    const initials = userName.split(' ').map(w => w[0]).join('').toUpperCase();

    return (
        <div className="page bg-background">
            {/* Gradient Header */}
            <div className="relative">
                <div className="h-64 bg-gradient-to-br from-[#1A237E] to-[#006064] rounded-b-[32px]" />

                {/* Header Content */}
                <div className="absolute inset-0 flex flex-col">
                    {/* Top bar */}
                    <div className="flex justify-between items-center p-4">
                        <h1 className="text-lg font-bold text-white">Profile</h1>
                        <button className="p-2 text-white/80 hover:text-white">
                            <Settings size={20} />
                        </button>
                    </div>

                    {/* User Info */}
                    <div className="flex flex-col items-center pt-4">
                        {/* Avatar */}
                        <div className="relative mb-4">
                            <div className="w-24 h-24 rounded-full bg-white/10 border border-white/20 flex items-center justify-center">
                                <div className="w-20 h-20 rounded-full bg-white flex items-center justify-center">
                                    <span className="text-2xl font-bold text-primary">{initials}</span>
                                </div>
                            </div>
                            <button className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-secondary flex items-center justify-center">
                                <User size={14} className="text-white" />
                            </button>
                        </div>

                        <h2 className="text-xl font-bold text-white">{userName}</h2>
                        <p className="text-white/80 text-sm">Anonymous • {LANGUAGE_NAMES[selectedLanguage]}</p>
                        <span className="mt-2 px-4 py-1 rounded-full bg-white/20 text-white text-sm font-medium">
                            {roles.find(r => r.id === userRole)?.label || userRole}
                        </span>
                    </div>
                </div>
            </div>

            {/* Stats Row - overlapping the header */}
            <div className="px-4 -mt-8 relative z-10 mb-6">
                <div className="grid grid-cols-3 gap-3">
                    <StatCard icon={<Bell size={18} />} label="Active Alerts" value={activeAlerts} />
                    <StatCard icon={<FileText size={18} />} label="Reports" value={reports} />
                    <StatCard icon={<BarChart3 size={18} />} label="Impact" value={impactScore} />
                </div>
            </div>

            <div className="px-4 pb-24">
                {/* Expert Mode Section - Only for RESEARCHER or POLICYMAKER */}
                {(userRole === 'RESEARCHER' || userRole === 'POLICYMAKER') && (
                    <div className="mb-6">
                        <SectionHeader title="EXPERT MODE" />
                        <Link
                            to={userRole === 'POLICYMAKER' ? '/policy' : '/research'}
                            className="block"
                        >
                            <div className={`p-5 rounded-2xl bg-gradient-to-r ${userRole === 'POLICYMAKER'
                                ? 'from-[#1A237E] to-[#0D47A1]'
                                : 'from-[#6A1B9A] to-[#8E24AA]'
                                } shadow-lg`}>
                                <div className="flex items-center gap-4">
                                    <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center">
                                        {userRole === 'POLICYMAKER' ? (
                                            <BarChart3 size={24} className="text-white" />
                                        ) : (
                                            <Beaker size={24} className="text-white" />
                                        )}
                                    </div>
                                    <div className="flex-1">
                                        <h3 className="text-lg font-bold text-white">
                                            {userRole === 'POLICYMAKER' ? 'Policy Dashboard' : 'Research Portal'}
                                        </h3>
                                        <p className="text-white/80 text-sm">
                                            {userRole === 'POLICYMAKER'
                                                ? 'Risk heatmaps, scenario analysis & bulk alerts'
                                                : 'Data exports, correlations & API access'
                                            }
                                        </p>
                                    </div>
                                    <ChevronRight size={24} className="text-white" />
                                </div>
                            </div>
                        </Link>
                    </div>
                )}

                {/* Role Selection */}
                <div className="mb-6">
                    <SectionHeader title="SELECT ROLE" />
                    <div className="bg-surface rounded-2xl shadow-sm overflow-hidden">
                        {roles.map((role, i) => {
                            const Icon = role.icon;
                            const isSelected = userRole === role.id;
                            return (
                                <button
                                    key={role.id}
                                    onClick={() => setUserRole(role.id)}
                                    className={`w-full p-4 flex items-center gap-3 text-left transition-all ${i !== roles.length - 1 ? 'border-b border-border' : ''
                                        } ${isSelected ? 'bg-primary/5' : 'hover:bg-surface-variant/50'}`}
                                >
                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isSelected ? 'bg-primary/10' : 'bg-surface-variant'
                                        }`}>
                                        <Icon size={20} className={isSelected ? 'text-primary' : 'text-text-secondary'} />
                                    </div>
                                    <div className="flex-1">
                                        <p className={`font-medium ${isSelected ? 'text-primary' : ''}`}>{role.label}</p>
                                        <p className="text-sm text-text-secondary">{role.description}</p>
                                    </div>
                                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${isSelected ? 'border-primary bg-primary' : 'border-border'
                                        }`}>
                                        {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Preferences */}
                <div className="mb-6">
                    <SectionHeader title="PREFERENCES" />
                    <div className="bg-surface rounded-2xl shadow-sm overflow-hidden">
                        <SettingRow
                            icon={Moon}
                            label="Dark Mode"
                            subtitle="Switch to dark theme"
                            rightElement={
                                <ToggleSwitch checked={darkMode} onChange={toggleDarkMode} />
                            }
                        />
                        <SettingRow
                            icon={Wifi}
                            label="Offline Mode"
                            subtitle="Cache data for 30 days"
                            rightElement={
                                <ToggleSwitch checked={offlineMode} onChange={toggleOfflineMode} />
                            }
                        />
                    </div>
                </div>

                {/* Notifications */}
                <div className="mb-6">
                    <SectionHeader title="NOTIFICATIONS" />
                    <div className="bg-surface rounded-2xl shadow-sm overflow-hidden">
                        <SettingRow
                            icon={Bell}
                            label="Push Notifications"
                            rightElement={
                                <ToggleSwitch checked={pushNotifications} onChange={togglePushNotifications} />
                            }
                        />
                        <SettingRow
                            icon={MessageSquare}
                            label="SMS Alerts"
                            subtitle="Critical alerts via SMS"
                            rightElement={
                                <ToggleSwitch checked={smsNotifications} onChange={toggleSmsNotifications} />
                            }
                        />
                    </div>
                </div>

                {/* Data & Storage */}
                <div className="mb-6">
                    <SectionHeader title="DATA & STORAGE" />
                    <div className="bg-surface rounded-2xl shadow-sm overflow-hidden">
                        <SettingRow
                            icon={Database}
                            label="Downloaded Data"
                            subtitle="~2.5 MB cached"
                            rightElement={<ChevronRight size={20} className="text-text-secondary" />}
                        />
                        <SettingRow
                            icon={RefreshCw}
                            label="Sync Now"
                            subtitle={lastSyncTime ? `Last synced: ${formatTimeAgo(lastSyncTime)}` : 'Never synced'}
                            rightElement={<ChevronRight size={20} className="text-text-secondary" />}
                            onClick={syncData}
                        />
                        <SettingRow
                            icon={Trash2}
                            label="Clear Cache"
                            isDestructive
                            rightElement={<ChevronRight size={20} className="text-critical" />}
                            onClick={() => {
                                if (confirm('Clear all cached data? Your preferences will be kept.')) {
                                    // Clear only cache, not settings
                                    localStorage.removeItem('subterra-cache');
                                    alert('Cache cleared successfully');
                                }
                            }}
                        />
                    </div>
                </div>

                {/* About */}
                <div className="mb-6">
                    <SectionHeader title="ABOUT" />
                    <div className="bg-surface rounded-2xl shadow-sm overflow-hidden">
                        <SettingRow
                            icon={HelpCircle}
                            label="Help & Support"
                            rightElement={<ChevronRight size={20} className="text-text-secondary" />}
                        />
                        <SettingRow
                            icon={Shield}
                            label="Privacy Policy"
                            rightElement={<ChevronRight size={20} className="text-text-secondary" />}
                        />
                        <SettingRow
                            icon={Info}
                            label="App Version"
                            rightElement={<span className="text-text-secondary text-sm">1.0.0</span>}
                        />
                    </div>
                </div>

                {/* Sign Out */}
                <button className="w-full bg-surface rounded-2xl shadow-sm p-4 flex items-center gap-3 text-critical hover:bg-critical/5 transition-colors">
                    <LogOut size={20} />
                    <span className="font-medium">Sign Out</span>
                </button>

                {/* Credits */}
                <p className="text-xs text-center text-text-secondary mt-6">
                    Data powered by India-WRIS & CGWB<br />
                    AI insights by Google Gemini
                </p>
            </div>
        </div>
    );
}

function SectionHeader({ title }: { title: string }) {
    return (
        <p className="text-xs font-bold text-text-secondary tracking-wider mb-2 px-3">
            {title}
        </p>
    );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
    return (
        <div className="bg-surface rounded-2xl p-4 shadow-sm text-center">
            <div className="text-primary mb-2 flex justify-center">{icon}</div>
            <p className="text-xl font-bold">{value}</p>
            <p className="text-xs text-text-secondary">{label}</p>
        </div>
    );
}

function SettingRow({ icon: Icon, label, subtitle, rightElement, onClick, isDestructive }: {
    icon: typeof Moon;
    label: string;
    subtitle?: string;
    rightElement: React.ReactNode;
    onClick?: () => void;
    isDestructive?: boolean;
}) {
    const color = isDestructive ? 'text-critical' : 'text-primary';

    return (
        <button
            onClick={onClick}
            className={`w-full p-4 flex items-center gap-3 text-left transition-colors border-b border-border last:border-b-0 ${onClick ? 'hover:bg-surface-variant/50 cursor-pointer' : 'cursor-default'
                }`}
            type="button"
        >
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${isDestructive ? 'bg-critical/10' : 'bg-primary/10'
                }`}>
                <Icon size={18} className={color} />
            </div>
            <div className="flex-1">
                <p className={`font-medium ${isDestructive ? 'text-critical' : ''}`}>{label}</p>
                {subtitle && <p className="text-xs text-text-secondary">{subtitle}</p>}
            </div>
            {rightElement}
        </button>
    );
}

function ToggleSwitch({ checked, onChange }: { checked: boolean; onChange: () => void }) {
    return (
        <button
            onClick={(e) => { e.stopPropagation(); onChange(); }}
            className={`w-12 h-7 rounded-full transition-colors relative ${checked ? 'bg-primary' : 'bg-border'
                }`}
            type="button"
        >
            <div
                className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'
                    }`}
            />
        </button>
    );
}

function formatTimeAgo(date: Date): string {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} min ago`;

    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;

    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
}
