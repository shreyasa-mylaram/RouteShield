from __future__ import annotations

import hmac
import json
import os
import secrets
import uuid
from pathlib import Path
from typing import Dict, List, Optional, Set

from fastapi import (
    Depends,
    FastAPI,
    File,
    Form,
    Header,
    HTTPException,
    Query,
    UploadFile,
    WebSocket,
    WebSocketDisconnect,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .database import (
    authenticate_user,
    compute_stats,
    create_report,
    create_session,
    create_user,
    delete_report,
    delete_session,
    get_report,
    get_session,
    get_user_by_id,
    init_db,
    list_reports,
    update_report_status,
)
from .detector import build_detector
from .models import (
    AdminLoginRequest,
    AdminLoginResponse,
    DashboardStats,
    DetectionResponse,
    HazardReport,
    HazardReportCreate,
    HazardStatusUpdate,
    HazardType,
    LocationAccuracy,
    ReportSource,
    UserAuthResponse,
    UserLoginRequest,
    UserPublic,
    UserRegisterRequest,
)

UPLOADS_DIR = Path(__file__).resolve().parent.parent / "uploads"
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)

ADMIN_USERNAME = os.environ.get("RouteShield_ADMIN_USERNAME", "admin")
ADMIN_PASSWORD = os.environ.get("RouteShield_ADMIN_PASSWORD", "RouteShield123")

# Sessions are persisted in SQLite (`sessions` table) so logins survive restarts.

app = FastAPI(
    title="RouteShield API",
    version="2.0.0",
    description="Simple road hazard mapping, real YOLO detection, community reporting, and admin moderation backend.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")

detector = build_detector()


class ConnectionManager:
    def __init__(self) -> None:
        self.active: Set[WebSocket] = set()

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self.active.add(ws)

    def disconnect(self, ws: WebSocket) -> None:
        self.active.discard(ws)

    async def broadcast(self, event_type: str, payload: object) -> None:
        message = json.dumps({"type": event_type, "payload": payload})
        stale: List[WebSocket] = []
        for ws in list(self.active):
            try:
                await ws.send_text(message)
            except Exception:
                stale.append(ws)
        for ws in stale:
            self.disconnect(ws)


ws_manager = ConnectionManager()


@app.on_event("startup")
def on_startup() -> None:
    init_db()


def _save_upload(file: UploadFile, content: bytes) -> str:
    ext = Path(file.filename or "evidence.jpg").suffix.lower()
    if ext not in {".jpg", ".jpeg", ".png", ".webp", ".gif"}:
        ext = ".jpg"
    filename = f"{uuid.uuid4().hex}{ext}"
    dest = UPLOADS_DIR / filename
    dest.write_bytes(content)
    return f"/uploads/{filename}"


def require_admin(authorization: Optional[str] = Header(default=None)) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Admin authentication required.")
    token = authorization.removeprefix("Bearer ").strip()
    username = get_session(token, "admin")
    if not username:
        raise HTTPException(status_code=401, detail="Invalid or expired admin session.")
    return username


@app.get("/api/health")
def health_check() -> dict:
    return {
        "status": "ok",
        "service": "RouteShield Backend",
        "detector_configured": detector.configured,
        "model_name": detector.model_name,
        "weights_found": detector.weights_path.exists(),
        "supported_classes": [ht.value for ht in HazardType],
        "ws_clients": len(ws_manager.active),
        "storage": "sqlite_local (Firebase Firestore adapter ready)",
    }


@app.post("/api/admin/login", response_model=AdminLoginResponse)
def admin_login(body: AdminLoginRequest) -> AdminLoginResponse:
    valid_user = hmac.compare_digest(body.username.strip(), ADMIN_USERNAME)
    valid_pass = hmac.compare_digest(body.password, ADMIN_PASSWORD)
    if not (valid_user and valid_pass):
        raise HTTPException(status_code=401, detail="Invalid username or password.")
    token = secrets.token_urlsafe(32)
    create_session(token, "admin", ADMIN_USERNAME)
    return AdminLoginResponse(token=token, username=ADMIN_USERNAME)


@app.post("/api/admin/logout")
def admin_logout(authorization: Optional[str] = Header(default=None)) -> dict:
    if authorization and authorization.startswith("Bearer "):
        token = authorization.removeprefix("Bearer ").strip()
        delete_session(token)
    return {"ok": True}


@app.get("/api/admin/me")
def admin_me(username: str = Depends(require_admin)) -> dict:
    return {"username": username, "authenticated": True}


def require_user(authorization: Optional[str] = Header(default=None)) -> UserPublic:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="User authentication required.")
    token = authorization.removeprefix("Bearer ").strip()
    user_id = get_session(token, "user")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid or expired user session.")
    user = get_user_by_id(user_id)
    if not user:
        raise HTTPException(status_code=401, detail="User account not found.")
    return UserPublic(**user)


@app.post("/api/auth/register", response_model=UserAuthResponse)
def user_register(body: UserRegisterRequest) -> UserAuthResponse:
    try:
        user = create_user(body.name, body.email, body.password)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    token = secrets.token_urlsafe(32)
    create_session(token, "user", user["id"])
    return UserAuthResponse(token=token, user=UserPublic(**user))


@app.post("/api/auth/login", response_model=UserAuthResponse)
def user_login(body: UserLoginRequest) -> UserAuthResponse:
    user = authenticate_user(body.email, body.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    token = secrets.token_urlsafe(32)
    create_session(token, "user", user["id"])
    return UserAuthResponse(token=token, user=UserPublic(**user))


@app.post("/api/auth/logout")
def user_logout(authorization: Optional[str] = Header(default=None)) -> dict:
    if authorization and authorization.startswith("Bearer "):
        token = authorization.removeprefix("Bearer ").strip()
        delete_session(token)
    return {"ok": True}


@app.get("/api/auth/me", response_model=UserPublic)
def user_me(user: UserPublic = Depends(require_user)) -> UserPublic:
    return user


@app.get("/api/stats", response_model=DashboardStats)
def get_stats() -> DashboardStats:
    return compute_stats()


@app.get("/api/hazards", response_model=List[HazardReport])
def get_hazards(
    hazard_type: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    lat: Optional[float] = Query(default=None),
    lng: Optional[float] = Query(default=None),
    radius_m: Optional[float] = Query(default=None),
) -> List[HazardReport]:
    return list_reports(hazard_type=hazard_type, status=status, lat=lat, lng=lng, radius_m=radius_m)


@app.get("/api/hazards/{report_id}", response_model=HazardReport)
def get_hazard(report_id: str) -> HazardReport:
    report = get_report(report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Hazard report not found.")
    return report


@app.post("/api/hazards")
async def post_hazard_json(payload: HazardReportCreate) -> dict:
    report, deduplicated = create_report(payload)
    await ws_manager.broadcast("hazard_created", report.model_dump())
    return {"report": report.model_dump(), "deduplicated": deduplicated}


@app.post("/api/hazards/upload")
async def post_hazard_multipart(
    hazard_type: HazardType = Form(...),
    latitude: float = Form(...),
    longitude: float = Form(...),
    source: ReportSource = Form(ReportSource.COMMUNITY),
    confidence: Optional[float] = Form(None),
    description: str = Form(""),
    location_accuracy: LocationAccuracy = Form(LocationAccuracy.APPROXIMATE),
    is_simulated: bool = Form(False),
    image: Optional[UploadFile] = File(None),
) -> dict:
    image_url: Optional[str] = None
    if image is not None:
        raw = await image.read()
        if raw:
            image_url = _save_upload(image, raw)

    payload = HazardReportCreate(
        hazard_type=hazard_type,
        latitude=latitude,
        longitude=longitude,
        source=source,
        confidence=confidence,
        image_url=image_url,
        description=description,
        location_accuracy=location_accuracy,
        is_simulated=is_simulated,
    )
    report, deduplicated = create_report(payload)
    await ws_manager.broadcast("hazard_created", report.model_dump())
    return {"report": report.model_dump(), "deduplicated": deduplicated}


@app.patch("/api/hazards/{report_id}/status", response_model=HazardReport)
async def patch_hazard_status(
    report_id: str,
    body: HazardStatusUpdate,
    _admin: str = Depends(require_admin),
) -> HazardReport:
    existing = get_report(report_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Hazard report not found.")
    updated = update_report_status(report_id, body.status, body.location_accuracy)
    assert updated is not None
    await ws_manager.broadcast("hazard_updated", updated.model_dump())
    return updated


@app.delete("/api/hazards/{report_id}")
async def remove_hazard(
    report_id: str,
    _admin: str = Depends(require_admin),
) -> dict:
    deleted = delete_report(report_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Hazard report not found.")
    await ws_manager.broadcast("hazard_deleted", {"id": report_id})
    return {"deleted": True, "id": report_id}


@app.post("/api/detect", response_model=DetectionResponse)
async def detect_hazards(
    file: UploadFile = File(...),
    conf_threshold: float = Form(0.20),
) -> DetectionResponse:
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Empty image uploaded.")
    try:
        return detector.detect(content, conf_threshold=conf_threshold)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.websocket("/ws/hazards")
async def websocket_hazards(ws: WebSocket) -> None:
    await ws_manager.connect(ws)
    try:
        snapshot = [r.model_dump() for r in list_reports()]
        await ws.send_text(json.dumps({"type": "snapshot", "payload": snapshot}))
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(ws)
    except Exception:
        ws_manager.disconnect(ws)
