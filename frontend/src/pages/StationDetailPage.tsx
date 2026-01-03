import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Droplet, MapPin, Calendar, BarChart3, AlertTriangle, TrendingUp, Loader2 } from 'lucide-react';
import { useStation, useReadings, usePredictions, useAlerts } from '../hooks/useApi';
import { getWaterLevelStatus, statusColors, statusLabels } from '../types';
import { useAppStore } from '../store/appStore';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

export default function StationDetailPage() {
    const { code } = useParams<{ code: string }>();
    const navigate = useNavigate();
    const { userId } = useAppStore();

    const { data: station, isLoading: stationLoading } = useStation(code || '');
    const { data: readings, isLoading: readingsLoading } = useReadings(code || '', 30);
    const { data: predictions } = usePredictions(code || '', 14);
    const { data: alerts } = useAlerts(userId || 'anonymous');

    // Filter alerts for this station
    const stationAlerts = alerts?.filter(a => a.stationCode === code) || [];

    if (stationLoading) {
        return (
            <div className="page flex items-center justify-center min-h-screen">
                <Loader2 className="animate-spin text-primary" size={40} />
            </div>
        );
    }

    if (!station) {
        return (
            <div className="page">
                <header className="page-header">
                    <button onClick={() => navigate(-1)} className="btn-icon">
                        <ArrowLeft size={20} />
                    </button>
                    <h1 className="text-lg font-bold">Station Not Found</h1>
                </header>
                <div className="page-content text-center py-12">
                    <AlertTriangle size={48} className="mx-auto text-warning mb-4" />
                    <p>Could not find station with code: {code}</p>
                </div>
            </div>
        );
    }

    const status = getWaterLevelStatus(station.currentLevel || 0);
    const color = statusColors[status];

    return (
        <div className="page">
            {/* Header */}
            <header className="page-header">
                <button onClick={() => navigate(-1)} className="btn-icon">
                    <ArrowLeft size={20} />
                </button>
                <h1 className="text-lg font-bold truncate">{station.name}</h1>
            </header>

            <div className="page-content">
                {/* Station Info Card */}
                <div className="card p-4 mb-6">
                    <div className="flex items-start gap-4">
                        <div
                            className="p-3 rounded-xl"
                            style={{ backgroundColor: `${color}15` }}
                        >
                            <Droplet size={28} style={{ color }} />
                        </div>
                        <div className="flex-1 min-w-0">
                            <h2 className="font-bold text-lg truncate">{station.name}</h2>
                            <div className="flex items-center gap-1 text-secondary text-sm">
                                <MapPin size={14} />
                                <span>{station.district}, {station.state}</span>
                            </div>
                            <p className="text-xs text-secondary mt-1 font-mono">{station.code}</p>
                        </div>
                    </div>

                    {/* Current Level */}
                    <div className="mt-4 p-4 rounded-xl text-center" style={{ backgroundColor: `${color}10` }}>
                        <p className="text-sm text-secondary">Current Water Level</p>
                        <p className="text-4xl font-bold mt-1" style={{ color }}>
                            {Math.abs(station.currentLevel || 0).toFixed(1)}m
                        </p>
                        <span className="badge mt-2" style={{ backgroundColor: `${color}20`, color }}>
                            {statusLabels[status]}
                        </span>
                    </div>

                    {/* Details Grid */}
                    <div className="grid grid-cols-2 gap-3 mt-4">
                        <DetailItem label="Source" value={station.source} />
                        <DetailItem label="Well Type" value={station.wellType || 'Unknown'} />
                        <DetailItem label="Well Depth" value={station.wellDepth ? `${station.wellDepth}m` : 'N/A'} />
                        <DetailItem
                            label="Last Updated"
                            value={station.lastUpdated && !isNaN(new Date(station.lastUpdated).getTime())
                                ? new Date(station.lastUpdated).toLocaleDateString()
                                : 'N/A'}
                        />
                    </div>
                </div>

                {/* Water Level Trend */}
                <div className="card p-4 mb-6">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                            <BarChart3 size={20} className="text-primary" />
                            <h3 className="font-semibold">Water Level Trend</h3>
                        </div>
                        <span className="text-xs text-secondary">Last 30 days</span>
                    </div>

                    {readingsLoading ? (
                        <div className="h-40 flex items-center justify-center">
                            <Loader2 className="animate-spin text-primary" />
                        </div>
                    ) : readings && readings.length > 0 ? (
                        <div className="h-40 flex items-end gap-1">
                            {readings.slice(-30).map((reading, i) => {
                                const status = getWaterLevelStatus(reading.level);
                                const maxLevel = Math.max(...readings.map(r => Math.abs(r.level)));
                                const height = (Math.abs(reading.level) / maxLevel) * 100;

                                return (
                                    <div
                                        key={i}
                                        className="flex-1 rounded-t transition-all hover:opacity-80"
                                        style={{
                                            height: `${Math.max(10, height)}%`,
                                            backgroundColor: statusColors[status],
                                        }}
                                        title={`${new Date(reading.timestamp).toLocaleDateString()}: ${reading.level.toFixed(1)}m`}
                                    />
                                );
                            })}
                        </div>
                    ) : (
                        <div className="h-40 flex items-center justify-center text-secondary">
                            <p>No readings available</p>
                        </div>
                    )}
                </div>

                {/* Predictions */}
                {predictions && predictions.length > 0 && (
                    <div className="card p-4 mb-6">
                        <div className="flex items-center gap-2 mb-4">
                            <TrendingUp size={20} className="text-primary" />
                            <h3 className="font-semibold">14-Day Forecast</h3>
                        </div>

                        <div className="space-y-2">
                            {predictions.slice(0, 7).map((pred, i) => {
                                const status = getWaterLevelStatus(pred.predictedLevel);
                                return (
                                    <div key={i} className="flex items-center justify-between py-2 border-b last:border-0">
                                        <span className="text-sm text-secondary">
                                            {new Date(pred.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                                        </span>
                                        <div className="flex items-center gap-2">
                                            <span className="font-medium" style={{ color: statusColors[status] }}>
                                                {Math.abs(pred.predictedLevel).toFixed(1)}m
                                            </span>
                                            <span className="text-xs text-secondary">
                                                (±{(pred.confidenceHigh - pred.confidenceLow).toFixed(1)}m)
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {predictions[0]?.keyFactors && predictions[0].keyFactors.length > 0 && (
                            <div className="mt-4 pt-4 border-t">
                                <p className="text-xs font-medium mb-2">Key Factors</p>
                                <div className="flex flex-wrap gap-2">
                                    {predictions[0].keyFactors.map((factor, i) => (
                                        <span key={i} className="badge badge-info text-xs">{factor}</span>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Recent Readings Table */}
                {readings && readings.length > 0 && (
                    <div className="card p-4 mb-6">
                        <div className="flex items-center gap-2 mb-4">
                            <Calendar size={20} className="text-primary" />
                            <h3 className="font-semibold">Recent Readings</h3>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="text-left text-secondary">
                                        <th className="pb-2">Date</th>
                                        <th className="pb-2">Level</th>
                                        <th className="pb-2">Status</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {readings.slice(0, 10).map((reading, i) => {
                                        const status = getWaterLevelStatus(reading.level);
                                        return (
                                            <tr key={i} className="border-t">
                                                <td className="py-2">
                                                    {new Date(reading.timestamp).toLocaleDateString()}
                                                </td>
                                                <td className="py-2 font-medium">
                                                    {Math.abs(reading.level).toFixed(2)}m
                                                </td>
                                                <td className="py-2">
                                                    <span
                                                        className="badge text-xs"
                                                        style={{
                                                            backgroundColor: `${statusColors[status]}20`,
                                                            color: statusColors[status]
                                                        }}
                                                    >
                                                        {status}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* Active Alerts */}
                {stationAlerts.length > 0 && (
                    <div className="card p-4 mb-6">
                        <div className="flex items-center gap-2 mb-4">
                            <AlertTriangle size={20} className="text-warning" />
                            <h3 className="font-semibold">Your Alerts</h3>
                        </div>

                        <div className="space-y-2">
                            {stationAlerts.map((alert) => (
                                <div key={alert.id} className="flex items-center justify-between p-3 bg-warning/10 rounded-lg">
                                    <div>
                                        <p className="font-medium text-sm">{alert.alertType}</p>
                                        <p className="text-xs text-secondary">Threshold: {alert.threshold}m</p>
                                    </div>
                                    <span className={`badge ${alert.active ? 'badge-safe' : 'badge-secondary'}`}>
                                        {alert.active ? 'Active' : 'Inactive'}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Location */}
                {station.location && (
                    <div className="card p-4">
                        <div className="flex items-center gap-2 mb-4">
                            <MapPin size={20} className="text-primary" />
                            <h3 className="font-semibold">Location</h3>
                        </div>
                        <div className="h-64 w-full rounded-lg overflow-hidden mb-4 z-0">
                            <MapContainer
                                center={[station.location.latitude, station.location.longitude]}
                                zoom={13}
                                style={{ height: '100%', width: '100%' }}
                            >
                                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                                <CircleMarker
                                    center={[station.location.latitude, station.location.longitude]}
                                    radius={10}
                                    pathOptions={{
                                        fillColor: color,
                                        fillOpacity: 0.8,
                                        color: 'white',
                                        weight: 2,
                                    }}
                                >
                                    <Popup>
                                        <div className="text-center">
                                            <p className="font-bold">{station.name}</p>
                                            <p className="text-xs">{station.location.latitude.toFixed(4)}, {station.location.longitude.toFixed(4)}</p>
                                        </div>
                                    </Popup>
                                </CircleMarker>
                            </MapContainer>
                        </div>
                        <p className="text-sm text-secondary mb-2">
                            Coordinates: {station.location.latitude.toFixed(6)}, {station.location.longitude.toFixed(6)}
                        </p>
                        <a
                            href={`https://www.google.com/maps?q=${station.location.latitude},${station.location.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-secondary w-full"
                        >
                            Open in Google Maps
                        </a>
                    </div>
                )}
            </div>
        </div>
    );
}

function DetailItem({ label, value }: { label: string; value: string }) {
    return (
        <div className="p-3 bg-surface-variant rounded-lg">
            <p className="text-xs text-secondary">{label}</p>
            <p className="font-medium text-sm">{value}</p>
        </div>
    );
}
