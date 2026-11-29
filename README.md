# Neo for Jellyfin

A streaming-style look for the Jellyfin web client. Neo restyles the whole interface and adds a large featured banner to the home screen, while leaving the server API alone, so every app keeps working.

- **Late-show palette.** A deep plum background with a single amber accent. Amber is kept for the things you act on: play, progress, focus and the current page.
- **Featured banner.** Random movies and shows with a backdrop fill the top of the home screen, with their logo, rating, year, runtime and a short summary. *Play* (or *Resume*) and *Details* sit right there. The banner crossfades between titles and pauses while your pointer or keyboard focus is on it.
- **Detail pages.** The backdrop reads like a stage, the title wraps instead of cutting off, and *Play* is the one loud button.
- **Everything else.** Rounded posters with an amber ring on hover and focus, pill-shaped tabs and buttons, calmer dialogs and menus, a new login screen, and matching colors for the newer library toolbar and dashboard parts.
- **Respectful by default.** Visible keyboard focus everywhere. With *reduce motion* turned on, there is no zoom or slide, only short fades. Libraries you name never show up in the banner.

## Requirements

Jellyfin **12.0 or newer**.

## Install

1. In Jellyfin, open **Dashboard → Plugins → Repositories** and add:

   ```
   https://raw.githubusercontent.com/Zylanera/jellyfin-plugin-neo/main/manifest.json
   ```

2. Open **Catalog**, find **Neo** under *General* and install it.
3. Restart Jellyfin, then reload the web page.

### Manual install

Download the zip from the [latest release](https://github.com/Zylanera/jellyfin-plugin-neo/releases/latest) and unpack it into `plugins/Neo_<version>/` inside your Jellyfin data folder (in Docker that is usually `/config/plugins`). Restart Jellyfin.

## Settings

**Dashboard → Plugins → Neo**

| Setting | Default | What it does |
|---|---|---|
| Use the Neo look | on | Loads the stylesheet. Turn it off to keep only the banner. |
| Show featured titles on the home screen | on | Turn it off if you already use another banner plugin. |
| Libraries left out of the banner | `18\+\|adult\|nsfw\|xxx\|private` | A pattern matched against library names, case-insensitive. Separate names with `\|`. |
| Seconds per title | 9 | `0` stops automatic changes. |
| Titles in the banner | 6 | 1 to 20. |

Changes take effect the next time a client loads the page. No server restart needed.

## Which apps get the look

| Client | Neo |
|---|---|
| Web browser | yes |
| Jellyfin for Android and iOS | yes, they load the web client from your server |
| Jellyfin Media Player (desktop) | yes |
| Android TV, Swiftfin, Findroid, Infuse, Kodi and other native apps | no, they draw their own interface |

## Stylesheet only

If you only want the colors and shapes without the plugin, paste this into **Dashboard → General → Custom CSS**. It has to be the first line in that field:

```css
@import url("https://cdn.jsdelivr.net/gh/Zylanera/jellyfin-plugin-neo@v1.0.0/Jellyfin.Plugin.Neo/Web/neo.css");
```

The featured banner needs the plugin, because Jellyfin has no built-in way to add scripts. Note that every viewer's browser then loads the file from jsDelivr.

## How it works

The plugin adds a small step in front of the web server that inserts two tags into `index.html` while it is being sent: a stylesheet and a script, both served by the plugin under `/Neo/`. Nothing on disk is modified, so it works with read-only Docker images and survives image updates. Uninstall the plugin and the stock look is back.

The banner fetches titles with the same API calls the web client already makes, as the signed-in user. It only shows what that user is allowed to see.

## Build

```sh
dotnet publish Jellyfin.Plugin.Neo -c Release -o out
```

Needs the .NET 10 SDK. Pushing a tag like `v1.1.0` builds the plugin on GitHub, attaches the zip to a release and adds the version to `manifest.json`.

## License

[MIT](LICENSE)
