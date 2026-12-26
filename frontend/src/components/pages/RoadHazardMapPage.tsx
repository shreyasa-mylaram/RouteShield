import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CloudFog,
  CloudRain,
  Crosshair,
  MapPin,
  MessageSquarePlus,
  Navigation,
  Square,
  Sun,
} from 'lucide-react';
import { useRouteShield } from '../../context/RouteShieldContext';
import { HAZARD_META, HAZARD_TYPES, STATUS_META } from '../../lib/constants';
import {
  formatCoords,
  formatDistance,
  formatDistanceShort,
  formatRelativeTime,
  haversineMeters,
  playWarningChime,
} from '../../lib/geo';
import { HazardMap } from '../HazardMap';

export const RoadHazardMapPage: React.FC = () => {
  const {
    reports,
    isLoading,
    userPosition,
    gpsStatus,
    gpsError,
    isWatchingGps,
    startGpsWatch,
    stopGpsWatch,
    requestGps,
    setPage,
    backendOnline,
  } = useRouteShield();

  const [warningRadius, setWarningRadius] = useState(500);
  const [focusId, setFocusId] = useState<string | null>(null);
  const alertedRef = useRef<Record<string, number>>({});

  // Live weather / visibility from Open-Meteo (free, no API key required)
  const [weather, setWeather] = useState<{
    tempC: number;
    code: number;
    visibilityM: number | null;
    label: string;
    severe: boolean;
  } | null>(null);

  useEffect(() => {
    if (!userPosition) return;
    const { lat, lng } = userPosition;
    const controller = new AbortController();
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(
        4
      )}&current=temperature_2m,weather_code,visibility`,
      { signal: controller.signal }
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const cur = data?.current;
        if (!cur) return;
        const code = Number(cur.weather_code ?? 0);
        const tempC = Number(cur.temperature_2m ?? 0);
        const visibilityM = typeof cur.visibility === 'number' ? cur.visibility : null;

        let label = 'Clear';
        let severe = false;
        if (code === 45 || code === 48) {
          label = 'Fog';
          severe = true;
        } else if (code >= 95) {
          label = 'Thunderstorm';
          severe = true;
        } else if (code === 65 || code === 82) {
          label = 'Heavy Rain';
          severe = true;
        } else if (code === 75 || code === 86) {
          label = 'Heavy Snow';
          severe = true;
        } else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 81)) {
          label = code >= 61 ? 'Rain' : 'Light Rain / Drizzle';
          severe = true;
        } else if (code >= 71 && code <= 77) {
          label = 'Snow';
        } else if (code >= 1 && code <= 3) {
          label = 'Cloudy';
        }

        if (visibilityM !== null && visibilityM < 1000) {
          severe = true;
          if (label === 'Clear' || label === 'Cloudy') label = 'Low Visibility';
        }

        setWeather({ tempC, code, visibilityM, label, severe });
      })
      .catch(() => {
        // Ignore network/abort errors silently
      });
    return () => controller.abort();
  }, [userPosition?.lat, userPosition?.lng]);

  // Show active (non-rejected) hazards, deduplicated within 50m per hazard type
  // so drivers are only shown & notified ONCE per hazard location.
  const visibleReports = useMemo(() => {
    const active = reports.filter((r) => r.status !== 'rejected');
    const unique: typeof active = [];
    for (const r of active) {
      const isDup = unique.some(
        (u) =>
          u.hazard_type === r.hazard_type &&
          haversineMeters(u.latitude, u.longitude, r.latitude, r.longitude) <= 50
      );
      if (!isDup) unique.push(r);
    }
    return unique;
  }, [reports]);

  // Calculate REAL straight-line Haversine distance from driver GPS
  const reportsWithDistance = useMemo(() => {
    if (!userPosition) return visibleReports.map((r) => ({ ...r, distance_m: null }));
    return visibleReports
      .map((r) => ({
        ...r,
        distance_m: haversineMeters(
          userPosition.lat,
          userPosition.lng,
          r.latitude,
          r.longitude
        ),
      }))
      .sort((a, b) => (a.distance_m ?? Infinity) - (b.distance_m ?? Infinity));
  }, [visibleReports, userPosition]);

  // Only warn when actual calculated distance is <= configured warningRadius
  const nearestWarning = useMemo(() => {
    if (!userPosition) return null;
    const hit = reportsWithDistance.find(
      (r) => r.distance_m !== null && r.distance_m <= warningRadius
    );
    return hit ?? null;
  }, [reportsWithDistance, userPosition, warningRadius]);

  useEffect(() => {
    if (!nearestWarning) return;
    const now = Date.now();
    const last = alertedRef.current[nearestWarning.id] ?? 0;
    if (now - last > 45_000) {
      alertedRef.current[nearestWarning.id] = now;
      playWarningChime();
    }
  }, [nearestWarning]);

  return (
    <div className="space-y-4">
      {/* Live Proximity Warning Banner — ONLY rendered when real GPS distance <= warningRadius */}
      {nearestWarning && nearestWarning.distance_m !== null && (
        <div className="rounded-2xl border-2 border-[#D94B45] bg-[#D94B45] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-6 w-6 text-white shrink-0 mt-0.5" />
            <div>
              <p className="text-base sm:text-lg font-bold text-white">
                ⚠️ {HAZARD_META[nearestWarning.hazard_type].label} Ahead –{' '}
                {formatDistance(nearestWarning.distance_m)}
              </p>
              <p className="text-xs text-white mt-0.5">
                Calculated from your current GPS position (straight-line approximate distance).
                Status: {STATUS_META[nearestWarning.status].label}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFocusId(nearestWarning.id)}
            className="inline-flex items-center justify-center rounded-xl bg-[#FFFFFF] px-3.5 py-2 text-xs font-bold text-[#D94B45] hover:bg-[#F5F9FC] shrink-0"
          >
            Focus on Map
          </button>
        </div>
      )}

      {/* Bad Weather / Fog Warning Banner */}
      {weather && weather.severe && (
        <div className="rounded-2xl border-2 border-[#D97706] bg-[var(--rs-medium-bg)] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-start gap-3">
            {weather.code === 45 || weather.code === 48 || (weather.visibilityM !== null && weather.visibilityM < 1000) ? (
              <CloudFog className="h-6 w-6 text-[var(--rs-medium)] shrink-0 mt-0.5" />
            ) : (
              <CloudRain className="h-6 w-6 text-[var(--rs-medium)] shrink-0 mt-0.5" />
            )}
            <div>
              <p className="text-base sm:text-lg font-bold text-[var(--rs-text)]">
                ⚠️ Bad Weather Ahead — {weather.label}
              </p>
              <p className="text-xs text-[var(--rs-text-secondary)] mt-0.5">
                {weather.label.includes('Rain') || weather.label === 'Thunderstorm'
                  ? 'Slippery roads and reduced visibility'
                  : 'Poor road visibility'}{' '}
                ({weather.tempC.toFixed(0)}°C
                {weather.visibilityM !== null
                  ? ` • Visibility ${formatDistanceShort(weather.visibilityM)}`
                  : ''}
                ). Better to slow down or stop the vehicle and take a rest until conditions
                improve.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Top Controls Bar */}
      <div className="rg-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {isWatchingGps ? (
            <button
              type="button"
              onClick={stopGpsWatch}
              className="inline-flex items-center gap-2 rounded-xl border border-[#DC2626]/40 bg-[var(--rs-critical-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--rs-critical)] hover:brightness-95 transition-all"
            >
              <Square className="h-3.5 w-3.5" />
              Stop GPS Alerts
            </button>
          ) : (
            <button
              type="button"
              onClick={startGpsWatch}
              className="rg-btn-primary text-xs py-2"
            >
              <Navigation className="h-3.5 w-3.5" />
              {gpsStatus === 'requesting' ? 'Getting GPS…' : 'Enable Live GPS Alerts'}
            </button>
          )}

          {!isWatchingGps && (
            <button
              type="button"
              onClick={requestGps}
              className="rg-btn-secondary text-xs py-2"
            >
              <Crosshair className="h-3.5 w-3.5 text-[#107A4B]" />
              Locate Me
            </button>
          )}

          <button
            type="button"
            onClick={() => setPage('report')}
            className="rg-btn-secondary text-xs py-2"
          >
            <MessageSquarePlus className="h-3.5 w-3.5 text-[#107A4B]" />
            Report Hazard
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {weather && !weather.severe && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--rs-border)] bg-[var(--rs-surface-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--rs-text)]">
              {weather.code >= 51 ? (
                <CloudRain className="h-3.5 w-3.5 text-[#20BFAE]" />
              ) : (
                <Sun className="h-3.5 w-3.5 text-[#D97706]" />
              )}
              {weather.label} • {weather.tempC.toFixed(0)}°C
              {weather.visibilityM !== null && ` • ${formatDistanceShort(weather.visibilityM)}`}
            </span>
          )}
          <label className="flex items-center gap-2 text-[var(--rs-text)] font-medium">
            <span>Alert radius:</span>
            <select
              value={warningRadius}
              onChange={(e) => setWarningRadius(Number(e.target.value))}
              className="bg-[var(--rs-input-bg)] border border-[var(--rs-border)] rounded-lg px-2 py-1 text-xs font-mono font-semibold text-[var(--rs-text)] focus:outline-none focus:border-[#20BFAE]"
            >
              <option value={100}>100 m</option>
              <option value={250}>250 m</option>
              <option value={500}>500 m</option>
              <option value={1000}>1 km</option>
              <option value={2000}>2 km</option>
            </select>
          </label>
        </div>
      </div>

      {gpsError && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          GPS unavailable: {gpsError} — Distance warnings require browser location permission.
        </div>
      )}

      {!backendOnline && !isLoading && (
        <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
          Cannot reach the FastAPI backend server. Start the backend to load shared hazard reports
          and receive live updates.
        </div>
      )}

      {/* Main Layout: Large Map + Nearby Hazards List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 xl:col-span-9 rg-card p-2.5 space-y-2.5">
          <HazardMap
            reports={visibleReports}
            userPosition={userPosition}
            radiusMeters={userPosition ? warningRadius : undefined}
            focusHazardId={focusId}
            heightClass="h-[500px] sm:h-[550px]"
          />

          {/* Compact Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--rs-border)] bg-[var(--rs-surface-muted)] px-3.5 py-2 text-xs font-semibold text-[var(--rs-text)]">
            <div className="flex flex-wrap items-center gap-4">
              {HAZARD_TYPES.map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: HAZARD_META[t].color }}
                  />
                  {HAZARD_META[t].label}
                </span>
              ))}
            </div>
            <span className="text-[11px] font-medium text-[var(--rs-text-muted)]">
              Real-time GPS &amp; OpenStreetMap
            </span>
          </div>
        </div>

        {/* Nearby Hazards Sidebar */}
        <div className="lg:col-span-4 xl:col-span-3 rg-card p-4 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-[var(--rs-text)]">
              {userPosition ? 'Nearby Hazards' : 'Reported Hazards'}
            </h2>
            <p className="text-[11px] font-medium text-[var(--rs-text-secondary)]">
              {isLoading
                ? 'Loading reports…'
                : `${visibleReports.length} active report${visibleReports.length === 1 ? '' : 's'}`}
            </p>
          </div>

          {!userPosition && (
            <div className="rounded-xl border border-[var(--rs-border)] bg-[var(--rs-surface-muted)] p-3 text-[11px] text-[var(--rs-text-secondary)] flex items-start gap-2">
              <MapPin className="h-3.5 w-3.5 text-[#107A4B] shrink-0 mt-0.5" />
              <span>Enable GPS to calculate real distances and receive approaching warnings.</span>
            </div>
          )}

          {visibleReports.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--rs-border-strong)] p-6 text-center space-y-2">
              <p className="text-xs text-[var(--rs-text-secondary)]">No road hazards reported yet.</p>
              <button
                type="button"
                onClick={() => setPage('report')}
                className="text-xs font-semibold rs-accent-text hover:underline"
              >
                Submit the first report →
              </button>
            </div>
          ) : (
            <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
              {reportsWithDistance.map((r) => {
                const meta = HAZARD_META[r.hazard_type];
                const st = STATUS_META[r.status];
                const isClose = r.distance_m !== null && r.distance_m <= warningRadius;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setFocusId(r.id)}
                    className={`w-full text-left rounded-xl border p-3 transition-colors space-y-1.5 ${
                      isClose
                        ? 'border-[#DC2626] bg-[var(--rs-critical-bg)]'
                        : 'border-[var(--rs-border)] bg-[var(--rs-surface-muted)] hover:border-[#20BFAE]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${meta.textClass}`}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: meta.color }}
                        />
                        {meta.label}
                      </span>
                      {r.distance_m !== null && (
                        <span
                          className={`text-xs font-mono font-bold ${
                            isClose ? 'text-[var(--rs-critical)]' : 'rs-accent-text'
                          }`}
                        >
                          {formatDistanceShort(r.distance_m)}
                        </span>
                      )}
                    </div>

                    {r.description && (
                      <p className="text-[11px] text-[var(--rs-text-secondary)] line-clamp-2">{r.description}</p>
                    )}

                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className={`font-semibold ${st.textClass}`}>{st.label}</span>
                      <span className="text-[var(--rs-text-muted)] font-mono">
                        {formatRelativeTime(r.timestamp)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {userPosition && (
            <div className="pt-2 border-t border-[#21324B] text-[10.5px] font-mono text-slate-400">
              GPS: {formatCoords(userPosition.lat, userPosition.lng)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
