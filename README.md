# Lance's VGC Display

A Twitch extension for sharing a Pokémon VGC team on stream. Streamers can paste a Pokémon Showdown export, save multiple named teams, and customize the layout and color theme. Viewers can inspect the team in the video overlay or open the mobile-friendly panel for full details.

## Extension views

The static extension files are in `extension/`:

- `config.html` — team editor, library, display settings, and preview.
- `video_overlay.html` — compact on-stream team display.
- `panel.html` — touch-friendly team and Pokémon details view.
- `mobile.html` — separate mobile viewer entry point, using the responsive team display.

Twitch treats Panel and Video Fullscreen as separate extension types. To offer both, create a Panel extension and a Video Overlay extension, then activate both for your channel. Upload `extension/ExtensionHLPanel.zip` to the Panel extension and set `panel.html` and, if enabled, `mobile.html` as its viewer paths. Upload `extension/ExtensionHLVideoOverlay.zip` to the Video Overlay extension and set `video_overlay.html` as its viewer path. In either extension, `config.html` can be used for both the standard Config View Path and Live Config View Path. Video Component is not part of the supported views. The mobile page reuses the responsive panel styling and viewer logic while keeping its own entry-point file.

For convenience, `extension/ExtensionHLAllViews.zip` contains the Config, Video Overlay, Panel, and Mobile files together. The archive includes every view's assets, but Twitch's extension-type settings still determine which views can be configured for each extension.

The pages use Twitch's Extension Helper for broadcaster configuration and viewer updates. When opened outside Twitch, the configuration page stores its team library in browser local storage instead.

## Team data and migration

Teams can be pasted as Pokémon Showdown text, with blank lines between Pokémon. Teams are limited to six Pokémon; oversized teams are warned about and rejected on save/import. Local drafts survive a page reload, and each saved team can include a short strategy note. Choose between Violet Night, Ocean, Ember, and Forest color themes. The **Open teamsheet** option opens Pokémon details and controls whether EVs are shown in both the Panel and Video Fullscreen hover bubble. The compact video overlay shows Pokémon sprites with held-item icons in the lower-right corner. Normal sprites are loaded from `resources/normal/<Showdown-name>.png`; a `Shiny: Yes` entry loads `resources/shiny/<Showdown-name>-Shiny.png` (for example, `Raichu-Mega-Y-Shiny.png`) and falls back to the normal sprite if needed. Gender and Shiny fields are retained when copying Showdown pastes. The configuration preview mirrors this compact Video Fullscreen layout, including the **Export team** button below the sprites. The overlay and Panel/Mobile copy buttons export the active team in Showdown paste format. The team library stays in the broadcaster's browser; the selected team and display settings are shared with viewers. Use JSON export/import to move the full library to another device. Older saved configurations that contain a single team array are loaded as a `Main Team`.

Normal and shiny sprites are 128×128 PNGs in `extension/resources/normal/` and `extension/resources/shiny/`. Copies of the originals are preserved in `extension/resources/old_icons/`; the 64×64 lossless WebP versions are backed up in `extension/resources/old_icons/webp-64/`. Item icons are PNGs in `extension/resources/items/`. Tera type icons remain in `extension/resources/Tera/` because the team details display them.

The extension also loads image assets from `https://hughlance.github.io/resources/` before trying the matching local file under `extension/resources/`. Local copies act as fallbacks and only need to remain in packages when offline or release fallback support is required. Add `hughlance.github.io` to Twitch's Allowlist for Image Domains before submitting the extension for review.

Use **Export JSON** and **Import JSON** to back up or move a team library. The exported data includes the active team and overlay preferences.

## Local checks

From the repository root, check JavaScript syntax with:

```powershell
node --check extension\team-core.js
node --check extension\config.js
node --check extension\video_overlay.js
node --check extension\panel.js
```
