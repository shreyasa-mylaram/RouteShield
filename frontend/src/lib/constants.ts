import { HazardType, ReportStatus } from '../types/hazard';

export interface HazardMeta {
  id: HazardType;
  label: string;
  color: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  description: string;
  svgPath: string;
}

/**
 * Strictly the 4 custom YOLO model classes.
 * Semantic hazard colors remain consistent across Forest Light & Dark themes:
 *   Critical = Red | High = Orange | Medium = Amber | Low = Yellow | Safe = Green | Info = Blue
 */
export const HAZARD_TYPES: HazardType[] = [
  'fallen_tree',
  'landslide',
  'road_collapse',
  'stone_rock_on_road',
];

export const HAZARD_META: Record<HazardType, HazardMeta> = {
  fallen_tree: {
    id: 'fallen_tree',
    label: 'Fallen Tree',
    color: '#EAB308', // Medium — Warm Autumn Gold
    bgClass: 'bg-[var(--rs-medium-bg)]',
    textClass: 'text-[var(--rs-medium)]',
    borderClass: 'border-[#EAB308]/50',
    description: 'Tree trunk or large branch blocking the road.',
    svgPath:
      '<path d="M12 2L7 10h3l-4 7h12l-4-7h3L12 2z" fill="currentColor" opacity="0.95"/><rect x="10.8" y="17" width="2.4" height="5" rx="0.6" fill="currentColor"/>',
  },
  landslide: {
    id: 'landslide',
    label: 'Landslide',
    color: '#D97706', // High — Earth Amber / Ochre
    bgClass: 'bg-[var(--rs-high-bg)]',
    textClass: 'text-[var(--rs-high)]',
    borderClass: 'border-[#D97706]/50',
    description: 'Mud, soil, or slope debris across the roadway.',
    svgPath:
      '<path d="M3 19L11 5l4 7 6 7H3z" fill="currentColor" opacity="0.9"/><circle cx="17.5" cy="9.5" r="1.7" fill="currentColor"/><circle cx="19.5" cy="13" r="1.3" fill="currentColor"/>',
  },
  road_collapse: {
    id: 'road_collapse',
    label: 'Road Collapse',
    color: '#DC2626', // Critical — Red
    bgClass: 'bg-[var(--rs-critical-bg)]',
    textClass: 'text-[var(--rs-critical)]',
    borderClass: 'border-[#DC2626]/50',
    description: 'Subsided carriageway, cave-in, or structural failure.',
    svgPath:
      '<path d="M2 14h6l2.5 5 3-6 2.5 3H22v3H2v-5z" fill="currentColor"/><path d="M12 3L8 9h8l-4-6z" fill="currentColor" opacity="0.9"/>',
  },
  stone_rock_on_road: {
    id: 'stone_rock_on_road',
    label: 'Stone',
    color: '#2563EB', // Info — Blue
    bgClass: 'bg-[var(--rs-info-bg)]',
    textClass: 'text-[var(--rs-info)]',
    borderClass: 'border-[#2563EB]/50',
    description: 'Rocks, boulders, or fallen stones on the road.',
    svgPath:
      '<path d="M5 18l2-8 6-3 5 4 1 7H5z" fill="currentColor" opacity="0.92"/><circle cx="18.5" cy="17" r="2.2" fill="currentColor" opacity="0.85"/>',
  },
};

export const REPORT_STATUSES: ReportStatus[] = [
  'pending',
  'under_review',
  'verified',
  'rejected',
];

export const STATUS_META: Record<
  ReportStatus,
  { label: string; bgClass: string; textClass: string; borderClass: string; dotColor: string }
> = {
  pending: {
    label: 'Pending',
    bgClass: 'bg-[var(--rs-medium-bg)]',
    textClass: 'text-[var(--rs-medium)]',
    borderClass: 'border-[#D97706]/50',
    dotColor: '#D97706',
  },
  under_review: {
    label: 'Under Review',
    bgClass: 'bg-[var(--rs-info-bg)]',
    textClass: 'text-[var(--rs-info)]',
    borderClass: 'border-[#2563EB]/50',
    dotColor: '#2563EB',
  },
  verified: {
    label: 'Verified',
    bgClass: 'bg-[var(--rs-safe-bg)]',
    textClass: 'text-[var(--rs-safe)]',
    borderClass: 'border-[#107A4B]/50',
    dotColor: '#107A4B',
  },
  rejected: {
    label: 'Rejected',
    bgClass: 'bg-[var(--rs-surface-muted)]',
    textClass: 'text-[var(--rs-text-secondary)]',
    borderClass: 'border-[var(--rs-border-strong)]',
    dotColor: '#64748B',
  },
};
