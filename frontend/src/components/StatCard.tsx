interface StatCardProps {
    title: string;
    value: string | number;
    icon: React.ReactNode;
    color?: string;
    trend?: 'up' | 'down' | 'neutral';
}

export default function StatCard({ title, value, icon, color = 'primary', trend }: StatCardProps) {
    const colorClasses: Record<string, string> = {
        primary: 'bg-primary/10 text-primary',
        safe: 'bg-safe/10 text-safe',
        warning: 'bg-warning/10 text-warning',
        critical: 'bg-critical/10 text-critical',
    };

    return (
        <div className="bg-surface rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${colorClasses[color] || colorClasses.primary}`}>
                {icon}
            </div>
            <p className="text-2xl font-bold text-text">{value}</p>
            <p className="text-xs text-text-secondary mt-1">{title}</p>
            {trend && (
                <div className={`text-xs mt-2 ${trend === 'up' ? 'text-safe' : trend === 'down' ? 'text-critical' : 'text-text-secondary'}`}>
                    {trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→'} vs last week
                </div>
            )}
        </div>
    );
}
