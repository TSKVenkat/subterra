import { useState } from 'react';
import { LogOut, Globe, CloudOff, Bell, MessageSquare, Download, RefreshCw, Trash2, HelpCircle, Shield, Info, ChevronRight, User } from 'lucide-react';

const languages = [
    { code: 'en', name: 'English' },
    { code: 'hi', name: 'हिन्दी' },
    { code: 'pa', name: 'ਪੰਜਾਬੀ' },
    { code: 'ta', name: 'தமிழ்' },
    { code: 'te', name: 'తెలుగు' },
    { code: 'kn', name: 'ಕನ್ನಡ' },
    { code: 'ml', name: 'മലയാളം' },
    { code: 'bn', name: 'বাংলা' },
    { code: 'gu', name: 'ગુજરાતી' },
    { code: 'mr', name: 'मराठी' },
];

export default function ProfilePage() {
    const [offlineMode, setOfflineMode] = useState(true);
    const [pushNotifications, setPushNotifications] = useState(true);
    const [smsNotifications, setSmsNotifications] = useState(false);
    const [showLanguageModal, setShowLanguageModal] = useState(false);
    const [selectedLanguage, setSelectedLanguage] = useState('en');

    return (
        <div className="min-h-screen bg-[var(--color-background)]">
            {/* Header */}
            <header className="bg-[var(--color-surface)] p-4 shadow-sm flex justify-between items-center">
                <h1 className="text-xl font-bold text-[var(--color-text)]">Profile</h1>
                <button className="p-2 rounded-full hover:bg-gray-100">
                    <LogOut size={20} className="text-[var(--color-text-secondary)]" />
                </button>
            </header>

            <div className="p-4 space-y-6">
                {/* User Card */}
                <div className="bg-[var(--color-surface)] rounded-2xl p-4 shadow-sm flex items-center gap-4">
                    <div className="w-16 h-16 rounded-full bg-[var(--color-primary)] bg-opacity-10 flex items-center justify-center">
                        <User size={32} className="text-[var(--color-primary)]" />
                    </div>
                    <div className="flex-1">
                        <p className="font-semibold text-[var(--color-text)]">Guest User</p>
                        <p className="text-sm text-[var(--color-text-secondary)]">Sign in for full features</p>
                    </div>
                    <button className="px-4 py-2 border border-[var(--color-primary)] text-[var(--color-primary)] rounded-lg text-sm font-medium hover:bg-[var(--color-primary)] hover:bg-opacity-5">
                        Sign In
                    </button>
                </div>

                {/* Preferences */}
                <SettingsSection title="Preferences">
                    <SettingsItem
                        icon={<Globe size={20} />}
                        title="Language"
                        subtitle={languages.find(l => l.code === selectedLanguage)?.name || 'English'}
                        onClick={() => setShowLanguageModal(true)}
                    />
                    <SettingsToggle
                        icon={<CloudOff size={20} />}
                        title="Offline Mode"
                        subtitle="Cache data for 30 days"
                        value={offlineMode}
                        onChange={setOfflineMode}
                    />
                </SettingsSection>

                {/* Notifications */}
                <SettingsSection title="Notifications">
                    <SettingsToggle
                        icon={<Bell size={20} />}
                        title="Push Notifications"
                        subtitle="Receive app notifications"
                        value={pushNotifications}
                        onChange={setPushNotifications}
                    />
                    <SettingsToggle
                        icon={<MessageSquare size={20} />}
                        title="SMS Alerts"
                        subtitle="Critical alerts via SMS"
                        value={smsNotifications}
                        onChange={setSmsNotifications}
                    />
                </SettingsSection>

                {/* Data */}
                <SettingsSection title="Data">
                    <SettingsItem
                        icon={<Download size={20} />}
                        title="Downloaded Data"
                        subtitle="127 MB cached"
                    />
                    <SettingsItem
                        icon={<RefreshCw size={20} />}
                        title="Sync Now"
                        subtitle="Last synced: 2 hours ago"
                    />
                    <SettingsItem
                        icon={<Trash2 size={20} className="text-[var(--color-critical)]" />}
                        title="Clear Cache"
                        subtitle="Remove all cached data"
                        destructive
                    />
                </SettingsSection>

                {/* About */}
                <SettingsSection title="About">
                    <SettingsItem icon={<HelpCircle size={20} />} title="Help & Support" />
                    <SettingsItem icon={<Shield size={20} />} title="Privacy Policy" />
                    <SettingsItem
                        icon={<Info size={20} />}
                        title="App Version"
                        subtitle="1.0.0"
                    />
                </SettingsSection>
            </div>

            {/* Language Modal */}
            {showLanguageModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-end">
                    <div className="bg-[var(--color-surface)] w-full rounded-t-2xl p-6 max-h-[70vh] overflow-auto">
                        <h2 className="text-lg font-bold text-[var(--color-text)] mb-4">Select Language</h2>
                        <div className="space-y-1">
                            {languages.map(({ code, name }) => (
                                <button
                                    key={code}
                                    onClick={() => {
                                        setSelectedLanguage(code);
                                        setShowLanguageModal(false);
                                    }}
                                    className={`w-full p-3 rounded-xl text-left flex items-center justify-between ${selectedLanguage === code
                                            ? 'bg-[var(--color-primary)] bg-opacity-10'
                                            : 'hover:bg-gray-100'
                                        }`}
                                >
                                    <span className={selectedLanguage === code ? 'text-[var(--color-primary)] font-medium' : 'text-[var(--color-text)]'}>
                                        {name}
                                    </span>
                                    {selectedLanguage === code && (
                                        <div className="w-2 h-2 rounded-full bg-[var(--color-primary)]" />
                                    )}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function SettingsSection({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <div>
            <h2 className="text-xs font-semibold text-[var(--color-text-secondary)] uppercase ml-1 mb-2">{title}</h2>
            <div className="bg-[var(--color-surface)] rounded-2xl shadow-sm overflow-hidden divide-y divide-gray-100">
                {children}
            </div>
        </div>
    );
}

function SettingsItem({ icon, title, subtitle, onClick, destructive }: { icon: React.ReactNode; title: string; subtitle?: string; onClick?: () => void; destructive?: boolean }) {
    return (
        <button
            onClick={onClick}
            className="w-full p-4 flex items-center gap-3 hover:bg-gray-50 transition-colors"
        >
            <div className={destructive ? 'text-[var(--color-critical)]' : 'text-[var(--color-text-secondary)]'}>
                {icon}
            </div>
            <div className="flex-1 text-left">
                <p className={`text-sm ${destructive ? 'text-[var(--color-critical)]' : 'text-[var(--color-text)]'}`}>{title}</p>
                {subtitle && <p className="text-xs text-[var(--color-text-secondary)]">{subtitle}</p>}
            </div>
            <ChevronRight size={18} className="text-[var(--color-text-secondary)]" />
        </button>
    );
}

function SettingsToggle({ icon, title, subtitle, value, onChange }: { icon: React.ReactNode; title: string; subtitle?: string; value: boolean; onChange: (v: boolean) => void }) {
    return (
        <div className="p-4 flex items-center gap-3">
            <div className="text-[var(--color-text-secondary)]">{icon}</div>
            <div className="flex-1">
                <p className="text-sm text-[var(--color-text)]">{title}</p>
                {subtitle && <p className="text-xs text-[var(--color-text-secondary)]">{subtitle}</p>}
            </div>
            <button
                onClick={() => onChange(!value)}
                className={`w-12 h-6 rounded-full transition-colors ${value ? 'bg-[var(--color-primary)]' : 'bg-gray-300'}`}
            >
                <div className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${value ? 'translate-x-6' : 'translate-x-0.5'}`} />
            </button>
        </div>
    );
}
