package com.humanityai.app.accessibility

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Bundle
import android.util.Log

class HumanityAccessibilityService : AccessibilityService() {

    override fun onServiceConnected() {
        Log.d("HumanityAI", "Accessibility Service Connected")
        instance = this
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent) {
        val rootNode = rootInActiveWindow ?: return
        
        // Only extract from window changes or scrolls
        if (event.eventType == AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED || 
            event.eventType == AccessibilityEvent.TYPE_VIEW_SCROLLED) {
            
            val textBuilder = StringBuilder()
            extractText(rootNode, textBuilder)
            val extractedText = textBuilder.toString().trim()
            
            if (extractedText.isNotEmpty()) {
                val packageName = event.packageName?.toString() ?: "Unknown"
                val context = getContextTag(packageName)
                val taggedText = "($context) $extractedText"
                
                // Send to JS layer with context
                HumanityAccessibilityModule.sendEvent("SentienceTextBuffer", taggedText)
                
                // If social/search, potentially send to Veritas for scanning (Veritas usually handles social/web)
                if (context == "SOCIAL" || context == "SEARCH") {
                    HumanityAccessibilityModule.sendVeritasEvent(extractedText, packageName)
                }
            }
        }
    }

    private fun extractText(node: AccessibilityNodeInfo, sb: StringBuilder) {
        if (node.text != null) {
            sb.append(node.text).append(" ")
        }
        for (i in 0 until node.childCount) {
            val child = node.getChild(i)
            if (child != null) {
                extractText(child, sb)
                child.recycle()
            }
        }
    }

    private fun getContextTag(packageName: String): String {
        return when {
            packageName.contains("chrome") || packageName.contains("firefox") || packageName.contains("searchbox") || packageName.contains("browser") -> "SEARCH"
            packageName.contains("instagram") || packageName.contains("whatsapp") || packageName.contains("facebook") || packageName.contains("twitter") || packageName.contains("telegram") -> "SOCIAL"
            packageName.contains("youtube") || packageName.contains("netflix") || packageName.contains("spotify") || packageName.contains("disney") -> "MEDIA"
            else -> "GENERAL"
        }
    }

    // ── Automation Primitives — Setu Action Intelligence ──────────────────

    fun openAppByName(appName: String): Boolean {
        val pm = packageManager
        val apps = pm.getInstalledApplications(PackageManager.GET_META_DATA)
        for (app in apps) {
            val label = pm.getApplicationLabel(app).toString().lowercase()
            if (label == appName.lowercase()) {
                val launchIntent = pm.getLaunchIntentForPackage(app.packageName)
                if (launchIntent != null) {
                    launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    startActivity(launchIntent)
                    return true
                }
            }
        }
        return false
    }

    fun clickOnText(text: String): Boolean {
        val root = rootInActiveWindow ?: return false
        val nodes = root.findAccessibilityNodeInfosByText(text)
        if (nodes.isNullOrEmpty()) return false

        for (node in nodes) {
            var current = node
            while (current != null) {
                if (current.isClickable) {
                    current.performAction(AccessibilityNodeInfo.ACTION_CLICK)
                    return true
                }
                current = current.parent
            }
        }
        return false
    }

    fun typeIntoField(target: String, content: String): Boolean {
        val root = rootInActiveWindow ?: return false
        val nodes = root.findAccessibilityNodeInfosByText(target)
        if (nodes.isNullOrEmpty()) return false

        for (node in nodes) {
            if (node.isEditable) {
                val arguments = Bundle()
                arguments.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, content)
                node.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, arguments)
                return true
            }
        }
        return false
    }

    fun performGlobal(action: Int): Boolean {
        return performGlobalAction(action)
    }

    override fun onInterrupt() {}

    override fun onUnbind(intent: Intent?): Boolean {
        instance = null
        return super.onUnbind(intent)
    }

    companion object {
        var instance: HumanityAccessibilityService? = null
    }
}
