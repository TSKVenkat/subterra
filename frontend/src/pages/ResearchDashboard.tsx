import { useState } from 'react';
import { Download, Filter, Bot, X, Send, Loader2, AlertTriangle, Key, Copy, Table, BarChart3, ChevronDown, RefreshCw, Check, TrendingDown } from 'lucide-react';
import MarkdownRenderer from '../components/MarkdownRenderer';
import { useDataset, useDataStats, useAnomalies, useCorrelations, useGenerateAPIKey, useRevokeAPIKey, useResearchAgentChat, useStations } from '../hooks/useApi';
import { useAppStore, STATE_DISTRICT_MAP } from '../store/appStore';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

type Section = 'data' | 'analytics' | 'anomalies' | 'api';

const sections: { id: Section; label: string; icon: typeof Table }[] = [
    { id: 'data', label: 'Data', icon: Table },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'anomalies', label: 'Anomalies', icon: AlertTriangle },
    { id: 'api', label: 'API Access', icon: Key },
];

export default function ResearchDashboard() {
    const { selectedState, setSelectedState, userId } = useAppStore();
    const [activeSection, setActiveSection] = useState<Section>('data');
    const [isChatOpen, setIsChatOpen] = useState(false);

    const states = Object.keys(STATE_DISTRICT_MAP);

    return (
        <div className="page" style={{ background: '#F5F5F5' }}>
            <div className="flex h-full" style={{ minHeight: 'calc(100vh - 64px)' }}>
                {/* Side Navigation */}
                <nav className="w-20 bg-white border-r flex flex-col items-center py-6 gap-2">
                    <div className="mb-6">
                        <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: '#00695C' }}>
                            <span className="text-white font-bold text-sm">S</span>
                        </div>
                        <p className="text-[8px] text-center mt-1 font-semibold" style={{ color: '#00695C' }}>RESEARCH</p>
                    </div>

                    {sections.map(({ id, label, icon: Icon }) => (
                        <button
                            key={id}
                            onClick={() => setActiveSection(id)}
                            className={`w-16 py-3 rounded-lg flex flex-col items-center gap-1 transition-all ${activeSection === id
                                ? 'text-white'
                                : 'text-secondary hover:bg-gray-100'
                                }`}
                            style={activeSection === id ? { background: '#00695C' } : {}}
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
                        <h1 className="text-xl font-semibold" style={{ color: '#00695C' }}>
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
                        {activeSection === 'data' && <DataExplorerSection stateCode={selectedState} />}
                        {activeSection === 'analytics' && <AnalyticsSection stateCode={selectedState} />}
                        {activeSection === 'anomalies' && <AnomaliesSection stateCode={selectedState} />}
                        {activeSection === 'api' && <APIManagerSection userId={userId || 'anonymous'} />}
                    </div>
                </div>

                {/* AI Chat Widget */}
                {isChatOpen && (
                    <ResearchChatWidget
                        stateCode={selectedState}
                        onClose={() => setIsChatOpen(false)}
                    />
                )}
            </div>

            {/* FAB */}
            <button
                onClick={() => setIsChatOpen(!isChatOpen)}
                className="fixed bottom-20 right-4 z-[1000] shadow-lg"
                style={{
                    background: '#00695C',
                    color: 'white',
                    borderRadius: '24px',
                    padding: '12px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    border: 'none',
                    cursor: 'pointer'
                }}
            >
                {isChatOpen ? <X size={18} /> : <Bot size={18} />}
                {isChatOpen ? 'Close' : 'Ask AI'}
            </button>
        </div>
    );
}

function DataExplorerSection({ stateCode }: { stateCode: string }) {
    const [limit, setLimit] = useState(100);
    const { data: dataset, isLoading, refetch } = useDataset([stateCode], undefined, undefined, undefined, limit);

    if (isLoading) return <LoadingState />;

    const handleExportCSV = () => {
        if (!dataset || dataset.length === 0) return;

        const headers = ['Station Code', 'Station Name', 'Level (m)', 'Timestamp', 'Source'];
        const rows = dataset.map(r => [r.stationCode, r.stationName || '', r.level, r.timestamp, r.source]);
        const csv = [headers, ...rows].map(r => r.join(',')).join('\n');

        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `subterra-data-${stateCode}-${Date.now()}.csv`;
        a.click();
    };

    return (
        <div>
            <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-4">
                    <span className="text-sm text-secondary">Showing {dataset?.length || 0} records</span>
                    <select
                        value={limit}
                        onChange={(e) => setLimit(Number(e.target.value))}
                        className="select text-sm"
                    >
                        <option value={50}>50 records</option>
                        <option value={100}>100 records</option>
                        <option value={500}>500 records</option>
                        <option value={1000}>1000 records</option>
                    </select>
                </div>
                <div className="flex gap-2">
                    <button onClick={() => refetch()} className="btn btn-secondary">
                        <RefreshCw size={16} />
                        Refresh
                    </button>
                    <button onClick={handleExportCSV} className="btn btn-primary">
                        <Download size={16} />
                        Export CSV
                    </button>
                </div>
            </div>

            <div className="card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-4 py-3 text-left font-medium">Station Code</th>
                                <th className="px-4 py-3 text-left font-medium">Station Name</th>
                                <th className="px-4 py-3 text-left font-medium">Level (m)</th>
                                <th className="px-4 py-3 text-left font-medium">Timestamp</th>
                                <th className="px-4 py-3 text-left font-medium">Source</th>
                            </tr>
                        </thead>
                        <tbody>
                            {dataset?.map((row, i) => (
                                <tr key={i} className="border-t hover:bg-gray-50">
                                    <td className="px-4 py-3 font-mono text-xs">{row.stationCode}</td>
                                    <td className="px-4 py-3">{row.stationName || '-'}</td>
                                    <td className="px-4 py-3 font-medium">{row.level?.toFixed(2)}</td>
                                    <td className="px-4 py-3 text-secondary">{new Date(row.timestamp).toLocaleString()}</td>
                                    <td className="px-4 py-3"><span className="badge badge-info">{row.source}</span></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

function AnalyticsSection({ stateCode }: { stateCode: string }) {
    const { data: stats, isLoading: statsLoading } = useDataStats([stateCode]);
    const { data: correlations } = useCorrelations(stateCode);
    const { data: stations } = useStations(stateCode);

    if (statsLoading) return <LoadingState />;

    return (
        <div className="space-y-6">
            {/* Key Metrics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <MetricCard label="Total Records" value={stats?.totalRecords || 0} icon={Table} />
                <MetricCard label="Unique Stations" value={stats?.uniqueStations || 0} icon={BarChart3} />
                <MetricCard label="Avg Level" value={`${stats?.levelStats?.mean?.toFixed(1) || 0}m`} icon={TrendingDown} />
                <MetricCard label="Districts" value={stats?.districtStats?.length || 0} icon={Filter} />
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Trend Chart */}
                <div className="card p-4">
                    <h3 className="font-semibold mb-4">Water Level Trend</h3>
                    {stats?.trendData?.length > 0 ? (
                        <div className="h-64 flex items-end gap-1">
                            {stats.trendData.slice(-30).map((point: any, i: number) => {
                                const maxLevel = Math.max(...stats.trendData.map((p: any) => Math.abs(p.level || 0)));
                                const height = maxLevel > 0 ? (Math.abs(point.level || 0) / maxLevel) * 100 : 0;
                                return (
                                    <div
                                        key={i}
                                        className="flex-1 rounded-t transition-all hover:opacity-80"
                                        style={{
                                            height: `${Math.max(5, height)}%`,
                                            background: '#00695C',
                                        }}
                                        title={`${point.date}: ${(point.level || 0).toFixed(1)}m`}
                                    />
                                );
                            })}
                        </div>
                    ) : (
                        <p className="text-center text-secondary py-12">No trend data available</p>
                    )}
                </div>

                {/* District Comparison */}
                <div className="card p-4">
                    <h3 className="font-semibold mb-4">District Comparison</h3>
                    {stats?.districtStats?.length > 0 ? (
                        <div className="space-y-2 max-h-64 overflow-y-auto">
                            {stats.districtStats.slice(0, 10).map((d: any, i: number) => {
                                const maxCount = Math.max(...stats.districtStats.map((s: any) => s.stationCount || 1));
                                const width = ((d.stationCount || 1) / maxCount) * 100;
                                return (
                                    <div key={i} className="flex items-center gap-2">
                                        <span className="text-xs w-24 truncate">{d.district}</span>
                                        <div className="flex-1 bg-gray-100 rounded-full h-4">
                                            <div
                                                className="h-full rounded-full"
                                                style={{ width: `${width}%`, background: '#00695C' }}
                                            />
                                        </div>
                                        <span className="text-xs w-12 text-right">{d.stationCount || 0}</span>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <p className="text-center text-secondary py-12">No district data</p>
                    )}
                </div>
            </div>

            {/* Map and Correlations */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Map */}
                <div className="card p-4" style={{ height: '350px' }}>
                    <h3 className="font-semibold mb-4">Station Map</h3>
                    <div style={{ height: 'calc(100% - 40px)' }}>
                        <MapContainer
                            center={[20.5937, 78.9629]}
                            zoom={5}
                            style={{ height: '100%', width: '100%', borderRadius: '8px' }}
                        >
                            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                            {stations?.map((s, i) => s.location?.latitude && (
                                <CircleMarker
                                    key={i}
                                    center={[s.location.latitude, s.location.longitude]}
                                    radius={5}
                                    pathOptions={{ fillColor: '#00695C', fillOpacity: 0.7, color: '#00695C', weight: 1 }}
                                >
                                    <Popup>
                                        <strong>{s.name}</strong>
                                        <p>{s.district}</p>
                                    </Popup>
                                </CircleMarker>
                            ))}
                        </MapContainer>
                    </div>
                </div>

                {/* Correlations */}
                <div className="card p-4">
                    <h3 className="font-semibold mb-4">Correlations</h3>
                    {correlations ? (
                        <div className="space-y-3">
                            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                <p className="font-medium text-sm">Level ↔ Rainfall</p>
                                <p className={`font-bold ${(correlations.level_rainfall || 0) > 0 ? 'text-safe' : 'text-critical'}`}>
                                    {(correlations.level_rainfall || 0).toFixed(3)}
                                </p>
                            </div>
                            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                <p className="font-medium text-sm">Level ↔ Temperature</p>
                                <p className={`font-bold ${(correlations.level_temperature || 0) > 0 ? 'text-safe' : 'text-critical'}`}>
                                    {(correlations.level_temperature || 0).toFixed(3)}
                                </p>
                            </div>
                            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                                <p className="font-medium text-sm">Level ↔ Month</p>
                                <p className={`font-bold ${(correlations.level_month || 0) > 0 ? 'text-safe' : 'text-critical'}`}>
                                    {(correlations.level_month || 0).toFixed(3)}
                                </p>
                            </div>
                        </div>
                    ) : (
                        <p className="text-center text-secondary py-12">No correlation data</p>
                    )}
                </div>
            </div>
        </div>
    );
}

function AnomaliesSection({ stateCode }: { stateCode: string }) {
    const [threshold, setThreshold] = useState(2.5);
    const { data: anomalies, isLoading, refetch } = useAnomalies(stateCode, threshold);

    if (isLoading) return <LoadingState />;

    return (
        <div>
            <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-4">
                    <span className="text-sm">Threshold (σ):</span>
                    <input
                        type="range"
                        min={1}
                        max={5}
                        step={0.5}
                        value={threshold}
                        onChange={(e) => setThreshold(Number(e.target.value))}
                        className="w-32"
                    />
                    <span className="text-sm font-mono">{threshold}</span>
                </div>
                <button onClick={() => refetch()} className="btn btn-secondary">
                    <RefreshCw size={16} />
                    Detect
                </button>
            </div>

            <div className="card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-4 py-3 text-left font-medium">Station</th>
                                <th className="px-4 py-3 text-left font-medium">Timestamp</th>
                                <th className="px-4 py-3 text-left font-medium">Level</th>
                                <th className="px-4 py-3 text-left font-medium">Deviation</th>
                                <th className="px-4 py-3 text-left font-medium">Z-Score</th>
                                <th className="px-4 py-3 text-left font-medium">Severity</th>
                            </tr>
                        </thead>
                        <tbody>
                            {anomalies && anomalies.length > 0 ? anomalies.map((a: any, i: number) => (
                                <tr key={i} className="border-t hover:bg-gray-50">
                                    <td className="px-4 py-3">
                                        <p className="font-medium">{a.stationCode}</p>
                                    </td>
                                    <td className="px-4 py-3 text-secondary">{new Date(a.timestamp).toLocaleString()}</td>
                                    <td className="px-4 py-3 font-mono">{a.level?.toFixed(2)}m</td>
                                    <td className="px-4 py-3">
                                        <span className={a.deviation > 0 ? 'text-critical' : 'text-safe'}>
                                            {a.deviation > 0 ? '+' : ''}{a.deviation?.toFixed(2)}m
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">
                                        <span className={`badge ${Math.abs(a.zScore || 0) > 3 ? 'badge-critical' : 'badge-warning'}`}>
                                            {a.zScore?.toFixed(1)}σ
                                        </span>
                                    </td>
                                    <td className="px-4 py-3"><span className="badge badge-info">{a.severity}</span></td>
                                </tr>
                            )) : (
                                <tr>
                                    <td colSpan={6} className="px-4 py-12 text-center text-secondary">
                                        No anomalies detected at {threshold}σ threshold
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}

function APIManagerSection({ userId }: { userId: string }) {
    const generateKey = useGenerateAPIKey();
    const revokeKey = useRevokeAPIKey();
    const [apiKey, setApiKey] = useState<any>(null);
    const [copied, setCopied] = useState(false);

    const handleGenerate = async () => {
        const result = await generateKey.mutateAsync(userId);
        setApiKey(result);
    };

    const handleCopy = () => {
        if (apiKey?.key) {
            navigator.clipboard.writeText(apiKey.key);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    const handleRevoke = async () => {
        if (apiKey?.key && confirm('Are you sure you want to revoke this API key?')) {
            await revokeKey.mutateAsync({ apiKey: apiKey.key, userId });
            setApiKey(null);
        }
    };

    return (
        <div className="max-w-2xl">
            <div className="card p-6 mb-6">
                <h3 className="font-semibold mb-2">API Access</h3>
                <p className="text-secondary text-sm mb-6">
                    Generate an API key to access Subterra data programmatically. Keys have a daily limit of 1000 requests.
                </p>

                {!apiKey ? (
                    <button
                        onClick={handleGenerate}
                        disabled={generateKey.isPending}
                        className="btn btn-primary"
                    >
                        {generateKey.isPending ? <Loader2 className="animate-spin" /> : <Key size={16} />}
                        Generate API Key
                    </button>
                ) : (
                    <div className="space-y-4">
                        <div className="p-4 bg-gray-50 rounded-lg">
                            <p className="text-xs text-secondary mb-1">Your API Key</p>
                            <div className="flex items-center gap-2">
                                <code className="flex-1 font-mono text-sm break-all">{apiKey.key}</code>
                                <button onClick={handleCopy} className="btn-icon">
                                    {copied ? <Check size={16} className="text-safe" /> : <Copy size={16} />}
                                </button>
                            </div>
                        </div>

                        <div className="flex gap-4 text-sm">
                            <div>
                                <span className="text-secondary">Daily Limit: </span>
                                <span className="font-medium">{apiKey.dailyLimit}</span>
                            </div>
                            <div>
                                <span className="text-secondary">Created: </span>
                                <span className="font-medium">{new Date(apiKey.createdAt).toLocaleDateString()}</span>
                            </div>
                        </div>

                        <button onClick={handleRevoke} className="btn btn-secondary text-critical">
                            Revoke Key
                        </button>
                    </div>
                )}
            </div>

            <div className="card p-6">
                <h3 className="font-semibold mb-4">API Documentation</h3>
                <div className="space-y-4 text-sm">
                    <div>
                        <p className="font-medium mb-1">Base URL</p>
                        <code className="block p-2 bg-gray-50 rounded font-mono text-xs">
                            {window.location.origin}/api/v1
                        </code>
                    </div>

                    <div>
                        <p className="font-medium mb-2">Endpoints</p>
                        <div className="space-y-2">
                            <div className="p-2 bg-gray-50 rounded font-mono text-xs">
                                <span className="text-safe">GET</span> /stations?state=Karnataka
                            </div>
                            <div className="p-2 bg-gray-50 rounded font-mono text-xs">
                                <span className="text-safe">GET</span> /readings/:stationCode
                            </div>
                            <div className="p-2 bg-gray-50 rounded font-mono text-xs">
                                <span className="text-safe">GET</span> /predictions/:stationCode
                            </div>
                            <div className="p-2 bg-gray-50 rounded font-mono text-xs">
                                <span className="text-primary">POST</span> /export
                            </div>
                        </div>
                    </div>

                    <div>
                        <p className="font-medium mb-1">Authentication</p>
                        <code className="block p-2 bg-gray-50 rounded font-mono text-xs">
                            Headers: x-api-key: YOUR_API_KEY
                        </code>
                    </div>
                </div>
            </div>
        </div>
    );
}

function ResearchChatWidget({ stateCode, onClose }: { stateCode: string; onClose: () => void }) {
    const researchChat = useResearchAgentChat();
    const [messages, setMessages] = useState<{ role: 'user' | 'ai'; content: string }[]>([]);
    const [input, setInput] = useState('');

    const handleSend = async () => {
        if (!input.trim()) return;

        setMessages(prev => [...prev, { role: 'user', content: input }]);
        const userMessage = input;
        setInput('');

        const result = await researchChat.mutateAsync({
            message: userMessage,
            context: JSON.stringify({ states: [stateCode] }),
        });

        setMessages(prev => [...prev, { role: 'ai', content: result.response }]);
    };

    return (
        <div className="fixed right-4 bottom-32 w-96 h-[500px] bg-white rounded-2xl shadow-2xl flex flex-col z-[2000]">
            <div className="p-4 border-b flex items-center justify-between" style={{ background: '#00695C', borderRadius: '16px 16px 0 0' }}>
                <div className="flex items-center gap-2 text-white">
                    <Bot size={20} />
                    <span className="font-semibold">Research AI Assistant</span>
                </div>
                <button onClick={onClose} className="text-white/80 hover:text-white"><X size={20} /></button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.length === 0 && (
                    <p className="text-center text-secondary text-sm py-8">
                        Ask me about data analysis, correlations, or research insights for {stateCode}.
                    </p>
                )}
                {messages.map((msg, i) => (
                    <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[80%] p-3 rounded-xl ${msg.role === 'user' ? 'text-white' : 'bg-gray-100'
                            }`} style={msg.role === 'user' ? { background: '#00695C' } : {}}>
                            {msg.role === 'ai' ? (
                                <MarkdownRenderer content={msg.content} className="text-sm" />
                            ) : (
                                <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                            )}
                        </div>
                    </div>
                ))}
                {researchChat.isPending && (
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
                    placeholder="Ask a research question..."
                    className="input flex-1"
                />
                <button onClick={handleSend} disabled={researchChat.isPending} style={{ background: '#00695C' }} className="btn text-white">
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
            <Loader2 className="animate-spin" size={32} style={{ color: '#00695C' }} />
        </div>
    );
}

function MetricCard({ label, value, icon: Icon }: { label: string; value: any; icon: typeof Table }) {
    return (
        <div className="card p-4">
            <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg" style={{ background: '#00695C20' }}>
                    <Icon size={20} style={{ color: '#00695C' }} />
                </div>
                <div>
                    <p className="text-2xl font-bold">{value}</p>
                    <p className="text-xs text-secondary">{label}</p>
                </div>
            </div>
        </div>
    );
}
