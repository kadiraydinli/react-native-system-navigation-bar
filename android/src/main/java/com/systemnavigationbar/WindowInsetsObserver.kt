package com.systemnavigationbar

import android.app.Activity
import android.view.View
import android.view.ViewTreeObserver
import android.view.WindowInsets
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.UiThreadUtil
import java.lang.ref.WeakReference

/**
 * Watches the current Activity's decor view for inset changes with a pre-draw listener,
 * so RN's or the app's OnApplyWindowInsetsListener on the decor view is never replaced.
 * All state is touched on the UI thread only.
 */
class WindowInsetsObserver(
  private val reactContext: ReactApplicationContext,
) : LifecycleEventListener {

  private var active = false
  private var activityRef: WeakReference<Activity>? = null
  private var decorRef: WeakReference<View>? = null
  private var lastPlatformInsets: WindowInsets? = null
  private var lastSnapshot: WindowInsetsSnapshot? = null
  private var emitOnNextSnapshot = false
  // True once attached during this start(); a later attach means a new window, owed one emit.
  private var attachedBefore = false

  private val preDrawListener = ViewTreeObserver.OnPreDrawListener {
    decorRef?.get()?.let(::checkForChange)
    true
  }

  fun start() {
    UiThreadUtil.runOnUiThread {
      if (active) return@runOnUiThread
      active = true
      reactContext.addLifecycleEventListener(this)
      reactContext.currentActivity?.let { attach(it, emitInitial = false) }
    }
  }

  fun stop() {
    UiThreadUtil.runOnUiThread {
      if (!active) return@runOnUiThread
      active = false
      attachedBefore = false
      reactContext.removeLifecycleEventListener(this)
      detach()
    }
  }

  fun dispose() = stop()

  override fun onHostResume() {
    if (!active) return
    val activity = reactContext.currentActivity ?: return
    if (activityRef?.get() === activity && decorRef?.get() != null) {
      decorRef?.get()?.let(::checkForChange)
      return
    }
    detach()
    attach(activity, emitInitial = attachedBefore)
  }

  override fun onHostPause() {}

  override fun onHostDestroy() {
    detach()
  }

  private fun attach(activity: Activity, emitInitial: Boolean) {
    val decor = activity.window?.decorView ?: return
    val observer = decor.viewTreeObserver
    if (!observer.isAlive) return
    observer.addOnPreDrawListener(preDrawListener)
    activityRef = WeakReference(activity)
    decorRef = WeakReference(decor)
    attachedBefore = true
    lastPlatformInsets = decor.rootWindowInsets
    lastSnapshot = WindowInsetsReader.snapshot(decor)
    emitOnNextSnapshot = emitInitial
    if (emitInitial) lastSnapshot?.let(::emit)
  }

  private fun detach() {
    decorRef?.get()?.viewTreeObserver?.let { observer ->
      if (observer.isAlive) observer.removeOnPreDrawListener(preDrawListener)
    }
    activityRef = null
    decorRef = null
    lastPlatformInsets = null
    lastSnapshot = null
    emitOnNextSnapshot = false
  }

  private fun checkForChange(decor: View) {
    val platformInsets = decor.rootWindowInsets
    val previous = lastSnapshot
    // Same insets object and density means nothing changed; skip building a snapshot.
    if (previous != null && platformInsets != null && platformInsets === lastPlatformInsets &&
      previous.density == decor.resources.displayMetrics.density
    ) {
      return
    }
    lastPlatformInsets = platformInsets
    val next = WindowInsetsReader.snapshot(decor) ?: return
    lastSnapshot = next
    if (previous == null) {
      // First valid snapshot after attaching before insets existed: baseline only,
      // unless a reattach to a new Activity is still owed its single emit.
      if (emitOnNextSnapshot) emit(next)
      return
    }
    if (next != previous) emit(next)
  }

  private fun emit(snapshot: WindowInsetsSnapshot) {
    emitOnNextSnapshot = false
    if (!reactContext.hasActiveReactInstance()) return
    reactContext.emitDeviceEvent(EVENT_NAME, snapshot.toWritableMap())
  }

  companion object {
    const val EVENT_NAME = "RNSystemNavigationBarWindowInsetsChange"
  }
}
