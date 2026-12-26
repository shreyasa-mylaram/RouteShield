import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  CloudUpload,
  Info,
  Search,
  Square,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import { useRouteShield } from '../../context/RouteShieldContext';
import { HAZARD_META, HAZARD_TYPES } from '../../lib/constants';
import { DetectionItem, DetectionResponse } from '../../types/hazard';

export const AIDetectionPage: React.FC = () => {
  const { health, notify } = useRouteShield();

  const [mode, setMode] = useState<'upload' | 'camera'>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const [result, setResult] = useState<DetectionResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Live vehicle camera state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [autoScan, setAutoScan] = useState(true);
  const [unclassifiedAlert, setUnclassifiedAlert] = useState(false);
  const [confThreshold, setConfThreshold] = useState(0.15);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  const drawBoxes = useCallback((detections: DetectionItem[]) => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvas || !img) return;

    const rect = img.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    detections.forEach((d) => {
      const meta = HAZARD_META[d.hazard_type];
      const x = d.bbox.x * w;
      const y = d.bbox.y * h;
      const bw = d.bbox.w * w;
      const bh = d.bbox.h * h;

      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, bw, bh);

      const label = `${meta.label} ${Math.round(d.confidence * 100)}%`;
      ctx.font = '600 12px Inter, system-ui, sans-serif';
      const tw = ctx.measureText(label).width + 12;
      const ty = y - 24 >= 0 ? y - 24 : y + 4;
      ctx.fillStyle = meta.color;
      ctx.fillRect(x, ty, tw, 22);
      ctx.fillStyle = '#080D18';
      ctx.fillText(label, x + 6, ty + 15);
    });
  }, []);

  useEffect(() => {
    if (result?.configured) drawBoxes(result.detections);
  }, [result, drawBoxes]);

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const runDetectionBlob = useCallback(async (blob: Blob, filename: string) => {
    setIsDetecting(true);
    setError(null);
    setUnclassifiedAlert(false);

    try {
      const fd = new FormData();
      fd.append('file', blob, filename);
      fd.append('conf_threshold', String(confThreshold));
      const res = await fetch('/api/detect', { method: 'POST', body: fd });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.detail || 'Detection request failed.');
      }
      const data = (await res.json()) as DetectionResponse;
      setResult(data);

      // If the model cannot classify the hazard type or is unconfigured,
      // raise a general "Hazard Ahead" warning instead of guessing a category.
      const hasKnownDetection =
        data.configured && data.detections.length > 0;
      if (!hasKnownDetection) {
        setUnclassifiedAlert(!data.configured);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach detection backend.');
    } finally {
      setIsDetecting(false);
    }
  }, [confThreshold]);

  const captureAndDetect = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;
    const offscreen = document.createElement('canvas');
    offscreen.width = video.videoWidth || 640;
    offscreen.height = video.videoHeight || 360;
    const ctx = offscreen.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, offscreen.width, offscreen.height);

    offscreen.toBlob(
      (blob) => {
        if (blob) runDetectionBlob(blob, 'vehicle-frame.jpg');
      },
      'image/jpeg',
      0.85
    );
  }, [runDetectionBlob]);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    setResult(null);
    setUnclassifiedAlert(false);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? err.message
          : 'Camera permission denied. Allow camera access to scan the road ahead.'
      );
    }
  }, []);

  useEffect(() => {
    if (cameraActive && autoScan) {
      scanTimerRef.current = window.setInterval(() => {
        captureAndDetect();
      }, 2500);
      return () => {
        if (scanTimerRef.current !== null) {
          window.clearInterval(scanTimerRef.current);
          scanTimerRef.current = null;
        }
      };
    }
  }, [cameraActive, autoScan, captureAndDetect]);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const handleFile = (f: File | undefined) => {
    if (!f) return;
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
    setResult(null);
    setUnclassifiedAlert(false);
    setError(null);
  };

  const handleDetect = async () => {
    if (!file) {
      notify('warning', 'Please upload a road image first.');
      return;
    }
    await runDetectionBlob(file, file.name);
  };

  const modelReady = Boolean(health?.detector_configured);

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold text-[var(--rs-text)] flex items-center gap-2">
          <Camera className="h-5 w-5 text-[#107A4B]" />
          AI Road Hazard Detection
        </h1>
        <p className="text-sm text-[var(--rs-text-secondary)] mt-1">
          Upload a road photograph or use your vehicle camera to detect hazards ahead.
        </p>
      </div>

      {/* Status Banner (only shown when model is ready) */}
      {modelReady && (
        <div className="rounded-2xl border border-[#16A34A]/60 bg-[var(--rs-safe-bg)] p-4 flex items-start gap-3 text-xs text-[var(--rs-text)]">
          <CheckCircle2 className="h-4 w-4 text-[var(--rs-safe)] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Model Connected: {health?.model_name}</p>
            <p className="text-[var(--rs-text-secondary)] leading-relaxed">
              Supported categories: Fallen Tree, Landslide, Road Collapse, and Stone.
            </p>
          </div>
        </div>
      )}

      {/* Mode Switch */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            stopCamera();
            setMode('upload');
          }}
          className={mode === 'upload' ? 'rg-btn-primary text-xs py-2' : 'rg-btn-secondary text-xs py-2'}
        >
          <Upload className="h-3.5 w-3.5" />
          Upload Image
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('camera');
            setResult(null);
            setError(null);
          }}
          className={mode === 'camera' ? 'rg-btn-primary text-xs py-2' : 'rg-btn-secondary text-xs py-2'}
        >
          <Video className="h-3.5 w-3.5" />
          Vehicle Camera (Live)
        </button>
      </div>

      {/* General / Identified Hazard Ahead Banner */}
      {result && result.configured && result.detections.length > 0 && (
        <div className="rounded-2xl border-2 border-[#D94B45] bg-[#D94B45] px-5 py-4 flex items-center gap-3 shadow-md">
          <AlertTriangle className="h-6 w-6 text-white shrink-0" />
          <div>
            <p className="text-base font-bold text-white">
              ⚠️ {HAZARD_META[result.detections[0].hazard_type].label} Ahead (
              {Math.round(result.detections[0].confidence * 100)}%)
            </p>
            <p className="text-xs text-white mt-0.5">
              Detected by custom YOLO model. Slow down and proceed with caution.
            </p>
          </div>
        </div>
      )}

      {unclassifiedAlert && (
        <div className="rounded-2xl border-2 border-[#D97706] bg-[var(--rs-medium-bg)] px-5 py-4 flex items-center gap-3 shadow-sm">
          <AlertTriangle className="h-6 w-6 text-[var(--rs-medium)] shrink-0" />
          <div>
            <p className="text-base font-bold text-[var(--rs-text)]">⚠️ Hazard Ahead</p>
            <p className="text-xs text-[var(--rs-text-secondary)] mt-0.5">
              Drive cautiously and watch the road ahead.
            </p>
          </div>
        </div>
      )}

      {/* Upload / Camera Card */}
      <div className="rg-card p-5 space-y-5">
        {mode === 'camera' ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {cameraActive ? (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="inline-flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2 text-xs font-medium text-red-300 hover:bg-red-500/25"
                  >
                    <Square className="h-3.5 w-3.5" />
                    Stop Camera
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startCamera}
                    className="rg-btn-primary text-xs py-2"
                  >
                    <Video className="h-4 w-4" />
                    Start Vehicle Camera
                  </button>
                )}

                {cameraActive && (
                  <button
                    type="button"
                    onClick={captureAndDetect}
                    disabled={isDetecting}
                    className="rg-btn-secondary text-xs py-2"
                  >
                    <Search className="h-3.5 w-3.5 text-[#00D9FF]" />
                    {isDetecting ? 'Scanning…' : 'Scan Frame Now'}
                  </button>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoScan}
                  onChange={(e) => setAutoScan(e.target.checked)}
                  className="accent-[#00D9FF]"
                />
                Auto-scan every 2.5s
              </label>
            </div>

            {cameraError && (
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-200">
                {cameraError}
              </div>
            )}

            <div className="relative rounded-2xl border border-[#21324B] bg-[#080D18] flex items-center justify-center overflow-hidden min-h-[280px]">
              <video
                ref={videoRef}
                playsInline
                muted
                className={`max-h-[460px] w-full object-contain ${cameraActive ? 'block' : 'hidden'}`}
              />
              {!cameraActive && (
                <div className="p-10 text-center space-y-2">
                  <Video className="h-8 w-8 text-[#00D9FF] mx-auto" />
                  <p className="text-sm font-medium text-white">Vehicle Camera Feed</p>
                  <p className="text-xs text-slate-400">
                    Click <strong>Start Vehicle Camera</strong> to monitor the road ahead. Unknown
                    hazards trigger a general <strong>Hazard Ahead</strong> warning.
                  </p>
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="rg-btn-primary text-xs cursor-pointer">
                <Upload className="h-4 w-4" />
                {file ? 'Replace Image' : 'Upload Image'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFile(e.target.files?.[0])}
                />
              </label>

              <div className="flex items-center gap-2">
                {file && (
                  <button
                    type="button"
                    onClick={() => {
                      setFile(null);
                      setPreviewUrl(null);
                      setResult(null);
                      setError(null);
                      setUnclassifiedAlert(false);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--rs-surface-solid)] border border-[#DC2626]/50 px-3.5 py-2.5 text-xs font-semibold text-[var(--rs-critical)] hover:bg-[var(--rs-critical-bg)] transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleDetect}
                  disabled={!file || isDetecting}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B2D20] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#0E3B2A] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <Search className="h-4 w-4" />
                  {isDetecting ? 'Running Detection…' : 'Detect Hazard'}
                </button>
              </div>
            </div>

            {/* Sensitivity / Confidence Threshold */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--rs-border)] bg-[var(--rs-surface-muted)] px-3.5 py-2 text-xs text-[var(--rs-text)]">
              <label htmlFor="conf-slider" className="font-semibold">
                Confidence threshold:{' '}
                <span className="font-mono rs-accent-text">{Math.round(confThreshold * 100)}%</span>
              </label>
              <input
                id="conf-slider"
                type="range"
                min={0.05}
                max={0.8}
                step={0.05}
                value={confThreshold}
                onChange={(e) => setConfThreshold(Number(e.target.value))}
                className="w-44 accent-[#107A4B] cursor-pointer"
              />
            </div>

            {/* Image Preview or Forest Dropzone */}
            {previewUrl ? (
              <div className="relative rounded-2xl border border-[var(--rs-border-strong)] bg-[var(--rs-surface-muted)] p-3 flex items-center justify-center overflow-hidden min-h-[260px]">
                <img
                  ref={imgRef}
                  src={previewUrl}
                  alt="Uploaded road image"
                  onLoad={() => result?.configured && drawBoxes(result.detections)}
                  className="max-h-[440px] w-auto rounded-xl object-contain block"
                />
                {result?.configured && result.detections.length > 0 && (
                  <canvas
                    ref={canvasRef}
                    className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
                  />
                )}
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#107A4B]/50 bg-[var(--rs-surface-muted)] hover:border-[#107A4B] hover:bg-[var(--rs-surface-hover)] px-6 py-10 cursor-pointer transition-colors text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--rs-surface-solid)] border border-[var(--rs-border)] shadow-sm mb-3">
                  <CloudUpload className="h-7 w-7 text-[#107A4B]" />
                </div>
                <span className="text-sm font-bold text-[var(--rs-text)]">
                  Drop your road image here
                </span>
                <span className="text-xs font-medium text-[var(--rs-text-secondary)] mt-1">
                  or click to browse files
                </span>
                <span className="text-[11px] text-[var(--rs-text-muted)] mt-2">
                  JPG, PNG, WEBP · Maximum file size as configured
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFile(e.target.files?.[0])}
                />
              </label>
            )}
          </>
        )}

        {error && (
          <div className="rounded-xl border border-[#DC2626] bg-[var(--rs-critical-bg)] p-3.5 text-xs font-medium text-[var(--rs-critical)]">
            {error}
          </div>
        )}

        {/* Detection Output */}
        {result && (
          <div className="space-y-3 border-t border-[var(--rs-border)] pt-4">
            {!result.configured ? (
              <div className="rounded-xl border border-[#D97706] bg-[var(--rs-medium-bg)] p-4 text-xs text-[var(--rs-text)] space-y-1">
                <p className="font-semibold text-sm text-[var(--rs-text)]">Detection Model Not Configured</p>
                <p className="text-[var(--rs-text-secondary)] leading-relaxed">{result.notice}</p>
              </div>
            ) : result.detections.length === 0 ? (
              <div className="rounded-xl border border-[var(--rs-border)] bg-[var(--rs-surface-muted)] p-4 text-xs text-[var(--rs-text)]">
                {result.notice}
              </div>
            ) : (
              <div className="space-y-2.5">
                <h2 className="text-sm font-semibold text-[var(--rs-text)]">
                  Detected Hazard{result.detections.length > 1 ? 's' : ''} ({result.detections.length})
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {result.detections.map((d) => {
                    const meta = HAZARD_META[d.hazard_type];
                    return (
                      <div
                        key={d.id}
                        className="rounded-xl border border-[var(--rs-border)] bg-[var(--rs-surface-muted)] p-3.5 flex items-center justify-between gap-3"
                      >
                        <span className="font-semibold text-sm text-[var(--rs-text)]">
                          {meta.label}
                        </span>
                        <span className="font-mono text-sm font-bold rs-accent-text">
                          {Math.round(d.confidence * 100)}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Supported Categories Reference */}
      <div className="rg-card p-4 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--rs-text)]">
          <Info className="h-4 w-4 text-[#107A4B]" />
          Supported Hazard Categories
        </div>
        <div className="flex flex-wrap gap-2">
          {HAZARD_TYPES.map((t) => (
            <span
              key={t}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--rs-border)] bg-[var(--rs-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--rs-text)]"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: HAZARD_META[t].color }}
              />
              {HAZARD_META[t].label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
