package app.wonderland.home;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.content.res.Configuration;
import android.os.Build;
import android.os.IBinder;
import android.widget.Toast;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/** Keeps whoever is on the phone's screen there while other apps are in front. It ends when the last one is home. */
public final class DeskService extends Service implements DeskPet.Host {
    public static final String OUT = "out", HOME = "home", WHO = "who", NAME = "name", SIZE = "size";
    private static final String CHANNEL = "desk";
    private static final Map<String, DeskPet> pets = new LinkedHashMap<String, DeskPet>();
    private static final Map<String, String> costs = new TreeMap<String, String>();
    /** Called whenever somebody goes out or comes home. */
    public static Runnable changed;

    private final BroadcastReceiver screen = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) { for (DeskPet p : all()) p.dark(Intent.ACTION_SCREEN_OFF.equals(i.getAction())); }
    };

    public static boolean isOut(String who) { return pets.containsKey(who); }
    public static String cost() {
        StringBuilder s = new StringBuilder();
        for (Map.Entry<String, String> e : costs.entrySet()) s.append(e.getKey()).append("：").append(e.getValue()).append('\n');
        return s.toString().trim();
    }
    private static List<DeskPet> all() { return new ArrayList<DeskPet>(pets.values()); }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_OFF);
        f.addAction(Intent.ACTION_SCREEN_ON);
        registerReceiver(screen, f);
    }

    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        show();      // Android wants this within seconds of the start, whatever comes after
        String who = i == null ? null : i.getStringExtra(WHO);
        if (i != null && OUT.equals(i.getAction()) && who != null && !pets.containsKey(who)) {
            try {
                pets.put(who, new DeskPet(this, who, i.getStringExtra(NAME), i.getFloatExtra(SIZE, 320), this));
            } catch (RuntimeException e) { Toast.makeText(this, "放不出來：" + e.getMessage(), Toast.LENGTH_LONG).show(); }
        } else if (i != null && HOME.equals(i.getAction())) for (DeskPet p : all()) if (who == null || who.equals(p.who)) p.close(null);
        tell();
        return START_NOT_STICKY;
    }

    private void show() {
        NotificationManager m = getSystemService(NotificationManager.class);
        m.createNotificationChannel(new NotificationChannel(CHANNEL, "角色在桌面上", NotificationManager.IMPORTANCE_LOW));
        PendingIntent home = PendingIntent.getService(this, 1, new Intent(this, DeskService.class).setAction(HOME), PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder n = new Notification.Builder(this, CHANNEL).setSmallIcon(android.R.drawable.btn_star).setContentTitle("角色在桌面上")
                .setContentText("長按角色，或按下面的按鈕，可以叫回家。").setOngoing(true).addAction(new Notification.Action.Builder(null, "全部回家", home).build());
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        if (open != null) n.setContentIntent(PendingIntent.getActivity(this, 2, open, PendingIntent.FLAG_IMMUTABLE));
        if (Build.VERSION.SDK_INT >= 34) startForeground(1, n.build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(1, n.build());
    }

    private void tell() {
        if (pets.isEmpty()) { stopForeground(STOP_FOREGROUND_REMOVE); stopSelf(); }
        if (changed != null) changed.run();
    }

    // The page has begun. A second one comes at the other end of the screen.
    @Override
    public void here(DeskPet pet) {
        Integer at = null;
        for (DeskPet o : all()) if (o != pet && o.seen()) at = o.middle() > getResources().getDisplayMetrics().widthPixels / 2 ? 0 : 100000;
        pet.area(at);
    }

    // Somebody has moved: the others keep their distance.
    @Override
    public void moved(DeskPet pet) {
        for (DeskPet p : all()) {
            StringBuilder list = new StringBuilder();
            for (DeskPet o : all()) if (o != p && o.seen()) list.append(list.length() == 0 ? "" : ",").append(o.middle());
            if (pets.size() > 1 || p.told) { p.told = pets.size() > 1; p.others(list.toString()); }
        }
    }

    @Override public void cost(String name, String text) { costs.put(name, text); if (changed != null) changed.run(); }

    @Override
    public void gone(DeskPet pet, String why) {
        pets.remove(pet.who);
        costs.remove(pet.name);
        if (why != null) Toast.makeText(this, pet.name + " 回家了：" + why, Toast.LENGTH_LONG).show();
        tell();
    }

    @Override
    public void onConfigurationChanged(Configuration now) { super.onConfigurationChanged(now); for (DeskPet p : all()) p.area(null); }

    @Override
    public void onDestroy() {
        unregisterReceiver(screen);
        for (DeskPet p : all()) p.close(null);
        super.onDestroy();
    }
}
