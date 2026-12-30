package app.wonderland.ar;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;

/** A very small web server that only this phone can reach. Plain Java, so that it can be tried without a phone. */
public class Pages {
    public interface Files { InputStream open(String path) throws IOException; }

    public static final int PORT = 8127;       // the page's address, and with it what the browser remembers, hangs on this number
    private final Files files;
    private final ServerSocket door;
    public volatile long last = System.currentTimeMillis();        // when somebody last asked for something

    public Pages(Files files) throws IOException {
        this.files = files;
        door = new ServerSocket(PORT, 50, InetAddress.getByName("127.0.0.1"));
        new Thread("pages") {
            @Override
            public void run() {
                while (!door.isClosed()) try {
                    final Socket s = door.accept();
                    new Thread("page") { @Override public void run() { answer(s); } }.start();
                } catch (IOException closed) { /* the loop ends when the door is shut */ }
            }
        }.start();
    }

    public void close() { try { door.close(); } catch (IOException never) { /* it is shut */ } }

    private void answer(Socket socket) {
        try (Socket s = socket) {
            s.setSoTimeout(10000);
            BufferedReader in = new BufferedReader(new InputStreamReader(s.getInputStream(), StandardCharsets.ISO_8859_1));
            String first = in.readLine();
            if (first == null) return;
            String host = "";
            for (String line; (line = in.readLine()) != null && !line.isEmpty();) if (line.regionMatches(true, 0, "host:", 0, 5)) host = line.substring(5).trim();
            last = System.currentTimeMillis();
            String[] ask = first.split(" ");
            String path = ask.length > 1 ? URLDecoder.decode(ask[1].replaceAll("[?#].*", ""), "UTF-8").substring(1) : "";
            OutputStream out = s.getOutputStream();
            // Only under its own name: a strange website must not get in by pointing a name of its own at this phone.
            if (!ask[0].equals("GET") || path.contains("..") || !host.equals("localhost:" + PORT)) { send(out, "403 Forbidden", "text/plain", new byte[0]); return; }
            byte[] all;
            try (InputStream f = files.open(path)) {
                ByteArrayOutputStream b = new ByteArrayOutputStream();
                byte[] part = new byte[65536];
                for (int n; (n = f.read(part)) > 0;) b.write(part, 0, n);
                all = b.toByteArray();
            } catch (IOException none) { send(out, "404 Not Found", "text/plain", new byte[0]); return; }
            send(out, "200 OK", type(path), all);
        } catch (IOException | RuntimeException gone) { /* the browser hung up, or asked nonsense */ }
    }

    private static void send(OutputStream out, String state, String type, byte[] all) throws IOException {
        out.write(("HTTP/1.1 " + state + "\r\nContent-Type: " + type + "\r\nContent-Length: " + all.length + "\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.ISO_8859_1));
        out.write(all);
        out.flush();
    }

    private static String type(String path) {
        switch (path.substring(path.lastIndexOf('.') + 1)) {
            case "html": return "text/html; charset=utf-8";
            case "js": return "text/javascript; charset=utf-8";
            case "json": return "application/json";
            case "webp": return "image/webp";
            case "png": return "image/png";
            default: return "application/octet-stream";
        }
    }
}
