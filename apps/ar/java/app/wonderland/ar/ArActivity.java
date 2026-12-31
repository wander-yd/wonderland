package app.wonderland.ar;

import android.Manifest;
import android.app.Activity;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.opengl.GLSurfaceView;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import com.google.ar.core.ArCoreApk;
import com.google.ar.core.CameraConfig;
import com.google.ar.core.CameraConfigFilter;
import com.google.ar.core.Config;
import com.google.ar.core.Session;
import com.google.ar.core.exceptions.UnavailableDeviceNotCompatibleException;
import com.google.ar.core.exceptions.UnavailableUserDeclinedInstallationException;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;
import java.util.EnumSet;
import org.json.JSONObject;

/** The camera's picture (Eyes) at the back, and over it a page (src/ar) that sees through except where the character is. */
public class ArActivity extends Activity implements Eyes.Page {
    static final String HOST = "appassets.androidplatform.net", START = "https://" + HOST + "/src/ar/ar.html";
    private WebView web;
    private GLSurfaceView glass;
    private Eyes eyes;
    private Session session;
    private volatile boolean deep, can;        // deep: the page wants to know how far away things are. can: this phone can tell
    private boolean wanted, front, ask;        // wanted: the page wants AR. front: the app is in front. ask: Google's AR may still offer to install itself

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        eyes = new Eyes(this, this);
        glass = new GLSurfaceView(this);
        glass.setEGLContextClientVersion(2);
        glass.setPreserveEGLContextOnPause(true);
        glass.setRenderer(eyes);
        glass.setVisibility(View.GONE);
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.setWebViewClient(new Client());
        web.addJavascriptInterface(new Phone(), "phone");
        FrameLayout all = new FrameLayout(this);
        all.addView(glass);
        all.addView(web);
        setContentView(all);
        fill();
        web.loadUrl(START);
    }

    /** What the page may ask for. These arrive on a thread of their own. */
    class Phone {
        @JavascriptInterface public void start() { runOnUiThread(new Runnable() { @Override public void run() { wanted = ask = true; begin(); } }); }
        @JavascriptInterface public void stop() { runOnUiThread(new Runnable() { @Override public void run() { end(); } }); }
        @JavascriptInterface public String version() { try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (PackageManager.NameNotFoundException never) { return ""; } }
        @JavascriptInterface public boolean torch() { return getPackageManager().hasSystemFeature(PackageManager.FEATURE_CAMERA_FLASH); }
        @JavascriptInterface public void shine(boolean on) { eyes.torch = on ? 1 : 0; }
        @JavascriptInterface public void deep(boolean on) { deep = on; eyes.deep = on && can; }
        @JavascriptInterface public boolean measures() { return can; }
        @JavascriptInterface public void hands(boolean on) { eyes.hands.on = on; }
        @JavascriptInterface public void otherHand() { eyes.hands.again = true; }
        @JavascriptInterface public String handless() { return eyes.hands.why; }
        // Only for apps/ar/check.mjs, and only in a debug build.
        @JavascriptInterface public String tryHand() throws Exception {
            if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) == 0) return "";
            Bitmap one = BitmapFactory.decodeStream(getAssets().open("hand.jpg"));
            int w = one.getWidth(), h = one.getHeight();
            int[] all = new int[w * h];
            one.getPixels(all, 0, w, 0, 0, w, h);
            return eyes.hands.look(all, w, h);
        }
        @JavascriptInterface public void put() { eyes.tapped = true; }
    }

    // Goes through everything AR needs, one thing after the other. Called again each time one of them has been settled.
    private void begin() {
        if (!wanted || !front || session != null) return;
        try {
            ArCoreApk.Availability may = ArCoreApk.getInstance().checkAvailability(this);
            if (may.isTransient()) { web.postDelayed(new Runnable() { @Override public void run() { begin(); } }, 200); return; }
            if (may == ArCoreApk.Availability.UNSUPPORTED_DEVICE_NOT_CAPABLE) { fail("never", ""); return; }
            if (may == ArCoreApk.Availability.SUPPORTED_NOT_INSTALLED || may == ArCoreApk.Availability.SUPPORTED_APK_TOO_OLD) say("install", "");
            if (ArCoreApk.getInstance().requestInstall(this, ask) == ArCoreApk.InstallStatus.INSTALL_REQUESTED) { ask = false; return; }      // onResume comes back here
            if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) { requestPermissions(new String[] {Manifest.permission.CAMERA}, 1); return; }
            Session s = new Session(this);
            String seen = brightest(s);
            Config c = new Config(s);
            c.setPlaneFindingMode(Config.PlaneFindingMode.HORIZONTAL);
            c.setLightEstimationMode(Config.LightEstimationMode.AMBIENT_INTENSITY);
            c.setUpdateMode(Config.UpdateMode.LATEST_CAMERA_IMAGE);
            c.setFocusMode(Config.FocusMode.FIXED);           // Google: better for finding the way. A focus that hunts in a dim room blurs what ARCore looks for
            can = s.isDepthModeSupported(Config.DepthMode.AUTOMATIC);
            eyes.deep = deep && can;
            if (can) c.setDepthMode(Config.DepthMode.AUTOMATIC);      // finds a plain floor before ARCore is sure of a whole plane, and what stands before the character
            s.configure(c);
            session = s;
            eyes.clear();
            s.resume();
            eyes.session = s;
            glass.setVisibility(View.VISIBLE);
            glass.onResume();
            say("on", seen + (can ? " D" : ""));
        } catch (UnavailableUserDeclinedInstallationException no) { fail("declined", "");
        } catch (UnavailableDeviceNotCompatibleException no) { fail("never", "");
        } catch (Exception e) { fail("failed", e.getClass().getSimpleName() + " " + e.getMessage()); }
    }

    // Of the camera's ways at 30 pictures a second, the one that may go slowest: in a dim room it can keep the shutter open for longer, and the picture is brighter.
    private static String brightest(Session s) {
        CameraConfig best = null;
        for (CameraConfig c : s.getSupportedCameraConfigs(new CameraConfigFilter(s).setTargetFps(EnumSet.of(CameraConfig.TargetFps.TARGET_FPS_30))))
            if (best == null || c.getFpsRange().getLower() < best.getFpsRange().getLower()) best = c;      // equal ones: Google's own order
        if (best != null) s.setCameraConfig(best);
        CameraConfig now = s.getCameraConfig();
        return now.getFpsRange().getLower() + "-" + now.getFpsRange().getUpper() + " " + now.getImageSize();
    }

    private void end() {
        wanted = false;
        if (session == null) return;
        glass.onPause();                       // waits until nothing is being drawn
        eyes.session = null;
        session.pause();
        session.close();
        session = null;
        eyes.clear();
        glass.setVisibility(View.GONE);
    }

    private void fail(String what, String why) { end(); say(what, why); }

    private void say(String what, String why) {
        if (web != null) web.evaluateJavascript("arSays(" + JSONObject.quote(what) + "," + JSONObject.quote(why + " (" + Build.MANUFACTURER + " " + Build.MODEL + ")") + ")", null);
    }

    @Override
    public void broken(final String why) { runOnUiThread(new Runnable() { @Override public void run() { if (session != null) fail("failed", why); } }); }

    @Override
    public void stuck() { runOnUiThread(new Runnable() { @Override public void run() { if (session != null && front) { Log.i("Wonderland", "no pictures: the camera starts again"); rest(); go(); } } }); }

    private void rest() { glass.onPause(); eyes.session = null; session.pause(); }
    private void go() { try { session.resume(); eyes.fresh = 0; eyes.session = session; glass.onResume(); } catch (Exception e) { fail("failed", e.getClass().getSimpleName() + " " + e.getMessage()); } }

    @Override
    public void picture(final int id, final String facts) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (web == null || session == null) return;
                web.evaluateJavascript("arFrame(" + facts + ")", new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String done) {
                        if (web != null) web.postVisualStateCallback(id, new WebView.VisualStateCallback() { @Override public void onComplete(long n) { eyes.drawn((int) n); } });
                    }
                });
            }
        });
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] names, int[] given) {
        if (given.length == 0) return;         // interrupted: it will be asked again
        if (given[0] == PackageManager.PERMISSION_GRANTED) begin();
        else fail(shouldShowRequestPermissionRationale(names[0]) ? "camera" : "blocked", "");
    }

    @Override
    protected void onResume() {
        super.onResume();
        front = true;
        web.onResume();
        if (session == null) { begin(); return; }
        go();
    }

    @Override
    protected void onPause() {
        front = false;
        if (session != null) rest();
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        end();
        WebView w = web;
        web = null;
        ((FrameLayout) w.getParent()).removeView(w);
        w.destroy();
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() { if (session != null) { end(); say("off", ""); } else super.onBackPressed(); }

    @Override
    public void onWindowFocusChanged(boolean focus) { super.onWindowFocusChanged(focus); if (focus) fill(); }

    @SuppressWarnings("deprecation")
    private void fill() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            c.hide(WindowInsets.Type.systemBars());
        } else getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    // The page's files lie in assets/house. Nothing else can be fetched.
    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            String path = request.getUrl().getPath();
            if (HOST.equals(request.getUrl().getHost()) && path != null) try {
                return new WebResourceResponse(type(path), "utf-8", 200, "OK", Collections.singletonMap("Cache-Control", "no-store"), getAssets().open("house" + path));
            } catch (IOException missing) { /* 404 */ }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
        }

        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) { return true; }
        @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) { finish(); return true; }      // the phone took the page's memory
    }

    static String type(String path) {
        switch (path.substring(path.lastIndexOf('.') + 1)) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "json": return "application/json";
            case "webp": return "image/webp";
            case "png": return "image/png";
            default: return "application/octet-stream";
        }
    }
}
