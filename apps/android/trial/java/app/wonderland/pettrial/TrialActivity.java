package app.wonderland.pettrial;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import app.wonderland.home.DeskService;

/** The one page of the trial: allow it, choose a size, send somebody out, and see what it costs. */
public final class TrialActivity extends Activity {
    private static final String[][] WHO = {{"daisy", "Daisy"}, {"lotus", "Lotus"}};
    private static final String[] SIZES = {"小", "中", "大"};
    private static final float[] METRE = {80, 105, 140};      // dp for one metre; she is 1.6 m
    private final Button[] people = new Button[WHO.length], sizes = new Button[SIZES.length];
    private Button allow, stuck;
    private TextView cost;
    private int size = 1;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        app.wonderland.home.DeskPet.TRY = getIntent().getIntExtra("try", 0);
        size = getPreferences(MODE_PRIVATE).getInt("size", 1);
        final int d = (int) getResources().getDisplayMetrics().density;
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        ScrollView all = new ScrollView(this);
        all.addView(page);
        all.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets i) { v.setPadding(24 * d, i.getSystemWindowInsetTop() + 24 * d, 24 * d, i.getSystemWindowInsetBottom() + 24 * d); return i; }
        });
        text(page, "桌寵試用", 26);
        text(page, "讓 Daisy 或 Lotus 站在其他 app 上面。點一下會揮手，按住可以拖動，長按會出現「回家」。橫着拿手機或全螢幕時會躲起來。", 15);
        allow = button(page, new View.OnClickListener() { @Override public void onClick(View v) {
            startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
        } });
        stuck = button(page, new View.OnClickListener() { @Override public void onClick(View v) {
            startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
        } });
        stuck.setText("開關是灰色的？按這裏，再按右上角 ⋮ 的「允許受限制的設定」");
        for (int i = 0; i < WHO.length; i++) {
            final String[] who = WHO[i];
            people[i] = button(page, new View.OnClickListener() { @Override public void onClick(View v) {
                boolean out = DeskService.isOut(who[0]);
                startForegroundService(new Intent(TrialActivity.this, DeskService.class).setAction(out ? DeskService.HOME : DeskService.OUT)
                        .putExtra(DeskService.WHO, who[0]).putExtra(DeskService.NAME, who[1]).putExtra(DeskService.SIZE, METRE[size]));
            } });
            people[i].setContentDescription(who[0]);
        }
        text(page, "大小（下次放出來時才會變）", 15);
        LinearLayout row = new LinearLayout(this);
        page.addView(row);
        for (int i = 0; i < SIZES.length; i++) {
            final int n = i;
            sizes[i] = new Button(this);
            sizes[i].setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { size = n; getPreferences(MODE_PRIVATE).edit().putInt("size", n).apply(); show(); } });
            row.addView(sizes[i], new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1));
        }
        cost = text(page, "", 14);
        setContentView(all);
        if (Build.VERSION.SDK_INT >= 33) requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, 1);
    }

    private TextView text(LinearLayout page, String words, float size) {
        TextView t = new TextView(this);
        t.setText(words);
        t.setTextSize(size);
        t.setPadding(0, 12, 0, 24);
        page.addView(t);
        return t;
    }
    private Button button(LinearLayout page, View.OnClickListener then) {
        Button b = new Button(this);
        b.setAllCaps(false);
        b.setOnClickListener(then);
        page.addView(b);
        return b;
    }

    @Override protected void onResume() { super.onResume(); DeskService.changed = new Runnable() { @Override public void run() { show(); } }; show(); }
    @Override protected void onPause() { DeskService.changed = null; super.onPause(); }

    private void show() {
        boolean may = Settings.canDrawOverlays(this);
        allow.setText(may ? "已允許顯示在其他 app 上面" : "第一步：允許顯示在其他 app 上面");
        allow.setEnabled(!may);
        stuck.setVisibility(may ? View.GONE : View.VISIBLE);
        for (int i = 0; i < WHO.length; i++) { people[i].setEnabled(may); people[i].setText(DeskService.isOut(WHO[i][0]) ? WHO[i][1] + " 回家" : "放 " + WHO[i][1] + " 出來"); }
        for (int i = 0; i < SIZES.length; i++) sizes[i].setText((i == size ? "● " : "") + SIZES[i]);
        String c = DeskService.cost();
        cost.setText(c.isEmpty() ? "" : "畫得順不順：\n" + c);
    }
}
