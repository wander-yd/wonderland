package app.wonderland.ar;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** Starts the pages and sends you to Chrome. This screen is what you see when you come back. */
public class ArActivity extends Activity {
    static final String PAGE = "http://localhost:" + Pages.PORT + "/src/ar/ar.html";
    private TextView words;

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
        words.setText("角色會在 Chrome 裡出現。\n\nChrome 說頁面打不開的時候，回到這裡再按一次。");
        Button go = new Button(this);
        go.setText("在 Chrome 打開");
        go.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { open(); } });
        LinearLayout.LayoutParams at = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        at.topMargin = edge;
        all.addView(words);
        all.addView(go, at);
        setContentView(all);
        if (state == null) open();
    }

    private void open() {
        startForegroundService(new Intent(this, Lender.class));
        // A moment for the pages to open, or Chrome comes too early.
        words.postDelayed(new Runnable() {
            @Override
            public void run() {
                if (Lender.taken) { words.setText("這部手機上有別的程式佔用了 " + Pages.PORT + " 這個位置。重新開機後再試一次。"); return; }
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(PAGE)).setPackage("com.android.chrome").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
                catch (ActivityNotFoundException none) { words.setText("這部手機沒有 Chrome。AR 需要 Chrome，請先從 Play 商店安裝。"); }
            }
        }, 400);
    }
}
