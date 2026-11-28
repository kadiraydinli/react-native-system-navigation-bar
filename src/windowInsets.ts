import type { BarStyle } from './index';

/** Edge insets in dp. */
export type Insets = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

/** A rectangle in dp, relative to the app window. */
export type InsetsRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type WindowInsetsInfo = {
  statusBars: Insets;
  navigationBars: Insets;
  captionBar: Insets;
  tappableElement: Insets;
  systemGestures: Insets;
  mandatorySystemGestures: Insets;
  displayCutout: Insets;
  displayCutoutRects: InsetsRect[];
  captionBarRects: InsetsRect[];
  visible: {
    statusBars: boolean;
    navigationBars: boolean;
    captionBar: boolean;
  };
};

export type WindowInsetsListener = (insets: WindowInsetsInfo) => void;

export type WindowInsetsSubscription = { remove: () => void };

export type CaptionBarAppearanceOptions = {
  transparentBackground?: boolean;
  /** 'light' = light icons, 'dark' = dark icons, as in setBarStyle. */
  style?: BarStyle;
};

export const WINDOW_INSETS_EVENT = 'RNSystemNavigationBarWindowInsetsChange';

const ZERO_INSETS: Insets = Object.freeze({
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
});

export const EMPTY_WINDOW_INSETS: WindowInsetsInfo = Object.freeze({
  statusBars: ZERO_INSETS,
  navigationBars: ZERO_INSETS,
  captionBar: ZERO_INSETS,
  tappableElement: ZERO_INSETS,
  systemGestures: ZERO_INSETS,
  mandatorySystemGestures: ZERO_INSETS,
  displayCutout: ZERO_INSETS,
  displayCutoutRects: Object.freeze([]) as unknown as InsetsRect[],
  captionBarRects: Object.freeze([]) as unknown as InsetsRect[],
  visible: Object.freeze({
    statusBars: false,
    navigationBars: false,
    captionBar: false,
  }),
});
