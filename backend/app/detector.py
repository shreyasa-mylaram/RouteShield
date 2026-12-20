"""
RouteShield — Real YOLO Model Adapter.

Supported custom model classes ONLY:
  0: fallen_tree         -> Fallen Tree
  1: landslide           -> Landslide
  2: road_collapse       -> Road Collapse
  3: stone_rock_on_road  -> Stone

When custom weights (`backend/weights/RouteShield_yolo11n.pt` or
`RouteShield_WEIGHTS_PATH`) or `ultralytics` are not available, this module
returns an honest `configured=False, status="not_configured", detections=[]`
response. It NEVER fabricates fake AI predictions.
"""

from __future__ import annotations

import os
import time
import uuid
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from pathlib import Path
from typing import List

from .models import BoundingBox, DetectionItem, DetectionResponse, HAZARD_LABELS, HazardType

CLASS_MAP: dict[int, HazardType] = {
    0: HazardType.FALLEN_TREE,
    1: HazardType.LANDSLIDE,
    2: HazardType.ROAD_COLLAPSE,
    3: HazardType.STONE,
}

DEFAULT_WEIGHTS_PATH = Path(__file__).resolve().parent.parent / "weights" / "RouteShield_yolo11n.pt"


class BaseHazardDetector(ABC):
    configured: bool
    model_name: str
    weights_path: Path

    @abstractmethod
    def detect(self, image_bytes: bytes, conf_threshold: float = 0.35) -> DetectionResponse:
        raise NotImplementedError


class YOLO11nHazardDetector(BaseHazardDetector):
    """Runs real Ultralytics YOLO inference using custom trained weights."""

    configured = True
    model_name = "Ultralytics YOLO (Custom RouteShield Model)"

    def __init__(self, weights_path: Path):
        from ultralytics import YOLO  # type: ignore

        self.weights_path = weights_path
        self.model = YOLO(str(weights_path))

    def detect(self, image_bytes: bytes, conf_threshold: float = 0.35) -> DetectionResponse:
        import cv2  # type: ignore
        import numpy as np  # type: ignore

        start = time.perf_counter()
        arr = np.frombuffer(image_bytes, dtype=np.uint8)
        frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if frame is None:
            raise ValueError("Unable to decode image file.")

        height, width = frame.shape[:2]
        results = self.model.predict(source=frame, conf=conf_threshold, verbose=False)
        detections: List[DetectionItem] = []
        now_iso = datetime.now(timezone.utc).isoformat()

        for result in results:
            if result.boxes is None:
                continue
            for box in result.boxes:
                cls_id = int(box.cls[0].item())
                if cls_id not in CLASS_MAP:
                    continue
                hazard_type = CLASS_MAP[cls_id]
                conf = float(box.conf[0].item())
                x1, y1, x2, y2 = box.xyxy[0].tolist()
                bx = max(0.0, min(1.0, x1 / width))
                by = max(0.0, min(1.0, y1 / height))
                bw = max(0.0, min(1.0 - bx, (x2 - x1) / width))
                bh = max(0.0, min(1.0 - by, (y2 - y1) / height))
                detections.append(
                    DetectionItem(
                        id=f"det-{uuid.uuid4().hex[:8]}",
                        hazard_type=hazard_type,
                        label=HAZARD_LABELS[hazard_type.value],
                        confidence=round(conf, 4),
                        bbox=BoundingBox(
                            x=round(bx, 4),
                            y=round(by, 4),
                            w=round(bw, 4),
                            h=round(bh, 4),
                        ),
                        timestamp=now_iso,
                    )
                )

        elapsed_ms = (time.perf_counter() - start) * 1000.0
        return DetectionResponse(
            configured=True,
            status="ready",
            model_name=self.model_name,
            weights_found=True,
            inference_ms=round(elapsed_ms, 2),
            image_width=width,
            image_height=height,
            detections=detections,
            notice=(
                f"Detected {len(detections)} hazard(s)."
                if detections
                else "No supported road hazard detected above confidence threshold."
            ),
        )


class UnconfiguredDetector(BaseHazardDetector):
    """Returned honestly when custom YOLO weights or ultralytics are absent."""

    configured = False
    model_name = "Not Configured"

    def __init__(self, weights_path: Path, reason: str):
        self.weights_path = weights_path
        self.reason = reason

    def detect(self, image_bytes: bytes, conf_threshold: float = 0.35) -> DetectionResponse:
        return DetectionResponse(
            configured=False,
            status="not_configured",
            model_name=self.model_name,
            weights_found=self.weights_path.exists(),
            detections=[],
            notice=self.reason,
        )


def build_detector() -> BaseHazardDetector:
    env_path = os.environ.get("RouteShield_WEIGHTS_PATH")
    weights_path = Path(env_path) if env_path else DEFAULT_WEIGHTS_PATH
    if not weights_path.exists():
        return UnconfiguredDetector(
            weights_path,
            (
                "Detection model is not configured. Place your trained YOLO weights at "
                f"backend/weights/{weights_path.name} (or set RouteShield_WEIGHTS_PATH) and "
                "install ultralytics, then restart the backend."
            ),
        )
    try:
        return YOLO11nHazardDetector(weights_path)
    except Exception as exc:
        return UnconfiguredDetector(
            weights_path,
            f"Custom model weights were found but could not be loaded: {exc}",
        )
