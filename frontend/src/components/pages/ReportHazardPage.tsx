import React, { useEffect, useState } from 'react';
import { CheckCircle2, Crosshair, MapPin, Send, Upload, X } from 'lucide-react';
import { useRouteShield } from '../../context/RouteShieldContext';
import { HAZARD_META, HAZARD_TYPES } from '../../lib/constants';
import { formatCoords } from '../../lib/geo';
import { HazardReport, HazardType } from '../../types/hazard';
import { HazardMap } from '../HazardMap';

export const ReportHazardPage: React.FC = () => {
  const {
    reports,
    userPosition,
    requestGps,
    gpsStatus,
    gpsError,
    submitReport,
    setPage,
    notify,
  } = useRouteShield();

  const [hazardType, setHazardType] = useState<HazardType>('fallen_tree');
  const [description, setDescription] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    userPosition ? { lat: userPosition.lat, lng: userPosition.lng } : null
  );
  const [coordSource, setCoordSource] = useState<'gps' | 'manual' | 'none'>(
    userPosition ? 'gps' : 'none'
  );
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<HazardReport | null>(null);
  const [wasDuplicate, setWasDuplicate] = useState(false);

  // Automatically request browser GPS when opening the report page
  useEffect(() => {
    if (!userPosition && gpsStatus === 'idle') {
      requestGps();
    }
  }, [userPosition, gpsStatus, requestGps]);

  useEffect(() => {
    if (userPosition && coordSource !== 'manual') {
      setCoords({ lat: userPosition.lat, lng: userPosition.lng });
      setCoordSource('gps');
    }
  }, [userPosition, coordSource]);

  const handlePhoto = (file: File | undefined) => {
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coords) {
      notify('warning', 'GPS location is required. Allow location access or pin the hazard on the map.');
      return;
    }

    setSubmitting(true);
    try {
      const { report: created, deduplicated } = await submitReport({
        hazard_type: hazardType,
        latitude: coords.lat,
        longitude: coords.lng,
        imageFile,
        description: description.trim(),
        location_accuracy: coordSource === 'manual' ? 'confirmed' : 'approximate',
      });
      setSubmitted(created);
      setWasDuplicate(deduplicated);
      setDescription('');
      setImageFile(null);
      setImagePreview(null);
      if (deduplicated) {
        notify('warning', 'Already reported at this location. Drivers are already notified.');
      } else {
        notify('success', 'Hazard reported and added to the live map.');
      }
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="max-w-lg mx-auto rg-card p-7 text-center space-y-5">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-400">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-[#14532D]">
            {wasDuplicate ? 'Already Reported' : 'Report Submitted'}
          </h1>
          <p className="text-xs text-[#14532D]/75 mt-1">
            {wasDuplicate
              ? `This hazard (${submitted.id}) was already reported at this location. Drivers are notified only once.`
              : `Your report (${submitted.id}) is saved, visible on the shared map, and ready for admin review.`}
          </p>
        </div>
        <div className="rounded-xl bg-[#0D1626] border border-[#21324B] p-4 text-left text-xs space-y-2">
          <div className="flex justify-between">
            <span className="text-slate-400">Hazard</span>
            <span className={`font-semibold ${HAZARD_META[submitted.hazard_type].textClass}`}>
              {HAZARD_META[submitted.hazard_type].label}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Location</span>
            <span className="font-mono text-slate-200">
              {formatCoords(submitted.latitude, submitted.longitude)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Status</span>
            <span className="text-amber-300 font-medium">Pending</span>
          </div>
        </div>
        <div className="flex justify-center gap-3">
          <button type="button" onClick={() => setPage('map')} className="rg-btn-primary text-xs">
            <MapPin className="h-4 w-4" />
            View on Map
          </button>
          <button type="button" onClick={() => setSubmitted(null)} className="rg-btn-secondary text-xs">
            Report Another
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[#173B57]">Report a Road Hazard</h1>
        <p className="text-sm text-[#526779] mt-1">
          Share a hazard photo and GPS location to warn nearby drivers instantly.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left: Photo, Category, Description */}
        <div className="space-y-4">
          {/* 1. Photo */}
          <div className="rg-card p-4 space-y-3">
            <label className="text-sm font-semibold text-[#173B57] block">1. Upload Photograph</label>
            {imagePreview ? (
              <div className="relative rounded-xl overflow-hidden border border-[#21324B] bg-[#080D18]">
                <img
                  src={imagePreview}
                  alt="Hazard preview"
                  className="max-h-52 w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => {
                    setImageFile(null);
                    setImagePreview(null);
                  }}
                  className="absolute top-2 right-2 rounded-lg bg-[#080D18]/85 p-1.5 text-slate-200 hover:text-red-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#2D4364] bg-[#0D1626] p-6 cursor-pointer hover:border-[#00D9FF]/60 text-center">
                <Upload className="h-6 w-6 text-[#00D9FF] mb-2" />
                <span className="text-xs font-medium text-white">Click to upload photo</span>
                <span className="text-[11px] text-slate-500 mt-0.5">JPG, PNG, or WebP</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handlePhoto(e.target.files?.[0])}
                />
              </label>
            )}
          </div>

          {/* 2. Category */}
          <div className="rg-card p-4 space-y-3">
            <label className="text-sm font-semibold text-[#173B57] block">2. Hazard Category</label>
            <div className="grid grid-cols-2 gap-2.5">
              {HAZARD_TYPES.map((type) => {
                const meta = HAZARD_META[type];
                const selected = hazardType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setHazardType(type)}
                    className={`rounded-xl border p-3 text-left transition-colors ${
                      selected
                        ? 'border-[#277DA1] bg-[#EBF5FA]'
                        : 'border-[#DCE6ED] bg-[#F5F9FC] hover:border-[#277DA1]'
                    }`}
                  >
                    <span className="flex items-center gap-2 text-xs font-semibold text-[#173B57]">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: meta.color }}
                      />
                      {meta.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Description */}
          <div className="rg-card p-4 space-y-2.5">
            <label className="text-sm font-semibold text-[#173B57] block">
              3. Description <span className="text-xs font-normal text-[#526779]">(optional)</span>
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Which lane is blocked, nearby landmark, or severity..."
              className="rg-input resize-none"
            />
          </div>
        </div>

        {/* Right: GPS Location + Map Pin */}
        <div className="rg-card p-4 space-y-3.5 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#173B57]">4. GPS Location</h2>
              <p className="text-[11px] text-[#526779]">
                Retrieved automatically or click the map to pin
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCoordSource('gps');
                requestGps();
              }}
              disabled={gpsStatus === 'requesting'}
              className="rg-btn-secondary text-xs py-1.5 px-3 shrink-0"
            >
              <Crosshair className="h-3.5 w-3.5 text-[#00D9FF]" />
              {gpsStatus === 'requesting' ? 'Locating…' : 'Get GPS'}
            </button>
          </div>

          {gpsError && (
            <p className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
              {gpsError} — You can click the map below to set the location manually.
            </p>
          )}

          <HazardMap
            reports={reports.filter((r) => r.status !== 'rejected')}
            userPosition={userPosition}
            pickMode
            pickedCoords={coords}
            onPickCoords={(c) => {
              setCoords(c);
              setCoordSource('manual');
            }}
            heightClass="h-[300px]"
          />

          <div className="rounded-xl bg-[#F5F9FC] border border-[#DCE6ED] px-3.5 py-2.5 text-xs flex items-center justify-between">
            <span className="text-[#526779]">Selected coordinates</span>
            <span className="font-mono font-semibold text-[#277DA1]">
              {coords ? formatCoords(coords.lat, coords.lng) : 'Not set yet'}
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting || !coords}
            className="rg-btn-primary w-full py-3 mt-auto"
          >
            <Send className="h-4 w-4" />
            {submitting ? 'Submitting Report…' : 'Submit Report'}
          </button>
        </div>
      </div>
    </form>
  );
};
