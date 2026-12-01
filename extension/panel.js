document.addEventListener('DOMContentLoaded', () => {
  const team = document.getElementById('panel-team');
  const teamName = document.getElementById('panel-team-name');
  const teamCount = document.getElementById('panel-team-count');
  const copyButton = document.getElementById('copy-team-button');
  const copyStatus = document.getElementById('copy-team-status');
  const extension = window.Twitch && window.Twitch.ext;
  let currentTeam = [];

  function renderConfiguration(content) {
    try {
      const state = TeamCore.normalizeState(JSON.parse(content));
      const preset = TeamCore.getActivePreset(state);
      TeamCore.applyTheme(state.preferences.theme);
      copyStatus.textContent = '';
      currentTeam = preset ? preset.team : [];
      copyButton.disabled = currentTeam.length === 0;
      teamName.textContent = preset ? preset.name : 'No team selected';
      teamCount.textContent = preset ? `${preset.team.length} Pokémon` : 'The broadcaster has not shared a team yet.';
      TeamCore.renderTeam(team, currentTeam, state.preferences, preset ? preset.notes : '');
    } catch (error) {
      console.error('Unable to render mobile team panel:', error);
      currentTeam = [];
      copyButton.disabled = true;
      teamName.textContent = 'Team unavailable';
      teamCount.textContent = 'The saved team data could not be read.';
      TeamCore.renderTeam(team, [], {});
    }
  }

  function loadConfiguration() {
    const configuration = extension && extension.configuration;
    const broadcaster = configuration && configuration.broadcaster;
    if (broadcaster && broadcaster.content) renderConfiguration(broadcaster.content);
    else {
      currentTeam = [];
      copyStatus.textContent = '';
      copyButton.disabled = true;
      teamName.textContent = 'No team shared';
      teamCount.textContent = 'The broadcaster has not shared a team yet.';
      TeamCore.renderTeam(team, [], {});
    }
  }

  copyButton.addEventListener('click', async () => {
    copyButton.disabled = true;
    copyStatus.textContent = 'Copying…';
    try {
      await TeamCore.copyTeamPaste(currentTeam);
      copyStatus.textContent = 'Team paste copied.';
    } catch (error) {
      console.error('Unable to copy team paste:', error);
      copyStatus.textContent = error.message;
    } finally {
      copyButton.disabled = currentTeam.length === 0;
    }
  });

  if (extension && extension.configuration && typeof extension.configuration.onChanged === 'function') {
    extension.configuration.onChanged(loadConfiguration);
  }
  if (extension && typeof extension.listen === 'function') {
    extension.listen('broadcast', (_target, _contentType, message) => renderConfiguration(message));
  }
  loadConfiguration();
});
