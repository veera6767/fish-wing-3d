export type CameraPreset =
  | 'fit'
  | 'top'
  | 'side'
  | 'front'
  | 'servo-bay'
  | 'wing-hub';

export type WingPartId =
  | 'fuselage-upper'
  | 'fuselage-lower'
  | 'belly-pad'
  | 'rear-posts'
  | 'servos'
  | 'drive-linkage'
  | 'wing-hubs'
  | 'carbon-rods'
  | 'foil-panels';

export interface WingPartSpecItem {
  label: string;
  value: string;
}

export interface WingPartInfo {
  id: WingPartId;
  name: string;
  assembly: string;
  order: number;
  category: 'fuselage' | 'actuation' | 'wing';
  material: string;
  dimensions: string;
  role: string;
  sourceFile: string;
  bomRef: string;
  preset: CameraPreset;
  specs: WingPartSpecItem[];
  notes: string[];
}

export interface BomRow {
  item: string;
  qty: string;
  estCostInr: string;
  notes: string;
}

export interface AeroLoadEstimateRow {
  speed: string;
  dynamicPressure: string;
  totalLift: string;
  rootBendingPerWing: string;
}

export interface TunnelSectionEstimateRow {
  section: string;
  spanToWidth: string;
  blockage0Deg: string;
  blockage10Deg: string;
}

export interface DownloadAsset {
  name: string;
  category: 'CAD (STL)' | 'CAD (STEP / Script)' | 'Firmware' | 'Documentation';
  filename: string;
  description: string;
}
