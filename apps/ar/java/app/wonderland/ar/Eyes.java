package app.wonderland.ar;

import android.app.Activity;
import android.media.Image;
import android.opengl.GLES11Ext;
import android.opengl.GLES20;
import android.opengl.GLSurfaceView;
import android.util.Base64;
import com.google.ar.core.Anchor;
import com.google.ar.core.Camera;
import com.google.ar.core.Config;
import com.google.ar.core.Coordinates2d;
import com.google.ar.core.DepthPoint;
import com.google.ar.core.Frame;
import com.google.ar.core.HitResult;
import com.google.ar.core.LightEstimate;
import com.google.ar.core.Plane;
import com.google.ar.core.Point;
import com.google.ar.core.Pose;
import com.google.ar.core.Session;
import com.google.ar.core.Trackable;
import com.google.ar.core.TrackingState;
import com.google.ar.core.exceptions.CameraNotAvailableException;
import com.google.ar.core.exceptions.NotYetAvailableException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.nio.ShortBuffer;
import java.util.Arrays;
import java.util.Locale;
import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/**
 * Draws what the camera sees, and tells the page about each picture: where the phone was, where the floor is.
 *
 * The page needs a moment to draw the character for a picture. If the camera's picture were shown at once, the character would
 * swim behind it whenever the phone turns. So a picture waits here, in one of a few textures, until the page says that it has drawn the
 * character that belongs to it.
 */
class Eyes implements GLSurfaceView.Renderer {
    interface Page { void picture(int id, String facts); void broken(String why); void stuck(); }

    // Change these to taste. LOW: how far under the phone a floor has to be, in metres, or it is a table or a bed.
    // PATIENCE: after so many seconds without one, NEAR is enough, for somebody who sits. STEP: this much higher than the lowest plane is not the floor. EDGE: how far a floor goes on past what ARCore has seen of it. FAR: how far away it may be. WAITING: how many pictures the page may work on at once.
    static final float LOW = 0.8f, NEAR = 0.3f, PATIENCE = 4, STEP = 0.25f, EDGE = 1f, FAR = 6f;
    static final int STUCK = 5;                // so many seconds without a new picture, and the camera is started again: after a long hitch ARCore can run out of pictures and never recovers by itself
    static final int WAITING = 2, KEPT = WAITING + 2;
    // How far away things are goes to the page as one byte for each spot, finer close by: byte = 254 * log(metres / NIGH) / log(REACH / NIGH), 255: not known. WIDEST: no more spots than this in a row. The page has the same two numbers (src/ar/behind.js).
    static final float NIGH = 0.2f, REACH = 12;
    static final int WIDEST = 160;

    private final Activity activity;
    private final Page page;
    volatile Session session;
    volatile boolean tapped;
    volatile boolean deep;                     // the page wants to know how far away things are, and the phone can tell
    final Hands hands;
    volatile int torch = -1;                   // 1: on, 0: off, -1: nothing to change
    private Session bound;
    private Anchor anchor;
    private int puts, id, eye, shown = -1, wide, high, turned = -1, fromEye, fromKept;
    private int[] kept = new int[KEPT], frames = new int[KEPT];
    private final int[] idOf = new int[KEPT];
    private int seen;                          // the newest picture the page has finished
    private final int[] asked = new int[WAITING];      // the pictures it is working on, 0: none
    private int planes;
    private float floor = Float.NaN;           // how high the floor lies, NaN: not known yet. whole: from a plane. under: the plane in the middle of the screen now
    private boolean whole;
    private Plane under;
    private long lastDeep;
    private int failed;                        // how often it gave no distances for some other reason than waiting: after 90 times it isn't asked again
    private byte[] far = new byte[0];
    private short[] row = new short[0];
    private static final byte[] BYTES = new byte[65536];
    static { for (int mm = 0; mm < 65536; mm++) BYTES[mm] = (byte) (mm == 0 || mm >= REACH * 1000 ? 255 : Math.max(0, Math.min(254, Math.round(254 * Math.log(mm / 1000f / NIGH) / Math.log(REACH / NIGH))))); }
    volatile long fresh;                       // when the last new picture came, 0: just started
    private long since, lastTime, looking;
    private final float[] m = new float[16], p = new float[16], light = new float[4];
    private final FloatBuffer corners = floats(-1, -1, 1, -1, -1, 1, 1, 1), plain = floats(0, 0, 1, 0, 0, 1, 1, 1), uv = floats(0, 0, 0, 0, 0, 0, 0, 0);

    Eyes(Activity activity, Page page) { this.activity = activity; this.page = page; hands = new Hands(activity); }

    static FloatBuffer floats(float... v) {
        FloatBuffer b = ByteBuffer.allocateDirect(v.length * 4).order(ByteOrder.nativeOrder()).asFloatBuffer();
        b.put(v).position(0);
        return b;
    }

    /** The page has drawn picture `n`, and it will be on the screen with the next one that Android puts together. */
    synchronized void drawn(int n) { seen = Math.max(seen, n); for (int i = 0; i < WAITING; i++) if (asked[i] != 0 && asked[i] <= n) asked[i] = 0; }

    /** Forgets the spot and everything that is under way. Only while nothing is drawn. */
    synchronized void clear() { hands.stop(); anchor = null; bound = null; shown = -1; seen = id; fresh = lastTime = looking = lastDeep = failed = 0; floor = Float.NaN; whole = false; under = null; torch = -1; tapped = false; Arrays.fill(asked, 0); Arrays.fill(idOf, 0); }

    @Override
    public void onSurfaceCreated(GL10 gl, EGLConfig config) {
        String through = "attribute vec2 at; attribute vec2 uv; varying vec2 v; void main() { v = uv; gl_Position = vec4(at, 0.0, 1.0); }";
        fromEye = program(through, "#extension GL_OES_EGL_image_external : require\nprecision mediump float; varying vec2 v; uniform samplerExternalOES t; void main() { gl_FragColor = vec4(texture2D(t, v).rgb, 1.0); }");
        fromKept = program(through, "precision mediump float; varying vec2 v; uniform sampler2D t; void main() { gl_FragColor = vec4(texture2D(t, v).rgb, 1.0); }");
        int[] one = new int[1];
        GLES20.glGenTextures(1, one, 0);
        eye = one[0];
        soft(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, eye);
        kept = new int[KEPT];
        frames = new int[KEPT];
        bound = null;
    }

    @Override
    public synchronized void onSurfaceChanged(GL10 gl, int w, int h) {
        wide = w;
        high = h;
        turned = -1;
        if (kept[0] != 0) { GLES20.glDeleteTextures(KEPT, kept, 0); GLES20.glDeleteFramebuffers(KEPT, frames, 0); }
        GLES20.glGenTextures(KEPT, kept, 0);
        GLES20.glGenFramebuffers(KEPT, frames, 0);
        for (int i = 0; i < KEPT; i++) {
            soft(GLES20.GL_TEXTURE_2D, kept[i]);
            GLES20.glTexImage2D(GLES20.GL_TEXTURE_2D, 0, GLES20.GL_RGBA, w, h, 0, GLES20.GL_RGBA, GLES20.GL_UNSIGNED_BYTE, null);
            GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, frames[i]);
            GLES20.glFramebufferTexture2D(GLES20.GL_FRAMEBUFFER, GLES20.GL_COLOR_ATTACHMENT0, GLES20.GL_TEXTURE_2D, kept[i], 0);
        }
        GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, 0);
        Arrays.fill(idOf, 0);
        shown = -1;
    }

    @Override
    public void onDrawFrame(GL10 gl) {
        Session s = session;
        if (s != null) try { look(s); } catch (CameraNotAvailableException | RuntimeException e) { session = null; page.broken(e.getClass().getSimpleName() + " " + e.getMessage()); }
        GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, 0);
        GLES20.glViewport(0, 0, wide, high);
        GLES20.glClearColor(0.114f, 0.153f, 0.212f, 1);
        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT);
        synchronized (this) { for (int i = 0; i < KEPT; i++) if (idOf[i] != 0 && idOf[i] <= seen && (shown < 0 || idOf[i] > idOf[shown])) shown = i; }
        if (shown >= 0) sheet(fromKept, GLES20.GL_TEXTURE_2D, kept[shown], plain);
    }

    private void look(Session s) throws CameraNotAvailableException {
        if (s != bound) { s.setCameraTextureName(eye); bound = s; turned = -1; }
        int turn = activity.getWindowManager().getDefaultDisplay().getRotation();
        if (turn != turned) { s.setDisplayGeometry(turn, wide, high); turned = turn; }
        int lamp = torch;
        if (lamp >= 0) {
            torch = -1;
            try { Config c = s.getConfig(); c.setFlashMode(lamp == 1 ? Config.FlashMode.TORCH : Config.FlashMode.OFF); s.configure(c); } catch (RuntimeException none) { /* this camera has no lamp */ }
        }
        Frame f = s.update();
        long now = System.nanoTime();
        if (fresh == 0) fresh = now;
        if (f.getTimestamp() == 0 || f.getTimestamp() == lastTime) {
            if (now - fresh > STUCK * 1000000000L) { fresh = now; page.stuck(); }
            return;
        }
        fresh = now;
        int slot = -1, place = -1;
        synchronized (this) {
            // The page may have been too slow or have gone away: after a second it is asked again.
            if (now - since > 1000000000L) Arrays.fill(asked, 0);
            for (int i = 0; i < WAITING; i++) if (asked[i] == 0) place = i;
            if (place < 0) return;
            for (int i = 0; i < KEPT; i++) if (i != shown && (slot < 0 || idOf[i] < idOf[slot])) slot = i;
            idOf[slot] = 0;
        }
        lastTime = f.getTimestamp();
        f.transformCoordinates2d(Coordinates2d.OPENGL_NORMALIZED_DEVICE_COORDINATES, corners, Coordinates2d.TEXTURE_NORMALIZED, uv);
        GLES20.glBindFramebuffer(GLES20.GL_FRAMEBUFFER, frames[slot]);
        GLES20.glViewport(0, 0, wide, high);
        sheet(fromEye, GLES11Ext.GL_TEXTURE_EXTERNAL_OES, eye, uv);
        hands.offer(f, (float) wide / high);
        String facts = facts(s, f);
        synchronized (this) { idOf[slot] = asked[place] = ++id; since = now; }
        page.picture(id, facts);
    }

    // One picture in numbers, as the page reads it (src/ar/ar.js).
    private String facts(Session s, Frame f) {
        Camera c = f.getCamera();
        boolean sure = c.getTrackingState() == TrackingState.TRACKING;
        StringBuilder b = new StringBuilder("{\"sure\":").append(sure).append(",\"why\":\"").append(c.getTrackingFailureReason()).append('"');
        if (sure) {
            Pose me = c.getDisplayOrientedPose();
            me.toMatrix(m, 0);
            c.getProjectionMatrix(p, 0, 0.05f, 40);
            learn(s, f, me);
            Pose spot = spot(me);
            if (tapped && spot != null) { if (anchor != null) anchor.detach(); anchor = under != null ? under.createAnchor(spot) : s.createAnchor(spot); puts++; }
            tapped = false;
            b.append(",\"planes\":").append(planes).append(",\"now\":").append(f.getTimestamp() / 1000000);
            list(b, "me", m);
            list(b, "lens", p);
            if (spot != null) list(b, "floor", spot.getTranslation());
            if (anchor != null && anchor.getTrackingState() != TrackingState.STOPPED) {
                float[] at = anchor.getPose().getTranslation();
                if (whole && Math.abs(at[1] - floor) < 0.15f) at[1] = floor;      // her feet follow what is learnt about the floor later
                list(b, "at", at);
            }
            if (deep && failed < 90) deep(b, f);
            String hand = hands.take(f.getTimestamp());
            if (hand != null) b.append(hand);
            LightEstimate l = f.getLightEstimate();
            if (l.getState() == LightEstimate.State.VALID) { l.getColorCorrection(light, 0); list(b, "light", light); }
        }
        return b.append(",\"puts\":").append(puts).append('}').toString();
    }

    // How far away everything in the picture is, so that the page can hide the character behind it. cut: where the corners of the screen lie in it (lower left, lower right, upper left, upper right). late: how many milliseconds older than the picture it is.
    private void deep(StringBuilder b, Frame f) {
        try (Image image = f.acquireDepthImage16Bits()) {
            float[] cut = new float[8];
            for (int i = 0; i < 8; i++) cut[i] = uv.get(i);
            list(b, "cut", cut);
            if (image.getTimestamp() == lastDeep) return;
            lastDeep = image.getTimestamp();
            int w = image.getWidth(), h = image.getHeight(), step = (w + WIDEST - 1) / WIDEST, W = w / step, H = h / step, stride = image.getPlanes()[0].getRowStride() / 2;
            ShortBuffer in = image.getPlanes()[0].getBuffer().order(ByteOrder.nativeOrder()).asShortBuffer();
            if (far.length != W * H) far = new byte[W * H];
            if (row.length < w) row = new short[w];
            for (int y = 0; y < H; y++) {
                in.position(y * step * stride);
                in.get(row, 0, w);
                for (int x = 0; x < W; x++) far[y * W + x] = BYTES[row[x * step] & 0xffff];
            }
            b.append(",\"late\":").append(Math.max(0, (f.getTimestamp() - lastDeep) / 1000000)).append(",\"wide\":").append(W).append(",\"far\":\"").append(Base64.encodeToString(far, Base64.NO_WRAP)).append('"');
        } catch (NotYetAvailableException wait) { /* it needs a few pictures, and the phone has to move */
        } catch (RuntimeException busy) { failed++; }      // the page lets go of old distances by itself, and the rest goes on
    }

    // How high the floor lies. ARCore sees it only now and then, so what it said last is kept: the ring must not come and go with every picture.
    private void learn(Session s, Frame f, Pose me) {
        float lowest = Float.MAX_VALUE;
        planes = 0;
        under = null;
        for (Plane p : s.getAllTrackables(Plane.class)) if (p.getTrackingState() == TrackingState.TRACKING && p.getSubsumedBy() == null && p.getType() == Plane.Type.HORIZONTAL_UPWARD_FACING) { planes++; lowest = Math.min(lowest, p.getCenterPose().ty()); }
        if (whole && floor > lowest + STEP) floor = lowest;      // that was a table
        long now = System.nanoTime();
        if (looking == 0) looking = now;
        float low = now - looking > PATIENCE * 1000000000L ? NEAR : LOW;
        for (HitResult h : f.hitTest(wide / 2f, high / 2f)) {
            Trackable what = h.getTrackable();
            Pose at = h.getHitPose();
            float y = at.ty();
            // Too far, or something lower is known, so this is a table, or not known yet and so near that it may be one.
            if (Math.hypot(at.tx() - me.tx(), at.tz() - me.tz()) > FAR || y > lowest + STEP || me.ty() - y < (Float.isNaN(floor) || y > floor + STEP ? low : NEAR)) continue;
            if (what instanceof Plane) {
                if (((Plane) what).getType() != Plane.Type.HORIZONTAL_UPWARD_FACING || !reaches((Plane) what, at)) continue;
                floor = whole && Math.abs(y - floor) < 0.1f ? floor + (y - floor) * 0.2f : y;
                whole = true;
                under = (Plane) what;
                return;
            }
            // A single level spot is less sure than a plane: it counts only until there is one.
            boolean level = what instanceof DepthPoint || what instanceof Point && ((Point) what).getOrientationMode() == Point.OrientationMode.ESTIMATED_SURFACE_NORMAL;
            if (whole || !level || at.getYAxis()[1] < 0.95f) continue;
            floor = Float.isNaN(floor) || Math.abs(y - floor) > STEP ? y : floor + (y - floor) * 0.1f;
        }
    }

    // Where the middle of the screen meets the floor, or null.
    private Pose spot(Pose me) {
        float[] way = me.rotateVector(new float[] {p[8] / p[0], p[9] / p[5], -1});
        if (Float.isNaN(floor) || way[1] > -0.05f) return null;
        float far = (floor - me.ty()) / way[1];
        if (far <= 0 || Math.hypot(way[0], way[2]) * far > FAR) return null;
        return Pose.makeTranslation(me.tx() + way[0] * far, floor, me.tz() + way[2] * far);
    }

    // ARCore's planes grow slowly, but a floor goes on: a little past the edge still counts.
    private static boolean reaches(Plane plane, Pose at) {
        if (plane.isPoseInPolygon(at)) return true;
        float[] v = plane.getCenterPose().inverse().transformPoint(at.getTranslation());
        return Math.abs(v[0]) < plane.getExtentX() / 2 + EDGE && Math.abs(v[2]) < plane.getExtentZ() / 2 + EDGE;
    }

    private static void list(StringBuilder b, String name, float[] v) {
        b.append(",\"").append(name).append("\":[");
        for (int i = 0; i < v.length; i++) b.append(i == 0 ? "" : ",").append(String.format(Locale.ROOT, "%.6f", v[i]));
        b.append(']');
    }

    private void sheet(int program, int kind, int texture, FloatBuffer from) {
        GLES20.glDisable(GLES20.GL_DEPTH_TEST);
        GLES20.glUseProgram(program);
        GLES20.glActiveTexture(GLES20.GL_TEXTURE0);
        GLES20.glBindTexture(kind, texture);
        GLES20.glUniform1i(GLES20.glGetUniformLocation(program, "t"), 0);
        int at = GLES20.glGetAttribLocation(program, "at"), to = GLES20.glGetAttribLocation(program, "uv");
        GLES20.glVertexAttribPointer(at, 2, GLES20.GL_FLOAT, false, 0, corners);
        GLES20.glVertexAttribPointer(to, 2, GLES20.GL_FLOAT, false, 0, from);
        GLES20.glEnableVertexAttribArray(at);
        GLES20.glEnableVertexAttribArray(to);
        GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4);
    }

    private static void soft(int kind, int texture) {
        GLES20.glBindTexture(kind, texture);
        GLES20.glTexParameteri(kind, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(kind, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR);
        GLES20.glTexParameteri(kind, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE);
        GLES20.glTexParameteri(kind, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE);
    }

    private static int program(String vertex, String fragment) {
        int all = GLES20.glCreateProgram();
        int[] ok = new int[1];
        for (int i = 0; i < 2; i++) {
            int part = GLES20.glCreateShader(i == 0 ? GLES20.GL_VERTEX_SHADER : GLES20.GL_FRAGMENT_SHADER);
            GLES20.glShaderSource(part, i == 0 ? vertex : fragment);
            GLES20.glCompileShader(part);
            GLES20.glAttachShader(all, part);
        }
        GLES20.glLinkProgram(all);
        GLES20.glGetProgramiv(all, GLES20.GL_LINK_STATUS, ok, 0);
        if (ok[0] == 0) throw new IllegalStateException("shader: " + GLES20.glGetProgramInfoLog(all));
        return all;
    }
}
