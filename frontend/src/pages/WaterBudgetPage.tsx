import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { graphqlClient, queries } from '../lib/graphql';
import { useAppStore, STATE_DISTRICT_MAP } from '../store/appStore';
import { Link } from 'react-router-dom';
import {
    ArrowLeft, Droplet, AlertTriangle, CheckCircle2,
    ChevronDown, Loader2, TrendingDown,
    Gauge, Calendar, Info
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

interface WaterPrediction {
    date: string;
    predictedLevel: number;
    confidenceLow: number;
    confidenceHigh: number;
}

interface SustainabilityAlert {
    type: string;
    message: string;
    actionRequired: string | null;
}

interface WaterBudget {
    stationCode: string;
    monthlyBudgetM3: number;
    currentUsageM3: number;
    usagePercentage: number;
    sustainabilityScore: number;
    predictions: WaterPrediction[];
    alerts: SustainabilityAlert[];
    calculatedAt: string;
}

// Gauge component
function SustainabilityGauge({ score, usagePercent }: { score: number; usagePercent: number }) {
    const getColor = () => {
        if (score >= 70) return '#22c55e'; // Green
        if (score >= 40) return '#eab308'; // Yellow
        return '#ef4444'; // Red
    };

    const rotation = Math.min(180, (usagePercent / 150) * 180);

    return (
        <div className="gauge-container">
            <div className="gauge-ring" style={{ background: `conic-gradient(${getColor()} ${rotation}deg, #e5e7eb ${rotation}deg)` }}>
                <div className="gauge-inner">
                    <span className="gauge-value">{score}</span>
                    <span className="gauge-label">Sustainability</span>
                </div>
            </div>
            <div className="gauge-usage">
                <span className="usage-label">Usage</span>
                <span className="usage-value" style={{ color: usagePercent > 100 ? '#ef4444' : '#22c55e' }}>
                    {usagePercent}%
                </span>
            </div>
        </div>
    );
}

// Alert card component
function AlertCard({ alert }: { alert: SustainabilityAlert }) {
    const getIcon = () => {
        if (alert.type === 'CRITICAL') return <AlertTriangle size={20} className="text-red-500" />;
        if (alert.type === 'WARNING') return <AlertTriangle size={20} className="text-yellow-500" />;
        return <Info size={20} className="text-blue-500" />;
    };

    const getBgClass = () => {
        if (alert.type === 'CRITICAL') return 'alert-critical';
        if (alert.type === 'WARNING') return 'alert-warning';
        return 'alert-info';
    };

    return (
        <div className={`alert-card ${getBgClass()}`}>
            <div className="alert-header">
                {getIcon()}
                <span className="alert-type">{alert.type}</span>
            </div>
            <p className="alert-message">{alert.message}</p>
            {alert.actionRequired && (
                <p className="alert-action">👉 {alert.actionRequired}</p>
            )}
        </div>
    );
}

export default function WaterBudgetPage() {
    const { selectedState, setSelectedState } = useAppStore();
    const [dailyUsage, setDailyUsage] = useState(2000);
    const [stationCode, setStationCode] = useState('');

    const states = Object.keys(STATE_DISTRICT_MAP);
    const district = STATE_DISTRICT_MAP[selectedState] || '';

    // Fetch stations
    const { data: stationsData } = useQuery({
        queryKey: ['stations', selectedState],
        queryFn: async () => {
            const data = await graphqlClient.request<{ stations: { code: string; name: string }[] }>(
                queries.getStations,
                { state: selectedState, limit: 50 }
            );
            return data.stations;
        },
        enabled: !!selectedState,
    });

    // Auto-select first station
    if (stationsData?.length && !stationCode) {
        setStationCode(stationsData[0].code);
    }

    // Fetch water budget
    const { data: budget, isLoading, error, refetch } = useQuery<WaterBudget>({
        queryKey: ['waterBudget', stationCode, dailyUsage, selectedState, district],
        queryFn: async () => {
            const data = await graphqlClient.request<{ waterBudget: WaterBudget }>(
                queries.getWaterBudget,
                { stationCode, dailyUsageLiters: dailyUsage, state: selectedState, district }
            );
            return data.waterBudget;
        },
        enabled: !!stationCode && !!selectedState,
    });

    return (
        <div className="page water-budget">
            <header className="page-header">
                <div className="flex items-center gap-3">
                    <Link to="/" className="btn-icon">
                        <ArrowLeft size={20} />
                    </Link>
                    <div>
                        <h1 className="text-lg font-bold text-primary flex items-center gap-2">
                            <Gauge size={20} />
                            Water Budget Tool
                        </h1>
                        <p className="text-xs text-text-secondary">Track your sustainable water usage</p>
                    </div>
                </div>
            </header>

            <div className="page-content">
                {/* Input Form */}
                <div className="form-section">
                    <div className="form-group">
                        <label>State</label>
                        <div className="select-wrapper">
                            <select value={selectedState} onChange={(e) => setSelectedState(e.target.value)}>
                                {states.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                            <ChevronDown size={18} className="select-icon" />
                        </div>
                    </div>

                    <div className="form-group">
                        <label>Monitoring Station</label>
                        <div className="select-wrapper">
                            <select value={stationCode} onChange={(e) => setStationCode(e.target.value)}>
                                {stationsData?.map(s => (
                                    <option key={s.code} value={s.code}>{s.name} ({s.code})</option>
                                ))}
                            </select>
                            <ChevronDown size={18} className="select-icon" />
                        </div>
                    </div>

                    <div className="form-group">
                        <label>Daily Water Usage (Liters)</label>
                        <input
                            type="number"
                            min="100"
                            step="100"
                            value={dailyUsage}
                            onChange={(e) => setDailyUsage(parseInt(e.target.value) || 0)}
                        />
                        <span className="input-hint">Estimate your daily pumping volume</span>
                    </div>

                    <button className="btn-primary" onClick={() => refetch()} disabled={isLoading}>
                        {isLoading ? <><Loader2 size={18} className="animate-spin" /> Calculating...</> : <>Calculate Budget</>}
                    </button>
                </div>

                {/* Loading / Error */}
                {isLoading && (
                    <div className="loading-state">
                        <Loader2 size={32} className="animate-spin text-primary" />
                        <p>Fetching real ML predictions...</p>
                    </div>
                )}

                {error && (
                    <div className="error-state">
                        <AlertTriangle size={32} className="text-red-500" />
                        <p>Failed to calculate budget. Make sure ML service is running.</p>
                    </div>
                )}

                {/* Results */}
                {budget && !isLoading && (
                    <div className="results-section">
                        {/* Gauge */}
                        <div className="card gauge-card">
                            <SustainabilityGauge score={budget.sustainabilityScore} usagePercent={budget.usagePercentage} />
                            <div className="budget-stats">
                                <div className="stat">
                                    <Droplet size={16} />
                                    <span>Monthly Budget: <strong>{budget.monthlyBudgetM3.toFixed(1)}m³</strong></span>
                                </div>
                                <div className="stat">
                                    <TrendingDown size={16} />
                                    <span>Your Usage: <strong>{budget.currentUsageM3.toFixed(1)}m³</strong></span>
                                </div>
                            </div>
                        </div>

                        {/* Prediction Chart */}
                        <div className="card chart-card">
                            <h3 className="card-title">
                                <Calendar size={18} />
                                30-Day Water Level Forecast
                            </h3>
                            <ResponsiveContainer width="100%" height={200}>
                                <AreaChart data={budget.predictions}>
                                    <defs>
                                        <linearGradient id="levelGradient" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#0077B6" stopOpacity={0.3} />
                                            <stop offset="95%" stopColor="#0077B6" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <XAxis dataKey="date" tickFormatter={(d) => new Date(d).getDate().toString()} tick={{ fontSize: 10 }} />
                                    <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10 }} />
                                    <Tooltip
                                        formatter={(value: number | undefined) => [value ? `${value.toFixed(2)}m` : '0m', 'Level']}
                                        labelFormatter={(label) => new Date(label).toLocaleDateString()}
                                    />
                                    <Area type="monotone" dataKey="predictedLevel" stroke="#0077B6" fill="url(#levelGradient)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>

                        {/* Alerts */}
                        {budget.alerts.length > 0 && (
                            <div className="alerts-section">
                                <h3 className="section-title">
                                    <AlertTriangle size={18} />
                                    Sustainability Alerts
                                </h3>
                                {budget.alerts.map((alert, i) => (
                                    <AlertCard key={i} alert={alert} />
                                ))}
                            </div>
                        )}

                        {/* All Good */}
                        {budget.alerts.length === 0 && (
                            <div className="success-card">
                                <CheckCircle2 size={32} className="text-green-500" />
                                <h3>Great job!</h3>
                                <p>Your water usage is within sustainable limits.</p>
                            </div>
                        )}
                    </div>
                )}
            </div>

            <style>{`
                .water-budget {
                    --primary-blue: #0077B6;
                }

                .form-section {
                    background: var(--surface);
                    padding: 1rem;
                    border-radius: 16px;
                    margin-bottom: 1rem;
                }

                .form-group {
                    margin-bottom: 1rem;
                }
                .form-group label {
                    display: block;
                    font-size: 0.875rem;
                    font-weight: 500;
                    margin-bottom: 0.5rem;
                }
                .form-group input, .form-group select {
                    width: 100%;
                    padding: 0.75rem 1rem;
                    border: 2px solid var(--border);
                    border-radius: 12px;
                    font-size: 1rem;
                    background: var(--surface);
                }
                .select-wrapper {
                    position: relative;
                }
                .select-wrapper select {
                    appearance: none;
                    padding-right: 2.5rem;
                }
                .select-icon {
                    position: absolute;
                    right: 1rem;
                    top: 50%;
                    transform: translateY(-50%);
                    color: var(--text-secondary);
                    pointer-events: none;
                }
                .input-hint {
                    font-size: 0.75rem;
                    color: var(--text-secondary);
                    margin-top: 0.25rem;
                    display: block;
                }

                .btn-primary {
                    width: 100%;
                    padding: 0.875rem;
                    background: var(--primary-blue);
                    color: white;
                    border: none;
                    border-radius: 12px;
                    font-weight: 600;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 0.5rem;
                    cursor: pointer;
                }
                .btn-primary:disabled {
                    opacity: 0.5;
                }

                .loading-state, .error-state {
                    text-align: center;
                    padding: 2rem;
                }
                .loading-state p, .error-state p {
                    margin-top: 0.5rem;
                    color: var(--text-secondary);
                }

                .gauge-container {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    padding: 1rem;
                }
                .gauge-ring {
                    width: 160px;
                    height: 160px;
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                .gauge-inner {
                    width: 120px;
                    height: 120px;
                    background: var(--surface);
                    border-radius: 50%;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    justify-content: center;
                }
                .gauge-value {
                    font-size: 2rem;
                    font-weight: 700;
                }
                .gauge-label {
                    font-size: 0.75rem;
                    color: var(--text-secondary);
                }
                .gauge-usage {
                    margin-top: 1rem;
                    text-align: center;
                }
                .usage-label {
                    font-size: 0.75rem;
                    color: var(--text-secondary);
                    display: block;
                }
                .usage-value {
                    font-size: 1.5rem;
                    font-weight: 700;
                }

                .budget-stats {
                    display: flex;
                    gap: 1.5rem;
                    margin-top: 1rem;
                }
                .budget-stats .stat {
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                    font-size: 0.875rem;
                }

                .chart-card {
                    margin-top: 1rem;
                }
                .card-title {
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                    font-weight: 600;
                    margin-bottom: 1rem;
                }

                .alerts-section {
                    margin-top: 1rem;
                }
                .section-title {
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                    font-weight: 600;
                    margin-bottom: 0.75rem;
                }

                .alert-card {
                    padding: 1rem;
                    border-radius: 12px;
                    margin-bottom: 0.75rem;
                }
                .alert-critical {
                    background: rgba(239, 68, 68, 0.1);
                    border: 1px solid rgba(239, 68, 68, 0.3);
                }
                .alert-warning {
                    background: rgba(234, 179, 8, 0.1);
                    border: 1px solid rgba(234, 179, 8, 0.3);
                }
                .alert-info {
                    background: rgba(59, 130, 246, 0.1);
                    border: 1px solid rgba(59, 130, 246, 0.3);
                }
                .alert-header {
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                    margin-bottom: 0.5rem;
                }
                .alert-type {
                    font-size: 0.75rem;
                    font-weight: 600;
                    text-transform: uppercase;
                }
                .alert-message {
                    font-size: 0.875rem;
                    margin-bottom: 0.5rem;
                }
                .alert-action {
                    font-size: 0.75rem;
                    color: var(--text-secondary);
                    font-style: italic;
                }

                .success-card {
                    text-align: center;
                    padding: 2rem;
                    background: rgba(34, 197, 94, 0.1);
                    border-radius: 16px;
                    margin-top: 1rem;
                }
                .success-card h3 {
                    margin: 0.5rem 0;
                    color: #16a34a;
                }
                .success-card p {
                    color: var(--text-secondary);
                    font-size: 0.875rem;
                }
            `}</style>
        </div>
    );
}
