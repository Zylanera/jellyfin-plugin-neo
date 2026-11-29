using System;
using System.IO;
using System.Text;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.Neo.Injection;

/// <summary>
/// Adds the Neo stylesheet and script to the web client's index.html while it is served.
/// Nothing on disk is changed, so image updates and read-only web folders are fine.
/// </summary>
public class IndexInjectionMiddleware
{
    private const string Marker = "<!-- neo-theme -->";

    private readonly RequestDelegate _next;
    private readonly ILogger<IndexInjectionMiddleware> _logger;

    public IndexInjectionMiddleware(RequestDelegate next, ILogger<IndexInjectionMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        if (!IsIndexRequest(context.Request) || Plugin.Instance is null)
        {
            await _next(context).ConfigureAwait(false);
            return;
        }

        // Ask the inner pipeline for a plain, complete body we can edit.
        context.Request.Headers.Remove("Accept-Encoding");
        context.Request.Headers.Remove("If-None-Match");
        context.Request.Headers.Remove("If-Modified-Since");

        var originalBody = context.Response.Body;
        await using var buffer = new MemoryStream();
        context.Response.Body = buffer;

        try
        {
            await _next(context).ConfigureAwait(false);
        }
        finally
        {
            context.Response.Body = originalBody;
        }

        buffer.Position = 0;
        var contentType = context.Response.ContentType ?? string.Empty;
        if (context.Response.StatusCode != StatusCodes.Status200OK
            || !contentType.StartsWith("text/html", StringComparison.OrdinalIgnoreCase)
            || context.Response.Headers.ContainsKey("Content-Encoding"))
        {
            await buffer.CopyToAsync(originalBody).ConfigureAwait(false);
            return;
        }

        string html;
        using (var reader = new StreamReader(buffer, Encoding.UTF8, false, 4096, leaveOpen: true))
        {
            html = await reader.ReadToEndAsync().ConfigureAwait(false);
        }

        var injected = Inject(html);
        if (injected is null)
        {
            buffer.Position = 0;
            await buffer.CopyToAsync(originalBody).ConfigureAwait(false);
            return;
        }

        var bytes = Encoding.UTF8.GetBytes(injected);
        context.Response.Headers.Remove("ETag");
        context.Response.Headers.Remove("Last-Modified");
        context.Response.Headers.CacheControl = "no-cache";
        context.Response.ContentLength = bytes.Length;
        await originalBody.WriteAsync(bytes).ConfigureAwait(false);
    }

    private static bool IsIndexRequest(HttpRequest request)
    {
        if (!HttpMethods.IsGet(request.Method) && !HttpMethods.IsHead(request.Method))
        {
            return false;
        }

        var path = request.Path.Value;
        if (string.IsNullOrEmpty(path))
        {
            return false;
        }

        return path.EndsWith("/web/", StringComparison.OrdinalIgnoreCase)
            || path.EndsWith("/web/index.html", StringComparison.OrdinalIgnoreCase);
    }

    private string? Inject(string html)
    {
        var plugin = Plugin.Instance!;
        var config = plugin.Configuration;

        if (html.Contains(Marker, StringComparison.Ordinal))
        {
            return null;
        }

        var headEnd = html.IndexOf("</head>", StringComparison.OrdinalIgnoreCase);
        if (headEnd < 0)
        {
            _logger.LogWarning("Neo: </head> not found in index.html, theme not added");
            return null;
        }

        // Relative to /web/, so a configured base URL keeps working.
        var v = plugin.AssetVersion;
        var tags = new StringBuilder(Marker);
        if (config.EnableTheme)
        {
            tags.Append("<link rel=\"stylesheet\" href=\"../Neo/neo.css?v=").Append(v).Append("\">");
        }

        tags.Append("<script defer src=\"../Neo/neo.js?v=").Append(v).Append("\"></script>");

        var result = html.Insert(headEnd, tags.ToString());
        if (config.EnableTheme)
        {
            result = result.Replace("content=\"#202020\"", "content=\"#14111c\"", StringComparison.Ordinal);
        }

        return result;
    }
}
