using System.IO;
using System.Reflection;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Jellyfin.Plugin.Neo.Api;

/// <summary>
/// Serves the theme files. Anonymous on purpose: the login page needs them too.
/// They contain no user data.
/// </summary>
[ApiController]
[Route("Neo")]
[AllowAnonymous]
public class NeoController : ControllerBase
{
    [HttpGet("neo.css")]
    [Produces("text/css")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public ActionResult GetStylesheet()
    {
        var plugin = Plugin.Instance;
        if (plugin is null || !plugin.Configuration.EnableTheme)
        {
            return Content(string.Empty, "text/css; charset=utf-8");
        }

        SetCaching();
        return Content(ReadResource("Web.neo.css"), "text/css; charset=utf-8");
    }

    [HttpGet("neo.js")]
    [Produces("application/javascript")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public ActionResult GetScript()
    {
        var plugin = Plugin.Instance;
        if (plugin is null)
        {
            return Content(string.Empty, "application/javascript; charset=utf-8");
        }

        var c = plugin.Configuration;
        var settings = JsonSerializer.Serialize(new
        {
            theme = c.EnableTheme,
            hero = c.EnableHero,
            heroExclude = c.HeroExcludePattern ?? string.Empty,
            heroRotateSeconds = c.HeroRotateSeconds,
            heroMaxItems = c.HeroMaxItems
        });

        var sb = new StringBuilder();
        sb.Append("window.NeoConfig=").Append(settings).Append(";\n");
        sb.Append(ReadResource("Web.neo.js"));

        SetCaching();
        return Content(sb.ToString(), "application/javascript; charset=utf-8");
    }

    private void SetCaching()
    {
        // URLs carry a version parameter that changes with plugin version and settings.
        Response.Headers.CacheControl = "public, max-age=604800, immutable";
    }

    private static string ReadResource(string name)
    {
        var assembly = Assembly.GetExecutingAssembly();
        using var stream = assembly.GetManifestResourceStream(typeof(Plugin).Namespace + "." + name);
        if (stream is null)
        {
            return string.Empty;
        }

        using var reader = new StreamReader(stream, Encoding.UTF8);
        return reader.ReadToEnd();
    }
}
