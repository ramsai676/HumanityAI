package com.humanityai.app.accessibility

import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import android.content.Intent
import android.provider.Settings
import android.net.Uri
import android.util.Log
import android.os.Build
import android.view.WindowManager
import android.graphics.PixelFormat
import android.view.Gravity
import android.widget.Toast

class HumanityAccessibilityModule(val reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "HumanityAccessibility"

    @ReactMethod
    fun isAccessibilityEnabled(promise: Promise) {
        val enabled = HumanityAccessibilityService.instance != null
        promise.resolve(enabled)
    }

    @ReactMethod
    fun openAccessibilitySettings() {
        val intent = Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        reactContext.startActivity(intent)
    }

    @ReactMethod
    fun canDrawOverlays(promise: Promise) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            promise.resolve(Settings.canDrawOverlays(reactContext))
        } else {
            promise.resolve(true)
        }
    }

    @ReactMethod
    fun openOverlayPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            val intent = Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${reactContext.packageName}"))
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            reactContext.startActivity(intent)
        }
    }

    @ReactMethod
    fun startBackgroundMonitor(emoji: String, summary: String) {
        val intent = Intent(reactContext, com.humanityai.app.background.HumanityBackgroundService::class.java)
        intent.putExtra("emoji", emoji)
        intent.putExtra("summary", summary)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            reactContext.startForegroundService(intent)
        } else {
            reactContext.startService(intent)
        }
    }

    @ReactMethod
    fun updateBackgroundStatus(emoji: String, summary: String) {
        // Just restart with new extras; onStartCommand handles it
        startBackgroundMonitor(emoji, summary)
    }

    @ReactMethod
    fun stopBackgroundMonitor() {
        val intent = Intent(reactContext, com.humanityai.app.background.HumanityBackgroundService::class.java)
        reactContext.stopService(intent)
    }

    @ReactMethod
    fun runAutomationStep(type: String, target: String, value: String?, promise: Promise) {
        val service = HumanityAccessibilityService.instance
        if (service == null) {
            promise.reject("SERVICE_OFF", "Accessibility Service is not enabled.")
            return
        }

        val success = when (type.lowercase()) {
            "open"   -> service.openAppByName(target)
            "click"  -> service.clickOnText(target)
            "type"   -> service.typeIntoField(target, value ?: "")
            "global" -> service.performGlobal(target.toIntOrNull() ?: 1) // 1 = Back, 2 = Home
            else     -> false
        }

        if (success) promise.resolve(true)
        else promise.reject("ACTION_FAILED", "Failed to execute $type on $target")
    }

    companion object {
        private var reactContextRef: ReactApplicationContext? = null

        fun sendEvent(eventName: String, text: String) {
            val params = Arguments.createMap()
            params.putString("text", text)
            reactContextRef?.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                ?.emit(eventName, params)
        }

        fun sendVeritasEvent(text: String, source: String) {
            val params = Arguments.createMap()
            params.putString("text", text)
            params.putString("source", source)
            reactContextRef?.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                ?.emit("VeritasScanContent", params)
        }
    }

    init {
        reactContextRef = reactContext
    }
}
