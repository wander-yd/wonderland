package app.wonderland.ar;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Starts the pages and sends you to Chrome. This screen is what you see when you come back. */
public class ArActivity extends Activity {
    static final String PAGE = "http://localhost:" + Pages.PORT + "/src/ar/ar.html";
    static final String CHROME = "com.android.chrome", AR = "com.google.ar.core";      // AR: without Google's AR service no browser and no app can do this kind of AR
    private TextView words;
    private Button shop;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout all = new LinearLayout(this);
        int edge = (int) (28 * getResources().getDisplayMetrics().density);
        all.setOrientation(LinearLayout.VERTICAL);
        all.setGravity(Gravity.CENTER);
        all.setPadding(edge, edge, edge, edge);
        words = new TextView(this);
        words.setTextSize(18);
        words.setTextColor(Color.rgb(0xf4, 0xea, 0xd9));
        words.setGravity(Gravity.CENTER);
        Button go = new Button(this);
        go.setText("在 Chrome 打開");
        go.setAllCaps(false);
        go.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { open(); } });
        shop = new Button(this);
        shop.setText("到 Play 商店查這部能不能用");
        shop.setAllCaps(false);
        shop.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { shop(); } });
        LinearLayout.LayoutParams at = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        at.topMargin = edge;
        all.addView(words);
        all.addView(shop, at);
        all.addView(go, at);
        setContentView(all);
        tell();
        if (state == null && (has(AR) || getIntent().getBooleanExtra("anyway", false))) open();      // anyway: tests, on an emulator without AR
    }

    @Override protected void onResume() { super.onResume(); tell(); }

    private boolean has(String app) {
        try { return getPackageManager().getApplicationInfo(app, 0).enabled; } catch (PackageManager.NameNotFoundException none) { return false; }
    }

    // Says first whether this device can do AR at all: installing Chrome doesn't help one that can't.
    private void tell() {
        boolean ar = has(AR), chrome = has(CHROME);
        shop.setVisibility(ar ? View.GONE : View.VISIBLE);
        if (!ar) words.setText("這部機器（" + Build.MANUFACTURER + " " + Build.MODEL + "）沒有 Google 的 AR 服務，很可能不能用 AR。\n\n到 Play 商店查一下：可以安裝，裝好再回來；寫着不相容，就是這個型號不能用，裝了 Chrome 也沒有用。");
        else if (!chrome) words.setText("這部機器有 AR，只是沒有 Chrome。這個試用版要用 Chrome 打開，請先從 Play 商店安裝。");
        else words.setText("角色會在 Chrome 裡出現。\n\nChrome 說頁面打不開的時候，回到這裡再按一次。");
    }

    private void shop() {
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + AR))); }
        catch (ActivityNotFoundException none) { words.setText("這部機器沒有 Play 商店，所以也沒有 Google 的 AR，不能用。"); }
    }

    private void open() {
        startForegroundService(new Intent(this, Lender.class));
        // A moment for the pages to open, or Chrome comes too early.
        words.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (Lender.taken) { words.setText("這部手機上有別的程式佔用了 " + Pages.PORT + " 這個位置。重新開機後再試一次。"); return; }
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(PAGE)).setPackage(CHROME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
                catch (ActivityNotFoundException none) { words.setText("這部機器沒有 Chrome。這個試用版要用 Chrome 打開。"); }
            }
        }, 400);
    }
}
