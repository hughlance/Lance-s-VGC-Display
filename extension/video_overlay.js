document.addEventListener('DOMContentLoaded', () => {
  const overlayLayout = document.getElementById('overlay-layout');
  const display = document.getElementById('team-display');
  const copyButton = document.getElementById('copy-team-button');
  const copyStatus = document.getElementById('copy-team-status');
  const extension = window.Twitch && window.Twitch.ext;
  let currentTeam = [];
  if (!display) return;

  function renderSavedTeam(content) {
    try {
      const state = TeamCore.normalizeState(JSON.parse(content));
      const preset = TeamCore.getActivePreset(state);
      TeamCore.applyTheme(state.preferences.theme);
      currentTeam = preset ? preset.team : [];
      overlayLayout.hidden = currentTeam.length === 0;
      overlayLayout.classList.toggle('layout-horizontal', state.preferences.layout === 'horizontal');
      copyStatus.textContent = '';
      copyButton.disabled = currentTeam.length === 0;
      display.setAttribute('aria-label', preset ? `${preset.name} Pokémon team` : 'Pokémon team');
      TeamCore.renderTeam(display, currentTeam, state.preferences, preset ? preset.notes : '', 'overlay');
    } catch (error) {
      console.error('Unable to render saved team:', error);
      currentTeam = [];
      overlayLayout.hidden = true;
      copyButton.disabled = true;
    }
  }

  function loadConfiguration() {
    const configuration = extension && extension.configuration;
    const broadcaster = configuration && configuration.broadcaster;
    if (broadcaster && broadcaster.content) {
      renderSavedTeam(broadcaster.content);
    } else {
      currentTeam = [];
      overlayLayout.hidden = true;
      copyStatus.textContent = '';
      copyButton.disabled = true;
      display.replaceChildren();
    }
  }

  copyButton.addEventListener('click', async () => {
    copyButton.disabled = true;
    copyStatus.textContent = 'Exporting…';
    try {
      await TeamCore.copyTeamPaste(currentTeam);
      copyStatus.textContent = 'Team export copied to clipboard.';
    } catch (error) {
      console.error('Unable to export team:', error);
      copyStatus.textContent = error.message;
    } finally {
      copyButton.disabled = currentTeam.length === 0;
    }
  });

  if (extension && extension.configuration && typeof extension.configuration.onChanged === 'function') {
    extension.configuration.onChanged(loadConfiguration);
  }
  if (extension && typeof extension.listen === 'function') {
    extension.listen('broadcast', (_target, _contentType, message) => renderSavedTeam(message));
  }
  loadConfiguration();
});
