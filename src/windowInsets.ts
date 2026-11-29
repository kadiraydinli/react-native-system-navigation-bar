import { DeviceEventEmitter, type EmitterSubscription } from 'react-native';
import type { BarStyle } from './index';
import NativeSystemNavigationBar, {
  type NativeWindowInsets,
} from './NativeSystemNavigationBar';

const native = NativeSystemNavigationBar;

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

const toNumber = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : 0;

const toInsets = (value: unknown): Insets => {
  const source = (value ?? {}) as Partial<Record<keyof Insets, unknown>>;
  return {
    top: toNumber(source.top),
    right: toNumber(source.right),
    bottom: toNumber(source.bottom),
    left: toNumber(source.left),
  };
};

const toRects = (value: unknown): InsetsRect[] => {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.map((item: unknown) => {
    const source = (item ?? {}) as Partial<Record<keyof InsetsRect, unknown>>;
    return {
      x: toNumber(source.x),
      y: toNumber(source.y),
      width: toNumber(source.width),
      height: toNumber(source.height),
    };
  });
};

/**
 * Converts the flat native payload into the public shape. Missing or malformed
 * fields fall back to zeros, so a null payload yields a fresh empty snapshot.
 */
export const normalizeWindowInsets = (
  value: NativeWindowInsets | null | undefined
): WindowInsetsInfo => {
  const source = (value ?? {}) as Partial<Record<string, unknown>>;
  return {
    statusBars: toInsets(source.statusBars),
    navigationBars: toInsets(source.navigationBars),
    captionBar: toInsets(source.captionBar),
    tappableElement: toInsets(source.tappableElement),
    systemGestures: toInsets(source.systemGestures),
    mandatorySystemGestures: toInsets(source.mandatorySystemGestures),
    displayCutout: toInsets(source.displayCutout),
    displayCutoutRects: toRects(source.displayCutoutRects),
    captionBarRects: toRects(source.captionBarRects),
    visible: {
      statusBars: source.statusBarsVisible === true,
      navigationBars: source.navigationBarsVisible === true,
      captionBar: source.captionBarVisible === true,
    },
  };
};

export const getWindowInsets = async (): Promise<WindowInsetsInfo> =>
  normalizeWindowInsets(native == null ? null : await native.getWindowInsets());

// One native observer and one emitter subscription fan out to every JS
// listener; entries are objects so the same function can subscribe twice.
const listeners = new Set<{ listener: WindowInsetsListener }>();
let emitterSubscription: EmitterSubscription | null = null;

const dispatch = (payload: NativeWindowInsets | null): void => {
  for (const entry of [...listeners]) {
    if (!listeners.has(entry)) {
      continue;
    }
    try {
      entry.listener(normalizeWindowInsets(payload));
    } catch (error) {
      console.error(error);
    }
  }
};

export const addWindowInsetsListener = (
  listener: WindowInsetsListener
): WindowInsetsSubscription => {
  const entry = { listener };
  if (emitterSubscription == null) {
    // Start native first: if it throws (e.g. a stale native build), no
    // registry state is left behind.
    native?.startWindowInsetsUpdates();
    emitterSubscription = DeviceEventEmitter.addListener(
      WINDOW_INSETS_EVENT,
      dispatch
    );
  }
  listeners.add(entry);

  return {
    remove: () => {
      if (!listeners.delete(entry) || listeners.size > 0) {
        return;
      }
      emitterSubscription?.remove();
      emitterSubscription = null;
      native?.stopWindowInsetsUpdates();
    },
  };
};

export const setCaptionBarAppearance = async (
  options: CaptionBarAppearanceOptions
): Promise<void> => {
  const style = options?.style ?? 'none';
  const transparent = options?.transparentBackground;
  const background =
    typeof transparent === 'boolean'
      ? transparent
        ? 'transparent'
        : 'opaque'
      : 'none';
  if (style === 'none' && background === 'none') {
    return;
  }
  await native?.setCaptionBarAppearance(style, background);
};
