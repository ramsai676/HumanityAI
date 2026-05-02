package com.humanityai.app.background

import android.app.*
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import com.humanityai.app.MainActivity
import com.humanityai.app.R

class HumanityBackgroundService : Service() {

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val emoji = intent?.getStringExtra("emoji") ?: "😇"
        val summary = intent?.getStringExtra("summary") ?: "HumanityAI is monitoring your well-being."
        
        val notification = createNotification(emoji, summary)
        startForeground(NOTIFICATION_ID, notification)
        
        instance = this
        return START_STICKY
    }

    private fun createNotification(emoji: String, summary: String): Notification {
        val notificationIntent = Intent(this, MainActivity::class.java)
        val pendingIntent = PendingIntent.getActivity(
            this, 0, notificationIntent,
            PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("HumanityAI — Status $emoji")
            .setContentText(summary)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setOngoing(true)
            .setContentIntent(pendingIntent)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val serviceChannel = NotificationChannel(
                CHANNEL_ID,
                "HumanityAI 24/7 Monitor",
                NotificationManager.IMPORTANCE_LOW
            )
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(serviceChannel)
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        instance = null
    }

    companion object {
        const val CHANNEL_ID = "HumanityAI_Background_Channel"
        const val NOTIFICATION_ID = 1001
        var instance: HumanityBackgroundService? = null
    }
}
