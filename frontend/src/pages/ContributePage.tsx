import { useState, useEffect } from 'react';
import { Camera, MapPin, Send, Check, X, Loader2, Upload, Droplet, Plus, ZapOff, Bug, CloudRain, Home } from 'lucide-react';
import { useSubmitReport } from '../hooks/useApi';
import { useAppStore, STATE_DISTRICT_MAP } from '../store/appStore';
import { useNavigate } from 'react-router-dom';

type ReportType = 'DRY_WELL' | 'LOW_WATER' | 'PUMP_FAILURE' | 'CONTAMINATION' | 'FLOODING' | 'NEW_WELL' | 'OTHER';

const reportTypes: { id: ReportType; label: string; icon: typeof Droplet; color: string }[] = [
    { id: 'DRY_WELL', label: 'Dry Well', icon: ZapOff, color: '#E63946' },
    { id: 'LOW_WATER', label: 'Low Water', icon: Droplet, color: '#F4A261' },
    { id: 'PUMP_FAILURE', label: 'Pump Failure', icon: ZapOff, color: '#9B2335' },
    { id: 'CONTAMINATION', label: 'Contamination', icon: Bug, color: '#7B2D8E' },
    { id: 'FLOODING', label: 'Flooding', icon: CloudRain, color: '#2196F3' },
    { id: 'NEW_WELL', label: 'New Well', icon: Plus, color: '#52B788' },
];

export default function ContributePage() {
    const navigate = useNavigate();
    const { userId, selectedState, setSelectedState } = useAppStore();
    const submitReport = useSubmitReport();

    const [reportType, setReportType] = useState<ReportType | null>(null);
    const [description, setDescription] = useState('');
    const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
    const [locationLoading, setLocationLoading] = useState(false);
    const [district, setDistrict] = useState('');
    const [photoUrl, setPhotoUrl] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState(false);

    const states = Object.keys(STATE_DISTRICT_MAP);

    // Get current location on mount
    useEffect(() => {
        getCurrentLocation();
    }, []);

    const getCurrentLocation = async () => {
        if (!navigator.geolocation) {
            alert('Geolocation is not supported by this browser.');
            return;
        }

        setLocationLoading(true);
        try {
            const position = await new Promise<GeolocationPosition>((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(resolve, reject, {
                    enableHighAccuracy: true,
                    timeout: 10000,
                    maximumAge: 0
                });
            });

            setLocation({
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
            });
        } catch (error) {
            console.error('Error getting location:', error);
        } finally {
            setLocationLoading(false);
        }
    };

    const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            // In a real app, we'd upload to a server/storage
            // For now, convert to base64 for demo
            const reader = new FileReader();
            reader.onloadend = () => {
                setPhotoUrl(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const canSubmit = reportType && location && selectedState;

    const handleSubmit = async () => {
        if (!canSubmit) return;

        setIsSubmitting(true);
        try {
            await submitReport.mutateAsync({
                userId: userId || 'anonymous',
                input: {
                    reportType,
                    location,
                    state: selectedState,
                    district: district || STATE_DISTRICT_MAP[selectedState] || '',
                    description,
                    photoUrl,
                },
            });
            setSubmitted(true);
        } catch (error) {
            console.error('Error submitting report:', error);
            alert('Failed to submit report. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    if (submitted) {
        return (
            <div className="page">
                <div className="page-content flex flex-col items-center justify-center min-h-[60vh] text-center">
                    <div className="w-20 h-20 rounded-full bg-safe/10 flex items-center justify-center mb-6">
                        <Check size={40} className="text-safe" />
                    </div>
                    <h2 className="text-xl font-bold mb-2">Report Submitted!</h2>
                    <p className="text-secondary mb-6">
                        Thank you for contributing to groundwater monitoring.
                        Your report will be reviewed and verified.
                    </p>
                    <button onClick={() => navigate('/')} className="btn btn-primary">
                        <Home size={18} />
                        Go Home
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="page">
            {/* Header */}
            <header className="page-header">
                <h1 className="text-lg font-bold">Report Issue</h1>
                <button onClick={() => navigate(-1)} className="btn-icon">
                    <X size={20} />
                </button>
            </header>

            <div className="page-content">
                {/* Report Type Grid */}
                <div className="mb-6">
                    <h3 className="font-semibold mb-3">What are you reporting?</h3>
                    <div className="grid grid-cols-3 gap-3">
                        {reportTypes.map(({ id, label, icon: Icon, color }) => (
                            <button
                                key={id}
                                onClick={() => setReportType(id)}
                                className={`p-4 rounded-xl border-2 flex flex-col items-center gap-2 transition-all ${reportType === id
                                    ? 'border-current'
                                    : 'border-transparent bg-surface-variant'
                                    }`}
                                style={reportType === id ? { borderColor: color, background: `${color}15` } : {}}
                            >
                                <Icon size={24} style={{ color }} />
                                <span className="text-xs font-medium text-center">{label}</span>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Location */}
                <div className="card p-4 mb-4">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                            <MapPin size={20} className="text-primary" />
                            <h3 className="font-semibold">Location</h3>
                        </div>
                        <button
                            onClick={getCurrentLocation}
                            disabled={locationLoading}
                            className="btn btn-secondary text-sm"
                        >
                            {locationLoading ? <Loader2 className="animate-spin" size={16} /> : 'Refresh'}
                        </button>
                    </div>

                    {location ? (
                        <div className="text-sm">
                            <p className="text-safe font-medium">Location captured</p>
                            <p className="text-secondary text-xs">
                                {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
                            </p>
                        </div>
                    ) : (
                        <p className="text-secondary text-sm">
                            {locationLoading ? 'Getting location...' : 'Click refresh to get your location'}
                        </p>
                    )}

                    {/* State & District */}
                    <div className="grid grid-cols-2 gap-3 mt-4">
                        <div>
                            <label className="block text-xs font-medium mb-1">State *</label>
                            <select
                                value={selectedState}
                                onChange={(e) => setSelectedState(e.target.value)}
                                className="select text-sm"
                            >
                                {states.map((state) => (
                                    <option key={state} value={state}>{state}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-medium mb-1">District</label>
                            <input
                                value={district}
                                onChange={(e) => setDistrict(e.target.value)}
                                placeholder="Enter district"
                                className="input text-sm"
                            />
                        </div>
                    </div>
                </div>

                {/* Photo Upload */}
                <div className="card p-4 mb-4">
                    <div className="flex items-center gap-2 mb-3">
                        <Camera size={20} className="text-primary" />
                        <h3 className="font-semibold">Photo (Optional)</h3>
                    </div>

                    {photoUrl ? (
                        <div className="relative">
                            <img src={photoUrl} alt="Uploaded" className="w-full h-40 object-cover rounded-lg" />
                            <button
                                onClick={() => setPhotoUrl(null)}
                                className="absolute top-2 right-2 bg-black/50 text-white p-1 rounded-full"
                            >
                                <X size={16} />
                            </button>
                        </div>
                    ) : (
                        <label className="flex flex-col items-center justify-center h-32 border-2 border-dashed rounded-lg cursor-pointer hover:bg-gray-50">
                            <Upload size={24} className="text-secondary mb-2" />
                            <span className="text-sm text-secondary">Tap to upload photo</span>
                            <input
                                type="file"
                                accept="image/*"
                                capture="environment"
                                onChange={handlePhotoUpload}
                                className="hidden"
                            />
                        </label>
                    )}
                </div>

                {/* Description */}
                <div className="mb-6">
                    <label className="block text-sm font-medium mb-2">Description (Optional)</label>
                    <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Describe the issue in detail..."
                        className="input"
                        rows={3}
                    />
                </div>

                {/* Submit Button */}
                <button
                    onClick={handleSubmit}
                    disabled={!canSubmit || isSubmitting}
                    className="btn btn-primary w-full"
                >
                    {isSubmitting ? (
                        <Loader2 className="animate-spin" />
                    ) : (
                        <>
                            <Send size={18} />
                            Submit Report
                        </>
                    )}
                </button>

                <p className="text-xs text-center text-secondary mt-4">
                    Your report will be reviewed to verify accuracy
                </p>
            </div>
        </div>
    );
}
