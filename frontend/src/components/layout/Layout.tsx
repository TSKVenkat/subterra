import { Outlet, NavLink } from 'react-router-dom';
import { Home, Map, Sparkles, Bell, User } from 'lucide-react';

const navItems = [
    { to: '/', icon: Home, label: 'Home' },
    { to: '/map', icon: Map, label: 'Map' },
    { to: '/insights', icon: Sparkles, label: 'Insights' },
    { to: '/alerts', icon: Bell, label: 'Alerts' },
    { to: '/profile', icon: User, label: 'Profile' },
];

export default function Layout() {
    return (
        <div className="min-h-screen flex bg-[var(--color-background)]">
            {/* Sidebar Navigation */}
            <nav className="hidden md:flex flex-col w-64 bg-surface border-r border-border h-screen sticky top-0 z-50">
                <div className="p-6">
                    <div className="flex items-center gap-3 mb-8">
                        <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                            <span className="text-white font-bold">S</span>
                        </div>
                        <span className="font-bold text-xl tracking-tight text-text">Subterra</span>
                    </div>

                    <div className="space-y-1">
                        {navItems.map(({ to, icon: Icon, label }) => (
                            <NavLink
                                key={to}
                                to={to}
                                className={({ isActive }) =>
                                    `flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${isActive
                                        ? 'bg-primary/10 text-primary font-medium'
                                        : 'text-text-secondary hover:bg-surface-variant'
                                    }`
                                }
                            >
                                <Icon size={20} />
                                <span className="text-sm">{label}</span>
                            </NavLink>
                        ))}
                    </div>
                </div>

                <div className="mt-auto p-6 border-t border-border">
                    <div className="flex items-center gap-3 p-3 rounded-xl bg-surface-variant">
                        <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-primary text-xs font-bold">
                            JD
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate text-text">John Doe</p>
                            <p className="text-xs text-text-secondary truncate">Expert User</p>
                        </div>
                    </div>
                </div>
            </nav>

            {/* Mobile Bottom Navigation (Visible only on small screens) */}
            <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-border z-50 pb-safe">
                <div className="flex justify-around items-center h-16">
                    {navItems.map(({ to, icon: Icon, label }) => (
                        <NavLink
                            key={to}
                            to={to}
                            className={({ isActive }) =>
                                `flex flex-col items-center justify-center w-full h-full ${isActive
                                    ? 'text-primary'
                                    : 'text-text-secondary'
                                }`
                            }
                        >
                            <Icon size={24} />
                            <span className="text-[10px] mt-1 font-medium">{label}</span>
                        </NavLink>
                    ))}
                </div>
            </nav>

            {/* Main content */}
            <main className="flex-1 min-w-0 pb-20 md:pb-0">
                <Outlet />
            </main>
        </div>
    );
}
