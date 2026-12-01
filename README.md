# Lance's VGC Display

A Twitch extension for sharing a Pokémon VGC team on stream. Streamers can paste a Pokémon Showdown export, save multiple named teams, and customize the layout and color theme. Viewers can inspect the team in the video overlay or open the mobile-friendly panel for full details.

## Extension views

The static extension files are in `extension/`:

- `config.html` — team editor, library, display settings, and preview.
- `video_overlay.html` — compact on-stream team display.
- `panel.html` — touch-friendly team and Pokémon details view.
- `mobile.html` — separate mobile viewer entry point, using the responsive team display.

Upload the refreshed `extension/ExtensionHLFinal.zip` (or the updated files from `extension/`) to your extension host. Set `panel.html` as the Panel viewer path, `mobile.html` as the Mobile viewer path, and `video_overlay.html` as the Video Fullscreen path in the Twitch Extension Developer Console. Video Component is not part of the supported views. The mobile page reuses the responsive panel styling and viewer logic while keeping its own entry-point file. Keep the configuration view pointed at `config.html`.

The pages use Twitch's Extension Helper for broadcaster configuration and viewer updates. When opened outside Twitch, the configuration page stores its team library in browser local storage instead.

## Team data and migration

Teams can be pasted as Pokémon Showdown text, with blank lines between Pokémon. Teams are limited to six Pokémon; oversized teams are warned about and rejected on save/import. Local drafts survive a page reload, and each saved team can include a short strategy note. Choose between Violet Night, Ocean, Ember, and Forest color themes. The **Open teamsheet** option opens Pokémon details and controls whether EVs are shown in both the Panel and Video Fullscreen hover bubble. The compact video overlay shows Pokémon sprites with held-item icons in the lower-right corner; gender and Shiny fields are retained in Showdown pastes but not displayed. The configuration preview mirrors this compact Video Fullscreen layout. Viewer pages and the overlay can copy the active team back to Showdown paste format. The team library stays in the broadcaster's browser; the selected team and display settings are shared with viewers. Use JSON export/import to move the full library to another device. Older saved configurations that contain a single team array are loaded as a `Main Team`.

Use **Export JSON** and **Import JSON** to back up or move a team library. The exported data includes the active team and overlay preferences.

## Local checks

From the repository root, check JavaScript syntax with:

```powershell
node --check extension\team-core.js
node --check extension\config.js
node --check extension\video_overlay.js
node --check extension\panel.js
```
