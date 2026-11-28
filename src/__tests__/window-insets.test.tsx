import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { DeviceEventEmitter } from 'react-native';
import SystemNavigationBar from '../index';
import NativeSystemNavigationBar, {
  type NativeWindowInsets,
} from '../NativeSystemNavigationBar';
import {
  EMPTY_WINDOW_INSETS,
  WINDOW_INSETS_EVENT,
  normalizeWindowInsets,
  type WindowInsetsInfo,
} from '../windowInsets';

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

  it('propagates a native rejection', async () => {
    const error = Object.assign(new Error('no current Activity'), {
      code: 'E_NO_ACTIVITY',
    });
    mockNative.getWindowInsets.mockRejectedValueOnce(error);

    await expect(SystemNavigationBar.getWindowInsets()).rejects.toBe(error);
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

describe('addWindowInsetsListener', () => {
  it('starts native updates once for the first subscriber', () => {
    const first = SystemNavigationBar.addWindowInsetsListener(() => {});
    const second = SystemNavigationBar.addWindowInsetsListener(() => {});

    expect(mockNative.startWindowInsetsUpdates).toHaveBeenCalledTimes(1);
    expect(mockNative.stopWindowInsetsUpdates).not.toHaveBeenCalled();

    first.remove();
    second.remove();
  });

  it('stops native updates once, when the last subscriber is removed', () => {
    const first = SystemNavigationBar.addWindowInsetsListener(() => {});
    const second = SystemNavigationBar.addWindowInsetsListener(() => {});

    first.remove();
    first.remove();
    expect(mockNative.stopWindowInsetsUpdates).not.toHaveBeenCalled();

    second.remove();
    second.remove();
    expect(mockNative.stopWindowInsetsUpdates).toHaveBeenCalledTimes(1);
  });

  it('restarts native updates after every subscriber left', () => {
    SystemNavigationBar.addWindowInsetsListener(() => {}).remove();
    SystemNavigationBar.addWindowInsetsListener(() => {}).remove();

    expect(mockNative.startWindowInsetsUpdates).toHaveBeenCalledTimes(2);
    expect(mockNative.stopWindowInsetsUpdates).toHaveBeenCalledTimes(2);
  });

  it('delivers the normalized payload', () => {
    const listener = jest.fn<(insets: WindowInsetsInfo) => void>();
    const subscription = SystemNavigationBar.addWindowInsetsListener(listener);

    DeviceEventEmitter.emit(WINDOW_INSETS_EVENT, NATIVE_PAYLOAD);

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith(
      normalizeWindowInsets(NATIVE_PAYLOAD)
    );
    subscription.remove();
  });

  it('stops delivering after remove()', () => {
    const listener = jest.fn();
    SystemNavigationBar.addWindowInsetsListener(listener).remove();

    DeviceEventEmitter.emit(WINDOW_INSETS_EVENT, NATIVE_PAYLOAD);

    expect(listener).not.toHaveBeenCalled();
  });

  it('keeps notifying other listeners when one throws', () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const failing = SystemNavigationBar.addWindowInsetsListener(() => {
      throw new Error('boom');
    });
    const listener = jest.fn();
    const healthy = SystemNavigationBar.addWindowInsetsListener(listener);

    expect(() =>
      DeviceEventEmitter.emit(WINDOW_INSETS_EVENT, NATIVE_PAYLOAD)
    ).not.toThrow();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalled();

    failing.remove();
    healthy.remove();
    error.mockRestore();
  });

  it('skips a listener removed by an earlier one during dispatch', () => {
    const later = jest.fn();
    let laterSubscription: { remove: () => void } | undefined;
    const earlier = SystemNavigationBar.addWindowInsetsListener(() => {
      laterSubscription?.remove();
    });
    laterSubscription = SystemNavigationBar.addWindowInsetsListener(later);

    DeviceEventEmitter.emit(WINDOW_INSETS_EVENT, NATIVE_PAYLOAD);

    expect(later).not.toHaveBeenCalled();
    earlier.remove();
  });

  it('does not deliver the current event to a listener added during dispatch', () => {
    const added = jest.fn();
    let addedSubscription: { remove: () => void } | undefined;
    const first = SystemNavigationBar.addWindowInsetsListener(() => {
      addedSubscription ??= SystemNavigationBar.addWindowInsetsListener(added);
    });

    DeviceEventEmitter.emit(WINDOW_INSETS_EVENT, NATIVE_PAYLOAD);
    expect(added).not.toHaveBeenCalled();

    DeviceEventEmitter.emit(WINDOW_INSETS_EVENT, NATIVE_PAYLOAD);
    expect(added).toHaveBeenCalledTimes(1);

    first.remove();
    addedSubscription?.remove();
  });

  it('leaves no state behind when starting native updates throws', () => {
    mockNative.startWindowInsetsUpdates.mockImplementationOnce(() => {
      throw new TypeError('startWindowInsetsUpdates is not a function');
    });
    expect(() =>
      SystemNavigationBar.addWindowInsetsListener(jest.fn())
    ).toThrow(TypeError);

    const listener = jest.fn();
    const subscription = SystemNavigationBar.addWindowInsetsListener(listener);
    expect(mockNative.startWindowInsetsUpdates).toHaveBeenCalledTimes(2);
    DeviceEventEmitter.emit(WINDOW_INSETS_EVENT, NATIVE_PAYLOAD);
    expect(listener).toHaveBeenCalledTimes(1);
    subscription.remove();
    expect(mockNative.stopWindowInsetsUpdates).toHaveBeenCalledTimes(1);
  });

  it('treats the same function added twice as two subscriptions', () => {
    const listener = jest.fn();
    const first = SystemNavigationBar.addWindowInsetsListener(listener);
    const second = SystemNavigationBar.addWindowInsetsListener(listener);

    DeviceEventEmitter.emit(WINDOW_INSETS_EVENT, NATIVE_PAYLOAD);
    expect(listener).toHaveBeenCalledTimes(2);

    first.remove();
    DeviceEventEmitter.emit(WINDOW_INSETS_EVENT, NATIVE_PAYLOAD);
    expect(listener).toHaveBeenCalledTimes(3);
    second.remove();
  });
});

describe('setCaptionBarAppearance', () => {
  it('does not call native when there is nothing to change', async () => {
    await SystemNavigationBar.setCaptionBarAppearance({});
    expect(mockNative.setCaptionBarAppearance).not.toHaveBeenCalled();
  });

  it('passes the icon style', async () => {
    await SystemNavigationBar.setCaptionBarAppearance({ style: 'dark' });
    expect(mockNative.setCaptionBarAppearance).toHaveBeenCalledWith(
      'dark',
      'none'
    );
  });

  it('maps transparentBackground to transparent or opaque', async () => {
    await SystemNavigationBar.setCaptionBarAppearance({
      transparentBackground: true,
    });
    expect(mockNative.setCaptionBarAppearance).toHaveBeenLastCalledWith(
      'none',
      'transparent'
    );

    await SystemNavigationBar.setCaptionBarAppearance({
      style: 'light',
      transparentBackground: false,
    });
    expect(mockNative.setCaptionBarAppearance).toHaveBeenLastCalledWith(
      'light',
      'opaque'
    );
  });

  it('tolerates untyped callers', async () => {
    // @ts-expect-error untyped callers reach this path
    await SystemNavigationBar.setCaptionBarAppearance();
    // @ts-expect-error untyped callers reach this path
    await SystemNavigationBar.setCaptionBarAppearance(null);
    await SystemNavigationBar.setCaptionBarAppearance({
      // @ts-expect-error untyped callers reach this path
      transparentBackground: 'yes',
    });
    expect(mockNative.setCaptionBarAppearance).not.toHaveBeenCalled();
  });
});
