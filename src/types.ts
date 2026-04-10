export interface BBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SampleItem {
  id: string;
  camera: string;
  imagePath: string;
  displayPath: string;
  thumbPath: string;
  rawLabel: string;
  status: 'normal' | 'anomaly';
  displayLabel: string;
  maskPath: string | null;
  width: number;
  height: number;
  boxes: BBox[];
}

export interface Manifest {
  generatedAt: string;
  cameras: Record<string, SampleItem[]>;
}

export interface InferenceResult {
  sample: SampleItem;
  status: 'normal' | 'anomaly';
  displayLabel: string;
  boxes: BBox[];
}

export type InferenceState = 'idle' | 'loading' | 'success';
