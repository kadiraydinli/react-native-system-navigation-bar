package com.systemnavigationbar

import android.os.Build
import android.view.View
import android.view.Window
import android.view.WindowInsetsController

object CaptionBarAppearance {
  private const val STYLE_LIGHT = "light"
  private const val STYLE_DARK = "dark"
  private const val BACKGROUND_TRANSPARENT = "transparent"
  private const val BACKGROUND_OPAQUE = "opaque"
  private const val NONE = "none"

  /**
   * Sets the desktop-windowing caption bar appearance. 'none' leaves that flag
   * untouched; other bits of the window's appearance are preserved by the mask.
   */
  fun apply(window: Window, style: String, background: String) {
    require(style == STYLE_LIGHT || style == STYLE_DARK || style == NONE) {
      "Unknown caption bar style: $style"
    }
    require(
      background == BACKGROUND_TRANSPARENT || background == BACKGROUND_OPAQUE || background == NONE
    ) {
      "Unknown caption bar background: $background"
    }
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) return

    var appearance = 0
    var mask = 0
    if (style != NONE) {
      // The platform flag means "light background", i.e. dark icons.
      val flag = WindowInsetsController.APPEARANCE_LIGHT_CAPTION_BARS
      mask = mask or flag
      if (style == STYLE_DARK) appearance = appearance or flag
    }
    if (background != NONE) {
      val flag = WindowInsetsController.APPEARANCE_TRANSPARENT_CAPTION_BAR_BACKGROUND
      mask = mask or flag
      if (background == BACKGROUND_TRANSPARENT) appearance = appearance or flag
    }
    if (mask == 0) return

    val controller = window.insetsController
    if (controller != null) {
      controller.setSystemBarsAppearance(appearance, mask)
      return
    }

    // The platform controller only exists once the decor view is attached.
    val decorView = window.decorView
    decorView.addOnAttachStateChangeListener(
      object : View.OnAttachStateChangeListener {
        override fun onViewAttachedToWindow(v: View) {
          v.removeOnAttachStateChangeListener(this)
          window.insetsController?.setSystemBarsAppearance(appearance, mask)
        }

        override fun onViewDetachedFromWindow(v: View) = Unit
      }
    )
  }
}
