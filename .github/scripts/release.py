"""Package a build and record it in manifest.json.

Usage: release.py <version> <build dir> <changelog>
Writes neo_<version>.zip (dll + meta.json) and adds the version to manifest.json.
"""
import datetime
import hashlib
import json
import pathlib
import sys
import zipfile

GUID = "310b1e71-7683-46fc-b6ff-9985a7628a06"
NAME = "Neo"
OWNER = "Zylanera"
REPO = "Zylanera/jellyfin-plugin-neo"
TARGET_ABI = "12.0.0.0"
DESCRIPTION = "Streaming-style theme for the Jellyfin web client, with a featured hero on the home screen."
OVERVIEW = "Streaming-style theme with a featured hero"
CATEGORY = "General"

version, build_dir, changelog = sys.argv[1], pathlib.Path(sys.argv[2]), sys.argv[3]
tag = "v" + version.rsplit(".", 1)[0] if version.count(".") == 3 else "v" + version
timestamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

meta = {
    "category": CATEGORY,
    "changelog": changelog,
    "description": DESCRIPTION,
    "guid": GUID,
    "name": NAME,
    "overview": OVERVIEW,
    "owner": OWNER,
    "targetAbi": TARGET_ABI,
    "timestamp": timestamp,
    "version": version,
}

zip_name = f"neo_{version}.zip"
with zipfile.ZipFile(zip_name, "w", zipfile.ZIP_DEFLATED) as z:
    z.write(build_dir / "Jellyfin.Plugin.Neo.dll", "Jellyfin.Plugin.Neo.dll")
    z.writestr("meta.json", json.dumps(meta, indent=2))

checksum = hashlib.md5(pathlib.Path(zip_name).read_bytes()).hexdigest()

manifest_path = pathlib.Path("manifest.json")
manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else []
plugin = next((p for p in manifest if p.get("guid") == GUID), None)
if plugin is None:
    plugin = {"guid": GUID, "versions": []}
    manifest.append(plugin)

plugin.update({
    "name": NAME,
    "description": DESCRIPTION,
    "overview": OVERVIEW,
    "owner": OWNER,
    "category": CATEGORY,
})
plugin["versions"] = [v for v in plugin.get("versions", []) if v.get("version") != version]
plugin["versions"].insert(0, {
    "version": version,
    "changelog": changelog,
    "targetAbi": TARGET_ABI,
    "sourceUrl": f"https://github.com/{REPO}/releases/download/{tag}/{zip_name}",
    "checksum": checksum,
    "timestamp": timestamp,
})

manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
print(zip_name, checksum)
