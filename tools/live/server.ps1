# Wonderland with a tablet or phone as the camera for motion capture. Made from the server of the laptop test copy.
# This computer plays at http://127.0.0.1:8123. The tablet gets only the camera page, at https://<this computer>:8124, because a browser gives a page the camera only over https.
# The certificate for that is made here, once, and kept beside this file. Nothing is installed and no setting of Windows is changed.
# What the tablet sends are numbers, and only with the key from the picture it scanned.
param([switch]$NoBrowser, [int]$Port = 8123, [int]$CameraPort = 8124, [string]$Hosts = '')
$ErrorActionPreference = 'Stop'; try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
# Every update comes in a folder of its own, and current.txt names the one to start. So an update never touches a copy that is open.
$name = 'house'; $current = Join-Path $here 'current.txt'
if (Test-Path $current) { $name = (Get-Content $current -TotalCount 1).Trim() }
$house = Join-Path $here $name
if (-not (Test-Path (Join-Path $house 'index.html'))) { Write-Host "$name\index.html is missing / 找不到遊戲資料夾" -ForegroundColor Red; exit 1 }

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Net.Security;
using System.Net.Sockets;
using System.Security.Authentication;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Threading;
// Only for reading, so that a buffer over it never touches what is being written.
class OneWay : Stream {
  readonly Stream s; public OneWay(Stream s) { this.s = s; } public override int Read(byte[] b, int o, int n) { return s.Read(b, o, n); }
  public override bool CanRead { get { return true; } } public override bool CanWrite { get { return false; } } public override bool CanSeek { get { return false; } } public override long Length { get { throw new NotSupportedException(); } } public override long Position { get { throw new NotSupportedException(); } set { throw new NotSupportedException(); } }
  public override void Flush() { } public override long Seek(long o, SeekOrigin w) { throw new NotSupportedException(); } public override void SetLength(long v) { throw new NotSupportedException(); } public override void Write(byte[] b, int o, int n) { throw new NotSupportedException(); }
}
public class HouseServer {
  static readonly Dictionary<string, string> Types = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase) {
    {".html","text/html; charset=utf-8"}, {".js","text/javascript; charset=utf-8"}, {".mjs","text/javascript; charset=utf-8"}, {".css","text/css; charset=utf-8"}, {".json","application/json; charset=utf-8"},
    {".webp","image/webp"}, {".png","image/png"}, {".jpg","image/jpeg"}, {".svg","image/svg+xml"}, {".mp3","audio/mpeg"}, {".glb","model/gltf-binary"}, {".vrm","model/gltf-binary"}, {".wasm","application/wasm"}, {".txt","text/plain; charset=utf-8"} };
  readonly string root, key; readonly int port; readonly X509Certificate2 own; readonly TcpListener home, away;
  readonly object gate = new object(); string last = null; long count = 0; int center = 0; DateTime heard = DateTime.MinValue;
  public volatile string Addresses = "";
  public HouseServer(string folder, int port, int cameraPort, string key, X509Certificate2 own) {
    root = Path.GetFullPath(folder).TrimEnd(Path.DirectorySeparatorChar) + Path.DirectorySeparatorChar; this.port = port; this.key = key; this.own = own;
    home = new TcpListener(IPAddress.Loopback, port); home.ExclusiveAddressUse = true; away = new TcpListener(IPAddress.Any, cameraPort); away.ExclusiveAddressUse = true;
  }
  public void Start() { home.Start(64); try { away.Start(64); } catch { home.Stop(); throw; } Listen(home, false); Listen(away, true); }
  void Listen(TcpListener l, bool camera) { Run(delegate() { while (true) { try { TcpClient c = l.AcceptTcpClient(); Run(delegate() { Serve(c, camera); }); } catch (SocketException) { Thread.Sleep(50); } } }); }
  static void Run(ThreadStart what) { Thread t = new Thread(what); t.IsBackground = true; t.Start(); }
  static string Line(Stream s) { StringBuilder b = new StringBuilder(); while (true) { int c = s.ReadByte(); if (c < 0) return b.Length > 0 ? b.ToString() : null; if (c == '\n') return b.ToString().TrimEnd('\r'); if (b.Length > 8000) throw new IOException("long"); b.Append((char)c); } }

  void Serve(TcpClient client, bool camera) {
    try {
      using (client) {
        client.NoDelay = true; client.ReceiveTimeout = 60000; client.SendTimeout = 60000; Stream net = client.GetStream();
        if (camera) { SslStream safe = new SslStream(net, false); client.ReceiveTimeout = 10000; safe.AuthenticateAsServer(own, false, SslProtocols.Tls12, false); client.ReceiveTimeout = 60000; net = safe; }
        BufferedStream from = new BufferedStream(new OneWay(net), 8192);
        while (true) {
          string first = Line(from), line, range = null, host = ""; if (string.IsNullOrEmpty(first)) return; bool close = false; int n = 0, size = 0;
          while (!string.IsNullOrEmpty(line = Line(from))) {
            if (++n > 100) return; int at = line.IndexOf(':'); if (at < 0) continue; string name = line.Substring(0, at).ToLowerInvariant(), value = line.Substring(at + 1).Trim();
            if (name == "range") range = value; else if (name == "host") host = value; else if (name == "content-length") { if (!int.TryParse(value, out size) || size < 0 || size > 8192) return; } else if (name == "connection" && value.ToLowerInvariant().Contains("close")) close = true;
          }
          byte[] body = new byte[size]; for (int got = 0; got < size; ) { int r = from.Read(body, got, size - got); if (r <= 0) return; got += r; }
          string[] p = first.Split(' '); if (p.Length < 3) return;
          if (camera) Camera(net, p[0], p[1], range, body); else if (host != "127.0.0.1:" + port && host != "localhost:" + port) Text(net, "403 Forbidden", "text/plain", "no"); else if (p[1].StartsWith("/__live/")) { if (Live(net, p[0], p[1])) return; }
          else if (p[0] == "GET" || p[0] == "HEAD") Answer(net, p[1], range, p[0] == "HEAD", root); else { Text(net, "405 Method Not Allowed", "text/plain", "no"); return; }
          if (close) return;
        }
      }
    } catch (IOException) { } catch (ObjectDisposedException) { } catch (SocketException) { } catch (AuthenticationException) { }
  }
  static void Text(Stream net, string status, string type, string text) { byte[] b = Encoding.UTF8.GetBytes(text); Send(net, status, type, b, 0, b.Length, "", false); }
  // From the Wi-Fi: the camera page, and movement from whoever has the key.
  void Camera(Stream net, string how, string url, string range, byte[] body) {
    string path = url.Split('?')[0];
    if (path == "/camera/move" && how == "POST") {
      if (!url.EndsWith("?k=" + key)) { Text(net, "403 Forbidden", "text/plain", "no"); return; }
      StringBuilder clean = new StringBuilder(); foreach (byte b in body) if (b >= 32 && b < 127) clean.Append((char)b);           // one line of plain text; the house checks what it means
      int c; lock (gate) { last = clean.ToString(); count++; heard = DateTime.UtcNow; c = center; Monitor.PulseAll(gate); } Text(net, "200 OK", "application/json", "{\"center\":" + c + "}"); return;
    }
    if (how != "GET" && how != "HEAD") { Text(net, "405 Method Not Allowed", "text/plain", "no"); return; }
    if (!path.StartsWith("/camera/")) { Text(net, "404 Not Found", "text/plain", "not found"); return; }
    Answer(net, path.Substring(7), range, how == "HEAD", Path.Combine(root, "camera") + Path.DirectorySeparatorChar);
  }
  // For the house on this computer. True when the connection is used up.
  bool Live(Stream net, string how, string url) {
    if (url == "/__live/state" && how == "GET") { Text(net, "200 OK", "application/json", "{\"addresses\":[" + Addresses + "]}"); return false; }
    if (url == "/__live/center" && how == "POST") { lock (gate) center++; Text(net, "200 OK", "application/json", "{}"); return false; }
    if (url != "/__live/events" || how != "GET") { Text(net, "404 Not Found", "text/plain", "not found"); return false; }
    byte[] top = Encoding.ASCII.GetBytes("HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n: hello\n\n"); net.Write(top, 0, top.Length); net.Flush(); long seen; lock (gate) seen = count;
    while (true) { string now = null; lock (gate) { if (count == seen) Monitor.Wait(gate, 10000); if (count != seen) { seen = count; now = last; } } byte[] b = Encoding.ASCII.GetBytes(now == null ? ": still here\n\n" : "data: " + now + "\n\n"); net.Write(b, 0, b.Length); net.Flush(); }
  }
  void Answer(Stream net, string url, string range, bool head, string from0) {
    string file = null;
    try {
      string name = Uri.UnescapeDataString(url.Split('?', '#')[0]).TrimStart('/'); if (name.Length == 0 || name.EndsWith("/")) name += "index.html";
      file = Path.GetFullPath(Path.Combine(from0, name.Replace('/', Path.DirectorySeparatorChar)));
    } catch (Exception) { }
    if (file == null || !file.StartsWith(from0, StringComparison.OrdinalIgnoreCase) || !File.Exists(file)) { byte[] no = Encoding.ASCII.GetBytes("not found"); Send(net, "404 Not Found", "text/plain", no, 0, no.Length, "", head); return; }
    byte[] data = File.ReadAllBytes(file); if (file == Path.Combine(from0, "index.html")) data = Encoding.UTF8.GetBytes(Encoding.UTF8.GetString(data).Replace("<head>", "<head><meta name=\"wonderland-live\" content=\"1\">"));      // tells the house that the camera can connect here
    string type; if (!Types.TryGetValue(Path.GetExtension(file), out type)) type = "application/octet-stream";
    long from = 0, to = data.Length - 1;
    if (range != null && range.StartsWith("bytes=") && range.IndexOf(',') < 0 && data.Length > 0) {          // Safari on a phone asks for sound in parts
      string[] r = range.Substring(6).Split('-'); long a, b;
      if (r.Length == 2) {
        bool hasA = long.TryParse(r[0], out a), hasB = long.TryParse(r[1], out b);
        if (hasA) { from = a; if (hasB) to = Math.Min(b, to); } else if (hasB) from = Math.Max(0, data.Length - b);
        if ((hasA || hasB) && from <= to) { Send(net, "206 Partial Content", type, data, (int)from, (int)(to - from + 1), "Content-Range: bytes " + from + "-" + to + "/" + data.Length + "\r\n", head); return; }
        if (hasA) { Send(net, "416 Range Not Satisfiable", type, null, 0, 0, "Content-Range: bytes */" + data.Length + "\r\n", head); return; }
      }
    }
    Send(net, "200 OK", type, data, 0, data.Length, "", head);
  }
  static void Send(Stream net, string status, string type, byte[] data, int from, int count, string more, bool head) {
    byte[] top = Encoding.ASCII.GetBytes("HTTP/1.1 " + status + "\r\nContent-Type: " + type + "\r\nContent-Length: " + count + "\r\nAccept-Ranges: bytes\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n" + more + "\r\n");
    net.Write(top, 0, top.Length); if (!head && data != null) net.Write(data, from, count); net.Flush();
  }
}
'@

# The certificate and the key for the tablet, made the first time and used again, so that the tablet doesn't have to ask every day.
$secret = Join-Path $here 'camera-key.txt'; $file = Join-Path $here 'camera-certificate.pfx'; $own = $null; $flags = [System.Security.Cryptography.X509Certificates.X509KeyStorageFlags]::UserKeySet
if ((Test-Path $secret) -and (Test-Path $file)) { try { $key = (Get-Content $secret -TotalCount 1).Trim(); $own = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2 $file, $key, $flags; if ($own.NotAfter -lt (Get-Date).AddDays(2)) { $own = $null } } catch { $own = $null } }
if (-not $own) {
  $bytes = New-Object byte[] 18; $random = [System.Security.Cryptography.RandomNumberGenerator]::Create(); $random.GetBytes($bytes); $key = [Convert]::ToBase64String($bytes).Replace('+', '-').Replace('/', '_')
  function New-Certificate($rsa) {
    $ask = New-Object System.Security.Cryptography.X509Certificates.CertificateRequest 'CN=Wonderland on this computer', $rsa, ([System.Security.Cryptography.HashAlgorithmName]::SHA256), ([System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
    $made = $ask.CreateSelfSigned([DateTimeOffset]::Now.AddDays(-1), [DateTimeOffset]::Now.AddDays(390)); [System.IO.File]::WriteAllBytes($file, $made.Export('Pfx', $key))
  }
  try { $rsa = [System.Security.Cryptography.RSA]::Create(); $rsa.KeySize = 2048; New-Certificate $rsa } catch { New-Certificate (New-Object System.Security.Cryptography.RSACng 2048) }      # Windows has two makers of keys; the second is for when the first can't hand its key over
  Set-Content -Path $secret -Value $key -Encoding ASCII
  $own = New-Object System.Security.Cryptography.X509Certificates.X509Certificate2 $file, $key, $flags
}

# Always the same address, so that the browser keeps the saved looks and clothes.
try { $server = New-Object HouseServer $house, $Port, $CameraPort, $key, $own; $server.Start() }
catch {
  Write-Host "  Wonderland 已經開著，或位址被佔用。請先關掉另一個 Wonderland 或測試的黑色視窗，再試一次。" -ForegroundColor Yellow
  Write-Host "  Port $Port or $CameraPort is in use. Close the other Wonderland window and try again."; Write-Host "  $($_.Exception.Message)"
  exit 1
}
# Wi-Fi first. Adapters without a way out, such as those of VirtualBox, can't be reached by a tablet. It is looked up again, because the address may change.
function Find-Addresses {
  if ($Hosts) { return @($Hosts.Split(',')) }
  $cards = @([System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() | Where-Object { $_.OperationalStatus -eq 'Up' -and @($_.GetIPProperties().GatewayAddresses | Where-Object { $_.Address.AddressFamily -eq 'InterNetwork' -and $_.Address.ToString() -ne '0.0.0.0' }).Count -gt 0 } | Sort-Object { if ("$($_.NetworkInterfaceType)" -eq 'Wireless80211') { 0 } else { 1 } })
  return @($cards | ForEach-Object { $_.GetIPProperties().UnicastAddresses } | Where-Object { $_.Address.AddressFamily -eq 'InterNetwork' -and -not [System.Net.IPAddress]::IsLoopback($_.Address) -and -not $_.Address.ToString().StartsWith('169.254.') } | ForEach-Object { $_.Address.ToString() })
}
$address = "http://127.0.0.1:$Port/"
Write-Host ""; Write-Host "  Wonderland 鏡頭動捕試用版已啟動 / is running" -ForegroundColor Green; Write-Host "  這台電腦 / this computer:  $address"
Write-Host "  平板：打開選單「動作」，掃描「鏡頭動捕」的圖 / tablet: scan the code in the menu, under Motions"; Write-Host "  玩的時候不要關這個視窗。/ Keep this window open while playing."
$first = $true
while ($true) {
  try { $server.Addresses = (@(Find-Addresses | ForEach-Object { '"https://' + $_ + ":$CameraPort/camera/?k=$key" + '"' }) -join ',') } catch { }
  if ($first) { $first = $false; if (-not $NoBrowser) { Start-Process $address } }
  Start-Sleep -Seconds 10
}
