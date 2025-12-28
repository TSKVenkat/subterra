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
        <div className="min-h-screen flex flex-col bg-[var(--color-background)]">
            {/* Main content */}
            <main className="flex-1 pb-20">
                <Outlet />
            </main>

            {/* Bottom Navigation */}
            <nav className="fixed bottom-0 left-0 right-0 bg-[var(--color-surface)] border-t border-gray-200 dark:border-gray-800 z-50">
                <div className="flex justify-around items-center h-16 max-w-lg mx-auto">
                    {navItems.map(({ to, icon: Icon, label }) => (
                        <NavLink
                            key={to}
                            to={to}
                            className={({ isActive }) =>
                                `flex flex-col items-center justify-center px-3 py-2 rounded-lg transition-colors ${isActive
                                    ? 'text-[var(--color-primary)]'
                                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]'
                                }`
                            }
                        >
                            <Icon size={24} />
                            <span className="text-xs mt-1 font-medium">{label}</span>
                        </NavLink>
                    ))}
                </div>
            </nav>
        </div>
    );
}
