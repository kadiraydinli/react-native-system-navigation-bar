package com.systemnavigationbar

import android.graphics.Rect
import android.os.Build
import android.view.View
import android.view.Window
import android.view.WindowInsets
import androidx.core.graphics.Insets
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.PixelUtil

/** A bounding rect in px, relative to the app window. */
data class PxRect(val left: Int, val top: Int, val right: Int, val bottom: Int) {
  constructor(rect: Rect) : this(rect.left, rect.top, rect.right, rect.bottom)
}

/** Raw inset values in px, compared to detect changes before converting to dp. */
data class WindowInsetsSnapshot(
  val statusBars: Insets = Insets.NONE,
  val navigationBars: Insets = Insets.NONE,
  val captionBar: Insets = Insets.NONE,
  val tappableElement: Insets = Insets.NONE,
  val systemGestures: Insets = Insets.NONE,
  val mandatorySystemGestures: Insets = Insets.NONE,
  val displayCutout: Insets = Insets.NONE,
  val displayCutoutRects: List<PxRect> = emptyList(),
  val captionBarRects: List<PxRect> = emptyList(),
  val statusBarsVisible: Boolean = false,
  val navigationBarsVisible: Boolean = false,
  val captionBarVisible: Boolean = false,
  // Only used for diffing: the same px values mean different dp after a density change.
  val density: Float = 0f,
  // React Native's own density, which the dp conversion uses and which can update later.
  val reactDensity: Float = 0f,
) {
  companion object {
    val EMPTY = WindowInsetsSnapshot()
  }
}

object WindowInsetsReader {
  fun read(window: Window): WritableMap =
    (snapshot(window.decorView) ?: WindowInsetsSnapshot.EMPTY).toWritableMap()

  fun reactDensity(): Float = PixelUtil.toPixelFromDIP(1f)

  fun snapshot(view: View): WindowInsetsSnapshot? {
    val insets = ViewCompat.getRootWindowInsets(view) ?: return null
    return WindowInsetsSnapshot(
      statusBars = insets.getInsets(WindowInsetsCompat.Type.statusBars()),
      navigationBars = insets.getInsets(WindowInsetsCompat.Type.navigationBars()),
      captionBar = insets.getInsets(WindowInsetsCompat.Type.captionBar()),
      tappableElement = insets.getInsets(WindowInsetsCompat.Type.tappableElement()),
      systemGestures = insets.getInsets(WindowInsetsCompat.Type.systemGestures()),
      mandatorySystemGestures =
        insets.getInsets(WindowInsetsCompat.Type.mandatorySystemGestures()),
      displayCutout = insets.getInsets(WindowInsetsCompat.Type.displayCutout()),
      displayCutoutRects = displayCutoutRects(view),
      captionBarRects = captionBarRects(view),
      statusBarsVisible = insets.isVisible(WindowInsetsCompat.Type.statusBars()),
      navigationBarsVisible = insets.isVisible(WindowInsetsCompat.Type.navigationBars()),
      captionBarVisible = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R &&
        insets.isVisible(WindowInsetsCompat.Type.captionBar()),
      density = view.resources.displayMetrics.density,
      reactDensity = reactDensity(),
    )
  }

  // Root insets are dispatched in window coordinates (API 35 rects are relative to
  // WindowInsets#getFrame, the window frame), so no screen-to-window conversion is needed.
  private fun displayCutoutRects(view: View): List<PxRect> {
    val platform = view.rootWindowInsets ?: return emptyList()
    return when {
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM ->
        platform.getBoundingRects(WindowInsets.Type.displayCutout()).map(::PxRect)
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.P ->
        platform.displayCutout?.boundingRects?.map(::PxRect) ?: emptyList()
      else -> emptyList()
    }
  }

  private fun captionBarRects(view: View): List<PxRect> {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) return emptyList()
    val platform = view.rootWindowInsets ?: return emptyList()
    return platform.getBoundingRects(WindowInsets.Type.captionBar()).map(::PxRect)
  }
}

// Uses React Native's own density on purpose: RN converts layout dp back to px with
// the same value, so these numbers line up with RN layout even if it lags a display change.
private fun dp(px: Int): Double = PixelUtil.toDIPFromPixel(px.toFloat()).toDouble()

private fun Insets.toWritableMap(): WritableMap = Arguments.createMap().apply {
  putDouble("top", dp(top))
  putDouble("right", dp(right))
  putDouble("bottom", dp(bottom))
  putDouble("left", dp(left))
}

private fun List<PxRect>.toWritableArray(): WritableArray = Arguments.createArray().apply {
  forEach { rect ->
    pushMap(
      Arguments.createMap().apply {
        putDouble("x", dp(rect.left))
        putDouble("y", dp(rect.top))
        putDouble("width", dp(rect.right - rect.left))
        putDouble("height", dp(rect.bottom - rect.top))
      },
    )
  }
}

fun WindowInsetsSnapshot.toWritableMap(): WritableMap = Arguments.createMap().apply {
  putMap("statusBars", statusBars.toWritableMap())
  putMap("navigationBars", navigationBars.toWritableMap())
  putMap("captionBar", captionBar.toWritableMap())
  putMap("tappableElement", tappableElement.toWritableMap())
  putMap("systemGestures", systemGestures.toWritableMap())
  putMap("mandatorySystemGestures", mandatorySystemGestures.toWritableMap())
  putMap("displayCutout", displayCutout.toWritableMap())
  putArray("displayCutoutRects", displayCutoutRects.toWritableArray())
  putArray("captionBarRects", captionBarRects.toWritableArray())
  putBoolean("statusBarsVisible", statusBarsVisible)
  putBoolean("navigationBarsVisible", navigationBarsVisible)
  putBoolean("captionBarVisible", captionBarVisible)
}
