import { useState, useMemo } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { graphqlClient, queries, mutations } from '../lib/graphql';
import { useAppStore, STATE_DISTRICT_MAP } from '../store/appStore';
import { Link } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Sprout, Droplet, Calendar,
  CheckCircle2, AlertTriangle, Loader2, ChevronDown,
  Wheat, Download, Share2, Leaf
} from 'lucide-react';

// Types
interface Crop {
  id: string;
  name: string;
  nameHi?: string;
  icon: string;
  waterNeed: number;
  growthDays: number;
  seasons: string[];
  isHighWater: boolean;
}

interface SoilType {
  id: string;
  name: string;
  waterRetention: string;
  description: string;
}

interface IrrigationEvent {
  week: number;
  date: string;
  stageName: string;
  waterAmount: number;
  waterM3: number;
  description: string;
  critical: boolean;
}

interface IrrigationPlan {
  id: string;
  cropId: string;
  cropName: string;
  farmSizeHa: number;
  soilType: string;
  sowDate: string;
  harvestDate: string;
  schedule: IrrigationEvent[];
  totalWaterNeed: number;
  totalWaterM3: number;
  pumpingHours: number;
  waterSavings: number;
  totalWeeks: number;
  irrigationCount: number;
  recommendations: string[];
  generatedAt: string;
}

interface CropRecommendation {
  cropId: string;
  cropName: string;
  icon: string;
  waterNeed: number;
  availableWater: number;
  suitabilityScore: number;
  canGrow: boolean;
  isLowWater: boolean;
  recommendation: string;
}

// Step indicator component
function StepIndicator({ currentStep, steps }: { currentStep: number; steps: string[] }) {
  return (
    <div className="step-indicator">
      {steps.map((label, i) => (
        <div key={i} className="step-item">
          <div
            className={`step-circle ${i + 1 <= currentStep ? 'active' : ''} ${i + 1 < currentStep ? 'completed' : ''}`}
          >
            {i + 1 < currentStep ? <CheckCircle2 size={16} /> : i + 1}
          </div>
          <span className={`step-label ${i + 1 === currentStep ? 'active' : ''}`}>{label}</span>
          {i < steps.length - 1 && <div className={`step-line ${i + 1 < currentStep ? 'active' : ''}`} />}
        </div>
      ))}
    </div>
  );
}

// Crop card component
function CropCard({ crop, selected, onClick }: { crop: Crop; selected: boolean; onClick: () => void }) {
  return (
    <button
      className={`crop-card ${selected ? 'selected' : ''} ${crop.isHighWater ? 'high-water' : 'low-water'}`}
      onClick={onClick}
    >
      <span className="crop-icon">{crop.icon}</span>
      <span className="crop-name">{crop.name}</span>
      <span className="crop-water">
        <Droplet size={12} />
        {crop.waterNeed}mm
      </span>
      {crop.isHighWater && <span className="crop-tag high">High water</span>}
      {!crop.isHighWater && <span className="crop-tag low">Low water</span>}
    </button>
  );
}

// Irrigation timeline component
function IrrigationTimeline({ schedule }: { schedule: IrrigationEvent[] }) {
  const maxWater = Math.max(...schedule.map(s => s.waterAmount));

  return (
    <div className="irrigation-timeline">
      {schedule.map((event, i) => (
        <div key={i} className={`timeline-event ${event.critical ? 'critical' : ''}`}>
          <div className="event-week">Week {event.week}</div>
          <div className="event-bar-container">
            <div
              className="event-bar"
              style={{ width: `${(event.waterAmount / maxWater) * 100}%` }}
            />
          </div>
          <div className="event-details">
            <span className="event-stage">{event.stageName}</span>
            <span className="event-amount">{event.waterAmount}mm</span>
          </div>
          {event.critical && (
            <AlertTriangle size={14} className="critical-icon" />
          )}
        </div>
      ))}
    </div>
  );
}

export default function CropPlannerPage() {
  const { selectedState, setSelectedState } = useAppStore();
  const [step, setStep] = useState(1);
  const [selectedCrop, setSelectedCrop] = useState<Crop | null>(null);

  // Form state
  const [farmSize, setFarmSize] = useState<number>(1);
  const [farmUnit, setFarmUnit] = useState<'ha' | 'acre'>('acre');
  const [soilType, setSoilType] = useState<string>('');
  const [sowDate, setSowDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().split('T')[0];
  });
  const [stationCode, setStationCode] = useState<string>('');
  const [showAiRecommendations, setShowAiRecommendations] = useState(false);
  const [aiRecommendations, setAiRecommendations] = useState<CropRecommendation[]>([]);
  const [aiLoading, setAiLoading] = useState(false);

  const states = Object.keys(STATE_DISTRICT_MAP);
  const district = STATE_DISTRICT_MAP[selectedState] || '';

  // Fetch crops
  const { data: cropsData, isLoading: cropsLoading } = useQuery({
    queryKey: ['crops'],
    queryFn: async () => {
      const data = await graphqlClient.request<{ crops: Crop[] }>(queries.getCrops);
      return data.crops;
    },
  });

  // Fetch soil types
  const { data: soilData } = useQuery({
    queryKey: ['soilTypes'],
    queryFn: async () => {
      const data = await graphqlClient.request<{ soilTypes: SoilType[] }>(queries.getSoilTypes);
      return data.soilTypes;
    },
  });

  // Detect soil type
  const { data: detectedSoil } = useQuery({
    queryKey: ['detectSoil', selectedState, district],
    queryFn: async () => {
      const data = await graphqlClient.request<{ detectSoilType: { detected: string } }>(
        queries.detectSoilType,
        { state: selectedState, district }
      );
      return data.detectSoilType.detected;
    },
    enabled: !!selectedState,
  });

  // Set detected soil type as default
  useMemo(() => {
    if (detectedSoil && !soilType) {
      setSoilType(detectedSoil);
    }
  }, [detectedSoil]);

  // Fetch stations for the state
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

  // Set first station as default
  useMemo(() => {
    if (stationsData?.length && !stationCode) {
      setStationCode(stationsData[0].code);
    }
  }, [stationsData]);

  // Generate plan mutation
  const planMutation = useMutation({
    mutationFn: async () => {
      const farmSizeHa = farmUnit === 'acre' ? farmSize * 0.404686 : farmSize;
      const data = await graphqlClient.request<{ generateIrrigationPlan: IrrigationPlan }>(
        mutations.generateIrrigationPlan,
        {
          input: {
            cropId: selectedCrop!.id,
            farmSizeHa,
            soilType,
            stationCode,
            sowDate,
            state: selectedState,
            district
          }
        }
      );
      return data.generateIrrigationPlan;
    },
    onSuccess: () => {
      setStep(3);
    },
  });

  const handleNext = () => {
    if (step === 1 && selectedCrop) {
      setStep(2);
    } else if (step === 2) {
      planMutation.mutate();
    }
  };

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
  };

  // Fetch AI crop recommendations (ML-based)
  const fetchAiRecommendations = async () => {
    if (!stationCode && stationsData?.length) {
      setStationCode(stationsData[0].code);
    }
    const station = stationCode || stationsData?.[0]?.code;
    if (!station) return;

    setAiLoading(true);
    setShowAiRecommendations(true);
    try {
      const data = await graphqlClient.request<{ cropRecommendations: CropRecommendation[] }>(
        queries.getCropRecommendations,
        { stationCode: station, season: 'kharif', state: selectedState, district }
      );
      setAiRecommendations(data.cropRecommendations);
    } catch (err) {
      console.error('Failed to fetch AI recommendations:', err);
    }
    setAiLoading(false);
  };

  const plan = planMutation.data;

  return (
    <div className="page crop-planner">
      {/* Header */}
      <header className="page-header">
        <div className="flex items-center gap-3">
          <Link to="/" className="btn-icon">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-lg font-bold text-primary flex items-center gap-2">
              <Sprout size={20} />
              Crop Irrigation Planner
            </h1>
            <p className="text-xs text-text-secondary">Plan smarter, save water</p>
          </div>
        </div>
      </header>

      <div className="page-content">
        {/* Step Indicator */}
        <StepIndicator
          currentStep={step}
          steps={['Select Crop', 'Farm Details', 'Your Plan']}
        />

        {/* Step 1: Crop Selection */}
        {step === 1 && (
          <div className="step-content">
            <h2 className="step-title">What are you growing?</h2>
            <p className="step-subtitle">Select your primary crop for this season</p>

            {cropsLoading ? (
              <div className="loading-grid">
                {[...Array(6)].map((_, i) => <div key={i} className="skeleton crop-skeleton" />)}
              </div>
            ) : (
              <>
                {/* AI Recommendations Button */}
                <button
                  className="ai-recommend-btn"
                  onClick={fetchAiRecommendations}
                  disabled={aiLoading}
                >
                  {aiLoading ? (
                    <><Loader2 size={18} className="animate-spin" /> Analyzing water availability...</>
                  ) : (
                    <><Sprout size={18} /> Get AI Crop Recommendations</>
                  )}
                </button>

                {/* AI Recommendations Display */}
                {showAiRecommendations && aiRecommendations.length > 0 && (
                  <div className="ai-recommendations">
                    <h3 className="ai-title">🤖 ML-Based Recommendations</h3>
                    <p className="ai-subtitle">Based on predicted water availability in your area</p>
                    <div className="ai-crop-list">
                      {aiRecommendations.map((rec, i) => (
                        <button
                          key={rec.cropId}
                          className={`ai-crop-item ${selectedCrop?.id === rec.cropId ? 'selected' : ''} ${rec.canGrow ? 'can-grow' : 'risky'}`}
                          onClick={() => {
                            const crop = cropsData?.find(c => c.id === rec.cropId);
                            if (crop) setSelectedCrop(crop);
                          }}
                        >
                          <span className="ai-rank">#{i + 1}</span>
                          <span className="ai-crop-icon">{rec.icon}</span>
                          <div className="ai-crop-info">
                            <span className="ai-crop-name">{rec.cropName}</span>
                            <span className="ai-crop-rec">{rec.recommendation}</span>
                          </div>
                          <div className={`ai-score ${rec.suitabilityScore >= 80 ? 'high' : rec.suitabilityScore >= 50 ? 'medium' : 'low'}`}>
                            {rec.suitabilityScore}%
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Manual Crop Selection */}
                <h3 className="manual-title">Or select manually:</h3>
                <div className="crop-grid">
                  {cropsData?.map(crop => (
                    <CropCard
                      key={crop.id}
                      crop={crop}
                      selected={selectedCrop?.id === crop.id}
                      onClick={() => setSelectedCrop(crop)}
                    />
                  ))}
                </div>
              </>
            )}

            <button
              className="btn-primary next-btn"
              disabled={!selectedCrop}
              onClick={handleNext}
            >
              Continue <ArrowRight size={18} />
            </button>
          </div>
        )}

        {/* Step 2: Farm Details */}
        {step === 2 && (
          <div className="step-content">
            <h2 className="step-title">Tell us about your farm</h2>
            <p className="step-subtitle">We'll customize your irrigation plan</p>

            <div className="form-group">
              <label>Location (State)</label>
              <div className="select-wrapper">
                <select value={selectedState} onChange={(e) => setSelectedState(e.target.value)}>
                  {states.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
                <ChevronDown size={18} className="select-icon" />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group flex-1">
                <label>Farm Size</label>
                <input
                  type="number"
                  min="0.1"
                  step="0.1"
                  value={farmSize}
                  onChange={(e) => setFarmSize(parseFloat(e.target.value) || 0)}
                />
              </div>
              <div className="form-group unit-select">
                <label>Unit</label>
                <div className="toggle-btns">
                  <button
                    className={farmUnit === 'acre' ? 'active' : ''}
                    onClick={() => setFarmUnit('acre')}
                  >Acres</button>
                  <button
                    className={farmUnit === 'ha' ? 'active' : ''}
                    onClick={() => setFarmUnit('ha')}
                  >Hectares</button>
                </div>
              </div>
            </div>

            <div className="form-group">
              <label>
                Soil Type
                {detectedSoil && <span className="auto-detect-badge">Auto-detected</span>}
              </label>
              <div className="select-wrapper">
                <select value={soilType} onChange={(e) => setSoilType(e.target.value)}>
                  {soilData?.map(s => (
                    <option key={s.id} value={s.id}>{s.name} ({s.waterRetention} retention)</option>
                  ))}
                </select>
                <ChevronDown size={18} className="select-icon" />
              </div>
            </div>

            <div className="form-group">
              <label>Planned Sowing Date</label>
              <input
                type="date"
                value={sowDate}
                onChange={(e) => setSowDate(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label>Nearest Monitoring Station</label>
              <div className="select-wrapper">
                <select value={stationCode} onChange={(e) => setStationCode(e.target.value)}>
                  {stationsData?.map(s => (
                    <option key={s.code} value={s.code}>{s.name} ({s.code})</option>
                  ))}
                </select>
                <ChevronDown size={18} className="select-icon" />
              </div>
            </div>

            <div className="btn-row">
              <button className="btn-secondary" onClick={handleBack}>
                <ArrowLeft size={18} /> Back
              </button>
              <button
                className="btn-primary"
                disabled={planMutation.isPending || !soilType || !stationCode}
                onClick={handleNext}
              >
                {planMutation.isPending ? (
                  <><Loader2 size={18} className="animate-spin" /> Generating...</>
                ) : (
                  <>Generate Plan <Sprout size={18} /></>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Irrigation Plan */}
        {step === 3 && plan && (
          <div className="step-content plan-view">
            <div className="plan-header">
              <div className="plan-crop">
                <span className="crop-icon-lg">{selectedCrop?.icon}</span>
                <div>
                  <h2>{plan.cropName}</h2>
                  <p>{plan.farmSizeHa.toFixed(2)} ha • {plan.soilType} soil</p>
                </div>
              </div>
              <div className="water-savings">
                <Droplet size={20} />
                <span>{plan.waterSavings}%</span>
                <small>water saved</small>
              </div>
            </div>

            <div className="plan-stats">
              <div className="stat">
                <Calendar size={18} />
                <div>
                  <span className="stat-value">{plan.sowDate.split('-').reverse().join('/')}</span>
                  <span className="stat-label">Sow Date</span>
                </div>
              </div>
              <div className="stat">
                <Wheat size={18} />
                <div>
                  <span className="stat-value">{plan.harvestDate.split('-').reverse().join('/')}</span>
                  <span className="stat-label">Harvest</span>
                </div>
              </div>
              <div className="stat">
                <Droplet size={18} />
                <div>
                  <span className="stat-value">{plan.totalWaterM3}m³</span>
                  <span className="stat-label">Total Water</span>
                </div>
              </div>
            </div>

            <div className="card schedule-card">
              <h3 className="card-title">
                <Calendar size={18} />
                Irrigation Schedule
              </h3>
              <p className="card-subtitle">{plan.irrigationCount} irrigations over {plan.totalWeeks} weeks</p>
              <IrrigationTimeline schedule={plan.schedule} />
            </div>

            {plan.recommendations.length > 0 && (
              <div className="card recommendations-card">
                <h3 className="card-title">
                  <Leaf size={18} />
                  AI Recommendations
                </h3>
                <ul className="recommendations-list">
                  {plan.recommendations.map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="btn-row">
              <button className="btn-secondary" onClick={() => setStep(1)}>
                <ArrowLeft size={18} /> New Plan
              </button>
              <button className="btn-primary">
                <Download size={18} /> Save Plan
              </button>
              <button className="btn-icon-lg">
                <Share2 size={18} />
              </button>
            </div>
          </div>
        )}
      </div>

      <style>{`
        .crop-planner {
          --primary-green: #2D6A4F;
          --water-blue: #0077B6;
        }
        
        .step-indicator {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0;
          margin-bottom: 1.5rem;
          padding: 1rem 0;
        }
        .step-item {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        .step-circle {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          background: var(--surface);
          border: 2px solid var(--border);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.75rem;
          font-weight: 600;
          color: var(--text-secondary);
          transition: all 0.3s ease;
        }
        .step-circle.active {
          background: var(--primary-green);
          border-color: var(--primary-green);
          color: white;
        }
        .step-circle.completed {
          background: var(--primary-green);
          border-color: var(--primary-green);
          color: white;
        }
        .step-label {
          font-size: 0.75rem;
          color: var(--text-secondary);
          display: none;
        }
        @media (min-width: 480px) {
          .step-label { display: block; }
          .step-label.active { color: var(--primary-green); font-weight: 600; }
        }
        .step-line {
          width: 40px;
          height: 2px;
          background: var(--border);
          margin: 0 0.5rem;
        }
        .step-line.active {
          background: var(--primary-green);
        }
        
        .step-content {
          animation: fadeIn 0.3s ease;
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        .step-title {
          font-size: 1.25rem;
          font-weight: 700;
          margin-bottom: 0.25rem;
        }
        .step-subtitle {
          color: var(--text-secondary);
          font-size: 0.875rem;
          margin-bottom: 1.5rem;
        }
        
        .crop-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
          gap: 0.75rem;
          margin-bottom: 1.5rem;
        }
        .crop-skeleton {
          height: 120px;
          border-radius: 16px;
        }
        
        .crop-card {
          background: var(--surface);
          border: 2px solid var(--border);
          border-radius: 16px;
          padding: 1rem;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.5rem;
          cursor: pointer;
          transition: all 0.2s ease;
          position: relative;
        }
        .crop-card:hover {
          border-color: var(--primary-green);
          transform: translateY(-2px);
        }
        .crop-card.selected {
          border-color: var(--primary-green);
          background: rgba(45, 106, 79, 0.08);
        }
        .crop-icon {
          font-size: 2rem;
        }
        .crop-name {
          font-weight: 600;
          font-size: 0.875rem;
          text-align: center;
        }
        .crop-water {
          display: flex;
          align-items: center;
          gap: 0.25rem;
          font-size: 0.7rem;
          color: var(--water-blue);
        }
        .crop-tag {
          position: absolute;
          top: 0.5rem;
          right: 0.5rem;
          font-size: 0.6rem;
          padding: 0.15rem 0.4rem;
          border-radius: 4px;
          font-weight: 600;
        }
        .crop-tag.high {
          background: rgba(239, 68, 68, 0.1);
          color: #DC2626;
        }
        .crop-tag.low {
          background: rgba(34, 197, 94, 0.1);
          color: #16A34A;
        }
        
        .form-group {
          margin-bottom: 1rem;
        }
        .form-group label {
          display: flex;
          align-items: center;
          gap: 0.5rem;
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
        .form-group input:focus, .form-group select:focus {
          outline: none;
          border-color: var(--primary-green);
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
        .form-row {
          display: flex;
          gap: 1rem;
        }
        .unit-select {
          width: 140px;
        }
        .toggle-btns {
          display: flex;
          border: 2px solid var(--border);
          border-radius: 12px;
          overflow: hidden;
        }
        .toggle-btns button {
          flex: 1;
          padding: 0.75rem;
          border: none;
          background: var(--surface);
          font-size: 0.875rem;
          cursor: pointer;
          transition: all 0.2s;
        }
        .toggle-btns button.active {
          background: var(--primary-green);
          color: white;
        }
        .auto-detect-badge {
          font-size: 0.65rem;
          padding: 0.2rem 0.5rem;
          background: rgba(45, 106, 79, 0.1);
          color: var(--primary-green);
          border-radius: 4px;
          font-weight: 500;
        }
        
        .btn-row {
          display: flex;
          gap: 0.75rem;
          margin-top: 1.5rem;
        }
        .btn-primary, .btn-secondary {
          flex: 1;
          padding: 0.875rem 1.25rem;
          border-radius: 12px;
          font-weight: 600;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          cursor: pointer;
          transition: all 0.2s;
          border: none;
        }
        .btn-primary {
          background: var(--primary-green);
          color: white;
        }
        .btn-primary:hover:not(:disabled) {
          background: #245a42;
        }
        .btn-primary:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }
        .btn-secondary {
          background: var(--surface);
          color: var(--text);
          border: 2px solid var(--border);
        }
        .btn-icon-lg {
          width: 48px;
          height: 48px;
          border-radius: 12px;
          border: 2px solid var(--border);
          background: var(--surface);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }
        .next-btn {
          margin-top: 1rem;
        }
        
        /* Plan View Styles */
        .plan-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 1rem;
          background: var(--surface);
          border-radius: 16px;
          margin-bottom: 1rem;
        }
        .plan-crop {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }
        .crop-icon-lg {
          font-size: 2.5rem;
        }
        .plan-crop h2 {
          font-size: 1.125rem;
          font-weight: 700;
          margin: 0;
        }
        .plan-crop p {
          font-size: 0.75rem;
          color: var(--text-secondary);
          margin: 0;
        }
        .water-savings {
          display: flex;
          flex-direction: column;
          align-items: center;
          color: var(--primary-green);
        }
        .water-savings span {
          font-size: 1.25rem;
          font-weight: 700;
        }
        .water-savings small {
          font-size: 0.65rem;
        }
        
        .plan-stats {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 0.75rem;
          margin-bottom: 1rem;
        }
        .stat {
          background: var(--surface);
          padding: 0.75rem;
          border-radius: 12px;
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        .stat svg {
          color: var(--primary-green);
        }
        .stat-value {
          font-weight: 600;
          font-size: 0.8rem;
          display: block;
        }
        .stat-label {
          font-size: 0.65rem;
          color: var(--text-secondary);
        }
        
        .schedule-card, .recommendations-card {
          margin-bottom: 1rem;
        }
        .card-title {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 1rem;
          font-weight: 600;
          margin-bottom: 0.25rem;
        }
        .card-title svg {
          color: var(--primary-green);
        }
        .card-subtitle {
          font-size: 0.75rem;
          color: var(--text-secondary);
          margin-bottom: 1rem;
        }
        
        .irrigation-timeline {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }
        .timeline-event {
          display: grid;
          grid-template-columns: 60px 1fr auto auto;
          align-items: center;
          gap: 0.75rem;
          padding: 0.5rem 0;
          border-bottom: 1px solid var(--border);
        }
        .timeline-event:last-child {
          border-bottom: none;
        }
        .timeline-event.critical {
          background: rgba(239, 68, 68, 0.05);
          margin: 0 -1rem;
          padding: 0.5rem 1rem;
          border-radius: 8px;
        }
        .event-week {
          font-size: 0.75rem;
          font-weight: 600;
          color: var(--text-secondary);
        }
        .event-bar-container {
          height: 8px;
          background: var(--border);
          border-radius: 4px;
          overflow: hidden;
        }
        .event-bar {
          height: 100%;
          background: var(--water-blue);
          border-radius: 4px;
          transition: width 0.5s ease;
        }
        .timeline-event.critical .event-bar {
          background: #DC2626;
        }
        .event-details {
          display: flex;
          flex-direction: column;
          text-align: right;
        }
        .event-stage {
          font-size: 0.7rem;
          color: var(--text-secondary);
        }
        .event-amount {
          font-size: 0.8rem;
          font-weight: 600;
          color: var(--water-blue);
        }
        .critical-icon {
          color: #DC2626;
        }
        
        .recommendations-list {
          list-style: none;
          padding: 0;
          margin: 0;
        }
        .recommendations-list li {
          padding: 0.75rem 0;
          border-bottom: 1px solid var(--border);
          font-size: 0.875rem;
          display: flex;
          align-items: flex-start;
          gap: 0.5rem;
        }
        .recommendations-list li:before {
          content: '💡';
          flex-shrink: 0;
        }
        .recommendations-list li:last-child {
          border-bottom: none;
        }

        /* AI Recommendations Styles */
        .ai-recommend-btn {
          width: 100%;
          padding: 0.875rem 1rem;
          background: linear-gradient(135deg, #8B5CF6 0%, #6366F1 100%);
          color: white;
          border: none;
          border-radius: 12px;
          font-weight: 600;
          font-size: 0.9rem;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          cursor: pointer;
          margin-bottom: 1rem;
          transition: all 0.3s ease;
          box-shadow: 0 4px 15px rgba(139, 92, 246, 0.3);
        }
        .ai-recommend-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 20px rgba(139, 92, 246, 0.4);
        }
        .ai-recommend-btn:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }

        .ai-recommendations {
          background: var(--surface);
          border: 2px solid #8B5CF6;
          border-radius: 16px;
          padding: 1rem;
          margin-bottom: 1.5rem;
        }
        .ai-title {
          font-size: 1rem;
          font-weight: 700;
          margin: 0 0 0.25rem 0;
        }
        .ai-subtitle {
          font-size: 0.75rem;
          color: var(--text-secondary);
          margin: 0 0 1rem 0;
        }
        .ai-crop-list {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }
        .ai-crop-item {
          display: flex;
          align-items: center;
          gap: 0.75rem;
          padding: 0.75rem;
          background: var(--background);
          border: 2px solid var(--border);
          border-radius: 12px;
          cursor: pointer;
          transition: all 0.2s ease;
          text-align: left;
        }
        .ai-crop-item:hover, .ai-crop-item.selected {
          border-color: var(--primary);
          background: rgba(0, 119, 182, 0.05);
        }
        .ai-crop-item.can-grow {
          border-left: 4px solid #22C55E;
        }
        .ai-crop-item.risky {
          border-left: 4px solid #EF4444;
        }
        .ai-rank {
          font-size: 0.75rem;
          font-weight: 700;
          color: #8B5CF6;
          min-width: 24px;
        }
        .ai-crop-icon {
          font-size: 1.5rem;
        }
        .ai-crop-info {
          flex: 1;
          display: flex;
          flex-direction: column;
        }
        .ai-crop-name {
          font-weight: 600;
          font-size: 0.9rem;
        }
        .ai-crop-rec {
          font-size: 0.7rem;
          color: var(--text-secondary);
        }
        .ai-score {
          padding: 0.25rem 0.5rem;
          border-radius: 8px;
          font-weight: 700;
          font-size: 0.8rem;
        }
        .ai-score.high { background: #DCFCE7; color: #16A34A; }
        .ai-score.medium { background: #FEF9C3; color: #CA8A04; }
        .ai-score.low { background: #FEE2E2; color: #DC2626; }

        .manual-title {
          font-size: 0.875rem;
          color: var(--text-secondary);
          margin: 1rem 0 0.75rem 0;
          font-weight: 500;
        }
      `}</style>
    </div>
  );
}
