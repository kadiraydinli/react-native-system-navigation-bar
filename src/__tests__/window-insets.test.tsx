import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import SystemNavigationBar from '../index';
import NativeSystemNavigationBar, {
  type NativeWindowInsets,
} from '../NativeSystemNavigationBar';
import { EMPTY_WINDOW_INSETS, normalizeWindowInsets } from '../windowInsets';

jest.mock('../NativeSystemNavigationBar', () => ({
  __esModule: true,
  default: {
    getWindowInsets: jest.fn(() => Promise.resolve(null)),
    startWindowInsetsUpdates: jest.fn(),
    stopWindowInsetsUpdates: jest.fn(),
    setCaptionBarAppearance: jest.fn(() => Promise.resolve()),
  },
}));

const mockNative = jest.mocked(NativeSystemNavigationBar!);

const insets = (top: number, right: number, bottom: number, left: number) => ({
  top,
  right,
  bottom,
  left,
});

const NATIVE_PAYLOAD: NativeWindowInsets = {
  statusBars: insets(24, 0, 0, 0),
  navigationBars: insets(0, 0, 48, 0),
  captionBar: insets(32, 0, 0, 0),
  tappableElement: insets(24, 0, 48, 0),
  systemGestures: insets(24, 30, 48, 30),
  mandatorySystemGestures: insets(24, 0, 32, 0),
  displayCutout: insets(30.5, 0, 0, 0),
  displayCutoutRects: [{ x: 160, y: 0, width: 80, height: 30.5 }],
  captionBarRects: [{ x: 600, y: 0, width: 120, height: 32 }],
  statusBarsVisible: true,
  navigationBarsVisible: false,
  captionBarVisible: true,
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('getWindowInsets', () => {
  it('folds the native visibility flags into a visible object', async () => {
    mockNative.getWindowInsets.mockResolvedValueOnce(NATIVE_PAYLOAD);

    await expect(SystemNavigationBar.getWindowInsets()).resolves.toEqual({
      statusBars: insets(24, 0, 0, 0),
      navigationBars: insets(0, 0, 48, 0),
      captionBar: insets(32, 0, 0, 0),
      tappableElement: insets(24, 0, 48, 0),
      systemGestures: insets(24, 30, 48, 30),
      mandatorySystemGestures: insets(24, 0, 32, 0),
      displayCutout: insets(30.5, 0, 0, 0),
      displayCutoutRects: [{ x: 160, y: 0, width: 80, height: 30.5 }],
      captionBarRects: [{ x: 600, y: 0, width: 120, height: 32 }],
      visible: { statusBars: true, navigationBars: false, captionBar: true },
    });
  });

  it('maps a null native result to a fresh copy of the empty snapshot', async () => {
    mockNative.getWindowInsets.mockResolvedValueOnce(null);

    const result = await SystemNavigationBar.getWindowInsets();
    expect(result).toEqual(EMPTY_WINDOW_INSETS);
    expect(result).not.toBe(EMPTY_WINDOW_INSETS);
    expect(Object.isFrozen(result)).toBe(false);
    expect(Object.isFrozen(result.statusBars)).toBe(false);
    expect(Object.isFrozen(result.displayCutoutRects)).toBe(false);
    expect(Object.isFrozen(result.visible)).toBe(false);
  });

  it('falls back to zeros and empty arrays for missing or malformed fields', () => {
    const malformed = {
      statusBars: { top: 24, right: 'x', bottom: Number.NaN },
      navigationBars: undefined,
      displayCutoutRects: undefined,
      captionBarRects: [null, { x: 1, y: 2, width: 3 }],
      statusBarsVisible: 'yes',
    } as unknown as NativeWindowInsets;

    expect(normalizeWindowInsets(malformed)).toEqual({
      ...EMPTY_WINDOW_INSETS,
      statusBars: insets(24, 0, 0, 0),
      captionBarRects: [
        { x: 0, y: 0, width: 0, height: 0 },
        { x: 1, y: 2, width: 3, height: 0 },
      ],
    });
  });

  it('does not share structure between calls', () => {
    const a = normalizeWindowInsets(null);
    const b = normalizeWindowInsets(null);
    expect(a.statusBars).not.toBe(b.statusBars);
    expect(a.displayCutoutRects).not.toBe(b.displayCutoutRects);
  });
});
