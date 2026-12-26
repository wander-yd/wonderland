# python3 tests/buds.py <port> : a stand-in for the earbuds, for tools/buds-test/buds.ps1 -Fake <port>. Its head turns left, nods, then moves about; the sensor sits askew, as in an ear, and drifts a little.
import math, socket, struct, sys, time
def crc(d):
  c = 0
  for b in d:
    c ^= b << 8
    for _ in range(8): c = ((c << 1) ^ 0x1021 if c & 0x8000 else c << 1) & 0xffff
  return c
def frame(*body): body = bytes(body); return b'\xfd' + struct.pack('<H', len(body) + 2) + body + struct.pack('<H', crc(body)) + b'\xdd'
assert crc(b'123456789') == 0x31C3                                   # the published check value of CRC-16/XMODEM
def times(a, b): return (a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0], a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2])
def about(axis, deg): s = math.sin(math.radians(deg) / 2); return (axis[0]*s, axis[1]*s, axis[2]*s, math.cos(math.radians(deg) / 2))
def bump(t, a, b): return math.sin(math.pi * (t - a) / (b - a)) if a < t < b else 0
s = socket.socket(); s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1); s.bind(('127.0.0.1', int(sys.argv[1]))); s.listen(1); print('ready', flush=True)
c, _ = s.accept(); c.settimeout(0.001); got = b''; start = None; alive = 0; sit = about((0.6, 0.64, 0.48), 70); n = 0
while True:
  try:
    d = c.recv(100)
    if not d: break
    got += d
  except socket.timeout: pass
  while len(got) >= 8:
    f, got = got[:8], got[8:]; assert f == frame(*f[3:5]), f
    print('got', f[3], f[4], flush=True)
    if f[3:5] == bytes([195, 0]): start = time.time()
  if start:
    t = time.time() - start; q = times(times(about((1, 0, 0), 40 * bump(t, 4, 6) + 25 * bump(t, 9, 11) + 0.2 * t), about((0, 1, 0), 30 * bump(t, 6.5, 8.5))), sit)
    f = frame(194, 32, *struct.pack('<4h', *[round(x * 10000) for x in q])); n += 1
    if n % 50 == 7: f = b'\x01\xfd\x05' + f                            # noise before a message
    if n % 50 == 9: c.sendall(frame(194, 32, *struct.pack('<4h', 0, 0, 0, 10000))[:-3] + b'\0\0\xdd')     # a damaged one, to be left out
    try: c.sendall(f[:5]); c.sendall(f[5:])
    except OSError: break
  time.sleep(0.02)
