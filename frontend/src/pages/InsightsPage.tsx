import { useState } from 'react';
import { Sparkles, Globe, FileText, Scale, ChevronDown, Download, RefreshCw } from 'lucide-react';

const states = ['Punjab', 'Haryana', 'Rajasthan', 'Uttar Pradesh', 'Maharashtra', 'Karnataka'];
const insightTypes = [
    { id: 'state', label: 'State Analysis', icon: FileText },
    { id: 'seasonal', label: 'Seasonal Report', icon: Globe },
    { id: 'policy', label: 'Policy', icon: Scale },
];

const languages = ['English', 'हिन्दी', 'ਪੰਜਾਬੀ', 'தமிழ்', 'తెలుగు', 'ಕನ್ನಡ'];

export default function InsightsPage() {
    const [selectedState, setSelectedState] = useState('Punjab');
    const [selectedType, setSelectedType] = useState('state');
    const [isGenerating, setIsGenerating] = useState(false);
    const [insight, setInsight] = useState<string | null>(null);

    const generateInsight = () => {
        setIsGenerating(true);
        // Simulate API call
        setTimeout(() => {
            setInsight(`**Water Management Report - ${selectedState}**

Current groundwater levels indicate a HIGH risk situation. Analysis of DWLR data shows:

• Average water level: -9.8m below ground
• Critical stations: 23 out of 127 (18%)
• 30-day trend: Declining at 0.08m/week

**Key Factors:**
1. Below-average monsoon rainfall
2. Increased agricultural pumping
3. Delayed recharge due to soil conditions

**Outlook:** Water levels expected to stabilize during monsoon season. Recommend activating rainwater harvesting infrastructure.`);
            setIsGenerating(false);
        }, 2000);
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
                        onChange={(e) => setSelectedState(e.target.value)}
                        className="w-full p-3 pr-10 bg-[var(--color-surface-variant)] rounded-xl appearance-none text-[var(--color-text)] font-medium outline-none focus:ring-2 focus:ring-[var(--color-primary)]"
                    >
                        {states.map((state) => (
                            <option key={state} value={state}>{state}</option>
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
                    onClick={generateInsight}
                    disabled={isGenerating}
                    className="w-full p-4 bg-[var(--color-primary)] text-white rounded-xl font-medium flex items-center justify-center gap-2 disabled:opacity-50 transition-opacity"
                >
                    {isGenerating ? (
                        <>
                            <RefreshCw size={20} className="animate-spin" />
                            Generating...
                        </>
                    ) : (
                        <>
                            <Sparkles size={20} />
                            Generate Insight
                        </>
                    )}
                </button>

                {/* Generated Insight */}
                {insight && (
                    <div className="bg-[var(--color-surface)] rounded-2xl p-4 shadow-sm">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-10 h-10 rounded-lg bg-[var(--color-primary)] bg-opacity-10 flex items-center justify-center">
                                <Sparkles size={20} className="text-[var(--color-primary)]" />
                            </div>
                            <div>
                                <p className="font-semibold text-[var(--color-text)]">AI Generated Insight</p>
                                <p className="text-xs text-[var(--color-text-secondary)]">{selectedState}</p>
                            </div>
                        </div>

                        <div className="prose prose-sm max-w-none text-[var(--color-text)]">
                            {insight.split('\n').map((line, i) => (
                                <p key={i} className="mb-2">{line}</p>
                            ))}
                        </div>

                        <div className="flex gap-2 mt-4">
                            <button className="flex-1 p-2 border border-gray-200 rounded-lg text-sm font-medium flex items-center justify-center gap-1 hover:bg-gray-50">
                                <Download size={16} /> Export PDF
                            </button>
                            <button
                                onClick={generateInsight}
                                className="flex-1 p-2 border border-gray-200 rounded-lg text-sm font-medium flex items-center justify-center gap-1 hover:bg-gray-50"
                            >
                                <RefreshCw size={16} /> Regenerate
                            </button>
                        </div>
                    </div>
                )}

                {/* Recommendations */}
                {!insight && (
                    <div className="bg-[var(--color-surface)] rounded-2xl p-4 shadow-sm">
                        <div className="flex items-center gap-2 mb-4">
                            <span className="px-2 py-1 bg-[var(--color-warning)] bg-opacity-10 text-[var(--color-warning)] text-xs font-medium rounded">
                                HIGH
                            </span>
                            <h2 className="font-semibold text-[var(--color-text)]">Punjab Assessment</h2>
                        </div>

                        <p className="text-sm text-[var(--color-text-secondary)] mb-4">
                            Current groundwater status in Punjab shows concerning trends. Out of 127 DWLR stations, 23 (18%) are at critical levels below -15m.
                        </p>

                        <h3 className="font-medium text-[var(--color-text)] mb-2 flex items-center gap-2">
                            💡 Recommendations
                        </h3>
                        <ul className="space-y-2">
                            {[
                                'Reduce irrigation pumping by 20%',
                                'Implement drip irrigation for crops',
                                'Harvest rainwater using traditional johads',
                                'Consider crop diversification',
                            ].map((rec, i) => (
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
            </div>
        </div>
    );
}
