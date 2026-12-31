using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Wonderland {
  static class Program {
    // Saved looks, clothes and models are here: %LOCALAPPDATA%\Wonderland. Tests use a folder of their own.
    internal static readonly string Home = Environment.GetEnvironmentVariable("WONDERLAND_HOME")
      ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Wonderland");

    [STAThread]
    static void Main() {
      using (var one = new Mutex(true, "Wonderland.house", out var first)) {      // two windows would overwrite each other's choices
        if (!first) { Shell.CallTheOther(); return; }
        AppDomain.CurrentDomain.AssemblyResolve += (s, e) => {
          using (var f = Inside(new AssemblyName(e.Name).Name + ".dll")) return f == null ? null : Assembly.Load(Bytes(f));
        };
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        try { Start(); } catch (Exception e) { Sorry(e); }
      }
    }

    [MethodImpl(MethodImplOptions.NoInlining)]      // WebView2 may only be looked for after AssemblyResolve is set
    static void Start() {
      var version = typeof(CoreWebView2).Assembly.GetName().Version.ToString();
      var dir = Path.Combine(Home, "loader", version); var file = Path.Combine(dir, "WebView2Loader.dll");
      Directory.CreateDirectory(dir);
      using (var f = Inside("WebView2Loader.dll")) { var b = Bytes(f); if (!File.Exists(file) || new FileInfo(file).Length != b.Length) File.WriteAllBytes(file, b); }
      CoreWebView2Environment.SetLoaderDllFolderPath(dir);
      Application.Run(new Shell());
    }

    internal static Stream Inside(string name) => Assembly.GetExecutingAssembly().GetManifestResourceStream(name);
    internal static byte[] Bytes(Stream s) { using (var m = new MemoryStream()) { s.CopyTo(m); return m.ToArray(); } }

    internal static void Sorry(Exception e) {
      if (e is WebView2RuntimeNotFoundException) {
        if (MessageBox.Show("Wonderland 需要 Microsoft Edge WebView2，這部電腦還沒有。要打開微軟的下載頁嗎？\n\nWonderland needs Microsoft Edge WebView2. Open Microsoft's download page?",
          "Wonderland", MessageBoxButtons.YesNo) == DialogResult.Yes) House.Outside("https://developer.microsoft.com/microsoft-edge/webview2/");
      } else MessageBox.Show("Wonderland 打不開。 Wonderland could not start.\n\n" + e.Message, "Wonderland");
    }
  }

  // The pages, for the house and for whoever is on the desktop: one browser, one store of choices, the same files.
  class Pages {
    const string Host = "wonderland.example";      // no real site can have this name. The choices are stored under it: never change it.
    internal const string Home = "https://" + Host + "/";
    static readonly Dictionary<string, string> Types = new Dictionary<string, string> {
      ["html"] = "text/html; charset=utf-8", ["js"] = "text/javascript; charset=utf-8", ["css"] = "text/css; charset=utf-8", ["json"] = "application/json",
      ["wasm"] = "application/wasm", ["bin"] = "application/octet-stream", ["webp"] = "image/webp", ["png"] = "image/png", ["jpg"] = "image/jpeg", ["svg"] = "image/svg+xml", ["mp3"] = "audio/mpeg", ["txt"] = "text/plain; charset=utf-8" };
    // What YouTube's player on the television needs (src/game/tube.js): itself, its videos and pictures, and its advertisements.
    static readonly Regex Tube = new Regex(@"(^|\.)(youtube\.com|youtube-nocookie\.com|googlevideo\.com|ytimg\.com|ggpht\.com|googleusercontent\.com|gstatic\.com|google\.com|googleapis\.com|doubleclick\.net|googlesyndication\.com)$");
    readonly ZipArchive files = new ZipArchive(Program.Inside("house.zip"));
    volatile string latest;      // the newest version there is, once GitHub has answered
    CoreWebView2Environment env; Task<CoreWebView2Environment> coming;

    internal Pages() { _ = Task.Run(Look); }
    internal async Task<CoreWebView2Environment> Env() => env = await (coming ?? (coming = CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Home, "data"),
      new CoreWebView2EnvironmentOptions(Environment.GetEnvironmentVariable("WONDERLAND_BROWSER")))));      // only for tests: opens a debug port

    internal void Serve(CoreWebView2 c) {
      c.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All, CoreWebView2WebResourceRequestSourceKinds.All);
      c.WebResourceRequested += (s, e) => e.Response = Answer(env, new Uri(e.Request.Uri));
      c.NavigationStarting += (s, e) => { if (new Uri(e.Uri).Host != Host) { e.Cancel = true; House.Outside(e.Uri); } };
      c.NewWindowRequested += (s, e) => { e.Handled = true; House.Outside(e.Uri); };
    }

    // Is there a newer version? GitHub answers the address of the newest release by sending you on to .../tag/v1.2.0.
    // Only that is read. Nothing waits for it. The network may still be coming up, so it tries three times;
    // without one there is simply no answer. src/news.js shows it.
    async Task Look() {
      for (var i = 0; i < 3; i++) try {
        if (i > 0) await Task.Delay(20000);
        ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
        var r = (HttpWebRequest)WebRequest.Create(Environment.GetEnvironmentVariable("WONDERLAND_RELEASES") ?? "https://github.com/wander-yd/wonderland/releases/latest");      // tests ask elsewhere
        r.Method = "HEAD"; r.AllowAutoRedirect = false; r.Timeout = 8000; r.UserAgent = "Wonderland";
        using (var a = r.GetResponse()) { var m = Regex.Match(a.Headers["Location"] ?? "", @"/releases/tag/v(\d+\.\d+\.\d+)$"); if (m.Success) latest = m.Groups[1].Value; }
        return;
      } catch (Exception) { /* offline: try again */ }
    }

    string Versions() => "{\"now\":\"" + Assembly.GetExecutingAssembly().GetName().Version.ToString(3) + "\",\"latest\":" + (latest == null ? "null" : "\"" + latest + "\"") + "}";

    CoreWebView2WebResourceResponse Answer(CoreWebView2Environment env, Uri u) {
      if (u.Scheme == "blob" || u.Scheme == "data") return null;      // made by the page itself
      if (Tube.IsMatch(u.Host) && u.Scheme == "https") return null;      // from the internet
      if (u.Host != Host) return env.CreateWebResourceResponse(null, 403, "Forbidden", "");
      var path = Uri.UnescapeDataString(u.AbsolutePath).TrimStart('/'); if (path == "") path = "index.html";
      if (path == "app/version.json") return env.CreateWebResourceResponse(new MemoryStream(Encoding.UTF8.GetBytes(Versions())), 200, "OK", "Content-Type: application/json\r\nCache-Control: no-store");
      var f = files.GetEntry(path);
      if (f == null) return env.CreateWebResourceResponse(null, 404, "Not Found", "");
      byte[] b; using (var s = f.Open()) b = Program.Bytes(s);
      if (!Types.TryGetValue(Path.GetExtension(path).TrimStart('.'), out var type)) type = "application/octet-stream";
      return env.CreateWebResourceResponse(new MemoryStream(b), 200, "OK", "Content-Type: " + type + "\r\nCache-Control: no-store");      // an update must show at once
    }
  }

  // The window of the house. The page is answered from inside the exe and reaches only YouTube's player on the internet. The question for a newer version goes out besides.
  class House : Form {
    readonly WebView2 web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(0x1d, 0x27, 0x36) };
    readonly Shell shell;
    FormWindowState before; bool full;

    public House(Shell shell) {
      this.shell = shell;
      Text = "Wonderland"; BackColor = web.DefaultBackgroundColor; AutoScaleMode = AutoScaleMode.Dpi;
      Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
      ClientSize = new Size(1280, 760); MinimumSize = new Size(480, 360); StartPosition = FormStartPosition.CenterScreen; WindowState = FormWindowState.Maximized;
      Controls.Add(web);
      Load += async (s, e) => { try { await Open(); } catch (Exception x) { Program.Sorry(x); Close(); } };
    }

    async Task Open() {
      await web.EnsureCoreWebView2Async(await shell.Pages.Env());
      var c = web.CoreWebView2;
      c.Settings.IsStatusBarEnabled = c.Settings.IsZoomControlEnabled = c.Settings.AreDefaultContextMenusEnabled = false;
      c.Settings.IsGeneralAutofillEnabled = c.Settings.IsPasswordAutosaveEnabled = false;
      c.Settings.AreBrowserAcceleratorKeysEnabled = false;      // F5, Ctrl+P and the like would interrupt the game
      shell.Pages.Serve(c);
      c.WebMessageReceived += (s, e) => shell.Heard(e.WebMessageAsJson);      // src/desk/send.js
      c.ProcessFailed += (s, e) => { if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) c.Reload(); if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) BeginInvoke(new Action(Close)); };
      web.KeyDown += (s, e) => { if (e.KeyCode == Keys.F11) { e.Handled = true; if (c.ContainsFullScreenElement) c.ExecuteScriptAsync("document.exitFullscreen()"); else Full(); } };
      c.ContainsFullScreenElementChanged += (s, e) => { if (c.ContainsFullScreenElement != full) Full(); };      // the page asks: the switch in the menu (src/screen.js), or a video
      c.Navigate(Pages.Home + "index.html");
      web.Focus();
    }

    // Tells the page who is out on the desktop. Before the house is up nobody listens: it asks by itself then.
    internal void Tell(string json) { try { web.CoreWebView2?.PostWebMessageAsJson(json); } catch (InvalidOperationException) { /* its browser is gone, and this window closes */ } }
    internal void Front() { if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Maximized; Activate(); }

    void Full() {
      if (full = !full) { before = WindowState; WindowState = FormWindowState.Normal; FormBorderStyle = FormBorderStyle.None; WindowState = FormWindowState.Maximized; }
      else { FormBorderStyle = FormBorderStyle.Sizable; WindowState = before; }
    }

    // The credits for the sounds open in your own browser.
    internal static void Outside(string address) {
      if (!address.StartsWith("https://", StringComparison.Ordinal)) return;
      try { Process.Start(new ProcessStartInfo(address) { UseShellExecute = true }); } catch (System.ComponentModel.Win32Exception) { /* no browser */ }
    }
  }
}
