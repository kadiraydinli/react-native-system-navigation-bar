import { TurboModuleRegistry, type TurboModule } from 'react-native';

export type BarColors = {
  status: string;
  navigation: string;
};

export type NativeInsets = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

export type NativeRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type NativeWindowInsets = {
  statusBars: NativeInsets;
  navigationBars: NativeInsets;
  captionBar: NativeInsets;
  tappableElement: NativeInsets;
  systemGestures: NativeInsets;
  mandatorySystemGestures: NativeInsets;
  displayCutout: NativeInsets;
  displayCutoutRects: NativeRect[];
  captionBarRects: NativeRect[];
  statusBarsVisible: boolean;
  navigationBarsVisible: boolean;
  captionBarVisible: boolean;
};

export interface Spec extends TurboModule {
  hide(bar: string): Promise<void>;
  show(bar: string): Promise<void>;
  setImmersive(mode: string, enabled: boolean): Promise<void>;
  setBarStyle(style: string, bar: string): Promise<void>;
  setBarColor(
    color: number,
    translucent: boolean,
    style: string,
    bar: string
  ): Promise<void>;
  getBarColor(): Promise<BarColors>;
  setDividerColor(color: number): Promise<void>;
  setContrastEnforced(enabled: boolean): Promise<void>;
  setEdgeToEdge(enabled: boolean): Promise<void>;
  isEdgeToEdgeEnabled(): Promise<boolean>;
  getNavigationMode(): Promise<string>;
  setHomeIndicatorAutoHidden(enabled: boolean): Promise<void>;
  setSystemGesturesDeferred(enabled: boolean): Promise<void>;
  // Resolves null on iOS; the JS layer maps it to an all-zero snapshot.
  getWindowInsets(): Promise<NativeWindowInsets | null>;
  startWindowInsetsUpdates(): void;
  stopWindowInsetsUpdates(): void;
  // style: 'light' | 'dark' | 'none'; background: 'transparent' | 'opaque' | 'none'.
  setCaptionBarAppearance(style: string, background: string): Promise<void>;
}

// `get` rather than `getEnforcing`: a missing native module resolves to null so
// the JS layer can fall back to no-ops instead of throwing at import time.
export default TurboModuleRegistry.get<Spec>('SystemNavigationBar');
