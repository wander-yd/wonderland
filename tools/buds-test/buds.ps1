# Reads how a head turns from Galaxy Buds2, shows it on a page on this computer, and changes nothing in the earbuds' firmware.
# What the messages mean was learned from github.com/AkbulutMirac/galaxy-buds-headtracker and github.com/timschneeb/BudsPro-Headtracking (both MIT).
param([string]$Fake = '', [switch]$NoBrowser, [int]$Port = 8124)      # -Fake <port>: a stand-in for the earbuds, for tests
$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [Text.Encoding]::UTF8 } catch { }
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

// The connection to the earbuds: Bluetooth through Windows' own Winsock, or a plain local socket in tests.
public abstract class Link { public abstract int Read(byte[] into); public abstract void Write(byte[] data); public abstract void Close(); }
public class FakeLink : Link {
  readonly TcpClient c; public FakeLink(int port) { c = new TcpClient("127.0.0.1", port); c.ReceiveTimeout = 6000; }
  public override int Read(byte[] b) { try { return c.GetStream().Read(b, 0, b.Length); } catch (IOException) { return -1; } }
  public override void Write(byte[] d) { c.GetStream().Write(d, 0, d.Length); } public override void Close() { c.Close(); }
}
public class BluetoothLink : Link {
  [DllImport("ws2_32.dll", SetLastError = true)] static extern IntPtr socket(int family, int type, int protocol);
  [DllImport("ws2_32.dll", SetLastError = true)] static extern int connect(IntPtr s, byte[] name, int length);
  [DllImport("ws2_32.dll", SetLastError = true)] static extern int send(IntPtr s, byte[] data, int length, int flags);
  [DllImport("ws2_32.dll", SetLastError = true)] static extern int recv(IntPtr s, byte[] data, int length, int flags);
  [DllImport("ws2_32.dll", SetLastError = true)] static extern int setsockopt(IntPtr s, int level, int name, ref int value, int length);
  [DllImport("ws2_32.dll")] static extern int closesocket(IntPtr s);
  [DllImport("ws2_32.dll")] static extern int WSAStartup(ushort version, byte[] data);
  readonly IntPtr s;
  public BluetoothLink(ulong address) {
    WSAStartup(0x0202, new byte[512]); s = socket(32, 1, 3);                                 // Bluetooth, stream, RFCOMM
    if (s == new IntPtr(-1)) throw new IOException("Bluetooth " + Marshal.GetLastWin32Error());
    byte[] to = new byte[30]; BitConverter.GetBytes((ushort)32).CopyTo(to, 0); BitConverter.GetBytes(address).CopyTo(to, 2);
    new Guid("2e73a4ad-332d-41fc-90e2-16bef06523f2").ToByteArray().CopyTo(to, 10);              // the earbuds' own service; port 0 lets Windows find it
    if (connect(s, to, to.Length) != 0) { int e = Marshal.GetLastWin32Error(); closesocket(s); throw new IOException("connect " + e); }
    int wait = 6000; setsockopt(s, 0xffff, 0x1006, ref wait, 4);
  }
  public override int Read(byte[] b) { return recv(s, b, b.Length, 0); }
  public override void Write(byte[] d) { if (send(s, d, d.Length, 0) != d.Length) throw new IOException("send " + Marshal.GetLastWin32Error()); }
  public override void Close() { closesocket(s); }
}

public class Buds {
  readonly object gate = new object(); Link link; readonly List<byte> rest = new List<byte>(); readonly string root; readonly int port; readonly ulong address; readonly int fake;
  double[] q; int count; long began; string state = "connecting", error = ""; bool worn = true, stuck; volatile bool ending; public volatile bool Ended;
  delegate bool Closing(int kind); Closing closing;
  [DllImport("kernel32.dll")] static extern bool SetConsoleCtrlHandler(Closing handler, bool add);
  public Buds(string folder, int port, ulong address, int fake) { root = folder; this.port = port; this.address = address; this.fake = fake; }
  static ushort Crc(byte[] d, int from, int n) { int c = 0; for (int i = from; i < from + n; i++) { c ^= d[i] << 8; for (int k = 0; k < 8; k++) c = (c & 0x8000) != 0 ? (c << 1) ^ 0x1021 : c << 1; c &= 0xffff; } return (ushort)c; }
  static byte[] Frame(byte id, byte value) { byte[] f = { 0xFD, 4, 0, id, value, 0, 0, 0xDD }; ushort c = Crc(f, 3, 2); f[5] = (byte)c; f[6] = (byte)(c >> 8); return f; }
  void Send(byte id, byte value) { lock (gate) { if (link != null) link.Write(Frame(id, value)); } }

  public void Start() {
    TcpListener l = new TcpListener(IPAddress.Loopback, port); l.ExclusiveAddressUse = true; l.Start(16);
    Run(delegate() { while (true) { TcpClient c = l.AcceptTcpClient(); Run(delegate() { Serve(c); }); } }); Run(Follow); Run(KeepAlive);
    if (Environment.OSVersion.Platform == PlatformID.Win32NT) { closing = delegate(int kind) { Stop(); return false; }; SetConsoleCtrlHandler(closing, true); }     // closing the black window lets go of the earbuds too
  }
  static void Run(ThreadStart what) { Thread t = new Thread(what); t.IsBackground = true; t.Start(); }
  public void Stop() { if (Ended) return; ending = true; try { Send(195, 1); Send(124, 0); Thread.Sleep(200); } catch (Exception) { } lock (gate) { if (link != null) link.Close(); link = null; } Ended = true; }
  void KeepAlive() { while (!ending) { Thread.Sleep(2000); try { if (state == "reading") Send(195, 4); } catch (Exception) { } } }

  void Follow() {
    byte[] b = new byte[2048];
    while (!ending) {
      try {
        state = "connecting"; Link made = fake > 0 ? (Link)new FakeLink(fake) : new BluetoothLink(address);
        lock (gate) { link = made; rest.Clear(); } state = "waiting"; Send(124, 1); Send(195, 0); state = "reading"; error = "";
        while (!ending) { int n = made.Read(b); if (n <= 0) throw new IOException(n == 0 ? "closed" : "silent"); for (int i = 0; i < n; i++) rest.Add(b[i]); Take(); }
      } catch (Exception e) { if (ending) return; error = e.Message; state = "lost"; lock (gate) { if (link != null) { link.Close(); link = null; } } Thread.Sleep(2500); }
    }
  }
  // FD, length (2), number of the message, its content, a check sum (2), DD
  void Take() {
    while (true) {
      int at = rest.IndexOf(0xFD); if (at < 0) { rest.Clear(); return; } if (at > 0) rest.RemoveRange(0, at); if (rest.Count < 7) return;
      int size = (rest[1] | rest[2] << 8) & 0x3FF; if (size < 3) { rest.RemoveAt(0); continue; } if (rest.Count < size + 4) return;
      byte[] f = rest.GetRange(0, size + 4).ToArray(); if (f[size + 3] != 0xDD || Crc(f, 3, size - 2) != (f[size + 1] | f[size + 2] << 8)) { rest.RemoveAt(0); continue; }
      rest.RemoveRange(0, size + 4); if (f[3] != 194 || size < 4) continue; int kind = f[4];
      if (kind == 32 && size >= 12) {
        double[] v = new double[4]; double len = 0; for (int i = 0; i < 4; i++) { v[i] = BitConverter.ToInt16(f, 5 + i * 2) / 10000.0; len += v[i] * v[i]; } len = Math.Sqrt(len);
        if (len > 0.5) { for (int i = 0; i < 4; i++) v[i] /= len; lock (rest) { q = v; if (count++ == 0) began = DateTime.UtcNow.Ticks; } stuck = false; }
      } else if (kind == 33) worn = true; else if (kind == 34) worn = false; else if (kind == 36) stuck = true;
    }
  }
  string Now() {
    double[] v; int n; long t; lock (rest) { v = q; n = count; t = began; } CultureInfo c = CultureInfo.InvariantCulture; string s = "null"; if (v != null) s = "[" + v[0].ToString("F5", c) + "," + v[1].ToString("F5", c) + "," + v[2].ToString("F5", c) + "," + v[3].ToString("F5", c) + "]";
    StringBuilder safe = new StringBuilder(); foreach (char ch in error) safe.Append(ch < 32 || ch == '"' || ch == '\\' ? ' ' : ch);
    return "{\"state\":\"" + state + "\",\"error\":\"" + safe + "\",\"q\":" + s + ",\"count\":" + n + ",\"seconds\":" + (n > 0 ? (DateTime.UtcNow.Ticks - t) / 1e7 : 0).ToString("F2", c) + ",\"worn\":" + (worn ? "true" : "false") + ",\"stuck\":" + (stuck ? "true" : "false") + "}";
  }
  void Serve(TcpClient client) {
    try { using (client) {
      client.NoDelay = true; NetworkStream net = client.GetStream(); StreamReader r = new StreamReader(net, Encoding.ASCII);
      while (true) {
        string first = r.ReadLine(), line, host = ""; if (string.IsNullOrEmpty(first)) return; while (!string.IsNullOrEmpty(line = r.ReadLine())) if (line.StartsWith("Host:", StringComparison.OrdinalIgnoreCase)) host = line.Substring(5).Trim();
        string[] p = first.Split(' '); if (p.Length > 1) p[1] = p[1].Split('?')[0]; byte[] body; string type = "application/json", status = "200 OK"; if (p.Length < 3) return;
        if (host != "127.0.0.1:" + port) { status = "403 Forbidden"; body = new byte[0]; }                                // only this page may ask
        else if (p[1] == "/now") body = Encoding.UTF8.GetBytes(Now());
        else if (p[1] == "/stop" && p[0] == "POST") { Stop(); body = Encoding.UTF8.GetBytes("{}"); }
        else if (p[1] == "/") { type = "text/html; charset=utf-8"; body = File.ReadAllBytes(Path.Combine(root, "page.html")); }
        else { status = "404 Not Found"; body = new byte[0]; }
        byte[] top = Encoding.ASCII.GetBytes("HTTP/1.1 " + status + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.Length + "\r\nCache-Control: no-store\r\n\r\n"); net.Write(top, 0, top.Length); net.Write(body, 0, body.Length); net.Flush();
      }
    } } catch (IOException) { } catch (ObjectDisposedException) { } catch (SocketException) { }
  }
}
'@

$address = [uint64]0
if (-not $Fake) {
  # The earbuds paired with this computer. Windows' list of devices is only read.
  $all = @(Get-PnpDevice -Class Bluetooth -ErrorAction SilentlyContinue | Where-Object { $_.InstanceId -match '^BTHENUM\\DEV_([0-9A-F]{12})' } | ForEach-Object { New-Object psobject -Property @{ Name = "$($_.FriendlyName)"; Id = ([regex]::Match($_.InstanceId, 'DEV_([0-9A-F]{12})')).Groups[1].Value } })
  $found = @($all | Where-Object { $_.Name -match 'Buds' })
  if ($found.Count -ne 1) {
    if ($found.Count -eq 0) { $found = $all }
    if ($found.Count -eq 0) { Write-Host "  找不到已配對的耳機。請先在 Windows 的藍牙設定配對 Galaxy Buds2，再打開一次。" -ForegroundColor Yellow; Write-Host "  No paired earbuds found."; exit 1 }
    Write-Host "  哪一個是 Galaxy Buds2？/ Which one is it?"; for ($i = 0; $i -lt $found.Count; $i++) { Write-Host "  $($i + 1). $($found[$i].Name)" }
    $n = 0; while ($n -lt 1 -or $n -gt $found.Count) { [void][int]::TryParse((Read-Host '  號碼 / number'), [ref]$n) }
    $found = @($found[$n - 1])
  }
  Write-Host "  耳機 / earbuds: $($found[0].Name)"; $address = [Convert]::ToUInt64($found[0].Id, 16)
}
try { $buds = New-Object Buds $here, $Port, $address, ([int]("0$Fake")); $buds.Start() }
catch { Write-Host "  這個測試已經開着。請先關掉另一個黑色視窗。/ Already running." -ForegroundColor Yellow; exit 1 }
Write-Host "  耳機測試已啟動 / running: http://127.0.0.1:$Port/" -ForegroundColor Green
Write-Host "  測試的時候不要關這個視窗。/ Keep this window open."
if (-not $NoBrowser) { Start-Process "http://127.0.0.1:$Port/" }
while (-not $buds.Ended) { Start-Sleep -Milliseconds 300 }
Start-Sleep -Milliseconds 500
