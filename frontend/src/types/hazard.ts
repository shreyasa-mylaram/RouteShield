export type HazardType =
  | 'fallen_tree'
  | 'landslide'
  | 'road_collapse'
  | 'stone_rock_on_road';

export type ReportSource = 'AI' | 'community';

export type ReportStatus = 'pending' | 'under_review' | 'verified' | 'rejected';

export type LocationAccuracy = 'approximate' | 'confirmed';

export type PageRoute = 'map' | 'detect' | 'report' | 'user_login' | 'admin';

export interface UserPublic {
  id: string;
  name: string;
  email: string;
  created_at: string;
}

export interface HazardReport {
  id: string;
  hazard_type: HazardType;
  latitude: number;
  longitude: number;
  timestamp: string;
  source: ReportSource;
  confidence: number | null;
  image_url: string | null;
  description: string;
  status: ReportStatus;
  location_accuracy: LocationAccuracy;
  is_simulated?: boolean;
  distance_m?: number | null;
}

export interface HazardReportInput {
  hazard_type: HazardType;
  latitude: number;
  longitude: number;
  imageFile?: File | null;
  description: string;
  location_accuracy: LocationAccuracy;
}

export interface BoundingBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DetectionItem {
  id: string;
  hazard_type: HazardType;
  label: string;
  confidence: number;
  bbox: BoundingBox;
  timestamp: string;
}

export interface DetectionResponse {
  configured: boolean;
  status: 'ready' | 'not_configured';
  model_name: string;
  weights_found: boolean;
  inference_ms: number | null;
  image_width: number | null;
  image_height: number | null;
  detections: DetectionItem[];
  notice: string;
}

export interface GeoPosition {
  lat: number;
  lng: number;
  accuracy?: number;
  timestamp: number;
}

export interface BackendHealth {
  status: string;
  service: string;
  detector_configured: boolean;
  model_name: string;
  weights_found: boolean;
  supported_classes: HazardType[];
  ws_clients: number;
  storage: string;
}

export interface ToastNotice {
  id: string;
  kind: 'info' | 'success' | 'warning' | 'error';
  message: string;
}
