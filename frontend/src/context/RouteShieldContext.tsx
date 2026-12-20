import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  BackendHealth,
  GeoPosition,
  HazardReport,
  HazardReportInput,
  LocationAccuracy,
  PageRoute,
  ReportStatus,
  ToastNotice,
  UserPublic,
} from '../types/hazard';

const ADMIN_TOKEN_KEY = 'RouteShield_admin_token_v2';
const ADMIN_USER_KEY = 'RouteShield_admin_user_v2';
const USER_TOKEN_KEY = 'RouteShield_user_token_v1';

interface RouteShieldContextValue {
  page: PageRoute;
  setPage: (p: PageRoute) => void;

  // Reports (always from real backend DB — never dummy hardcoded hazards)
  reports: HazardReport[];
  isLoading: boolean;
  refreshReports: () => Promise<void>;
  submitReport: (input: HazardReportInput) => Promise<{ report: HazardReport; deduplicated: boolean }>;

  // Real-time connection status
  backendOnline: boolean;
  wsConnected: boolean;
  health: BackendHealth | null;

  // Driver GPS
  userPosition: GeoPosition | null;
  gpsStatus: 'idle' | 'requesting' | 'active' | 'denied' | 'unavailable';
  gpsError: string | null;
  requestGps: () => void;
  startGpsWatch: () => void;
  stopGpsWatch: () => void;
  isWatchingGps: boolean;

  // User auth (separate from Admin)
  userToken: string | null;
  currentUser: UserPublic | null;
  registerUser: (name: string, email: string, password: string) => Promise<void>;
  loginUser: (email: string, password: string) => Promise<void>;
  logoutUser: () => Promise<void>;

  // Admin auth & moderation
  adminToken: string | null;
  adminUsername: string | null;
  loginAdmin: (username: string, password: string) => Promise<void>;
  logoutAdmin: () => Promise<void>;
  updateReportStatus: (
    id: string,
    status: ReportStatus,
    locationAccuracy?: LocationAccuracy
  ) => Promise<void>;
  deleteReport: (id: string) => Promise<void>;

  // Toast notifications
  toasts: ToastNotice[];
  notify: (kind: ToastNotice['kind'], message: string) => void;
  dismissToast: (id: string) => void;
}

const RouteShieldContext = createContext<RouteShieldContextValue | null>(null);

export const RouteShieldProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [page, setPage] = useState<PageRoute>('map');
  const [reports, setReports] = useState<HazardReport[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [backendOnline, setBackendOnline] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [health, setHealth] = useState<BackendHealth | null>(null);

  const [userPosition, setUserPosition] = useState<GeoPosition | null>(null);
  const [gpsStatus, setGpsStatus] = useState<
    'idle' | 'requesting' | 'active' | 'denied' | 'unavailable'
  >('idle');
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [isWatchingGps, setIsWatchingGps] = useState(false);
  const watchIdRef = useRef<number | null>(null);

  const [adminToken, setAdminToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ADMIN_TOKEN_KEY);
    } catch {
      return null;
    }
  });
  const [adminUsername, setAdminUsername] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ADMIN_USER_KEY);
    } catch {
      return null;
    }
  });

  const [userToken, setUserToken] = useState<string | null>(() => {
    try {
      return localStorage.getItem(USER_TOKEN_KEY);
    } catch {
      return null;
    }
  });
  const [currentUser, setCurrentUser] = useState<UserPublic | null>(null);

  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const wsRef = useRef<WebSocket | null>(null);

  const notify = useCallback((kind: ToastNotice['kind'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, kind, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshReports = useCallback(async () => {
    try {
      const res = await fetch('/api/hazards');
      if (!res.ok) throw new Error('Failed to load reports');
      const data = (await res.json()) as HazardReport[];
      setReports(data);
    } catch {
      notify('error', 'Unable to reach backend server to load hazard reports.');
    } finally {
      setIsLoading(false);
    }
  }, [notify]);

  // Verify saved user session on mount
  useEffect(() => {
    if (!userToken) {
      setCurrentUser(null);
      return;
    }
    fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${userToken}` },
    })
      .then(async (r) => {
        if (!r.ok) {
          setUserToken(null);
          setCurrentUser(null);
          localStorage.removeItem(USER_TOKEN_KEY);
          return;
        }
        setCurrentUser((await r.json()) as UserPublic);
      })
      .catch(() => {
        // leave token until backend is reachable
      });
  }, [userToken]);

  // Verify saved admin session on mount
  useEffect(() => {
    if (!adminToken) return;
    fetch('/api/admin/me', {
      headers: { Authorization: `Bearer ${adminToken}` },
    })
      .then((r) => {
        if (!r.ok) {
          setAdminToken(null);
          setAdminUsername(null);
          localStorage.removeItem(ADMIN_TOKEN_KEY);
          localStorage.removeItem(ADMIN_USER_KEY);
        }
      })
      .catch(() => {
        // leave token until backend is reachable
      });
  }, [adminToken]);

  // Connect to FastAPI backend + WebSocket for real-time map updates
  useEffect(() => {
    let cancelled = false;
    let reconnectTimer: number | undefined;

    async function connect() {
      try {
        const res = await fetch('/api/health');
        if (!res.ok) throw new Error('Health check failed');
        const h = (await res.json()) as BackendHealth;
        if (cancelled) return;
        setHealth(h);
        setBackendOnline(true);

        const listRes = await fetch('/api/hazards');
        if (listRes.ok && !cancelled) {
          setReports((await listRes.json()) as HazardReport[]);
        }
        if (!cancelled) setIsLoading(false);

        const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
        const isLocal =
          window.location.hostname === 'localhost' ||
          window.location.hostname === '127.0.0.1';
        const wsUrl =
          import.meta.env.VITE_WS_URL ||
          (isLocal
            ? `${proto}://${window.location.host}/ws/hazards`
            : 'wss://routeshield-dquw.onrender.com/ws/hazards');
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          if (!cancelled) setWsConnected(true);
        };

        ws.onmessage = (evt) => {
          try {
            const msg = JSON.parse(evt.data);
            if (msg.type === 'snapshot' && Array.isArray(msg.payload)) {
              setReports(msg.payload);
            } else if (msg.type === 'hazard_created' && msg.payload) {
              const incoming = msg.payload as HazardReport;
              setReports((prev) =>
                prev.some((r) => r.id === incoming.id) ? prev : [incoming, ...prev]
              );
            } else if (msg.type === 'hazard_updated' && msg.payload) {
              const updated = msg.payload as HazardReport;
              setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
            } else if (msg.type === 'hazard_deleted' && msg.payload?.id) {
              setReports((prev) => prev.filter((r) => r.id !== msg.payload.id));
            }
          } catch {
            // ignore malformed event
          }
        };

        ws.onclose = () => {
          if (!cancelled) {
            setWsConnected(false);
            reconnectTimer = window.setTimeout(connect, 5000);
          }
        };

        ws.onerror = () => ws.close();
      } catch {
        if (!cancelled) {
          setBackendOnline(false);
          setWsConnected(false);
          setIsLoading(false);
          reconnectTimer = window.setTimeout(connect, 6000);
        }
      }
    }

    connect();
    return () => {
      cancelled = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, []);

  // Browser Geolocation API
  const requestGps = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsStatus('unavailable');
      setGpsError('Geolocation is not supported by your browser.');
      return;
    }
    setGpsStatus('requesting');
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserPosition({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp,
        });
        setGpsStatus('active');
      },
      (err) => {
        setGpsStatus(err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable');
        setGpsError(err.message || 'Location permission denied or unavailable.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 }
    );
  }, []);

  const stopGpsWatch = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsWatchingGps(false);
  }, []);

  const startGpsWatch = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsStatus('unavailable');
      setGpsError('Geolocation is not supported by your browser.');
      return;
    }
    stopGpsWatch();
    setGpsStatus('requesting');
    setGpsError(null);
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        setUserPosition({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp,
        });
        setGpsStatus('active');
      },
      (err) => {
        setGpsStatus(err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable');
        setGpsError(err.message || 'Unable to track GPS position.');
        setIsWatchingGps(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 2000 }
    );
    watchIdRef.current = id;
    setIsWatchingGps(true);
  }, [stopGpsWatch]);

  useEffect(() => () => stopGpsWatch(), [stopGpsWatch]);

  const submitReport = useCallback(
    async (input: HazardReportInput): Promise<{ report: HazardReport; deduplicated: boolean }> => {
      const fd = new FormData();
      fd.append('hazard_type', input.hazard_type);
      fd.append('latitude', String(input.latitude));
      fd.append('longitude', String(input.longitude));
      fd.append('source', 'community');
      fd.append('description', input.description);
      fd.append('location_accuracy', input.location_accuracy);
      if (input.imageFile) {
        fd.append('image', input.imageFile);
      }

      const res = await fetch('/api/hazards/upload', { method: 'POST', body: fd });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.detail || 'Failed to submit hazard report.');
      }
      const data = await res.json();
      const created = data.report as HazardReport;
      const deduplicated = Boolean(data.deduplicated);
      if (!deduplicated) {
        setReports((prev) => (prev.some((r) => r.id === created.id) ? prev : [created, ...prev]));
      }
      return { report: created, deduplicated };
    },
    []
  );

  const registerUser = useCallback(async (name: string, email: string, password: string) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.detail || 'Could not create account.');
    }
    const data = (await res.json()) as { token: string; user: UserPublic };
    setUserToken(data.token);
    setCurrentUser(data.user);
    localStorage.setItem(USER_TOKEN_KEY, data.token);
  }, []);

  const loginUser = useCallback(async (email: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.detail || 'Invalid email or password.');
    }
    const data = (await res.json()) as { token: string; user: UserPublic };
    setUserToken(data.token);
    setCurrentUser(data.user);
    localStorage.setItem(USER_TOKEN_KEY, data.token);
  }, []);

  const logoutUser = useCallback(async () => {
    if (userToken) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${userToken}` },
      }).catch(() => {});
    }
    setUserToken(null);
    setCurrentUser(null);
    localStorage.removeItem(USER_TOKEN_KEY);
  }, [userToken]);

  const loginAdmin = useCallback(async (username: string, password: string) => {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.detail || 'Invalid admin credentials.');
    }
    const data = (await res.json()) as { token: string; username: string };
    setAdminToken(data.token);
    setAdminUsername(data.username);
    localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
    localStorage.setItem(ADMIN_USER_KEY, data.username);
  }, []);

  const logoutAdmin = useCallback(async () => {
    if (adminToken) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => {});
    }
    setAdminToken(null);
    setAdminUsername(null);
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_USER_KEY);
  }, [adminToken]);

  const updateReportStatus = useCallback(
    async (id: string, status: ReportStatus, locationAccuracy?: LocationAccuracy) => {
      if (!adminToken) throw new Error('Admin login required.');
      const res = await fetch(`/api/hazards/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status, location_accuracy: locationAccuracy }),
      });
      if (res.status === 401) {
        await logoutAdmin();
        throw new Error('Session expired. Please sign in again.');
      }
      if (!res.ok) throw new Error('Failed to update report status.');
      const updated = (await res.json()) as HazardReport;
      setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    },
    [adminToken, logoutAdmin]
  );

  const deleteReport = useCallback(
    async (id: string) => {
      if (!adminToken) throw new Error('Admin login required.');
      const res = await fetch(`/api/hazards/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        await logoutAdmin();
        throw new Error('Session expired. Please sign in again.');
      }
      if (!res.ok) throw new Error('Failed to delete report.');
      setReports((prev) => prev.filter((r) => r.id !== id));
    },
    [adminToken, logoutAdmin]
  );

  return (
    <RouteShieldContext.Provider
      value={{
        page,
        setPage,
        reports,
        isLoading,
        refreshReports,
        submitReport,
        backendOnline,
        wsConnected,
        health,
        userPosition,
        gpsStatus,
        gpsError,
        requestGps,
        startGpsWatch,
        stopGpsWatch,
        isWatchingGps,
        userToken,
        currentUser,
        registerUser,
        loginUser,
        logoutUser,
        adminToken,
        adminUsername,
        loginAdmin,
        logoutAdmin,
        updateReportStatus,
        deleteReport,
        toasts,
        notify,
        dismissToast,
      }}
    >
      {children}
    </RouteShieldContext.Provider>
  );
};

export function useRouteShield(): RouteShieldContextValue {
  const ctx = useContext(RouteShieldContext);
  if (!ctx) throw new Error('useRouteShield must be used inside RouteShieldProvider');
  return ctx;
}
