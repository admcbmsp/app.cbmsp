export enum ControlHeight {
  Short = 'short',
  Medium = 'medium',
  High = 'high',
}

export const controlHeightClasses: Record<ControlHeight, string> = {
  [ControlHeight.Short]: 'h-9 min-h-9',
  [ControlHeight.Medium]: 'h-10 min-h-10',
  [ControlHeight.High]: 'h-12 min-h-12',
};

export const getControlHeightClass = (height: ControlHeight = ControlHeight.Medium) => controlHeightClasses[height];
