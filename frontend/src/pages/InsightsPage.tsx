import { useState } from 'react';
import { Sparkles, Globe, FileText, Scale, ChevronDown, Download, RefreshCw, Loader2, AlertCircle } from 'lucide-react';
import { useInsight, useStateStats } from '../hooks/useApi';
import { useAppStore } from '../store/appStore';

const states = [
    { code: 'PUNJAB', name: 'Punjab' },
    { code: 'HARYANA', name: 'Haryana' },
    { code: 'RAJASTHAN', name: 'Rajasthan' },
    { code: 'UTTAR PRADESH', name: 'Uttar Pradesh' },
    { code: 'MAHARASHTRA', name: 'Maharashtra' },
    { code: 'KARNATAKA', name: 'Karnataka' },
];

const insightTypes = [
    { id: 'state', label: 'State Analysis', icon: FileText },
    { id: 'seasonal', label: 'Seasonal Report', icon: Globe },
    { id: 'policy', label: 'Policy', icon: Scale },
];

export default function InsightsPage() {
    const { selectedState, setSelectedState, language } = useAppStore();
    const [selectedType, setSelectedType] = useState('state');
    const [fetchInsight, setFetchInsight] = useState(false);

    // Fetch AI insight from backend
    const { data: insight, isLoading, error, refetch } = useInsight(
        fetchInsight ? selectedState : '',
        language
    );

    // Fetch state stats for recommendations
    const { data: stats } = useStateStats(selectedState);

    const handleGenerate = () => {
        setFetchInsight(true);
        if (fetchInsight) {
            refetch();
        }
    };

    const riskColor = {
        CRITICAL: 'var(--color-critical)',
        HIGH: 'var(--color-warning)',
        MODERATE: '#E9C46A',
        LOW: 'var(--color-safe)',
    };

    return (
        <div className="min-h-screen bg-[var(--color-background)]">
            {/* Header */}
            <header className="bg-[var(--color-surface)] p-4 shadow-sm flex justify-between items-center">
                <h1 className="text-xl font-bold text-[var(--color-text)]">AI Insights</h1>
                <button className="p-2 rounded-full hover:bg-gray-100">
                    <Globe size={20} className="text-[var(--color-text-secondary)]" />
                </button>
            </header>

            <div className="p-4 space-y-6">
                {/* State Selector */}
                <div className="relative">
                    <select
                        value={selectedState}
                        onChange={(e) => {
                            setSelectedState(e.target.value);
                            setFetchInsight(false);
                        }}
                        className="w-full p-3 pr-10 bg-[var(--color-surface-variant)] rounded-xl appearance-none text-[var(--color-text)] font-medium outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
                    >
                        {states.map((state) => (
                            <option key={state.code} value={state.code}>{state.name}</option>
                        ))}
                    </select>
                    <ChevronDown size={20} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-text-secondary)] pointer-events-none" />
                </div>

                {/* Insight Type Selector */}
                <div className="grid grid-cols-3 gap-2">
                    {insightTypes.map(({ id, label, icon: Icon }) => (
                        <button
                            key={id}
                            onClick={() => setSelectedType(id)}
                            className={`p-3 rounded-xl text-center transition-all ${selectedType === id
                                    ? 'bg-[var(--color-primary)] bg-opacity-10 border-2 border-[var(--color-primary)]'
                                    : 'bg-[var(--color-surface-variant)] border-2 border-transparent'
                                }`}
                        >
                            <Icon
                                size={24}
                                className={`mx-auto mb-1 ${selectedType === id ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-secondary)]'}`}
                            />
                            <span className={`text-xs font-medium ${selectedType === id ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-secondary)]'}`}>
                                {label}
                            </span>
                        </button>
                    ))}
                </div>

                {/* Generate Button */}
                <button
                    onClick={handleGenerate}
                    disabled={isLoading}
                    className="w-full p-4 bg-[var(--color-primary)] text-white rounded-xl font-medium flex items-center justify-center gap-2 disabled:opacity-50 transition-opacity"
                >
                    {isLoading ? (
                        <>
                            <Loader2 size={20} className="animate-spin" />
                            Generating from Gemini AI...
                        </>
                    ) : (
                        <>
                            <Sparkles size={20} />
                            Generate Insight
                        </>
                    )}
                </button>

                {/* Error */}
                {error && (
                    <div className="bg-red-50 text-red-700 p-4 rounded-xl flex items-start gap-3">
                        <AlertCircle size={20} className="mt-0.5" />
                        <div>
                            <p className="font-medium">Failed to generate insight</p>
                            <p className="text-sm">Make sure the backend is running with a valid Gemini API key.</p>
                        </div>
                    </div>
                )}

                {/* Generated Insight */}
                {insight && !isLoading && (
                    <div className="bg-[var(--color-surface)] rounded-2xl p-4 shadow-sm">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-10 h-10 rounded-lg bg-[var(--color-primary)] bg-opacity-10 flex items-center justify-center">
                                <Sparkles size={20} className="text-[var(--color-primary)]" />
                            </div>
                            <div className="flex-1">
                                <div className="flex items-center gap-2">
                                    <p className="font-semibold text-[var(--color-text)]">AI Generated Insight</p>
                                    <span
                                        className="px-2 py-0.5 rounded text-xs font-medium text-white"
                                        style={{ backgroundColor: riskColor[insight.riskLevel as keyof typeof riskColor] || 'gray' }}
                                    >
                                        {insight.riskLevel}
                                    </span>
                                </div>
                                <p className="text-xs text-[var(--color-text-secondary)]">
                                    {states.find(s => s.code === insight.stateCode)?.name} • {new Date(insight.generatedAt).toLocaleDateString()}
                                </p>
                            </div>
                        </div>

                        {/* Summary */}
                        <div className="bg-gray-50 rounded-lg p-3 mb-4">
                            <p className="text-sm font-medium text-[var(--color-text)]">{insight.summary}</p>
                        </div>

                        {/* Full content */}
                        <div className="prose prose-sm max-w-none text-[var(--color-text)] text-sm whitespace-pre-wrap">
                            {insight.content}
                        </div>

                        {/* Recommendations */}
                        {insight.recommendations?.length > 0 && (
                            <div className="mt-4 pt-4 border-t">
                                <h3 className="font-medium text-[var(--color-text)] mb-2 flex items-center gap-2">
                                    💡 Recommendations
                                </h3>
                                <ul className="space-y-2">
                                    {insight.recommendations.map((rec, i) => (
                                        <li key={i} className="flex items-start gap-2 text-sm text-[var(--color-text-secondary)]">
                                            <span className="w-5 h-5 rounded-full bg-[var(--color-primary)] bg-opacity-10 text-[var(--color-primary)] text-xs flex items-center justify-center flex-shrink-0">
                                                {i + 1}
                                            </span>
                                            {rec}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        <div className="flex gap-2 mt-4">
                            <button className="flex-1 p-2 border border-gray-200 rounded-lg text-sm font-medium flex items-center justify-center gap-1 hover:bg-gray-50">
                                <Download size={16} /> Export PDF
                            </button>
                            <button
                                onClick={handleGenerate}
                                className="flex-1 p-2 border border-gray-200 rounded-lg text-sm font-medium flex items-center justify-center gap-1 hover:bg-gray-50"
                            >
                                <RefreshCw size={16} /> Regenerate
                            </button>
                        </div>
                    </div>
                )}

                {/* Stats Summary (shown before generating) */}
                {!insight && stats && (
                    <div className="bg-[var(--color-surface)] rounded-2xl p-4 shadow-sm">
                        <div className="flex items-center gap-2 mb-4">
                            <span className={`px-2 py-1 text-xs font-medium rounded ${stats.criticalStations > 20 ? 'bg-red-100 text-red-700' :
                                    stats.criticalStations > 10 ? 'bg-orange-100 text-orange-700' :
                                        'bg-green-100 text-green-700'
                                }`}>
                                {stats.criticalStations > 20 ? 'HIGH RISK' : stats.criticalStations > 10 ? 'MODERATE' : 'LOW RISK'}
                            </span>
                            <h2 className="font-semibold text-[var(--color-text)]">
                                {states.find(s => s.code === selectedState)?.name} Overview
                            </h2>
                        </div>

                        <div className="grid grid-cols-3 gap-3 mb-4">
                            <div className="text-center">
                                <p className="text-2xl font-bold text-[var(--color-primary)]">{stats.totalStations}</p>
                                <p className="text-xs text-[var(--color-text-secondary)]">Total Stations</p>
                            </div>
                            <div className="text-center">
                                <p className="text-2xl font-bold text-[var(--color-critical)]">{stats.criticalStations}</p>
                                <p className="text-xs text-[var(--color-text-secondary)]">Critical</p>
                            </div>
                            <div className="text-center">
                                <p className="text-2xl font-bold text-[var(--color-warning)]">{stats.averageLevel?.toFixed(1) || 'N/A'}m</p>
                                <p className="text-xs text-[var(--color-text-secondary)]">Avg Level</p>
                            </div>
                        </div>

                        <p className="text-sm text-[var(--color-text-secondary)]">
                            Click "Generate Insight" to get AI-powered analysis and recommendations from Gemini.
                        </p>
                    </div>
                )}

                {/* Data source */}
                <p className="text-xs text-center text-[var(--color-text-secondary)]">
                    Insights powered by Google Gemini AI • Data from India-WRIS
                </p>
            </div>
        </div>
    );
}
