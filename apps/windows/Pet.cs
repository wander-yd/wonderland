using System;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using System.Collections.Generic;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;

namespace Wonderland {
  // Somebody from the house on the desktop. A page without a window (src/desk/pet.js) draws them and lays the pixels in shared memory;
  // this window shows them. It is a layered window with its own opacity for every pixel, and Windows itself sends the mouse through where nothing is drawn.
  class Pet : Form {
    internal readonly string Who; internal event Action Gone;
    readonly Shell shell; readonly Timer clock = new Timer(), guard = new Timer { Interval = 1000 }; readonly Stopwatch since = new Stopwatch(); readonly ContextMenuStrip menu = new ContextMenuStrip();
    CoreWebView2Controller page; CoreWebView2SharedBuffer shared; IntPtr memory, bitmap, old, bits; int w, h; double made; Point at, down; bool drawn, pressed, dragged, asked, away, locked, over; Screen screen = Screen.PrimaryScreen;
    // 可以改：角色在桌面上多大，一公尺畫成幾點（螢幕縮放 100% 時）。Daisy 是 1.6 公尺。
    const double Metre = 125;

    internal Pet(Shell shell, string who) {
      this.shell = shell; Who = who; Text = "Wonderland"; FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; StartPosition = FormStartPosition.Manual; AutoScaleMode = AutoScaleMode.None;
      clock.Tick += (s, e) => Tick(); guard.Tick += (s, e) => Guard();
      SystemEvents.SessionSwitch += Switched;
    }
    // 0x80000 layered, 0x80 not among the windows of Alt+Tab, 0x8 always on top, 0x8000000 never takes the keyboard.
    protected override CreateParams CreateParams { get { var p = base.CreateParams; p.ExStyle |= 0x80000 | 0x80 | 0x8 | 0x8000000; return p; } }
    protected override bool ShowWithoutActivation => true;
    internal bool Seen => drawn && !over; internal int Middle => at.X + w / 2;

    internal async void Begin() {
      try {
        var handle = Handle; var env = await shell.Pages.Env();
        page = await env.CreateCoreWebView2ControllerAsync(new IntPtr(-3));      // a page that belongs to no window
        if (over) { page.Close(); return; }
        page.Bounds = new Rectangle(0, 0, 64, 64); page.IsVisible = true; var c = page.CoreWebView2; shell.Pages.Serve(c);
        c.WebMessageReceived += (s, e) => { try { Heard(env, e.WebMessageAsJson); } catch (Exception x) { Lost(x.Message); } };
        c.ProcessFailed += (s, e) => { if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited || e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) Home(); };
        c.Navigate(Pages.Home + "src/desk/pet.html?who=" + Who);
      } catch (Exception x) { Lost(x.Message); }
    }
    void Lost(string why) { if (over) return; Home(); MessageBox.Show("桌面角色打不開。 The desktop character could not start.\n\n" + why, "Wonderland"); }

    void Send(string json) { page?.CoreWebView2?.PostWebMessageAsJson(json); }
    static string N(double v) => v.ToString("0.###", CultureInfo.InvariantCulture);
    double Pixels => GetDpiForWindow(Handle) / 96.0 * Metre;
    // A screen with another scale needs a picture of another size: then the page begins again, and says "here" once more.
    void Area() {
      if (w > 0 && Pixels != made) { made = Pixels; page.CoreWebView2.Reload(); return; }
      var a = screen.WorkingArea; made = Pixels; Send($"{{\"kind\":\"screen\",\"left\":{a.Left},\"right\":{a.Right},\"floor\":{a.Bottom},\"scale\":{N(made)}{(drawn ? ",\"at\":" + Middle : shell.Others(this).Any() ? ",\"at\":" + (shell.Others(this).Average() > (a.Left + a.Right) / 2 ? shell.Others(this).Min() - (int)(1.3 * made) : shell.Others(this).Max() + (int)(1.3 * made)) : "")}}}");
    }

    readonly JavaScriptSerializer read = new JavaScriptSerializer();
    void Heard(CoreWebView2Environment env, string json) {
      if (over) return; var m = read.Deserialize<Dictionary<string, object>>(json); int I(string k) => Convert.ToInt32(m[k]);
      switch ((string)m["kind"]) {
        case "here": Area(); break;
        case "failed": Lost((string)m["why"]); break;
        case "ready":
          Forget(); w = I("w"); h = I("h"); Canvas(); asked = false; shared = env.CreateSharedBuffer((ulong)(w * h * 4)); page.CoreWebView2.PostSharedBufferToScript(shared, CoreWebView2SharedBufferAccess.ReadWrite, null);
          var words = (Dictionary<string, object>)m["words"];
          menu.Items.Clear(); menu.Items.Add((string)words["home"], null, (s, e) => Home()); menu.Items.Add((string)words["open"], null, (s, e) => shell.Open());
          since.Restart(); guard.Start(); Next(1); break;
        case "wait": asked = false; Next(I("wait")); break;
        case "picture": asked = false; at = new Point(I("x"), I("y")); Place(); Next(I("wait")); break;
      }
    }
    void Next(int wait) { clock.Stop(); if (away || over) return; clock.Interval = Math.Max(1, pressed && dragged ? Math.Min(wait, 15) : wait); clock.Start(); }
    void Tick() {
      clock.Stop(); if (asked || away || over) return; asked = true; var dt = since.Elapsed.TotalSeconds; since.Restart(); var c = Cursor.Position;
      Send($"{{\"kind\":\"tick\",\"dt\":{N(dt)},\"mouse\":[{c.X},{c.Y}],\"others\":[{string.Join(",", shell.Others(this))}]}}");
    }
    void Wake() { if (!asked) Next(1); }      // something happened: don't wait for the next slow picture

    // ---- the picture
    void Canvas() {
      var desk = GetDC(IntPtr.Zero); memory = CreateCompatibleDC(desk); ReleaseDC(IntPtr.Zero, desk);
      var info = new Info { size = 40, w = w, h = h, planes = 1, depth = 32 };      // rows from the bottom up, as the graphics card gives them
      bitmap = CreateDIBSection(memory, ref info, 0, out bits, IntPtr.Zero, 0); old = SelectObject(memory, bitmap);
    }
    void Forget() { shared?.Dispose(); shared = null; if (memory == IntPtr.Zero) return; SelectObject(memory, old); DeleteObject(bitmap); DeleteDC(memory); memory = IntPtr.Zero; }
    unsafe void Place() {
      if (shared == null) return; uint* from = (uint*)shared.Buffer, to = (uint*)bits, end = from + w * h;
      for (; from < end; from++, to++) { var v = *from; *to = v & 0xff00ff00 | (v & 0xff) << 16 | v >> 16 & 0xff; }      // red and blue change places
      var size = new Size(w, h); var zero = Point.Empty; var mix = new Mix { alpha = 255, format = 1 };
      if (!UpdateLayeredWindow(Handle, IntPtr.Zero, ref at, ref size, memory, ref zero, 0, ref mix, 2)) return;
      if (!drawn) { drawn = true; Show(); }
    }

    // ---- the mouse. Windows only sends it here when it is on a pixel of the figure.
    protected override void OnMouseDown(MouseEventArgs e) { if (e.Button == MouseButtons.Left) { pressed = true; dragged = false; down = Cursor.Position; Capture = true; } base.OnMouseDown(e); }
    protected override void OnMouseMove(MouseEventArgs e) {
      base.OnMouseMove(e); if (!pressed) return; var c = Cursor.Position; if (!dragged) { if (Math.Abs(c.X - down.X) + Math.Abs(c.Y - down.Y) < 6) return; dragged = true; Send($"{{\"kind\":\"hold\",\"x\":{down.X},\"y\":{down.Y}}}"); }
      Send($"{{\"kind\":\"hold\",\"x\":{c.X},\"y\":{c.Y}}}"); Wake();
    }
    protected override void OnMouseUp(MouseEventArgs e) {
      base.OnMouseUp(e); if (e.Button == MouseButtons.Right) { SetForegroundWindow(Handle); menu.Show(Cursor.Position); }      // in front, or the menu would stay open when you click elsewhere
      if (e.Button == MouseButtons.Left) Release(true);
    }
    protected override void OnMouseCaptureChanged(EventArgs e) { base.OnMouseCaptureChanged(e); if (!Capture) Release(false); }
    void Release(bool click) { if (!pressed) return; pressed = false; if (dragged) { screen = Screen.FromPoint(Cursor.Position); Area(); Send("{\"kind\":\"drop\"}"); } else if (click) Send("{\"kind\":\"click\"}"); Wake(); }

    // ---- once a second: is a film or a game filling the screen? Has the taskbar moved? Windows tells nobody about the first.
    Rectangle area;
    void Guard() {
      var now = Array.Find(Screen.AllScreens, s => s.DeviceName == screen.DeviceName) ?? Screen.PrimaryScreen; if (now.WorkingArea != area) { screen = now; area = now.WorkingArea; Area(); Wake(); }
      Hide(locked || Full());
    }
    bool Full() {
      if (SHQueryUserNotificationState(out var state) == 0 && (state == 3 || state == 4)) return true;      // a game that has the screen to itself, or a presentation
      var front = GetForegroundWindow(); if (front == IntPtr.Zero || front == Handle || !GetWindowRect(front, out var r)) return false;
      var name = new StringBuilder(64); GetClassName(front, name, 64); if (name.ToString() == "Progman" || name.ToString() == "WorkerW") return false;      // the desktop itself
      if (IsZoomed(front) && (GetWindowLong(front, -16) & 0xC00000) == 0xC00000) return false;      // only maximized, on a screen without a taskbar: it still has its title bar
      var b = screen.Bounds; return r.left <= b.Left && r.top <= b.Top && r.right >= b.Right && r.bottom >= b.Bottom;
    }
    void Hide(bool on) { if (on == away) return; away = on; if (on) { clock.Stop(); if (drawn) Visible = false; } else { asked = false; since.Restart(); if (drawn) Visible = true; Next(1); } }
    void Switched(object s, SessionSwitchEventArgs e) { if (e.Reason == SessionSwitchReason.SessionLock) locked = true; if (e.Reason == SessionSwitchReason.SessionUnlock) locked = false; }

    // Closed from outside, by Alt+F4 or another program: the same as going home.
    protected override void OnFormClosing(FormClosingEventArgs e) { if (!over && e.CloseReason != CloseReason.WindowsShutDown) { e.Cancel = true; Home(); } base.OnFormClosing(e); }
    internal void Home() {
      if (over) return; over = true; clock.Stop(); guard.Stop(); SystemEvents.SessionSwitch -= Switched; if (IsHandleCreated) Visible = false;
      BeginInvoke(new Action(() => {      // not from inside a message of the page that is closed here
        page?.Close(); Forget(); menu.Dispose(); clock.Dispose(); guard.Dispose(); Close(); Dispose(); Gone?.Invoke();
      }));
    }

    [StructLayout(LayoutKind.Sequential)] struct Info { public int size, w, h; public short planes, depth; public int compression, image, x, y, used, important, colour; }
    [StructLayout(LayoutKind.Sequential, Pack = 1)] struct Mix { public byte op, flags, alpha, format; }
    [StructLayout(LayoutKind.Sequential)] struct Box { public int left, top, right, bottom; }
    [DllImport("user32")] static extern bool IsZoomed(IntPtr w);
    [DllImport("user32")] static extern int GetWindowLong(IntPtr w, int i);
    [DllImport("user32")] static extern uint GetDpiForWindow(IntPtr w);
    [DllImport("user32")] static extern IntPtr GetDC(IntPtr w);
    [DllImport("user32")] static extern int ReleaseDC(IntPtr w, IntPtr dc);
    [DllImport("user32", SetLastError = true)] static extern bool UpdateLayeredWindow(IntPtr w, IntPtr screen, ref Point at, ref Size size, IntPtr from, ref Point corner, int key, ref Mix mix, int how);
    [DllImport("user32")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32")] static extern bool SetForegroundWindow(IntPtr w);
    [DllImport("user32")] static extern bool GetWindowRect(IntPtr w, out Box r);
    [DllImport("user32", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr w, StringBuilder name, int most);
    [DllImport("shell32")] static extern int SHQueryUserNotificationState(out int state);
    [DllImport("gdi32")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
    [DllImport("gdi32")] static extern IntPtr CreateDIBSection(IntPtr dc, ref Info info, int use, out IntPtr bits, IntPtr section, int offset);
    [DllImport("gdi32")] static extern IntPtr SelectObject(IntPtr dc, IntPtr o);
    [DllImport("gdi32")] static extern bool DeleteObject(IntPtr o);
    [DllImport("gdi32")] static extern bool DeleteDC(IntPtr dc);
  }
}
