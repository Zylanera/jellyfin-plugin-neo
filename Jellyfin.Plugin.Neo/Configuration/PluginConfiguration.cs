using MediaBrowser.Model.Plugins;

namespace Jellyfin.Plugin.Neo.Configuration;

public class PluginConfiguration : BasePluginConfiguration
{
    /// <summary>Gets or sets a value indicating whether the stylesheet is loaded.</summary>
    public bool EnableTheme { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether the hero carousel is shown on the home screen.</summary>
    public bool EnableHero { get; set; } = true;

    /// <summary>Gets or sets a regular expression; libraries whose name matches never appear in the hero.</summary>
    public string HeroExcludePattern { get; set; } = "18\\+|adult|nsfw|xxx|private";

    /// <summary>Gets or sets the seconds between two hero slides (0 = no automatic rotation).</summary>
    public int HeroRotateSeconds { get; set; } = 9;

    /// <summary>Gets or sets the number of titles in the hero.</summary>
    public int HeroMaxItems { get; set; } = 6;
}
