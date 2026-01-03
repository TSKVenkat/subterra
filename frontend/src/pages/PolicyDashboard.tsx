import { useState } from 'react';
import { Bot, Send, X, TrendingUp, TrendingDown, Minus, Loader2, AlertTriangle, Map as MapIcon, FileText, Bell, FlaskConical, ChevronDown } from 'lucide-react';
import MarkdownRenderer from '../components/MarkdownRenderer';
import { useRegionStats, useHeatmapData, useDistrictComparison, useBulkAlerts, useReports, useRunScenario, useCreateBulkAlert, useGeneratePolicyBrief, usePolicyAgentChat } from '../hooks/useApi';
import { useAppStore, STATE_DISTRICT_MAP } from '../store/appStore';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

type Section = 'heatmap' | 'simulator' | 'alerts' | 'reports' | 'briefs';

const sections: { id: Section; label: string; icon: typeof MapIcon }[] = [
    { id: 'heatmap', label: 'Heatmap', icon: MapIcon },
    { id: 'simulator', label: 'Simulator', icon: FlaskConical },
    { id: 'alerts', label: 'Alerts', icon: Bell },
    { id: 'reports', label: 'User Reports', icon: FileText },
    { id: 'briefs', label: 'Policy Briefs', icon: FileText },
];

export default function PolicyDashboard() {
    const { selectedState, setSelectedState, userId } = useAppStore();
    const [activeSection, setActiveSection] = useState<Section>('heatmap');
    const [isChatOpen, setIsChatOpen] = useState(false);

    const states = Object.keys(STATE_DISTRICT_MAP);

    return (
        <div className="page">
            <div className="flex h-full" style={{ minHeight: 'calc(100vh - 64px)' }}>
                {/* Side Navigation */}
                <nav className="w-20 bg-surface border-r border-border flex flex-col items-center py-6 gap-2">
                    <div className="mb-6">
                        <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center">
                            <span className="text-white font-bold text-sm">S</span>
                        </div>
                        <p className="text-[8px] text-center mt-1 font-semibold text-primary">POLICY</p>
                    </div>

                    {sections.map(({ id, label, icon: Icon }) => (
                        <button
                            key={id}
                            onClick={() => setActiveSection(id)}
                            className={`w-16 py-3 rounded-lg flex flex-col items-center gap-1 transition-all ${activeSection === id
                                ? 'bg-primary/10 text-primary'
                                : 'text-text-secondary hover:bg-surface-variant'
                                }`}
                        >
                            <Icon size={20} />
                            <span className="text-[10px] font-medium">{label}</span>
                        </button>
                    ))}
                </nav>

                {/* Main Content */}
                <div className="flex-1 flex flex-col">
                    {/* Top Bar */}
                    <header className="bg-surface px-6 py-4 border-b border-border flex items-center justify-between">
                        <h1 className="text-xl font-semibold">
                            {sections.find(s => s.id === activeSection)?.label}
                        </h1>

                        <div className="relative">
                            <select
                                value={selectedState}
                                onChange={(e) => setSelectedState(e.target.value)}
                                className="select pr-10 appearance-none"
                                style={{ minWidth: '200px' }}
                            >
                                {states.map((state) => (
                                    <option key={state} value={state}>{state}</option>
                                ))}
                            </select>
                            <ChevronDown size={20} className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                    </header>

                    {/* Content Area */}
                    <div className="flex-1 p-6 overflow-auto">
                        {activeSection === 'heatmap' && <HeatmapSection stateCode={selectedState} />}
                        {activeSection === 'simulator' && <SimulatorSection stateCode={selectedState} />}
                        {activeSection === 'alerts' && <BulkAlertsSection stateCode={selectedState} userId={userId || 'anonymous'} />}
                        {activeSection === 'reports' && <UserReportsSection stateCode={selectedState} />}
                        {activeSection === 'briefs' && <PolicyBriefsSection stateCode={selectedState} />}
                    </div>
                </div>

                {/* AI Chat Widget */}
                {isChatOpen && (
                    <AIChatWidget
                        stateCode={selectedState}
                        onClose={() => setIsChatOpen(false)}
                    />
                )}
            </div>

            {/* FAB */}
            <button
                onClick={() => setIsChatOpen(!isChatOpen)}
                className="fixed bottom-20 right-4 z-[1000] btn btn-primary shadow-lg"
                style={{ borderRadius: '24px' }}
            >
                {isChatOpen ? <X size={18} /> : <Bot size={18} />}
                {isChatOpen ? 'Close' : 'Ask AI'}
            </button>
        </div>
    );
}

function HeatmapSection({ stateCode }: { stateCode: string }) {
    const { data: heatmapData, isLoading } = useHeatmapData(stateCode);
    const { data: regionStats } = useRegionStats('STATE', stateCode);
    const { data: districtComparison } = useDistrictComparison(stateCode);
    const [viewMode, setViewMode] = useState<'map' | 'grid'>('map');
    const [selectedStation, setSelectedStation] = useState<any>(null);

    if (isLoading) {
        return <LoadingState />;
    }

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Stats Panel */}
            <div className="space-y-4">
                <div className="card p-4">
                    <h3 className="font-semibold mb-4">Region Statistics</h3>
                    {regionStats ? (
                        <div className="space-y-3">
                            <StatRow label="Total Stations" value={regionStats.total} />
                            <StatRow label="Critical" value={regionStats.critical} color="var(--color-critical)" />
                            <StatRow label="Over-Exploited" value={regionStats.overExploited} color="var(--color-warning)" />
                            <StatRow label="Semi-Critical" value={regionStats.semiCritical} color="#FB923C" />
                            <StatRow label="Safe" value={regionStats.safe} color="var(--color-safe)" />
                            <StatRow label="Avg Level" value={`${regionStats.avgLevel?.toFixed(1) || 0}m`} />
                            <div className="flex items-center justify-between pt-2 border-t">
                                <span className="text-sm">Risk Score</span>
                                <span className="font-semibold">{regionStats.riskScore}/100</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-sm">Trend</span>
                                <TrendBadge trend={regionStats.trend} />
                            </div>
                        </div>
                    ) : (
                        <p className="text-secondary text-sm">No stats available</p>
                    )}
                </div>

                <div className="card p-4">
                    <h3 className="font-semibold mb-4">District Ranking</h3>
                    {districtComparison && districtComparison.length > 0 ? (
                        <div className="space-y-2 max-h-64 overflow-y-auto">
                            {districtComparison.map((d: any, i: number) => (
                                <div key={d.name || i} className="flex items-center justify-between py-2 border-b last:border-0">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-bold text-secondary w-5">#{i + 1}</span>
                                        <span className="text-sm font-medium truncate">{d.name}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <div className="w-16 h-2 bg-gray-200 rounded-full overflow-hidden">
                                            <div
                                                className="h-full rounded-full"
                                                style={{
                                                    width: `${Math.min(100, Math.abs(d.avgLevel || 0) * 5)}%`,
                                                    backgroundColor: getIntensityColor(d.riskScore / 100 || 0.5)
                                                }}
                                            />
                                        </div>
                                        <span className="text-sm font-semibold w-12 text-right">{d.avgLevel?.toFixed(1)}m</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-secondary text-sm">No district data</p>
                    )}
                </div>
            </div>

            {/* Map/Grid View */}
            <div className="lg:col-span-2 card p-4" style={{ height: '550px' }}>
                {/* View Toggle */}
                <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold">Risk Heatmap</h3>
                    <div className="flex items-center gap-1 bg-surface-variant rounded-lg p-1">
                        <button
                            onClick={() => setViewMode('map')}
                            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${viewMode === 'map' ? 'bg-surface shadow text-primary' : 'text-text-secondary'}`}
                        >
                            <MapIcon size={16} className="inline mr-1" /> Map
                        </button>
                        <button
                            onClick={() => setViewMode('grid')}
                            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${viewMode === 'grid' ? 'bg-surface shadow text-primary' : 'text-text-secondary'}`}
                        >
                            <svg className="inline w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20"><path d="M5 3a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2H5zM5 11a2 2 0 00-2 2v2a2 2 0 002 2h2a2 2 0 002-2v-2a2 2 0 00-2-2H5zM11 5a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V5zM11 13a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"></path></svg> Grid
                        </button>
                    </div>
                </div>

                {/* Station count badge */}
                <div className="absolute top-16 right-8 z-10 bg-surface px-3 py-1.5 rounded-lg shadow-md text-sm">
                    <span className="text-primary font-semibold">{heatmapData?.length || 0}</span> stations
                </div>

                {viewMode === 'map' ? (
                    <div style={{ height: 'calc(100% - 60px)' }} className="relative">
                        <MapContainer
                            center={[20.5937, 78.9629]}
                            zoom={5}
                            style={{ height: '100%', width: '100%', borderRadius: '8px' }}
                        >
                            <TileLayer url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png" />
                            {heatmapData?.map((point: any, i: number) => (
                                <CircleMarker
                                    key={i}
                                    center={[point.lat, point.lng]}
                                    radius={10}
                                    pathOptions={{
                                        fillColor: getIntensityColor(point.intensity),
                                        fillOpacity: 0.8,
                                        color: 'white',
                                        weight: 2,
                                    }}
                                    eventHandlers={{
                                        click: () => setSelectedStation(point)
                                    }}
                                >
                                    <Popup>
                                        <div className="text-center">
                                            <strong>{point.stationCode}</strong>
                                            <p className="text-xs">{point.district}</p>
                                            <p className="font-semibold" style={{ color: getIntensityColor(point.intensity) }}>{point.level?.toFixed(1)}m</p>
                                        </div>
                                    </Popup>
                                </CircleMarker>
                            ))}
                        </MapContainer>

                        {/* Legend */}
                        <div className="absolute bottom-4 left-4 z-[400] bg-surface p-3 rounded-lg shadow-lg">
                            <p className="text-xs font-semibold mb-2">Water Level Status</p>
                            <div className="space-y-1">
                                <LegendItem color="#22C55E" label="Safe (<5m)" />
                                <LegendItem color="#EAB308" label="Moderate (5-10m)" />
                                <LegendItem color="#F97316" label="Warning (10-15m)" />
                                <LegendItem color="#EF4444" label="Critical (>15m)" />
                            </div>
                        </div>
                    </div>
                ) : (
                    <div style={{ height: 'calc(100% - 60px)' }} className="overflow-auto">
                        <div className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-10 gap-2 p-2">
                            {heatmapData?.map((point: any, i: number) => (
                                <div
                                    key={i}
                                    onClick={() => setSelectedStation(point)}
                                    className="aspect-square rounded-lg flex items-center justify-center cursor-pointer hover:opacity-80 transition-opacity shadow-sm"
                                    style={{ backgroundColor: getIntensityColor(point.intensity) }}
                                    title={`${point.district} - ${point.stationCode}: ${point.level?.toFixed(1)}m`}
                                >
                                    <span className="text-white text-xs font-bold">{point.level?.toFixed(0)}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Selected Station Card */}
                {selectedStation && (
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-[500] bg-surface p-4 rounded-xl shadow-xl flex items-center gap-4 min-w-[300px]">
                        <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ backgroundColor: `${getIntensityColor(selectedStation.intensity)}20` }}>
                            <svg className="w-7 h-7" fill={getIntensityColor(selectedStation.intensity)} viewBox="0 0 20 20"><path d="M10 2a6 6 0 00-6 6c0 1.09.27 2.13.75 3.03l5.25 8.47 5.25-8.47c.48-.9.75-1.94.75-3.03a6 6 0 00-6-6z" /></svg>
                        </div>
                        <div className="flex-1">
                            <p className="font-semibold">{selectedStation.stationCode}</p>
                            <p className="text-sm text-text-secondary">{selectedStation.district}</p>
                        </div>
                        <div className="text-right">
                            <p className="text-xl font-bold" style={{ color: getIntensityColor(selectedStation.intensity) }}>
                                {selectedStation.level?.toFixed(1)}m
                            </p>
                            <p className="text-xs text-text-secondary">Water Level</p>
                        </div>
                        <button onClick={() => setSelectedStation(null)} className="ml-2 text-text-secondary hover:text-text">
                            <X size={18} />
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

function LegendItem({ color, label }: { color: string; label: string }) {
    return (
        <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
            <span className="text-[10px]">{label}</span>
        </div>
    );
}

function SimulatorSection({ stateCode }: { stateCode: string }) {
    const runScenario = useRunScenario();
    const [extractionReduction, setExtractionReduction] = useState(0);
    const [rechargeIncrease, setRechargeIncrease] = useState(0);
    const [cropWaterReduction, setCropWaterReduction] = useState(0);
    const [horizonMonths, setHorizonMonths] = useState(12);
    const [result, setResult] = useState<any>(null);

    const handleRun = async () => {
        const res = await runScenario.mutateAsync({
            regionCode: stateCode,
            interventions: {
                extractionReduction,
                rechargeIncrease,
                cropWaterReduction
            },
            horizonMonths,
        });

        // Transform result to match UI expectations
        const baselineLevel = res.baseline && res.baseline.length > 0
            ? res.baseline[res.baseline.length - 1].predictedLevel
            : 0;

        const projectedLevel = res.scenario && res.scenario.length > 0
            ? res.scenario[res.scenario.length - 1].predictedLevel
            : 0;

        setResult({
            ...res,
            baselineLevel,
            projectedLevel,
            impactPercentage: res.impact?.percentImprovement || 0,
            sustainabilityScore: res.impact?.sustainabilityScore || 0,
            levelChange: res.impact?.levelChange || 0,
            message: res.impact?.message || '',
            timelineMonths: horizonMonths,
        });
    };

    // Prepare chart data
    const chartData = result ? (result.baseline || []).map((b: any, i: number) => ({
        day: i + 1,
        baseline: b.predictedLevel,
        scenario: result.scenario?.[i]?.predictedLevel || b.predictedLevel
    })) : [];

    return (
        <div className="flex gap-6">
            {/* Controls Panel */}
            <div className="w-80 card p-6 shrink-0">
                <h3 className="font-semibold mb-1">Intervention Parameters</h3>
                <p className="text-xs text-secondary mb-6">Adjust parameters to simulate policy interventions</p>

                <SliderControl
                    label="Extraction Reduction"
                    value={extractionReduction}
                    onChange={setExtractionReduction}
                    description="Reduce groundwater extraction"
                />

                <SliderControl
                    label="Recharge Increase"
                    value={rechargeIncrease}
                    onChange={setRechargeIncrease}
                    description="Rainwater harvesting structures"
                />

                <SliderControl
                    label="Crop Water Reduction"
                    value={cropWaterReduction}
                    onChange={setCropWaterReduction}
                    description="Shift to less water-intensive crops"
                />

                <div className="mb-6">
                    <p className="text-sm font-medium mb-2">Forecast Horizon</p>
                    <div className="flex gap-2">
                        {[6, 12, 24].map(months => (
                            <button
                                key={months}
                                onClick={() => setHorizonMonths(months)}
                                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${horizonMonths === months ? 'bg-primary text-white' : 'bg-gray-100 text-secondary hover:bg-gray-200'}`}
                            >
                                {months === 6 ? '6m' : months === 12 ? '1yr' : '2yr'}
                            </button>
                        ))}
                    </div>
                </div>

                <button
                    onClick={handleRun}
                    disabled={runScenario.isPending}
                    className="btn btn-primary w-full"
                >
                    {runScenario.isPending ? <Loader2 className="animate-spin" /> : '▶ Run Simulation'}
                </button>
            </div>

            {/* Results Panel */}
            <div className="flex-1 card p-6">
                {result ? (
                    <div className="h-full flex flex-col">
                        {/* Header */}
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-semibold">Simulation Results</h3>
                            <span className="text-xs text-secondary">Generated: {new Date(result.generatedAt).toLocaleString()}</span>
                        </div>

                        {/* Impact Cards */}
                        <div className="grid grid-cols-3 gap-4 mb-4">
                            <ImpactCard
                                title="Level Change"
                                value={`${result.levelChange > 0 ? '+' : ''}${result.levelChange?.toFixed(2)}m`}
                                icon={<TrendingUp size={18} />}
                                color={result.levelChange > 0 ? '#22C55E' : '#EF4444'}
                            />
                            <ImpactCard
                                title="Improvement"
                                value={`${result.impactPercentage?.toFixed(1)}%`}
                                icon={<TrendingUp size={18} />}
                                color="#3B82F6"
                            />
                            <ImpactCard
                                title="Sustainability"
                                value={`${result.sustainabilityScore}/100`}
                                icon={<svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path d="M13 7H7v6h6V7z" /><path fillRule="evenodd" d="M7 2a1 1 0 012 0v1h2V2a1 1 0 112 0v1h2a2 2 0 012 2v2h1a1 1 0 110 2h-1v2h1a1 1 0 110 2h-1v2a2 2 0 01-2 2h-2v1a1 1 0 11-2 0v-1H9v1a1 1 0 11-2 0v-1H5a2 2 0 01-2-2v-2H2a1 1 0 110-2h1V9H2a1 1 0 010-2h1V5a2 2 0 012-2h2V2zM5 5h10v10H5V5z" clipRule="evenodd" /></svg>}
                                color="#14B8A6"
                            />
                        </div>

                        {/* Message Banner */}
                        {result.message && (
                            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4 flex items-start gap-3">
                                <svg className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" /></svg>
                                <p className="text-sm text-blue-800">{result.message}</p>
                            </div>
                        )}

                        {/* Comparison Chart */}
                        <div className="flex-1 border rounded-lg p-4">
                            <div className="flex items-center justify-between mb-4">
                                <p className="text-sm font-medium">Baseline vs Scenario Comparison</p>
                                <div className="flex items-center gap-4 text-xs">
                                    <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-blue-500" /> Baseline</span>
                                    <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-green-500" /> With Intervention</span>
                                </div>
                            </div>
                            {chartData.length > 0 ? (
                                <div style={{ height: '200px' }}>
                                    <ComparisonChart data={chartData} />
                                </div>
                            ) : (
                                <p className="text-center text-secondary py-8">No chart data available</p>
                            )}
                        </div>

                        {/* Stats Row */}
                        <div className="grid grid-cols-4 gap-3 mt-4">
                            <StatCard label="Baseline Avg" value={`${(chartData.reduce((a: number, b: any) => a + (b.baseline || 0), 0) / Math.max(1, chartData.length)).toFixed(2)}m`} color="#3B82F6" />
                            <StatCard label="Scenario Avg" value={`${(chartData.reduce((a: number, b: any) => a + (b.scenario || 0), 0) / Math.max(1, chartData.length)).toFixed(2)}m`} color="#22C55E" />
                            <StatCard label="Peak Improvement" value={`${Math.max(...chartData.map((d: any) => (d.scenario || 0) - (d.baseline || 0))).toFixed(2)}m`} color="#14B8A6" />
                            <StatCard label="Data Points" value={`${chartData.length}`} color="#F97316" />
                        </div>
                    </div>
                ) : (
                    <div className="h-full flex flex-col items-center justify-center text-secondary">
                        <FlaskConical size={64} className="opacity-30 mb-4" />
                        <p>Configure scenario parameters and run simulation</p>
                    </div>
                )}
            </div>
        </div>
    );
}

function SliderControl({ label, value, onChange, description }: { label: string; value: number; onChange: (v: number) => void; description: string }) {
    return (
        <div className="mb-5">
            <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-medium">{label}</span>
                <span className="text-sm font-bold text-primary">{value}%</span>
            </div>
            <p className="text-[10px] text-secondary mb-2">{description}</p>
            <input
                type="range"
                min={0}
                max={50}
                step={5}
                value={value}
                onChange={(e) => onChange(Number(e.target.value))}
                className="w-full h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-primary"
            />
        </div>
    );
}

function ImpactCard({ title, value, icon, color }: { title: string; value: string; icon: React.ReactNode; color: string }) {
    return (
        <div className="p-4 rounded-lg" style={{ backgroundColor: `${color}15`, border: `1px solid ${color}30` }}>
            <div style={{ color }}>{icon}</div>
            <p className="text-xs text-secondary mt-2">{title}</p>
            <p className="text-xl font-bold" style={{ color }}>{value}</p>
        </div>
    );
}

function StatCard({ label, value, color }: { label: string; value: string; color: string }) {
    return (
        <div className="p-3 rounded-lg text-center" style={{ backgroundColor: `${color}08`, border: `1px solid ${color}20` }}>
            <p className="text-[10px] text-secondary">{label}</p>
            <p className="text-sm font-bold" style={{ color }}>{value}</p>
        </div>
    );
}

function ComparisonChart({ data }: { data: any[] }) {
    // Simple SVG line chart
    if (data.length === 0) return null;

    const values = [...data.map(d => d.baseline), ...data.map(d => d.scenario)].filter(v => v != null);
    const minY = Math.min(...values) - 2;
    const maxY = Math.max(...values) + 2;
    const range = maxY - minY || 1;

    const width = 100;
    const height = 100;

    const baselinePath = data.map((d, i) => {
        const x = (i / (data.length - 1)) * width;
        const y = height - ((d.baseline - minY) / range) * height;
        return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
    }).join(' ');

    const scenarioPath = data.map((d, i) => {
        const x = (i / (data.length - 1)) * width;
        const y = height - ((d.scenario - minY) / range) * height;
        return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
    }).join(' ');

    return (
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full" preserveAspectRatio="none">
            {/* Grid lines */}
            {[0, 25, 50, 75, 100].map(y => (
                <line key={y} x1="0" y1={y} x2="100" y2={y} stroke="#E5E7EB" strokeWidth="0.5" />
            ))}
            {/* Baseline area */}
            <path d={`${baselinePath} L 100 100 L 0 100 Z`} fill="#3B82F620" />
            {/* Scenario area */}
            <path d={`${scenarioPath} L 100 100 L 0 100 Z`} fill="#22C55E20" />
            {/* Baseline line */}
            <path d={baselinePath} fill="none" stroke="#3B82F6" strokeWidth="1.5" />
            {/* Scenario line */}
            <path d={scenarioPath} fill="none" stroke="#22C55E" strokeWidth="1.5" />
        </svg>
    );
}

function BulkAlertsSection({ stateCode, userId }: { stateCode: string; userId: string }) {
    const { data: alerts, isLoading, refetch } = useBulkAlerts(stateCode);
    const createAlert = useCreateBulkAlert();
    const [showCreate, setShowCreate] = useState(false);
    const [title, setTitle] = useState('');
    const [message, setMessage] = useState('');
    const [level, setLevel] = useState('WARNING');

    const handleCreate = async () => {
        await createAlert.mutateAsync({
            userId,
            input: { regionCode: stateCode, level, title, message },
        });
        setShowCreate(false);
        setTitle('');
        setMessage('');
        refetch();
    };

    if (isLoading) return <LoadingState />;

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <h3 className="font-semibold">Bulk Alerts for {stateCode}</h3>
                <button onClick={() => setShowCreate(true)} className="btn btn-primary">
                    Create Bulk Alert
                </button>
            </div>

            {showCreate && (
                <div className="card p-6 mb-6">
                    <h4 className="font-semibold mb-4">New Bulk Alert</h4>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium mb-1">Level</label>
                            <select value={level} onChange={(e) => setLevel(e.target.value)} className="select">
                                <option value="INFO">Info</option>
                                <option value="WARNING">Warning</option>
                                <option value="CRITICAL">Critical</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1">Title</label>
                            <input value={title} onChange={(e) => setTitle(e.target.value)} className="input" placeholder="Alert title" />
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1">Message</label>
                            <textarea value={message} onChange={(e) => setMessage(e.target.value)} className="input" rows={3} placeholder="Alert message" />
                        </div>
                        <div className="flex gap-2">
                            <button onClick={handleCreate} disabled={createAlert.isPending} className="btn btn-primary">
                                {createAlert.isPending ? <Loader2 className="animate-spin" /> : 'Create'}
                            </button>
                            <button onClick={() => setShowCreate(false)} className="btn btn-secondary">Cancel</button>
                        </div>
                    </div>
                </div>
            )}

            <div className="space-y-3">
                {alerts && alerts.length > 0 ? alerts.map((alert: any) => (
                    <div key={alert.id} className="card p-4 flex items-center gap-4">
                        <div className={`p-2 rounded-lg ${alert.level === 'CRITICAL' ? 'bg-critical/10' : alert.level === 'WARNING' ? 'bg-warning/10' : 'bg-primary/10'}`}>
                            <AlertTriangle size={20} className={alert.level === 'CRITICAL' ? 'text-critical' : alert.level === 'WARNING' ? 'text-warning' : 'text-primary'} />
                        </div>
                        <div className="flex-1">
                            <p className="font-medium">{alert.title}</p>
                            <p className="text-sm text-secondary">{alert.message}</p>
                        </div>
                        <div className="text-right text-sm text-secondary">
                            <p>{alert.affectedStations} stations</p>
                            <p>{alert.acknowledgedCount} acknowledged</p>
                        </div>
                    </div>
                )) : (
                    <div className="text-center py-12 text-secondary">
                        <Bell size={48} className="mx-auto mb-4 opacity-40" />
                        <p>No bulk alerts</p>
                    </div>
                )}
            </div>
        </div>
    );
}

function UserReportsSection({ stateCode }: { stateCode: string }) {
    const { data: reports, isLoading } = useReports(stateCode);

    if (isLoading) return <LoadingState />;

    return (
        <div className="space-y-4">
            {reports && reports.length > 0 ? reports.map((report: any) => (
                <div key={report.id} className="card p-4">
                    <div className="flex items-start gap-4">
                        {report.photoUrl && (
                            <img src={report.photoUrl} alt="Report" className="w-20 h-20 rounded-lg object-cover" />
                        )}
                        <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                                <span className="badge badge-info">{report.reportType}</span>
                                <span className={`badge ${report.status === 'VERIFIED' ? 'badge-safe' : report.status === 'PENDING' ? 'badge-warning' : 'badge-info'}`}>
                                    {report.status}
                                </span>
                            </div>
                            <p className="text-sm">{report.description || 'No description'}</p>
                            <p className="text-xs text-secondary mt-1">
                                {report.district}, {report.state} • {new Date(report.createdAt).toLocaleDateString()}
                            </p>
                        </div>
                    </div>
                </div>
            )) : (
                <div className="text-center py-12 text-secondary">
                    <FileText size={48} className="mx-auto mb-4 opacity-40" />
                    <p>No user reports for this state</p>
                </div>
            )}
        </div>
    );
}

function PolicyBriefsSection({ stateCode }: { stateCode: string }) {
    const generateBrief = useGeneratePolicyBrief();
    const [pdfData, setPdfData] = useState<string | null>(null);

    const handleGenerate = async () => {
        const base64Pdf = await generateBrief.mutateAsync(stateCode);
        setPdfData(base64Pdf);
    };

    return (
        <div className="card p-6">
            <h3 className="font-semibold mb-4">Generate Policy Brief</h3>
            <p className="text-secondary mb-6">
                Generate an AI-powered policy brief for {stateCode} with current statistics, risk assessment, and recommendations.
            </p>

            <button
                onClick={handleGenerate}
                disabled={generateBrief.isPending}
                className="btn btn-primary"
            >
                {generateBrief.isPending ? <Loader2 className="animate-spin" /> : 'Generate PDF Report'}
            </button>

            {pdfData && (
                <div className="mt-6">
                    <a
                        href={`data:application/pdf;base64,${pdfData}`}
                        download={`policy-brief-${stateCode}.pdf`}
                        className="btn btn-secondary"
                    >
                        Download PDF
                    </a>
                </div>
            )}
        </div>
    );
}

function AIChatWidget({ stateCode, onClose }: { stateCode: string; onClose: () => void }) {
    const policyChat = usePolicyAgentChat();
    const [messages, setMessages] = useState<{ role: 'user' | 'ai'; content: string }[]>([]);
    const [input, setInput] = useState('');

    const handleSend = async () => {
        if (!input.trim()) return;

        setMessages(prev => [...prev, { role: 'user', content: input }]);
        const userMessage = input;
        setInput('');

        const result = await policyChat.mutateAsync({
            message: userMessage,
            context: JSON.stringify({ regionCode: stateCode }),
        });

        setMessages(prev => [...prev, { role: 'ai', content: result.response }]);
    };

    return (
        <div className="fixed right-4 bottom-32 w-96 h-[500px] bg-white rounded-2xl shadow-2xl flex flex-col z-[2000]">
            <div className="p-4 border-b flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Bot size={20} className="text-primary" />
                    <span className="font-semibold">Policy AI Assistant</span>
                </div>
                <button onClick={onClose} className="btn-icon"><X size={20} /></button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.length === 0 && (
                    <p className="text-center text-secondary text-sm py-8">
                        Ask me about water policy, regional statistics, or recommendations for {stateCode}.
                    </p>
                )}
                {messages.map((msg, i) => (
                    <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[80%] p-3 rounded-xl ${msg.role === 'user' ? 'bg-primary text-white' : 'bg-surface-variant text-text'
                            }`}>
                            {msg.role === 'ai' ? (
                                <MarkdownRenderer content={msg.content} className="text-sm" />
                            ) : (
                                <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                            )}
                        </div>
                    </div>
                ))}
                {policyChat.isPending && (
                    <div className="flex justify-start">
                        <div className="bg-gray-100 p-3 rounded-xl">
                            <Loader2 className="animate-spin" size={16} />
                        </div>
                    </div>
                )}
            </div>

            <div className="p-4 border-t flex gap-2">
                <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                    placeholder="Ask a question..."
                    className="input flex-1"
                />
                <button onClick={handleSend} disabled={policyChat.isPending} className="btn btn-primary">
                    <Send size={18} />
                </button>
            </div>
        </div>
    );
}

// Helper components
function LoadingState() {
    return (
        <div className="flex items-center justify-center py-12">
            <Loader2 className="animate-spin text-primary" size={32} />
        </div>
    );
}

function StatRow({ label, value, color }: { label: string; value: any; color?: string }) {
    return (
        <div className="flex items-center justify-between">
            <span className="text-sm text-secondary">{label}</span>
            <span className="font-semibold" style={color ? { color } : {}}>{value}</span>
        </div>
    );
}

function TrendBadge({ trend }: { trend?: string }) {
    if (trend === 'RISING') return <span className="badge badge-safe flex items-center gap-1"><TrendingUp size={12} />Rising</span>;
    if (trend === 'FALLING') return <span className="badge badge-critical flex items-center gap-1"><TrendingDown size={12} />Falling</span>;
    return <span className="badge badge-info flex items-center gap-1"><Minus size={12} />Stable</span>;
}

function getIntensityColor(intensity?: number): string {
    if (intensity == null) return '#52B788';
    if (intensity >= 0.8) return '#E63946';  // Critical (red)
    if (intensity >= 0.6) return '#F4A261';  // Severe (orange)
    if (intensity >= 0.4) return '#E9C46A';  // Moderate (yellow)
    if (intensity >= 0.2) return '#90BE6D';  // Low (light green)
    return '#52B788';                         // Safe (green)
}
