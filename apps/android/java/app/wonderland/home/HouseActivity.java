package app.wonderland.home;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.ParcelFileDescriptor;
import android.provider.DocumentsContract;
import android.util.Base64;
import android.util.Log;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Shows the house, which lies in assets/house, on the whole screen. Works without a network. */
public class HouseActivity extends Activity {
    // Android keeps this name for pages inside an app. The settings are stored under it: never change it.
    static final String HOST = "appassets.androidplatform.net";
    static final String START = "https://" + HOST + "/index.html";
    static final int FILES = 1, SAVE = 2;
    static final String RELEASES = "https://github.com/wander-yd/wonderland/releases/latest";
    // Leaves the television, or closes the menu if it is open, and says whether it did.
    static final String CLOSE_MENU = "(function(){if(window.wonderland&&wonderland.watch&&wonderland.watch.on){wonderland.watch.leave();return true}"
            + "if(!document.body.classList.contains('menu'))return false;"
            + "dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true}));"
            + "return !document.body.classList.contains('menu')})()";

    private volatile String latest;            // the newest version there is, once GitHub has answered
    private WebView web;
    private ValueCallback<Uri[]> asked;        // the page is waiting for the files you pick

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);   // to sit by the fire
        String releases = RELEASES;
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
            if (getIntent().getStringExtra("releases") != null) releases = getIntent().getStringExtra("releases");   // tests
        }
        look(releases);
        open();
    }

    // Is there a newer version? GitHub answers the address of the newest release by sending you on to .../tag/v1.2.0.
    // Only that is read. Nothing waits for it. A phone may still be finding its network, and GitHub
    // may be busy, so it tries three times; without an answer there is simply no answer. src/news.js shows it.
    private void look(final String releases) {
        new Thread("releases") {
            @Override
            public void run() {
                for (int i = 0; i < 3 && latest == null; i++) try {
                    if (i > 0) Thread.sleep(20000);
                    HttpURLConnection c = (HttpURLConnection) new URL(releases).openConnection();
                    c.setRequestMethod("HEAD");
                    c.setInstanceFollowRedirects(false);
                    c.setConnectTimeout(8000);
                    c.setReadTimeout(8000);
                    c.setRequestProperty("User-Agent", "Wonderland");
                    latest = version(c.getHeaderField("Location"));
                    int code = c.getResponseCode();
                    if (latest == null) Log.w("Wonderland", "newest version: GitHub answered " + code);
                    c.disconnect();
                    if (code < 400) return;
                } catch (IOException | RuntimeException offline) { Log.w("Wonderland", "newest version: " + offline); } catch (InterruptedException end) { return; }
            }
        }.start();
    }

    static String version(String address) {
        Matcher m = Pattern.compile("/releases/tag/v(\\d+\\.\\d+\\.\\d+)$").matcher(address == null ? "" : address);
        return m.find() ? m.group(1) : null;
    }

    private String versions() {
        String now = "";
        try { now = getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (PackageManager.NameNotFoundException never) { /* it is this app */ }
        return "{\"now\":\"" + now + "\",\"latest\":" + (latest == null ? "null" : "\"" + latest + "\"") + "}";
    }

    private void open() {
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(0x1d, 0x27, 0x36));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);          // where you were, and the menu's choices
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Files());
        setContentView(web, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        fillScreen();
        web.loadUrl(START);
    }

    @SuppressWarnings("deprecation")
    private void fillScreen() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            c.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) fillScreen();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web == null) open(); else web.onResume();
    }

    @Override
    protected void onPause() {
        if (web != null) web.onPause();        // no drawing and no sound while you are elsewhere
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        close();
        super.onDestroy();
    }

    private void close() {
        answerFiles(null);
        if (out != null) { out.end(); out = null; }
        if (web == null) return;
        ViewGroup parent = (ViewGroup) web.getParent();
        if (parent != null) parent.removeView(web);
        web.destroy();
        web = null;
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web == null) { moveTaskToBack(true); return; }
        web.evaluateJavascript(CLOSE_MENU, new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String closed) {
                if (!"true".equals(closed)) moveTaskToBack(true);   // the house stays as it is for next time
            }
        });
    }

    // Your own model or clothes: the page asks, Android's own file picker opens, and only what you pick is handed over.
    private class Files extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> answer, FileChooserParams wish) {
            answerFiles(null);
            asked = answer;
            Intent pick = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")   // .vrm has no type that phones know
                    .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, wish.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
            try { startActivityForResult(pick, FILES); } catch (ActivityNotFoundException none) { answerFiles(null); }
            return true;
        }
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        if (code == FILES) answerFiles(result == RESULT_OK ? picked(data) : null);
        else if (code == SAVE) {
            Uri file = result == RESULT_OK && data != null ? data.getData() : null;
            if (out != null && out.asked) out.chosen(file); else dropEmpty(file);      // the page that asked is gone
        }
        else super.onActivityResult(code, result, data);
    }

    static Uri[] picked(Intent data) {
        if (data == null) return null;
        ClipData many = data.getClipData();
        if (many == null) return data.getData() == null ? null : new Uri[] {data.getData()};
        Uri[] files = new Uri[many.getItemCount()];
        for (int i = 0; i < files.length; i++) files[i] = many.getItemAt(i).getUri();
        return files;
    }

    // Always answer, also with nothing: otherwise the page can never ask again.
    private void answerFiles(Uri[] files) {
        ValueCallback<Uri[]> answer = asked;
        asked = null;
        if (answer != null) answer.onReceiveValue(files);
    }

    // A backup: a WebView can't download what the page made, so the page hands it over in pieces (src/backup/app.js) and you choose where it goes.
    // Only the house itself gets this line, not the player on the television: that is why it is no JavascriptInterface.
    private Out out;

    // The picker makes the file before anything is in it. An empty one looks like a backup and is none.
    private void dropEmpty(Uri file) {
        if (file == null) return;
        try (ParcelFileDescriptor f = getContentResolver().openFileDescriptor(file, "r")) {
            if (f == null || f.getStatSize() != 0) return;
        } catch (IOException | RuntimeException unknown) { return; }
        try { DocumentsContract.deleteDocument(getContentResolver(), file); } catch (IOException | RuntimeException stays) { Log.w("Wonderland", "backup: " + stays); }
    }

    private final class Out extends WebMessagePort.WebMessageCallback {
        private final WebMessagePort port;
        private final HandlerThread thread = new HandlerThread("backup");      // writing must not hold up the screen
        private final Handler work;
        private Uri place;
        private OutputStream to;
        volatile boolean asked;

        Out(WebView view) {
            thread.start();
            work = new Handler(thread.getLooper());
            WebMessagePort[] both = view.createWebMessageChannel();
            port = both[0];
            port.setWebMessageCallback(this, work);
            view.postWebMessage(new WebMessage("wonderland:files", new WebMessagePort[] {both[1]}), Uri.parse("https://" + HOST));
        }

        @Override
        public void onMessage(WebMessagePort from, WebMessage message) {
            String said = message.getData();
            if (said == null) return;
            try {
                if (said.startsWith("name:")) { ask(said.substring(5)); return; }
                if (to == null) throw new IOException("no file is open");
                if (said.startsWith("part:")) to.write(Base64.decode(said.substring(5), Base64.DEFAULT));
                else if (said.equals("end")) { OutputStream done = to; to = null; done.close(); place = null; }
                say("ok");
            } catch (IOException | RuntimeException e) {
                Log.w("Wonderland", "backup: " + e);
                drop();
                say("failed");
            }
        }

        private void ask(final String name) {
            drop();
            asked = true;
            runOnUiThread(new Runnable() { @Override public void run() {
                Intent where = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE, name);
                try { startActivityForResult(where, SAVE); } catch (ActivityNotFoundException none) { asked = false; say("failed"); }
            } });
        }

        void chosen(final Uri file) {
            asked = false;
            work.post(new Runnable() { @Override public void run() {
                if (file == null) { say("no"); return; }
                try {
                    to = getContentResolver().openOutputStream(file, "wt");      // t: nothing stays of a longer one that is written over
                    if (to == null) throw new IOException("the place gives no file");
                    place = file;
                    say("ok");
                } catch (IOException | RuntimeException e) { Log.w("Wonderland", "backup: " + e); dropEmpty(file); say("failed"); }
            } });
        }

        // Half a backup is none: what was begun is taken away again.
        private void drop() {
            if (to != null) try { to.close(); } catch (IOException gone) { /* below */ }
            to = null;
            if (place != null) try { DocumentsContract.deleteDocument(getContentResolver(), place); } catch (IOException | RuntimeException stays) { Log.w("Wonderland", "backup: " + stays); }
            place = null;
        }

        private void say(String what) { try { port.postMessage(new WebMessage(what)); } catch (IllegalStateException closed) { /* the page is gone */ } }
        void end() { work.post(new Runnable() { @Override public void run() { drop(); try { port.close(); } catch (IllegalStateException closed) { /* already */ } thread.quitSafely(); } }); }
    }

    // What YouTube's player on the television needs (src/game/tube.js): itself, its videos and pictures, and its advertisements.
    static final Pattern TUBE = Pattern.compile("(^|\\.)(youtube\\.com|youtube-nocookie\\.com|googlevideo\\.com|ytimg\\.com|ggpht\\.com|googleusercontent\\.com|gstatic\\.com|google\\.com|googleapis\\.com|doubleclick\\.net|googlesyndication\\.com)$");
    static boolean tube(Uri u) { return "https".equals(u.getScheme()) && u.getHost() != null && TUBE.matcher(u.getHost()).find(); }

    // Which way up the house stays (src/screen.js). Wide and tall may still be turned upside down.
    static int way(String wish) {
        if (wish.equals("wide")) return ActivityInfo.SCREEN_ORIENTATION_USER_LANDSCAPE;
        if (wish.equals("tall")) return ActivityInfo.SCREEN_ORIENTATION_USER_PORTRAIT;
        return ActivityInfo.SCREEN_ORIENTATION_FULL_USER;
    }

    private void turn(final String wish) {
        runOnUiThread(new Runnable() { @Override public void run() { setRequestedOrientation(way(wish)); } });
    }

    private class Client extends WebViewClient {
        @Override
        public void onPageFinished(WebView view, String address) {
            if (view != web || address == null || !address.startsWith("https://" + HOST + "/")) return;
            if (out != null) out.end();
            out = new Out(view);
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            if (tube(request.getUrl())) return null;      // from the internet
            if (!HOST.equals(request.getUrl().getHost())) return answer(403, "Forbidden", "text/plain", new ByteArrayInputStream(new byte[0]));
            String path = request.getUrl().getPath();
            if (path == null || path.equals("/")) path = "/index.html";
            if (path.equals("/app/version.json")) return answer(200, "OK", "application/json", new ByteArrayInputStream(versions().getBytes(StandardCharsets.UTF_8)));
            if (path.startsWith("/app/turn/")) { turn(path.substring(10)); return answer(200, "OK", "text/plain", new ByteArrayInputStream(new byte[0])); }
            try {
                return answer(200, "OK", type(path), getAssets().open("house" + path));
            } catch (IOException missing) {
                return answer(404, "Not Found", "text/plain", new ByteArrayInputStream(new byte[0]));
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (HOST.equals(request.getUrl().getHost()) || !request.isForMainFrame() && tube(request.getUrl())) return false;
            // The credits for the sounds open in the phone's own browser.
            if ("https".equals(request.getUrl().getScheme())) {
                try { startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl())); } catch (ActivityNotFoundException none) { /* no browser */ }
            }
            return true;
        }

        // The phone may stop the page to free memory. Without this the whole app would crash.
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            if (view != web) return true;
            close();
            if (hasWindowFocus()) open();      // otherwise onResume opens it again
            return true;
        }
    }

    static WebResourceResponse answer(int code, String reason, String type, InputStream body) {
        Map<String, String> headers = new HashMap<String, String>();
        headers.put("Cache-Control", "no-store");   // an update of the app must show at once
        boolean text = type.startsWith("text/") || type.equals("application/json");
        return new WebResourceResponse(type, text ? "utf-8" : null, code, reason, headers, body);
    }

    static String type(String path) {
        String end = path.substring(path.lastIndexOf('.') + 1);
        if (end.equals("html")) return "text/html";
        if (end.equals("js")) return "text/javascript";
        if (end.equals("css")) return "text/css";
        if (end.equals("json")) return "application/json";
        if (end.equals("wasm")) return "application/wasm";
        if (end.equals("webp")) return "image/webp";
        if (end.equals("png")) return "image/png";
        if (end.equals("jpg")) return "image/jpeg";
        if (end.equals("svg")) return "image/svg+xml";
        if (end.equals("mp3")) return "audio/mpeg";
        if (end.equals("txt")) return "text/plain";
        return "application/octet-stream";      // .bin too
    }
}
