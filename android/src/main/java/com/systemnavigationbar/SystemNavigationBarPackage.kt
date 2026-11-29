package com.systemnavigationbar

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

class SystemNavigationBarPackage : BaseReactPackage() {
  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? {
    return if (name == SystemNavigationBarModule.NAME) {
      SystemNavigationBarModule(reactContext)
    } else {
      null
    }
  }

  override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
    mapOf(
      // Positional on purpose: RN 0.76 names these parameters `_name`, `_className`, …,
      // so named arguments only compile on newer React Native versions.
      SystemNavigationBarModule.NAME to ReactModuleInfo(
        SystemNavigationBarModule.NAME, // name
        SystemNavigationBarModule.NAME, // className
        false, // canOverrideExistingModule
        false, // needsEagerInit
        false, // isCxxModule
        true, // isTurboModule
      )
    )
  }
}
