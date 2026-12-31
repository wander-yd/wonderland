package app.wonderland.ar;

import android.content.Context;
import android.media.Image;
import com.google.ar.core.Coordinates2d;
import com.google.ar.core.Frame;
import com.google.ar.core.exceptions.NotYetAvailableException;
import com.google.mediapipe.framework.image.ByteBufferImageBuilder;
import com.google.mediapipe.framework.image.MPImage;
import com.google.mediapipe.tasks.components.containers.Landmark;
import com.google.mediapipe.tasks.components.containers.NormalizedLandmark;
import com.google.mediapipe.tasks.core.BaseOptions;
import com.google.mediapipe.tasks.vision.core.RunningMode;
import com.google.mediapipe.tasks.vision.handlandmarker.HandLandmarker;
import com.google.mediapipe.tasks.vision.handlandmarker.HandLandmarkerResult;
import java.nio.ByteBuffer;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Finds your own hand in the camera's picture, on the phone itself: no picture leaves it. Google's MediaPipe, with its hand model.
 *
 * It is slower than the camera, so it looks at a picture whenever it is done with the last one, on a thread of its own.
 */
class Hands {
    // Change these to taste. HIGH: how many rows of the picture it looks at. ROOM: how much more than the screen shows it sees on each side, as a share of the screen, so that a hand that comes in is found sooner.
    // REST: milliseconds of rest after a look that found a hand, IDLE: after one that didn't, LONG: when there has been none for 5 seconds. BAD: so many failures in a row, and it stops trying until AR is opened again.
    static final int HIGH = 320;
    static final float ROOM = 0.25f;
    static final int REST = 12, IDLE = 130, LONG = 300, BAD = 20;

    private final Context context;
    private final ExecutorService own = Executors.newSingleThreadExecutor();
    volatile boolean on;
    volatile String why = "";                 // what went wrong last, or nothing
    volatile boolean again;                    // the hand it follows is of no use, a stranger's perhaps: look for another one
    private volatile int bad;
    private long lastSeen;
    private volatile boolean busy;
    private volatile String found;             // for the page: the newest that it hasn't had
    private volatile long of, next;            // of: when the camera took that picture
    private HandLandmarker finder;
    private long clock;
    private byte[] y = new byte[0], u = y, v = y;
    private ByteBuffer rgb;
    private final float[] from = {0, 0, 1, 0, 0, 1}, to = new float[6];

    Hands(Context context) { this.context = context; }

    /** Takes a copy of this picture to look at, if there is time for one. */
    void offer(Frame f, float aspect) {
        long now = System.nanoTime() / 1000000;
        if (!on || busy || now < next || bad >= BAD) return;
        try (Image image = f.acquireCameraImage()) {
            Image.Plane[] p = image.getPlanes();
            y = copy(p[0].getBuffer(), y);
            u = copy(p[1].getBuffer(), u);
            v = copy(p[2].getBuffer(), v);
            f.transformCoordinates2d(Coordinates2d.VIEW_NORMALIZED, from, Coordinates2d.IMAGE_PIXELS, to);
            final int w = image.getWidth(), h = image.getHeight(), row = p[0].getRowStride(), row2 = p[1].getRowStride(), step2 = p[1].getPixelStride();
            final long time = image.getTimestamp();
            busy = true;
            final int W = Math.round(HIGH * aspect * (1 + 2 * ROOM) / 4) * 4;      // MediaPipe takes only rows of a multiple of 4 bytes
            own.execute(new Runnable() { @Override public void run() { look(w, h, row, row2, step2, W, time); } });
        } catch (NotYetAvailableException wait) { /* the next one */
        } catch (RuntimeException e) { failed(e); }
    }

    /** What was found since the last time, as the page reads it, or null. now: when the camera took the picture that this goes with. */
    String take(long now) {
        String all = found;
        if (all == null) return null;
        found = null;
        return ",\"hand\":{\"late\":" + Math.max(0, (now - of) / 1000000) + all + "}";
    }

    void stop() {
        on = again = false;
        found = null;
        bad = 0;
        own.execute(new Runnable() { @Override public void run() { if (finder != null) finder.close(); finder = null; } });
    }

    private static byte[] copy(ByteBuffer from, byte[] into) {
        int n = from.remaining();
        byte[] all = into.length == n ? into : new byte[n];
        from.get(all);
        return all;
    }

    // The part of the picture that the screen shows, upright, and ROOM on both sides. x and y of what is found are then easy to turn into places on the screen.
    private void look(int w, int h, int row, int row2, int step2, int W, long time) {
        long began = System.nanoTime();
        try {
            if (rgb == null || rgb.capacity() != W * HIGH * 3) rgb = ByteBuffer.allocateDirect(W * HIGH * 3);
            byte[] line = new byte[W * 3];
            rgb.rewind();
            float ax = to[2] - to[0], ay = to[3] - to[1], bx = to[4] - to[0], by = to[5] - to[1];
            for (int j = 0; j < HIGH; j++) {
                float t = (j + 0.5f) / HIGH;
                for (int i = 0; i < W; i++) {
                    float s = (i + 0.5f) / W * (1 + 2 * ROOM) - ROOM;
                    int x = (int) (to[0] + ax * s + bx * t), z = (int) (to[1] + ay * s + by * t);
                    if (x < 0 || z < 0 || x >= w || z >= h) { line[i * 3] = line[i * 3 + 1] = line[i * 3 + 2] = 0; continue; }
                    int l = y[z * row + x] & 255, at = (z >> 1) * row2 + (x >> 1) * step2, b = (u[at] & 255) - 128, r = (v[at] & 255) - 128;
                    line[i * 3] = clip(l + (359 * r >> 8));
                    line[i * 3 + 1] = clip(l - (88 * b + 183 * r >> 8));
                    line[i * 3 + 2] = clip(l + (454 * b >> 8));
                }
                rgb.put(line);
            }
            rgb.rewind();
            HandLandmarkerResult hands = find(rgb, W, HIGH);
            tell(hands, time, (System.nanoTime() - began) / 1000000);
            bad = 0;
        } catch (RuntimeException | LinkageError e) { failed(e); }
        busy = false;
    }

    // ARCore has moments without a free picture, so one failure is nothing.
    private void failed(Throwable e) { bad++; why = e.getClass().getSimpleName() + " " + e.getMessage(); next = System.nanoTime() / 1000000 + IDLE; }

    /** Only from its own thread. */
    private HandLandmarkerResult find(ByteBuffer picture, int w, int h) {
        if (again && finder != null) { finder.close(); finder = null; }
        again = false;
        if (finder == null) finder = HandLandmarker.createFromOptions(context, HandLandmarker.HandLandmarkerOptions.builder().setBaseOptions(BaseOptions.builder().setModelAssetPath("hand.task").build()).setRunningMode(RunningMode.VIDEO).setNumHands(1).build());
        MPImage image = new ByteBufferImageBuilder(picture, w, h, MPImage.IMAGE_FORMAT_RGB).build();
        clock = Math.max(clock + 1, System.nanoTime() / 1000000);
        return finder.detectForVideo(image, clock);
    }

    // 21 points in ten thousandths: flat, x and y on the screen from the upper left; solid, x, y and z in metres from the middle of the hand, y down and z away from the camera.
    private void tell(HandLandmarkerResult hands, long time, long ms) {
        StringBuilder b = new StringBuilder(",\"ms\":").append(ms);
        boolean some = !hands.landmarks().isEmpty();
        if (some) {
            List<NormalizedLandmark> flat = hands.landmarks().get(0);
            List<Landmark> solid = hands.worldLandmarks().get(0);
            b.append(",\"flat\":[");
            for (int i = 0; i < flat.size(); i++) b.append(i == 0 ? "" : ",").append(whole(flat.get(i).x() * (1 + 2 * ROOM) - ROOM)).append(',').append(whole(flat.get(i).y()));
            b.append("],\"solid\":[");
            for (int i = 0; i < solid.size(); i++) b.append(i == 0 ? "" : ",").append(whole(solid.get(i).x())).append(',').append(whole(solid.get(i).y())).append(',').append(whole(solid.get(i).z()));
            b.append(']');
        }
        long now = System.nanoTime() / 1000000;
        if (some || lastSeen == 0) lastSeen = now;
        next = now + (some ? REST : now - lastSeen < 5000 ? IDLE : LONG);
        of = time;
        if (on) found = b.toString();
    }

    private static int whole(float v) { return Math.round(v * 10000); }
    private static byte clip(int v) { return (byte) (v < 0 ? 0 : v > 255 ? 255 : v); }

    /** For the check on an emulator, whose room has no hands: looks at a picture in colours, and gives back what it tells the page. */
    String look(final int[] colours, final int wide, final int h) throws Exception {
        return own.submit(new java.util.concurrent.Callable<String>() {
            @Override
            public String call() {
                int w = wide / 4 * 4;
                ByteBuffer all = ByteBuffer.allocateDirect(w * h * 3);
                for (int i = 0; i < wide * h; i++) if (i % wide < w) all.put((byte) (colours[i] >> 16)).put((byte) (colours[i] >> 8)).put((byte) colours[i]);
                all.rewind();
                try { boolean was = on; busy = on = true; long began = System.nanoTime(); tell(find(all, w, h), 0, 0); on = was; busy = false; return (System.nanoTime() - began) / 1000000 + " ms" + take(0); } catch (RuntimeException | LinkageError e) { return "NOT RIGHT " + e; }
            }
        }).get();
    }
}
