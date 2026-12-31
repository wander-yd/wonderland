package app.wonderland.home;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.PixelFormat;
import android.graphics.Point;
import android.graphics.Rect;
import android.graphics.drawable.GradientDrawable;
import android.hardware.display.DisplayManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.view.Display;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewConfiguration;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.WindowMetrics;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Locale;

/**
 * Somebody from the house over the other apps of the phone: a small see-through window with the page src/desk/phone.html in it.
 * Android gives a window every touch inside its frame, also where nothing is drawn. So the window is only as big as the figure, and lower when she sits.
 */
final class DeskPet {
    interface Host { void gone(DeskPet pet, String why); void here(DeskPet pet); void moved(DeskPet pet); void cost(String who, String text); }

    final String who, name;
    private final Context context;
    private final Host host;
    private final WindowManager windows;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final WindowManager.LayoutParams place;
    private final Box box;
    private WebView web;
    private TextView home;
    private final float metre;             // pixels of the screen for one metre
    private int w, h, x, y, cut;
    private boolean ready, away, over, full, dark, side, placed;
    boolean told;                        // has been told where somebody else is

    // The size of the picture in metres: WIDE and TALL of src/desk/phone.js, rounded as src/desk/pet.js does. The window needs it from the start:
    // a page that begins in a window of one point never shows its canvas later, although it draws.
    private static final float WIDE = 1.3f, TALL = 1.85f;
    @SuppressLint("SetJavaScriptEnabled")
    DeskPet(Context app, String who, String name, float dpPerMetre, Host host) {
        this.who = who;
        this.name = name;
        this.host = host;
        Display display = app.getSystemService(DisplayManager.class).getDisplay(Display.DEFAULT_DISPLAY);
        Context there = app.createDisplayContext(display);
        context = Build.VERSION.SDK_INT >= 30 ? there.createWindowContext(WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, null) : there;
        windows = context.getSystemService(WindowManager.class);
        metre = dpPerMetre * context.getResources().getDisplayMetrics().density;
        w = Math.round(WIDE * metre / 4) * 4;
        h = Math.round(TALL * metre / 4) * 4;
        place = window(w, h);
        place.alpha = 0;      // until she has a place
        place.flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE;
        box = new Box(context);
        web = new WebView(context);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.setWebViewClient(new Client());
        web.addJavascriptInterface(new Page(), "phone");      // only our own files are ever loaded here
        box.addView(web, new FrameLayout.LayoutParams(w, h));
        windows.addView(box, place);
        web.loadUrl("https://" + HouseActivity.HOST + "/src/desk/phone.html?who=" + who);
    }

    private WindowManager.LayoutParams window(int wide, int tall) {
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(wide, tall, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS
                        | WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED, PixelFormat.TRANSLUCENT);
        p.gravity = Gravity.TOP | Gravity.LEFT;
        p.setTitle("Wonderland " + who);
        if (Build.VERSION.SDK_INT >= 30) {
            p.setFitInsetsTypes(0);
            p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
        } else p.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        return p;
    }

    int middle() { return x + w / 2; }
    boolean seen() { return placed && !away; }

    /** The part of the screen she may stand on: above the bar at the bottom. Again after the phone was turned. */
    void area(Integer at) {
        if (over) return;
        Rect all;
        int floor;
        if (Build.VERSION.SDK_INT >= 30) {
            WindowMetrics m = windows.getMaximumWindowMetrics();
            Insets bars = m.getWindowInsets().getInsetsIgnoringVisibility(WindowInsets.Type.navigationBars() | WindowInsets.Type.displayCutout());
            all = new Rect(m.getBounds());
            floor = all.bottom - bars.bottom;
            all.left += bars.left;
            all.right -= bars.right;
        } else {
            Point size = new Point();
            windows.getDefaultDisplay().getRealSize(size);
            int id = context.getResources().getIdentifier("navigation_bar_height", "dimen", "android");
            all = new Rect(0, 0, size.x, size.y);
            floor = size.y - (id == 0 ? 0 : context.getResources().getDimensionPixelSize(id));
        }
        // A phone on its side is for films and games. A tablet is often held that way.
        side = all.width() > all.height() && context.getResources().getConfiguration().smallestScreenWidthDp < 600;
        say(String.format(Locale.ROOT, "screen({left:%d,right:%d,floor:%d,scale:%.2f%s})", all.left, all.right, floor, metre, at == null ? "" : ",at:" + at));
        hide();
    }

    void others(String list) { if (ready) say("others([" + list + "])"); }

    /** The screen is off: nothing is drawn. */
    void dark(boolean on) { dark = on; hide(); }

    private void hide() {
        boolean now = dark || full || side;
        if (over || now == away) return;
        away = now;
        web.setVisibility(away ? View.INVISIBLE : View.VISIBLE);
        if (away) { forgetHome(); web.onPause(); } else web.onResume();
        say("sleep(" + away + ")");
        put();
    }

    private void say(String what) { if (web != null) web.evaluateJavascript("globalThis.desk?." + what, null); }

    // The window itself stays while she hides, see-through and out of the way of touches: it hears when the film is over.
    private void put() {
        if (over || !ready || !placed) return;
        place.alpha = away ? 0 : 1;
        place.height = h - cut;
        place.x = x;
        place.y = y + cut;
        if (away) place.flags |= WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE; else place.flags &= ~WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE;
        web.setTranslationY(-cut);
        windows.updateViewLayout(box, place);
    }

    void close(String why) {
        if (over) return;
        over = true;
        forgetHome();
        main.removeCallbacksAndMessages(null);
        windows.removeView(box);
        box.removeAllViews();
        web.destroy();
        web = null;
        host.gone(this, why);
    }

    // Pressed for a while: a small button to send her home.
    private void askHome() {
        if (home != null || away) return;
        say("click()");      // she stops and looks at you, instead of walking away from her button
        float d = context.getResources().getDisplayMetrics().density;
        home = new TextView(context);
        home.setText(name + " 回家");
        home.setTextColor(Color.WHITE);
        home.setTextSize(15);
        home.setPadding((int) (18 * d), (int) (11 * d), (int) (18 * d), (int) (11 * d));
        GradientDrawable back = new GradientDrawable();
        back.setColor(Color.rgb(0x1d, 0x27, 0x36));
        back.setCornerRadius(24 * d);
        home.setBackground(back);
        home.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { close(null); } });
        home.measure(0, 0);
        WindowManager.LayoutParams p = window(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT);
        p.setTitle("Wonderland home");
        p.x = Math.max(0, middle() - home.getMeasuredWidth() / 2);
        p.y = Math.max(0, y + cut - home.getMeasuredHeight());
        windows.addView(home, p);
        main.postDelayed(forget, 4000);
    }
    private final Runnable forget = new Runnable() { @Override public void run() { forgetHome(); } };
    private void forgetHome() {
        if (home == null) return;
        main.removeCallbacks(forget);
        windows.removeView(home);
        home = null;
    }

    /** Takes every touch before the page does: a tap, a drag, or a long press. */
    private final class Box extends FrameLayout {
        private final int slop = ViewConfiguration.get(getContext()).getScaledTouchSlop();
        private float downX, downY;
        private boolean dragged, asked;
        private final Runnable longer = new Runnable() { @Override public void run() { asked = true; askHome(); } };

        Box(Context c) { super(c); }

        @Override public boolean onInterceptTouchEvent(MotionEvent e) { return true; }

        @SuppressLint("ClickableViewAccessibility")
        @Override
        public boolean onTouchEvent(MotionEvent e) {
            float px = e.getRawX(), py = e.getRawY();
            switch (e.getActionMasked()) {
                case MotionEvent.ACTION_DOWN:
                    downX = px; downY = py; dragged = asked = false;
                    postDelayed(longer, 600);
                    break;
                case MotionEvent.ACTION_MOVE:
                    if (!dragged && Math.hypot(px - downX, py - downY) > slop) { dragged = true; removeCallbacks(longer); forgetHome(); hold(downX, downY); }
                    if (dragged) hold(px, py);
                    break;
                case MotionEvent.ACTION_UP:
                case MotionEvent.ACTION_CANCEL:
                    removeCallbacks(longer);
                    if (dragged) say("drop()"); else if (!asked && e.getActionMasked() == MotionEvent.ACTION_UP) say("click()");
                    break;
                default:
            }
            return true;
        }
        private void hold(float px, float py) { say(String.format(Locale.ROOT, "hold(%.1f,%.1f)", px, py)); }

        // An app that fills the screen, such as a film or a game, puts the bar at the top away.
        @Override
        public WindowInsets onApplyWindowInsets(WindowInsets insets) {
            if (Build.VERSION.SDK_INT >= 30) {
                boolean now = !insets.isVisible(WindowInsets.Type.statusBars());
                if (now != full) { full = now; hide(); }
            }
            return insets;
        }
    }

    /** What the page says. It comes on another thread. */
    private final class Page {
        @JavascriptInterface public void here() { main.post(new Runnable() { @Override public void run() { host.here(DeskPet.this); } }); }
        @JavascriptInterface public void ready(final int wide, final int tall) {
            main.post(new Runnable() { @Override public void run() {
                if (over) return;
                w = wide; h = tall; ready = true;
                web.setLayoutParams(new FrameLayout.LayoutParams(w, h));
                put();
            } });
        }
        @JavascriptInterface public void place(final int atX, final int atY, final int top) {
            main.post(new Runnable() { @Override public void run() { x = atX; y = atY; cut = top; placed = true; put(); host.moved(DeskPet.this); } });
        }
        @JavascriptInterface public void failed(final String why) { main.post(new Runnable() { @Override public void run() { close(why); } }); }
        @JavascriptInterface public void cost(double each, double ms, double most) {
            final String text = String.format(Locale.ROOT, "每秒 %.0f 張，每張 %.1f 毫秒，最長 %.0f 毫秒", each, ms, most);
            main.post(new Runnable() { @Override public void run() { host.cost(name, text); } });
        }
    }

    private final class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            String path = request.getUrl().getPath();
            if (HouseActivity.HOST.equals(request.getUrl().getHost()) && path != null) try {
                return HouseActivity.answer(200, "OK", HouseActivity.type(path), context.getAssets().open("house" + path));
            } catch (IOException missing) { /* below */ }
            return HouseActivity.answer(404, "Not Found", "text/plain", new ByteArrayInputStream(new byte[0]));
        }
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) { return true; }
        @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) { close("手機的記憶體不夠，把畫面關掉了"); return true; }
    }
}
