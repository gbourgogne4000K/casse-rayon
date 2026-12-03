// Casse-Rayon : petit serveur local (127.0.0.1 seulement) qui sert l'écran et enregistre les données dans un fichier.
// Pas de base de données, pas d'installation, aucun accès à Internet.
using System.Diagnostics; using System.Net; using System.Net.Sockets; using System.Reflection; using System.Security.Cryptography; using System.Text;

static class Programme
{
    const int Max = 400 * 1024 * 1024;
    static string dossier, fichier, jeton = Convert.ToHexString(RandomNumberGenerator.GetBytes(16)), hote;
    static int liaisons; static long derniere = Environment.TickCount64; static readonly object verrou = new();

    static int Main(string[] args)
    {
        try
        {
            // Les données vont à côté de l'exe (clé USB possible), sinon dans le dossier de l'utilisateur.
            dossier = Dossier(); fichier = Path.Combine(dossier, "donnees.json");
            string lien = Path.Combine(dossier, "ouvert.txt");
            bool sansFenetre = args.Contains("--sans-fenetre");
            // Une seule copie à la fois sur ces données : un deuxième double-clic rouvre simplement la fenêtre.
            FileStream unique;
            try { unique = new FileStream(Path.Combine(dossier, "verrou"), FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None); }
            catch (IOException) { if (File.Exists(lien)) Ouvrir(File.ReadAllText(lien)); return 0; }
            var ecoute = new TcpListener(IPAddress.Loopback, 0); ecoute.Start();
            hote = "127.0.0.1:" + ((IPEndPoint)ecoute.LocalEndpoint).Port;
            string url = $"http://{hote}/?j={jeton}"; File.WriteAllText(lien, url);
            new Thread(() => { while (true) { var c = ecoute.AcceptTcpClient(); new Thread(() => Client(c)) { IsBackground = true }.Start(); } }) { IsBackground = true }.Start();
            if (!sansFenetre) Ouvrir(url);
            // Arrêt 15 s après la fermeture de la fenêtre (2 min au démarrage, pour un PC lent).
            bool vue = false;
            while (true)
            {
                Thread.Sleep(1000);
                if (Volatile.Read(ref liaisons) > 0) { vue = true; Interlocked.Exchange(ref derniere, Environment.TickCount64); }
                else if (Environment.TickCount64 - Interlocked.Read(ref derniere) > (vue ? 15000 : 120000)) break;
            }
            lock (verrou) { try { File.Delete(lien); } catch { } unique.Dispose(); }
            return 0;
        }
        catch (Exception ex) { try { File.WriteAllText(Path.Combine(dossier ?? Path.GetTempPath(), "erreur.txt"), ex.ToString()); } catch { } return 1; }
    }

    static string Dossier()
    {
        foreach (var d in new[] { Path.Combine(AppContext.BaseDirectory, "CasseRayon-donnees"), Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "CasseRayon") })
            try { Directory.CreateDirectory(d); var t = Path.Combine(d, ".essai" + Environment.ProcessId); File.WriteAllText(t, ""); File.Delete(t); return d; } catch { }
        throw new IOException("Aucun dossier où écrire.");
    }

    static void Ouvrir(string url)
    {
        // Edge ou Chrome en mode application (une fenêtre simple) ; sinon le navigateur habituel.
        foreach (var racine in new[] { "ProgramFiles(x86)", "ProgramFiles", "LocalAppData" })
            foreach (var exe in new[] { @"Microsoft\Edge\Application\msedge.exe", @"Google\Chrome\Application\chrome.exe" })
            {
                var b = Environment.GetEnvironmentVariable(racine); if (b == null) continue; var p = Path.Combine(b, exe);
                if (File.Exists(p)) try { Process.Start(new ProcessStartInfo(p, $"--app={url} --window-size=1400,900") { UseShellExecute = false }); return; } catch { }
            }
        Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
    }

    static string Ligne(Stream s)
    {
        var b = new List<byte>();
        while (b.Count < 16384) { int c = s.ReadByte(); if (c < 0) return null; if (c == '\n') return Encoding.ASCII.GetString(b.ToArray()).TrimEnd('\r'); b.Add((byte)c); }
        return null;
    }

    static void Client(TcpClient c)
    {
        try
        {
            using (c)
            {
                c.ReceiveTimeout = 60000; c.SendTimeout = 60000; c.NoDelay = true;
                var net = c.GetStream(); var s = new BufferedStream(net, 65536);
                var l = Ligne(s)?.Split(' '); if (l == null || l.Length < 2) return;
                var t = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
                for (string x; (x = Ligne(s)) != null && x != "" && t.Count < 100;) { int i = x.IndexOf(':'); if (i > 0) t[x[..i]] = x[(i + 1)..].Trim(); }
                string chemin = l[1].Split('?')[0], q = l[1].Contains('?') ? l[1][(l[1].IndexOf('?') + 1)..] : "";
                // Un autre site ouvert dans le navigateur ne peut ni lire ni écrire : bonne adresse ET bon jeton exigés.
                if (t.GetValueOrDefault("Host") != hote) { Repondre(net, "403 Forbidden", "text/plain", []); return; }
                bool droit = t.GetValueOrDefault("X-Jeton") == jeton || q == "j=" + jeton;
                if (chemin.StartsWith("/api/") && !droit) { Repondre(net, "403 Forbidden", "text/plain", []); return; }
                if (chemin == "/api/vie") { Vie(net); return; }
                if (chemin == "/api/donnees" && l[0] == "GET") { byte[] b; lock (verrou) b = File.Exists(fichier) ? File.ReadAllBytes(fichier) : []; Repondre(net, "200 OK", "application/json; charset=utf-8", b); return; }
                if (chemin == "/api/donnees" && l[0] == "PUT")
                {
                    if (!int.TryParse(t.GetValueOrDefault("Content-Length"), out int n) || n < 2 || n > Max) { Repondre(net, "400 Bad Request", "text/plain", []); return; }
                    var b = new byte[n]; s.ReadExactly(b);
                    lock (verrou)
                    {
                        // Écriture dans un fichier à part, puis échange : une coupure de courant n'abîme jamais les données. La version d'avant reste en .bak.
                        string tmp = fichier + ".tmp"; using (var f = File.Create(tmp)) { f.Write(b); f.Flush(true); }
                        if (File.Exists(fichier)) File.Replace(tmp, fichier, fichier + ".bak"); else File.Move(tmp, fichier);
                    }
                    Repondre(net, "204 No Content", "text/plain", []); return;
                }
                if (l[0] != "GET") { Repondre(net, "405 Method Not Allowed", "text/plain", []); return; }
                string nom = chemin == "/" ? "index.html" : chemin[1..];
                using var r = Assembly.GetExecutingAssembly().GetManifestResourceStream(nom);
                if (r == null) { Repondre(net, "404 Not Found", "text/plain", []); return; }
                var m = new MemoryStream(); r.CopyTo(m);
                Repondre(net, "200 OK", Path.GetExtension(nom) switch { ".html" => "text/html; charset=utf-8", ".js" => "text/javascript; charset=utf-8", ".css" => "text/css; charset=utf-8", _ => "text/plain; charset=utf-8" }, m.ToArray());
            }
        }
        catch (Exception ex) { if (ex is not IOException and not SocketException) try { File.AppendAllText(Path.Combine(dossier, "erreur.txt"), DateTime.Now + " " + ex + "\n"); } catch { } }
    }

    static void Vie(NetworkStream n)
    {
        Interlocked.Increment(ref liaisons);
        try { n.Write(Encoding.ASCII.GetBytes("HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n")); while (true) { n.Write(Encoding.ASCII.GetBytes(": ok\n\n")); Thread.Sleep(2000); } }
        finally { Interlocked.Decrement(ref liaisons); }
    }

    static void Repondre(NetworkStream n, string etat, string type, byte[] corps)
    {
        n.Write(Encoding.ASCII.GetBytes($"HTTP/1.1 {etat}\r\nContent-Type: {type}\r\nContent-Length: {corps.Length}\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nX-Frame-Options: DENY\r\nReferrer-Policy: no-referrer\r\nContent-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:\r\nConnection: close\r\n\r\n"));
        n.Write(corps); n.Flush();
    }
}
