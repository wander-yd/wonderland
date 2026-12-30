package app.wonderland.ar;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import java.io.IOException;
import java.io.InputStream;

/** Keeps the pages open while Chrome is in front. It ends by itself when nobody has asked for anything for a while. */
public class Lender extends Service {
    static final long IDLE = 15 * 60 * 1000;
    private final Handler clock = new Handler(Looper.getMainLooper());
    static volatile boolean taken;        // another app has our place on this phone
    private Pages pages;

    @Override
    public void onCreate() {
        super.onCreate();
        getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel("ar", "AR", NotificationManager.IMPORTANCE_LOW));
        Notification n = new Notification.Builder(this, "ar").setSmallIcon(R.drawable.chalet).setContentTitle("Wonderland AR").setContentText("正在把角色交給 Chrome").build();
        if (Build.VERSION.SDK_INT >= 34) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(1, n);
        try {
            pages = new Pages(new Pages.Files() { @Override public InputStream open(String path) throws IOException { return getAssets().open("house/" + path); } });
        } catch (IOException no) { taken = true; stopSelf(); return; }
        taken = false;
        clock.postDelayed(new Runnable() {
            @Override
            public void run() { if (System.currentTimeMillis() - pages.last > IDLE) stopSelf(); else clock.postDelayed(this, 60000); }
        }, 60000);
    }

    @Override public int onStartCommand(Intent i, int flags, int id) { if (pages != null) pages.last = System.currentTimeMillis(); return START_NOT_STICKY; }
    @Override public void onDestroy() { clock.removeCallbacksAndMessages(null); if (pages != null) pages.close(); super.onDestroy(); }
    @Override public IBinder onBind(Intent i) { return null; }
}
