# RouteShield — Real-Time Road Hazard Detection & Community Alert Platform

Full-stack road safety platform built with **React + TypeScript + Tailwind CSS + Leaflet/OpenStreetMap** on the frontend and **Python + FastAPI + WebSockets + SQLite** on the backend, with a pluggable **YOLO11n** detection interface and Firebase Firestore/Storage adapter stub.

## Supported Hazard Categories (Strictly 4 Classes)

1. `fallen_tree` — Fallen Tree
2. `landslide` — Landslide
3. `road_collapse` — Road Collapse
4. `stone_rock_on_road` — Stone / Rock on Road

## Important Transparency Notes

- **Demo / Mock Detection Mode**: Because custom YOLO11n weights are not currently loaded, all AI detections are explicitly labeled **DEMO/MOCK** and are not real AI predictions.
- **Approximate GPS**: Browser GPS captures the camera/reporting device's position rather than the exact location of a distant hazard. Reports are labeled `approximate` unless confirmed manually on the map or by an admin.
- **Simulated Demo Records**: Sample data is explicitly marked `SIMULATED` and can be cleared with one click from the Hazard Map or Admin Dashboard.
- **Driver Alert Prototype Disclaimer**: Proximity alerts use straight-line Haversine distance and browser geolocation — this is a prototype warning interface, **not** a certified navigation or collision-avoidance system.

## Architecture

```
RouteShield-ai/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI REST + WebSocket server
│   │   ├── models.py            # Pydantic schema matching exact hazard data model
│   │   ├── database.py          # SQLite repository + Haversine deduplication
│   │   ├── detector.py          # BaseHazardDetector, YOLO11nHazardDetector & MockHazardDetector
│   │   └── firebase_adapter.py  # Optional Firebase Firestore/Storage stub
│   ├── uploads/                 # Stored evidence images
│   ├── weights/                 # Place custom `RouteShield_yolo11n.pt` here
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── layout/AppShell.tsx
    │   │   ├── map/HazardMapView.tsx
    │   │   ├── ui/Badges.tsx
    │   │   └── views/
    │   │       ├── OverviewView.tsx
    │   │       ├── LiveDetectionView.tsx
    │   │       ├── HazardMapPage.tsx
    │   │       ├── ReportHazardView.tsx
    │   │       ├── DriverAlertsView.tsx
    │   │       └── AdminDashboardView.tsx
    │   ├── context/RouteShieldContext.tsx
    │   ├── lib/ (constants.ts, geo.ts, mockData.ts)
    │   └── types/hazard.ts
    └── package.json
```

## Quick Start

### 1. Start the FastAPI Backend

```powershell
cd backend
python -m uvicorn app.main:app --reload --port 8000
```

> On this machine, Python 3.10 is located at:
> `C:\Users\manas\AppData\Local\Programs\Python\Python310\python.exe`

### 2. Start the Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open these links to view our project :
Frontend (Vercel): https://route-shield-flame.vercel.app/
Backend (Render): https://routeshield-dquw.onrender.com
Health check: https://routeshield-dquw.onrender.com/api/health
API Docs: https://routeshield-dquw.onrender.com/docs


### 3. Login Credentials for admin

username : admin 
password : RouteShield123

> If the FastAPI backend is not running, the frontend automatically operates in **Simulated Local Mode** using `localStorage` + `BroadcastChannel` for live multi-tab synchronization.

### 4. Plugging in Custom YOLO11n Weights Later

```powershell
pip install ultralytics
# Copy your trained weights to:
#   backend/weights/RouteShield_yolo11n.pt
# Restart uvicorn — backend switches automatically to mode="yolo11n_live".
```

