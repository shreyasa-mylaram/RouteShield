"""
RouteShield — SQLite Repository (Firebase Firestore adapter compatible).

Stores hazard reports persistently with real GPS coordinates, photo URLs,
timestamps, descriptions, and admin review statuses.
"""

from __future__ import annotations

import hashlib
import hmac
import math
import secrets
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Iterator, List, Optional, Tuple

from .models import (
    DashboardStats,
    HazardReport,
    HazardReportCreate,
    HazardType,
    LocationAccuracy,
    ReportSource,
    ReportStatus,
)

DB_PATH = Path(__file__).resolve().parent.parent / "RouteShield.db"


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    earth_radius_m = 6_371_000.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)
    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return earth_radius_m * c


@contextmanager
def get_conn() -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db() -> None:
    with get_conn() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS hazard_reports (
                id TEXT PRIMARY KEY,
                hazard_type TEXT NOT NULL,
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                timestamp TEXT NOT NULL,
                source TEXT NOT NULL,
                confidence REAL,
                image_url TEXT,
                description TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'pending',
                location_accuracy TEXT NOT NULL DEFAULT 'approximate',
                is_simulated INTEGER NOT NULL DEFAULT 0
            )
            """
        )
        # Migrate legacy 'resolved' rows cleanly if present
        conn.execute(
            "UPDATE hazard_reports SET status = 'verified' WHERE status = 'resolved'"
        )
        conn.execute("CREATE INDEX IF NOT EXISTS idx_hazard_status ON hazard_reports(status)")
        conn.execute("CREATE INDEX IF NOT EXISTS idx_hazard_type ON hazard_reports(hazard_type)")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users(email)")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                role TEXT NOT NULL,
                subject_id TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )


def _row_to_report(
    row: sqlite3.Row,
    ref_lat: Optional[float] = None,
    ref_lng: Optional[float] = None,
) -> HazardReport:
    dist: Optional[float] = None
    if ref_lat is not None and ref_lng is not None:
        dist = round(haversine_meters(ref_lat, ref_lng, float(row["latitude"]), float(row["longitude"])), 1)
    raw_status = row["status"]
    if raw_status not in {s.value for s in ReportStatus}:
        raw_status = ReportStatus.PENDING.value
    return HazardReport(
        id=row["id"],
        hazard_type=HazardType(row["hazard_type"]),
        latitude=float(row["latitude"]),
        longitude=float(row["longitude"]),
        timestamp=row["timestamp"],
        source=ReportSource(row["source"]),
        confidence=float(row["confidence"]) if row["confidence"] is not None else None,
        image_url=row["image_url"],
        description=row["description"] or "",
        status=ReportStatus(raw_status),
        location_accuracy=LocationAccuracy(row["location_accuracy"]),
        is_simulated=bool(row["is_simulated"]),
        distance_m=dist,
    )


def list_reports(
    hazard_type: Optional[str] = None,
    status: Optional[str] = None,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    radius_m: Optional[float] = None,
) -> List[HazardReport]:
    clauses: List[str] = []
    params: List[object] = []

    if hazard_type and hazard_type != "all":
        clauses.append("hazard_type = ?")
        params.append(hazard_type)
    if status and status != "all":
        clauses.append("status = ?")
        params.append(status)

    where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    query = f"SELECT * FROM hazard_reports {where} ORDER BY timestamp DESC"

    with get_conn() as conn:
        rows = conn.execute(query, params).fetchall()

    reports = [_row_to_report(r, lat, lng) for r in rows]
    if radius_m is not None and lat is not None and lng is not None:
        reports = [r for r in reports if r.distance_m is not None and r.distance_m <= radius_m]
        reports.sort(key=lambda r: r.distance_m if r.distance_m is not None else float("inf"))
    return reports


def get_report(report_id: str) -> Optional[HazardReport]:
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM hazard_reports WHERE id = ?", (report_id,)).fetchone()
    return _row_to_report(row) if row else None


DEDUP_RADIUS_M = 50.0


def create_report(payload: HazardReportCreate) -> Tuple[HazardReport, bool]:
    # Prevent duplicate reports of the same hazard type within DEDUP_RADIUS_M
    with get_conn() as conn:
        existing_rows = conn.execute(
            """
            SELECT * FROM hazard_reports
            WHERE hazard_type = ? AND status != ?
            """,
            (payload.hazard_type.value, ReportStatus.REJECTED.value),
        ).fetchall()

    for row in existing_rows:
        dist = haversine_meters(
            payload.latitude,
            payload.longitude,
            float(row["latitude"]),
            float(row["longitude"]),
        )
        if dist <= DEDUP_RADIUS_M:
            return _row_to_report(row), True

    report_id = f"RG-{uuid.uuid4().hex[:8].upper()}"
    now_iso = datetime.now(timezone.utc).isoformat()
    confidence = payload.confidence if payload.source == ReportSource.AI else None

    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO hazard_reports (
                id, hazard_type, latitude, longitude, timestamp, source,
                confidence, image_url, description, status, location_accuracy, is_simulated
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                report_id,
                payload.hazard_type.value,
                payload.latitude,
                payload.longitude,
                now_iso,
                payload.source.value,
                confidence,
                payload.image_url,
                payload.description.strip(),
                ReportStatus.PENDING.value,
                payload.location_accuracy.value,
                1 if payload.is_simulated else 0,
            ),
        )

    created = get_report(report_id)
    assert created is not None
    return created, False


def update_report_status(
    report_id: str,
    status: ReportStatus,
    location_accuracy: Optional[LocationAccuracy] = None,
) -> Optional[HazardReport]:
    with get_conn() as conn:
        if location_accuracy is not None:
            conn.execute(
                "UPDATE hazard_reports SET status = ?, location_accuracy = ? WHERE id = ?",
                (status.value, location_accuracy.value, report_id),
            )
        else:
            conn.execute(
                "UPDATE hazard_reports SET status = ? WHERE id = ?",
                (status.value, report_id),
            )
    return get_report(report_id)


def delete_report(report_id: str) -> bool:
    with get_conn() as conn:
        cur = conn.execute("DELETE FROM hazard_reports WHERE id = ?", (report_id,))
        return cur.rowcount > 0


def compute_stats() -> DashboardStats:
    with get_conn() as conn:
        rows = conn.execute("SELECT hazard_type, status, is_simulated FROM hazard_reports").fetchall()

    by_category = {ht.value: 0 for ht in HazardType}
    pending = 0
    under_review = 0
    verified = 0
    rejected = 0
    simulated = 0

    for row in rows:
        ht = row["hazard_type"]
        if ht in by_category:
            by_category[ht] += 1
        st = row["status"]
        if st == ReportStatus.PENDING.value:
            pending += 1
        elif st == ReportStatus.UNDER_REVIEW.value:
            under_review += 1
        elif st == ReportStatus.VERIFIED.value:
            verified += 1
        elif st == ReportStatus.REJECTED.value:
            rejected += 1
        if row["is_simulated"]:
            simulated += 1

    return DashboardStats(
        total=len(rows),
        pending=pending,
        under_review=under_review,
        verified=verified,
        rejected=rejected,
        simulated_count=simulated,
        by_category=by_category,
    )


def _hash_password(password: str, salt: Optional[str] = None) -> str:
    salt_hex = salt or secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        bytes.fromhex(salt_hex),
        100_000,
    )
    return f"{salt_hex}${dk.hex()}"


def _verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt_hex, expected_hex = stored_hash.split("$", 1)
    except ValueError:
        return False
    actual = _hash_password(password, salt_hex).split("$", 1)[1]
    return hmac.compare_digest(actual, expected_hex)


def create_user(name: str, email: str, password: str) -> dict:
    user_id = f"USR-{uuid.uuid4().hex[:8].upper()}"
    normalized_email = email.strip().lower()
    now_iso = datetime.now(timezone.utc).isoformat()
    pw_hash = _hash_password(password)
    with get_conn() as conn:
        existing = conn.execute(
            "SELECT id FROM users WHERE email = ?", (normalized_email,)
        ).fetchone()
        if existing:
            raise ValueError("An account with this email already exists.")
        conn.execute(
            """
            INSERT INTO users (id, name, email, password_hash, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (user_id, name.strip(), normalized_email, pw_hash, now_iso),
        )
    return {
        "id": user_id,
        "name": name.strip(),
        "email": normalized_email,
        "created_at": now_iso,
    }


def authenticate_user(email: str, password: str) -> Optional[dict]:
    normalized_email = email.strip().lower()
    with get_conn() as conn:
        row = conn.execute(
            "SELECT id, name, email, password_hash, created_at FROM users WHERE email = ?",
            (normalized_email,),
        ).fetchone()
    if not row:
        return None
    if not _verify_password(password, row["password_hash"]):
        return None
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "created_at": row["created_at"],
    }


def create_session(token: str, role: str, subject_id: str) -> None:
    now_iso = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO sessions (token, role, subject_id, created_at)
            VALUES (?, ?, ?, ?)
            """,
            (token, role, subject_id, now_iso),
        )


def get_session(token: str, role: str) -> Optional[str]:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT subject_id FROM sessions WHERE token = ? AND role = ?",
            (token, role),
        ).fetchone()
    return str(row["subject_id"]) if row else None


def delete_session(token: str) -> None:
    with get_conn() as conn:
        conn.execute("DELETE FROM sessions WHERE token = ?", (token,))


def get_user_by_id(user_id: str) -> Optional[dict]:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT id, name, email, created_at FROM users WHERE id = ?",
            (user_id,),
        ).fetchone()
    if not row:
        return None
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "created_at": row["created_at"],
    }


def create_session(token: str, role: str, subject_id: str) -> None:
    now_iso = datetime.now(timezone.utc).isoformat()
    with get_conn() as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO sessions (token, role, subject_id, created_at)
            VALUES (?, ?, ?, ?)
            """,
            (token, role, subject_id, now_iso),
        )


def get_session(token: str, role: str) -> Optional[str]:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT subject_id FROM sessions WHERE token = ? AND role = ?",
            (token, role),
        ).fetchone()
    return str(row["subject_id"]) if row else None


def delete_session(token: str) -> None:
    with get_conn() as conn:
        conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
