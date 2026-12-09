using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Threading;
using System.Windows.Forms;

static class HollowcoreLauncher
{
    [STAThread]
    static void Main()
    {
        string baseDir = AppDomain.CurrentDomain.BaseDirectory;
        string appPy = Path.Combine(baseDir, "launcher", "desktop_app.py");
        string gameDir = Path.Combine(baseDir, "game");

        if (!File.Exists(Path.Combine(gameDir, "index.html")))
        {
            MessageBox.Show(
                "Arquivos do jogo nao encontrados em:\n" + gameDir,
                "HOLLOWCORE — GRUPO AQUINO",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error
            );
            return;
        }

        // 1. Prefer native pywebview desktop window via pythonw (zero console, zero browser UI)
        string pythonw = FindExecutable("pythonw.exe", new string[] {
            @"C:\Python314\pythonw.exe",
            @"C:\Python313\pythonw.exe",
            @"C:\Python312\pythonw.exe",
            @"C:\Python311\pythonw.exe"
        });

        if (pythonw != null && File.Exists(appPy))
        {
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = pythonw;
                psi.Arguments = "\"" + appPy + "\"";
                psi.WorkingDirectory = baseDir;
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;
                Process.Start(psi);
                return;
            }
            catch { }
        }

        // 2. Fallback: embedded HTTP server + Edge App Mode (standalone window without tabs/address bar)
        string edge = FindExecutable("msedge.exe", new string[] {
            @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
            @"C:\Program Files\Microsoft\Edge\Application\msedge.exe"
        });

        if (edge != null)
        {
            int port = GetFreePort();
            string url = "http://127.0.0.1:" + port + "/";
            HttpListener listener = new HttpListener();
            listener.Prefixes.Add(url);
            listener.Start();

            Thread serverThread = new Thread(() => ServeFiles(listener, gameDir));
            serverThread.IsBackground = true;
            serverThread.Start();

            string profileDir = Path.Combine(Path.GetTempPath(), "hollowcore_grupo_aquino_app");
            ProcessStartInfo epsi = new ProcessStartInfo();
            epsi.FileName = edge;
            epsi.Arguments = "--app=" + url + " --window-size=1280,720 --user-data-dir=\"" + profileDir + "\"";
            epsi.UseShellExecute = false;
            Process proc = Process.Start(epsi);
            if (proc != null) proc.WaitForExit();
            try { listener.Stop(); } catch { }
            return;
        }

        MessageBox.Show(
            "Nao foi possivel iniciar a janela desktop (Python/Edge nao encontrados).\nUse o arquivo JOGAR.bat para abrir no navegador.",
            "HOLLOWCORE — GRUPO AQUINO",
            MessageBoxButtons.OK,
            MessageBoxIcon.Warning
        );
    }

    static string FindExecutable(string name, string[] candidates)
    {
        foreach (string c in candidates)
        {
            if (File.Exists(c)) return c;
        }
        string pathEnv = Environment.GetEnvironmentVariable("PATH") ?? "";
        foreach (string dir in pathEnv.Split(';'))
        {
            try
            {
                string full = Path.Combine(dir.Trim(), name);
                if (File.Exists(full)) return full;
            }
            catch { }
        }
        return null;
    }

    static int GetFreePort()
    {
        TcpListener l = new TcpListener(IPAddress.Loopback, 0);
        l.Start();
        int port = ((IPEndPoint)l.LocalEndpoint).Port;
        l.Stop();
        return port;
    }

    static void ServeFiles(HttpListener listener, string rootDir)
    {
        while (listener.IsListening)
        {
            try
            {
                HttpListenerContext ctx = listener.GetContext();
                ThreadPool.QueueUserWorkItem(_ => HandleRequest(ctx, rootDir));
            }
            catch { break; }
        }
    }

    static void HandleRequest(HttpListenerContext ctx, string rootDir)
    {
        try
        {
            string rel = Uri.UnescapeDataString(ctx.Request.Url.AbsolutePath).TrimStart('/');
            if (string.IsNullOrEmpty(rel)) rel = "index.html";
            string full = Path.GetFullPath(Path.Combine(rootDir, rel.Replace('/', Path.DirectorySeparatorChar)));
            if (!full.StartsWith(Path.GetFullPath(rootDir), StringComparison.OrdinalIgnoreCase) || !File.Exists(full))
            {
                ctx.Response.StatusCode = 404;
                ctx.Response.Close();
                return;
            }
            ctx.Response.ContentType = GetMime(Path.GetExtension(full).ToLowerInvariant());
            byte[] data = File.ReadAllBytes(full);
            ctx.Response.ContentLength64 = data.Length;
            ctx.Response.OutputStream.Write(data, 0, data.Length);
            ctx.Response.Close();
        }
        catch
        {
            try { ctx.Response.Close(); } catch { }
        }
    }

    static string GetMime(string ext)
    {
        switch (ext)
        {
            case ".html": return "text/html; charset=utf-8";
            case ".js": return "application/javascript; charset=utf-8";
            case ".css": return "text/css; charset=utf-8";
            case ".json": return "application/json";
            case ".svg": return "image/svg+xml";
            case ".png": return "image/png";
            case ".webp": return "image/webp";
            case ".jpg": return "image/jpeg";
            case ".woff2": return "font/woff2";
            case ".mp3": return "audio/mpeg";
            case ".glb": return "model/gltf-binary";
            default: return "application/octet-stream";
        }
    }
}
