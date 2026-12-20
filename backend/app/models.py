from __future__ import annotations

from enum import Enum
from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class HazardType(str, Enum):
    FALLEN_TREE = "fallen_tree"
    LANDSLIDE = "landslide"
    ROAD_COLLAPSE = "road_collapse"
    STONE = "stone_rock_on_road"


HAZARD_LABELS: dict[str, str] = {
    HazardType.FALLEN_TREE.value: "Fallen Tree",
    HazardType.LANDSLIDE.value: "Landslide",
    HazardType.ROAD_COLLAPSE.value: "Road Collapse",
    HazardType.STONE.value: "Stone",
}


class ReportSource(str, Enum):
    AI = "AI"
    COMMUNITY = "community"


class ReportStatus(str, Enum):
    PENDING = "pending"
    UNDER_REVIEW = "under_review"
    VERIFIED = "verified"
    REJECTED = "rejected"


class LocationAccuracy(str, Enum):
    APPROXIMATE = "approximate"
    CONFIRMED = "confirmed"


class HazardReportCreate(BaseModel):
    hazard_type: HazardType
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    source: ReportSource = ReportSource.COMMUNITY
    confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    image_url: Optional[str] = None
    description: str = Field(default="", max_length=1000)
    location_accuracy: LocationAccuracy = LocationAccuracy.APPROXIMATE
    is_simulated: bool = False


class HazardStatusUpdate(BaseModel):
    status: ReportStatus
    location_accuracy: Optional[LocationAccuracy] = None


class HazardReport(BaseModel):
    id: str
    hazard_type: HazardType
    latitude: float
    longitude: float
    timestamp: str
    source: ReportSource
    confidence: Optional[float] = None
    image_url: Optional[str] = None
    description: str = ""
    status: ReportStatus = ReportStatus.PENDING
    location_accuracy: LocationAccuracy = LocationAccuracy.APPROXIMATE
    is_simulated: bool = False
    distance_m: Optional[float] = None


class BoundingBox(BaseModel):
    x: float = Field(..., ge=0.0, le=1.0)
    y: float = Field(..., ge=0.0, le=1.0)
    w: float = Field(..., ge=0.0, le=1.0)
    h: float = Field(..., ge=0.0, le=1.0)


class DetectionItem(BaseModel):
    id: str
    hazard_type: HazardType
    label: str
    confidence: float = Field(..., ge=0.0, le=1.0)
    bbox: BoundingBox
    timestamp: str


class DetectionResponse(BaseModel):
    configured: bool
    status: Literal["ready", "not_configured"]
    model_name: str
    weights_found: bool
    inference_ms: Optional[float] = None
    image_width: Optional[int] = None
    image_height: Optional[int] = None
    detections: List[DetectionItem]
    notice: str


class AdminLoginRequest(BaseModel):
    username: str
    password: str


class AdminLoginResponse(BaseModel):
    token: str
    username: str


class UserRegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=80)
    email: str = Field(..., min_length=5, max_length=120)
    password: str = Field(..., min_length=6, max_length=128)


class UserLoginRequest(BaseModel):
    email: str
    password: str


class UserPublic(BaseModel):
    id: str
    name: str
    email: str
    created_at: str


class UserAuthResponse(BaseModel):
    token: str
    user: UserPublic


class DashboardStats(BaseModel):
    total: int
    pending: int
    under_review: int
    verified: int
    rejected: int
    simulated_count: int
    by_category: dict[str, int]
