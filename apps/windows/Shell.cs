using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;

namespace Wonderland {
  // Keeps the app running while the house is open or somebody is on the desktop, and ends it when both are gone.
  class Shell : ApplicationContext {
    const string Bell = "Wonderland.open";
    internal readonly Pages Pages = new Pages();
    House house; readonly List<Pet> pets = new List<Pet>(); readonly EventWaitHandle bell = new EventWaitHandle(false, EventResetMode.AutoReset, Bell); readonly SynchronizationContext here;

    internal Shell() {
      using (new Control()) here = SynchronizationContext.Current;      // the first control brings the one of this thread
      ThreadPool.RegisterWaitForSingleObject(bell, (s, late) => here.Post(_ => Open(), null), null, -1, false);
      here.Post(_ => Open(), null);      // once the app is running: if the house can't open, ending has to work
    }

    // Opened a second time: the one that runs already shows its house, and this one ends.
    [DllImport("user32")] static extern bool AllowSetForegroundWindow(int process);
    internal static void CallTheOther() { if (EventWaitHandle.TryOpenExisting(Bell, out var bell)) using (bell) { AllowSetForegroundWindow(-1); bell.Set(); } }

    internal void Open() {
      if (house != null) { house.Front(); return; }
      house = new House(this); house.FormClosed += (s, e) => { house = null; Done(); }; house.Show();
    }
    void Done() { if (house == null && pets.Count == 0) ExitThread(); }

    // What the house asks: { "desk": "out", "who": "daisy" }, "home", or "?" for who is out now.
    internal void Heard(string json) {
      var m = Regex.Match(json, "^\\{\"desk\":\"(out|home|\\?)\"(?:,\"who\":\"([a-z]+)\")?\\}$"); if (!m.Success) return;
      var who = m.Groups[2].Value; var there = pets.Find(p => p.Who == who);
      if (m.Groups[1].Value == "out" && who != "" && there == null) {
        var pet = new Pet(this, who); pets.Add(pet); pet.Gone += () => { pets.Remove(pet); Tell(); Done(); }; pet.Begin();
      } else if (m.Groups[1].Value == "home") there?.Home();
      Tell();
    }
    void Tell() => house?.Tell("{\"desk\":[" + string.Join(",", pets.Select(p => "\"" + p.Who + "\"")) + "]}");
    // Where the others stand on the desktop, so that nobody stands inside somebody else.
    internal IEnumerable<int> Others(Pet me) => pets.Where(p => p != me && p.Seen).Select(p => p.Middle);
  }
}
