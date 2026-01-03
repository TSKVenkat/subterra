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
        <div className="page" style={{ background: '#F5F5F5' }}>
            <div className="flex h-full" style={{ minHeight: 'calc(100vh - 64px)' }}>
                {/* Side Navigation */}
                <nav className="w-20 bg-white border-r flex flex-col items-center py-6 gap-2">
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
                                : 'text-secondary hover:bg-gray-100'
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
                    <header className="bg-white px-6 py-4 border-b flex items-center justify-between">
                        <h1 className="text-xl font-semibold">
                            {sections.find(s => s.id === activeSection)?.label}
                        </h1>

                        <div className="relative">
                            <select
                                value={selectedState}
                                onChange={(e) => setSelectedState(e.target.value)}
                                className="select pr-10"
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
                                    <span className="text-sm font-semibold">{d.avgLevel?.toFixed(1)}m</span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-secondary text-sm">No district data</p>
                    )}
                </div>
            </div>

            {/* Map */}
            <div className="lg:col-span-2 card p-4" style={{ height: '500px' }}>
                <h3 className="font-semibold mb-4">Risk Heatmap</h3>
                <div style={{ height: 'calc(100% - 40px)' }}>
                    <MapContainer
                        center={[20.5937, 78.9629]}
                        zoom={5}
                        style={{ height: '100%', width: '100%', borderRadius: '8px' }}
                    >
                        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                        {heatmapData?.map((point: any, i: number) => (
                            <CircleMarker
                                key={i}
                                center={[point.lat, point.lng]}
                                radius={Math.max(8, point.intensity * 15)}
                                pathOptions={{
                                    fillColor: getIntensityColor(point.intensity),
                                    fillOpacity: 0.7,
                                    color: getIntensityColor(point.intensity),
                                    weight: 1,
                                }}
                            >
                                <Popup>
                                    <div>
                                        <strong>{point.district}</strong>
                                        <p>Level: {point.level?.toFixed(1)}m</p>
                                        <p>Station: {point.stationCode}</p>
                                    </div>
                                </Popup>
                            </CircleMarker>
                        ))}
                    </MapContainer>
                </div>
            </div>
        </div>
    );
}

function SimulatorSection({ stateCode }: { stateCode: string }) {
    const runScenario = useRunScenario();
    const [interventions, setInterventions] = useState<string[]>([]);
    const [horizonMonths, setHorizonMonths] = useState(12);
    const [result, setResult] = useState<any>(null);

    const interventionOptions = [
        'Rainwater Harvesting',
        'Check Dams',
        'Recharge Wells',
        'Reduce Agricultural Extraction',
        'Pipeline Infrastructure',
    ];

    const handleRun = async () => {
        const res = await runScenario.mutateAsync({
            regionCode: stateCode,
            interventions,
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
            timelineMonths: horizonMonths,
            recommendations: res.impact?.message ? [res.impact.message] : []
        });
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="card p-6">
                <h3 className="font-semibold mb-4">Configure Scenario</h3>

                <div className="mb-4">
                    <label className="block text-sm font-medium mb-2">Interventions</label>
                    <div className="flex flex-wrap gap-2">
                        {interventionOptions.map((opt) => (
                            <button
                                key={opt}
                                onClick={() => setInterventions(prev =>
                                    prev.includes(opt) ? prev.filter(i => i !== opt) : [...prev, opt]
                                )}
                                className={`chip ${interventions.includes(opt) ? 'active' : ''}`}
                            >
                                {opt}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="mb-6">
                    <label className="block text-sm font-medium mb-2">Timeline (months)</label>
                    <input
                        type="range"
                        min={6}
                        max={36}
                        value={horizonMonths}
                        onChange={(e) => setHorizonMonths(Number(e.target.value))}
                        className="w-full"
                    />
                    <p className="text-sm text-secondary mt-1">{horizonMonths} months</p>
                </div>

                <button
                    onClick={handleRun}
                    disabled={runScenario.isPending || interventions.length === 0}
                    className="btn btn-primary w-full"
                >
                    {runScenario.isPending ? <Loader2 className="animate-spin" /> : 'Run Simulation'}
                </button>
            </div>

            <div className="card p-6">
                <h3 className="font-semibold mb-4">Results</h3>

                {result ? (
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="p-4 bg-gray-50 rounded-lg text-center">
                                <p className="text-xs text-secondary">Baseline Level</p>
                                <p className="text-2xl font-bold">{result.baselineLevel?.toFixed(1)}m</p>
                            </div>
                            <div className="p-4 bg-safe/10 rounded-lg text-center">
                                <p className="text-xs text-secondary">Projected Level</p>
                                <p className="text-2xl font-bold text-safe">{result.projectedLevel?.toFixed(1)}m</p>
                            </div>
                        </div>

                        <div className="p-4 bg-primary/10 rounded-lg">
                            <p className="text-sm font-medium">Impact</p>
                            <p className="text-3xl font-bold text-primary">{result.impactPercentage?.toFixed(1)}%</p>
                            <p className="text-xs text-secondary">improvement over {result.timelineMonths} months</p>
                        </div>

                        {result.recommendations?.length > 0 && (
                            <div>
                                <p className="text-sm font-medium mb-2">Recommendations</p>
                                <ul className="text-sm space-y-1">
                                    {result.recommendations.map((r: string, i: number) => (
                                        <li key={i} className="flex items-start gap-2">
                                            <span className="text-primary">•</span>
                                            {r}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="text-center py-12 text-secondary">
                        <FlaskConical size={48} className="mx-auto mb-4 opacity-40" />
                        <p>Select interventions and run simulation</p>
                    </div>
                )}
            </div>
        </div>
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
                        <div className={`max-w-[80%] p-3 rounded-xl ${msg.role === 'user' ? 'bg-primary text-white' : 'bg-gray-100'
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
