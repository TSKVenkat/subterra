import { useState } from 'react';
import { Globe, Sparkles, Calendar, FileText, Lightbulb, ChevronDown, CheckCircle } from 'lucide-react';
import { useInsight, useSeasonalReport, usePolicyRecommendations, useStations } from '../hooks/useApi';
import { useAppStore, STATE_DISTRICT_MAP, LANGUAGE_NAMES } from '../store/appStore';
import MarkdownRenderer from '../components/MarkdownRenderer';

type InsightType = 'state' | 'seasonal' | 'policy';

const insightTypes: { id: InsightType; label: string; icon: typeof Sparkles }[] = [
    { id: 'state', label: 'State Analysis', icon: Sparkles },
    { id: 'seasonal', label: 'Seasonal Report', icon: Calendar },
    { id: 'policy', label: 'Policy', icon: FileText },
];

export default function InsightsPage() {
    const { selectedState, setSelectedState, selectedLanguage, setSelectedLanguage } = useAppStore();
    const [insightType, setInsightType] = useState<InsightType>('state');
    const [showLanguages, setShowLanguages] = useState(false);

    const states = Object.keys(STATE_DISTRICT_MAP);

    // Fetch insights (hooks must be called unconditionally)
    const stateInsight = useInsight(selectedState || 'ALL', selectedLanguage);
    const seasonalReport = useSeasonalReport(selectedState || 'ALL', selectedLanguage);
    const policyRecommendations = usePolicyRecommendations(selectedState || 'ALL', selectedLanguage);

    // Select data based on type
    let insight;
    let isLoading;
    let refetch;
    let isFetching;

    switch (insightType) {
        case 'seasonal':
            insight = seasonalReport.data;
            isLoading = seasonalReport.isLoading;
            refetch = seasonalReport.refetch;
            isFetching = seasonalReport.isFetching;
            break;
        case 'policy':
            insight = policyRecommendations.data;
            isLoading = policyRecommendations.isLoading;
            refetch = policyRecommendations.refetch;
            isFetching = policyRecommendations.isFetching;
            break;
        case 'state':
        default:
            insight = stateInsight.data;
            isLoading = stateInsight.isLoading;
            refetch = stateInsight.refetch;
            isFetching = stateInsight.isFetching;
            break;
    }

    // Fetch stations for data-driven fallback
    const { data: stations } = useStations(selectedState);

    return (
        <div className="page">
            {/* Header */}
            <header className="page-header">
                <h1 className="text-lg font-bold">AI Insights</h1>
                <button onClick={() => setShowLanguages(true)} className="btn-icon">
                    <Globe size={20} />
                </button>
            </header>

            <div className="page-content">
                {/* State Selector */}
                <div className="mb-4">
                    <div className="relative">
                        <select
                            value={selectedState || 'ALL'}
                            onChange={(e) => setSelectedState(e.target.value === 'ALL' ? '' : e.target.value)}
                            className="select"
                        >
                            <option value="ALL">All States</option>
                            {states.map((state) => (
                                <option key={state} value={state}>{state}</option>
                            ))}
                        </select>
                        <ChevronDown
                            size={20}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary pointer-events-none"
                        />
                    </div>
                </div>

                {/* Insight Type Selector */}
                <div className="grid grid-cols-3 gap-2 mb-6">
                    {insightTypes.map(({ id, label, icon: Icon }) => (
                        <button
                            key={id}
                            onClick={() => setInsightType(id)}
                            className={`flex flex-col items-center gap-2 p-3 rounded-xl border-2 transition-all ${insightType === id
                                ? 'border-primary bg-primary/10 text-primary'
                                : 'border-transparent bg-surface-variant text-secondary'
                                }`}
                        >
                            <Icon size={20} />
                            <span className="text-xs font-medium text-center">{label}</span>
                        </button>
                    ))}
                </div>

                {/* Generate Button */}
                <button
                    onClick={() => refetch()}
                    disabled={isFetching}
                    className="btn btn-primary w-full mb-6"
                >
                    {isFetching ? (
                        <>
                            <div className="spinner" style={{ borderTopColor: 'white' }} />
                            Generating...
                        </>
                    ) : (
                        <>
                            <Sparkles size={18} />
                            Generate Insight
                        </>
                    )}
                </button>

                {/* Insight Card */}
                {isLoading ? (
                    <div className="card p-6">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="skeleton w-10 h-10 rounded-lg" />
                            <div className="flex-1">
                                <div className="skeleton w-32 h-4 mb-2 rounded" />
                                <div className="skeleton w-20 h-3 rounded" />
                            </div>
                        </div>
                        <div className="skeleton w-full h-4 mb-2 rounded" />
                        <div className="skeleton w-3/4 h-4 mb-2 rounded" />
                        <div className="skeleton w-1/2 h-4 rounded" />
                    </div>
                ) : insight ? (
                    <InsightCard insight={insight} />
                ) : stations && stations.length > 0 ? (
                    <DataDrivenInsight stations={stations} />
                ) : (
                    <div className="card p-6 text-center text-secondary">
                        <Sparkles size={40} className="mx-auto mb-3 opacity-40" />
                        <p>Select a state and click generate to get AI insights</p>
                    </div>
                )}

                {/* Recommendations */}
                {stations && stations.length > 0 && (
                    <div className="card p-4 mt-4">
                        <div className="flex items-center gap-2 mb-3">
                            <Lightbulb size={20} className="text-warning" />
                            <h3 className="font-semibold">Recommendations</h3>
                        </div>

                        <div className="space-y-3">
                            {[
                                `Monitor ${stations.length} DWLR stations for water level changes`,
                                'Focus on stations with deep aquifers',
                                'Consider seasonal patterns when analyzing water trends',
                                'Implement rainwater harvesting in deficit areas',
                            ].map((rec, i) => (
                                <div key={i} className="flex items-start gap-3">
                                    <div
                                        className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-semibold"
                                        style={{ background: 'var(--color-primary-light)', color: 'var(--color-primary)' }}
                                    >
                                        {i + 1}
                                    </div>
                                    <p className="text-sm flex-1">{rec}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Language Modal */}
            {showLanguages && (
                <LanguageModal
                    selectedLanguage={selectedLanguage}
                    onSelect={(lang) => {
                        setSelectedLanguage(lang);
                        setShowLanguages(false);
                    }}
                    onClose={() => setShowLanguages(false)}
                />
            )}
        </div>
    );
}

function InsightCard({ insight }: { insight: any }) {
    const riskColors: Record<string, string> = {
        CRITICAL: 'rgb(230 57 70)',
        HIGH: 'rgb(244 162 97)',
        MODERATE: '#FB923C',
        LOW: 'rgb(82 183 136)',
    };

    const riskColor = riskColors[insight.riskLevel] || 'rgb(0 119 182)';

    return (
        <div className="card p-5">
            <div className="flex items-center gap-3 mb-4">
                <div className="p-3 rounded-xl bg-primary/10">
                    <Sparkles size={24} className="text-primary" />
                </div>
                <div className="flex-1">
                    <h3 className="font-semibold text-lg">AI Generated Insight</h3>
                    <p className="text-sm text-text-secondary">{insight.stateCode}</p>
                </div>
                <span
                    className="px-3 py-1.5 rounded-lg text-xs font-bold"
                    style={{
                        backgroundColor: `${riskColor}20`,
                        color: riskColor
                    }}
                >
                    {insight.riskLevel}
                </span>
            </div>

            {/* Summary with markdown */}
            <div className="mb-4 p-3 bg-surface-variant/50 rounded-xl">
                <MarkdownRenderer content={insight.summary || ''} className="text-base" />
            </div>

            {/* Full content with markdown */}
            <MarkdownRenderer content={insight.content || ''} className="text-sm mb-4" />

            {insight.recommendations?.length > 0 && (
                <div className="mt-4 pt-4 border-t border-border">
                    <h4 className="font-semibold text-sm mb-3 flex items-center gap-2">
                        <Lightbulb size={16} className="text-warning" />
                        Recommendations
                    </h4>
                    <div className="space-y-2">
                        {insight.recommendations.map((rec: string, i: number) => (
                            <div key={i} className="flex items-start gap-2 p-2 bg-surface-variant/30 rounded-lg">
                                <CheckCircle size={16} className="text-safe mt-0.5 flex-shrink-0" />
                                <MarkdownRenderer content={rec} className="text-sm flex-1" />
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

function DataDrivenInsight({ stations }: { stations: any[] }) {
    const statesSet = new Set(stations.map(s => s.state));
    const districtsSet = new Set(stations.map(s => s.district));

    return (
        <div className="card p-4">
            <div className="flex items-center gap-2 mb-3">
                <span className="badge badge-info">DATA</span>
                <h3 className="font-semibold">Data-Driven Analysis</h3>
            </div>

            <p className="text-sm mb-4">
                Based on {stations.length} DWLR stations across {statesSet.size} states and {districtsSet.size} districts.
            </p>

            <h4 className="font-semibold text-sm mb-2">Station Coverage:</h4>
            <div className="flex flex-wrap gap-2">
                {Array.from(statesSet).slice(0, 5).map(s => (
                    <span key={s as string} className="badge badge-info">{s as string}</span>
                ))}
                {statesSet.size > 5 && (
                    <span className="text-xs text-secondary">...and {statesSet.size - 5} more</span>
                )}
            </div>
        </div>
    );
}

function LanguageModal({ selectedLanguage, onSelect, onClose }: {
    selectedLanguage: string;
    onSelect: (lang: string) => void;
    onClose: () => void;
}) {
    return (
        <div className="fixed inset-0 bg-black/50 z-[2000] flex items-end" onClick={onClose}>
            <div className="w-full bg-surface rounded-t-2xl p-6" onClick={e => e.stopPropagation()}>
                <h2 className="text-lg font-bold mb-4">Select Language</h2>

                <div className="flex flex-wrap gap-2 mb-6">
                    {Object.entries(LANGUAGE_NAMES).map(([code, name]) => (
                        <button
                            key={code}
                            onClick={() => onSelect(code)}
                            className={`chip ${selectedLanguage === code ? 'active' : ''}`}
                        >
                            {name}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}
