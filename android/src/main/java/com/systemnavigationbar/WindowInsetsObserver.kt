package com.systemnavigationbar

import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.ReactApplicationContext

class WindowInsetsObserver(
  private val reactContext: ReactApplicationContext,
) : LifecycleEventListener {

  fun start() {}

  fun stop() {}

  fun dispose() {}

  override fun onHostResume() {}

  override fun onHostPause() {}

  override fun onHostDestroy() {}

  companion object {
    const val EVENT_NAME = "RNSystemNavigationBarWindowInsetsChange"
  }
}
