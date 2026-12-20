package com.trainiq.mobile

import android.os.Build
import android.util.Log
import android.view.HapticFeedbackConstants
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.UiThreadUtil

class NativeHapticsModule(reactContext: ReactApplicationContext) :
    NativeHapticsSpec(reactContext) {

  override fun notifySuccess() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return

    UiThreadUtil.runOnUiThread {
      val activity = reactApplicationContext.currentActivity ?: return@runOnUiThread
      if (activity.isFinishing || activity.isDestroyed) return@runOnUiThread

      val view = activity.window.peekDecorView() ?: return@runOnUiThread
      if (!view.isAttachedToWindow || !view.isShown || !view.hasWindowFocus()) {
        return@runOnUiThread
      }

      try {
        view.performHapticFeedback(HapticFeedbackConstants.CONFIRM)
      } catch (error: RuntimeException) {
        Log.w(NativeHapticsSpec.NAME, "Unable to play confirmation haptic", error)
      }
    }
  }
}
