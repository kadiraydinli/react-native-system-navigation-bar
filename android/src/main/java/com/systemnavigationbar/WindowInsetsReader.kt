package com.systemnavigationbar

import android.view.View
import android.view.Window
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap

/** Raw inset values in px, compared to detect changes before converting to dp. */
data class WindowInsetsSnapshot(val placeholder: Int = 0)

object WindowInsetsReader {
  fun read(window: Window): WritableMap = Arguments.createMap()

  fun snapshot(view: View): WindowInsetsSnapshot? = null
}

fun WindowInsetsSnapshot.toWritableMap(): WritableMap = Arguments.createMap()
