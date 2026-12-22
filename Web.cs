using System;
using System.IO;
using System.Net;
using System.Text;
using System.Text.Json;

record Track(string Id, string Title, string Artist, string Art, double Position, double Duration, bool Playing, bool Video = false, bool Loop = false, string Notice = "");

// Принимает данные от расширения браузера. Только localhost и только от расширений.
class WebMedia
{
    readonly HttpListener http = new();
    Track track;
    DateTime seen;
    string command = "";
    public string Error { get; private set; }

    public Track Current => (DateTime.UtcNow - seen).TotalSeconds < 4 ? track : null;
    public void Send(string c) => command = c;

    public async void Start()
    {
        try
        {
            http.Prefixes.Add("http://localhost:47831/");
            http.Start();
        }
        catch (Exception e) { Error = "Расширение: " + e.Message; return; }
        var options = new JsonSerializerOptions { PropertyNameCaseInsensitive = true };
        while (http.IsListening)
        {
            try
            {
                var context = await http.GetContextAsync();
                using var response = context.Response;
                if (context.Request.Headers["Origin"]?.StartsWith("chrome-extension://") != true
                    || context.Request.ContentLength64 > 20000) { response.StatusCode = 403; continue; }
                using var reader = new StreamReader(context.Request.InputStream, Encoding.UTF8);
                var t = JsonSerializer.Deserialize<Track>(await reader.ReadToEndAsync(), options);
                string answer = "";
                var now = Current;
                if (t != null && (now == null || now.Id == t.Id || (t.Playing && !now.Playing)))
                {
                    track = t; seen = DateTime.UtcNow;
                    answer = command; command = "";
                }
                var bytes = JsonSerializer.SerializeToUtf8Bytes(new { command = answer });
                await response.OutputStream.WriteAsync(bytes);
            }
            catch (Exception e) { Error = "Расширение: " + e.Message; }
        }
    }
}
