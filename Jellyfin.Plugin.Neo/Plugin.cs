using System;
using System.Collections.Generic;
using System.Globalization;
using Jellyfin.Plugin.Neo.Configuration;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Model.Plugins;
using MediaBrowser.Model.Serialization;

namespace Jellyfin.Plugin.Neo;

/// <summary>
/// Neo: a streaming-style theme for the Jellyfin web client.
/// </summary>
public class Plugin : BasePlugin<PluginConfiguration>, IHasWebPages
{
    public Plugin(IApplicationPaths applicationPaths, IXmlSerializer xmlSerializer)
        : base(applicationPaths, xmlSerializer)
    {
        Instance = this;
    }

    public static Plugin? Instance { get; private set; }

    public override string Name => "Neo";

    public override Guid Id => Guid.Parse("310b1e71-7683-46fc-b6ff-9985a7628a06");

    public override string Description => "Streaming-style theme for the Jellyfin web client, with a featured hero on the home screen.";

    /// <summary>
    /// Changes whenever the plugin or its settings change, so browsers fetch fresh assets.
    /// </summary>
    public string AssetVersion
    {
        get
        {
            var c = Configuration;
            var key = string.Join(
                '|',
                Version.ToString(),
                c.EnableTheme,
                c.EnableHero,
                c.HeroExcludePattern,
                c.HeroRotateSeconds.ToString(CultureInfo.InvariantCulture),
                c.HeroMaxItems.ToString(CultureInfo.InvariantCulture));
            return ((uint)key.GetHashCode(StringComparison.Ordinal)).ToString("x8", CultureInfo.InvariantCulture);
        }
    }

    public IEnumerable<PluginPageInfo> GetPages()
    {
        return new[]
        {
            new PluginPageInfo
            {
                Name = Name,
                EmbeddedResourcePath = GetType().Namespace + ".Configuration.configPage.html"
            }
        };
    }
}
