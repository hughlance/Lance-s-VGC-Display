document.addEventListener('DOMContentLoaded', () => {
  const teamInput = document.getElementById('teamInput');
  const teamNotes = document.getElementById('team-notes');
  const status = document.getElementById('status-message');
  const preview = document.getElementById('team-preview');
  const presetSelect = document.getElementById('preset-select');
  const presetName = document.getElementById('preset-name');
  const layoutSelect = document.getElementById('team-layout');
  const labelsToggle = document.getElementById('show-labels');
  const teamsheetToggle = document.getElementById('open-teamsheet');
  const themeSelect = document.getElementById('theme-select');
  const previewExportButton = document.getElementById('preview-export-button');
  const previewExportStatus = document.getElementById('preview-export-status');
  let previewTeam = [];
  let state = TeamCore.createDefaultState();

  function showStatus(message, kind) {
    status.textContent = message;
    status.className = `status-message${kind ? ` ${kind}` : ''}`;
  }

  function getSavedState() {
    const extension = window.Twitch && window.Twitch.ext;
    const broadcaster = extension && extension.configuration && extension.configuration.broadcaster;
    const sharedContent = broadcaster && broadcaster.content;
    let localState = null;
    try {
      const localContent = localStorage.getItem('teamDisplayConfig');
      if (localContent) localState = TeamCore.normalizeState(JSON.parse(localContent));
    } catch (error) {
      console.warn('Ignoring an unreadable local team library:', error);
    }

    if (sharedContent) {
      const sharedState = TeamCore.normalizeState(JSON.parse(sharedContent));
      const sharedPreset = TeamCore.getActivePreset(sharedState);
      if (!sharedPreset || !localState) return sharedState;

      const localPresetIndex = localState.presets.findIndex(preset => preset.id === sharedPreset.id);
      if (localPresetIndex === -1) localState.presets.push(sharedPreset);
      else localState.presets[localPresetIndex] = sharedPreset;
      localState.activePresetId = sharedPreset.id;
      localState.preferences = sharedState.preferences;
      return localState;
    }

    if (localState) return localState;
    const legacyContent = localStorage.getItem('pokemonTeam') || localStorage.getItem('lastTeam');
    return legacyContent ? TeamCore.normalizeState(JSON.parse(legacyContent)) : TeamCore.createDefaultState();
  }

  function currentPreset() {
    return TeamCore.getActivePreset(state);
  }

  function syncPresetList() {
    presetSelect.replaceChildren();
    state.presets.forEach(preset => {
      const option = document.createElement('option');
      option.value = preset.id;
      option.textContent = preset.name;
      presetSelect.appendChild(option);
    });
    presetSelect.disabled = state.presets.length === 0;
    if (state.presets.length) presetSelect.value = state.activePresetId;
  }

  function renderPreview(team) {
    const visibleTeam = team.slice(0, 6);
    previewTeam = visibleTeam;
    previewExportButton.disabled = visibleTeam.length === 0;
    previewExportStatus.textContent = '';
    const horizontal = state.preferences.layout === 'horizontal';
    const previewStage = preview.closest('.preview-stage');
    previewStage.classList.toggle('preview-horizontal', horizontal);
    previewStage.style.minHeight = horizontal
      ? '190px'
      : `${Math.max(170, visibleTeam.length * 76 + 48)}px`;
    TeamCore.renderTeam(
      preview,
      visibleTeam,
      state.preferences,
      teamNotes.value,
      visibleTeam.length ? 'overlay' : undefined
    );
  }

  function restoreDraft() {
    try {
      const draft = JSON.parse(localStorage.getItem('teamDisplayDraft') || 'null');
      if (draft && draft.presetId === state.activePresetId) {
        teamInput.value = typeof draft.teamText === 'string' ? draft.teamText : '';
        teamNotes.value = typeof draft.notes === 'string' ? draft.notes : '';
        if (typeof draft.name === 'string') presetName.value = draft.name;
      }
    } catch (error) {
      console.warn('Ignoring an unreadable local team draft:', error);
    }
  }

  function saveDraft() {
    try {
      localStorage.setItem('teamDisplayDraft', JSON.stringify({
        presetId: state.activePresetId,
        name: presetName.value,
        teamText: teamInput.value,
        notes: teamNotes.value
      }));
    } catch (error) {
      console.warn('Unable to save the local team draft:', error);
    }
  }

  function loadPresetIntoEditor() {
    const preset = currentPreset();
    if (!preset) {
      teamInput.value = '';
      teamNotes.value = '';
      presetName.value = '';
      restoreDraft();
      renderPreview(TeamCore.parseShowdownTeam(teamInput.value).team);
      return;
    }

    presetName.value = preset.name;
    teamInput.value = preset.team.map(pokemon => {
      let entry = pokemon.nickname
        ? `${pokemon.nickname} (${pokemon.species})${pokemon.gender ? ` (${pokemon.gender})` : ''}`
        : `${pokemon.species}${pokemon.gender ? ` (${pokemon.gender})` : ''}`;
      if (pokemon.item) entry += ` @ ${pokemon.item}`;
      const lines = [entry];
      if (pokemon.ability) lines.push(`Ability: ${pokemon.ability}`);
      if (pokemon.level) lines.push(`Level: ${pokemon.level}`);
      if (pokemon.teraType) lines.push(`Tera Type: ${pokemon.teraType}`);
      if (pokemon.shiny) lines.push(`Shiny: ${pokemon.shiny}`);
      if (pokemon.evs) lines.push(`EVs: ${pokemon.evs}`);
      if (pokemon.ivs) lines.push(`IVs: ${pokemon.ivs}`);
      if (pokemon.nature) lines.push(`${pokemon.nature} Nature`);
      if (pokemon.moves) pokemon.moves.forEach(move => lines.push(`- ${move}`));
      return lines.join('\n');
    }).join('\n\n');
    teamNotes.value = preset.notes || '';
    restoreDraft();
    renderPreview(TeamCore.parseShowdownTeam(teamInput.value).team);
  }

  function applyPreferences() {
    state.preferences.layout = layoutSelect.value;
    state.preferences.showLabels = labelsToggle.checked;
    state.preferences.openTeamsheet = teamsheetToggle.checked;
    state.preferences.theme = TeamCore.applyTheme(themeSelect.value);
    const parsed = TeamCore.parseShowdownTeam(teamInput.value);
    renderPreview(parsed.team);
  }

  function saveState() {
    const serialized = JSON.stringify(state);
    let localSaveError = null;
    try {
      localStorage.setItem('teamDisplayConfig', serialized);
    } catch (error) {
      localSaveError = error;
      console.warn('Unable to update the local team cache:', error);
    }

    const extension = window.Twitch && window.Twitch.ext;
    if (extension && extension.configuration && typeof extension.configuration.set === 'function') {
      try {
        const active = TeamCore.getActivePreset(state);
        const sharedState = {
          version: 2,
          activePresetId: active ? active.id : '',
          presets: active ? [active] : [],
          preferences: state.preferences
        };
        const sharedSerialized = JSON.stringify(sharedState);
        extension.configuration.set('broadcaster', '1.0', sharedSerialized);
        if (typeof extension.send === 'function') extension.send('broadcast', 'text', sharedSerialized);
        showStatus('Selected team and display settings are shared with viewers; your full library stays on this device.', 'success');
      } catch (error) {
        console.error('Unable to save Twitch extension configuration:', error);
        showStatus(`Could not save your channel configuration: ${error.message}`, 'error');
      }
    } else if (localSaveError) {
      showStatus(`Could not save locally: ${localSaveError.message}`, 'error');
    } else {
      showStatus('Saved on this device. Open this page in Twitch to sync it with your channel.', 'success');
    }
  }

  function loadSavedConfiguration() {
    try {
      state = getSavedState();
      layoutSelect.value = state.preferences.layout;
      labelsToggle.checked = state.preferences.showLabels;
      teamsheetToggle.checked = state.preferences.openTeamsheet;
      themeSelect.value = TeamCore.applyTheme(state.preferences.theme);
      syncPresetList();
      loadPresetIntoEditor();
      if (state.presets.length) showStatus('Your saved team library is ready.', 'success');
    } catch (error) {
      console.error('Unable to load extension configuration:', error);
      showStatus(`Could not read the saved configuration: ${error.message}`, 'error');
    }
  }

  function makeId() {
    return `team-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function parseEditorTeam() {
    const parsed = TeamCore.parseShowdownTeam(teamInput.value);
    if (parsed.team.length > 6) {
      showStatus('A team can contain at most 6 Pokémon. Remove extras before saving.', 'error');
      return null;
    }
    if (!parsed.team.length) {
      showStatus('Paste a Pokémon Showdown team before saving.', 'error');
      return null;
    }
    return parsed;
  }

  document.getElementById('preview-button').addEventListener('click', () => {
    const result = TeamCore.parseShowdownTeam(teamInput.value);
    renderPreview(result.team.slice(0, 6));
    if (result.errors.length) {
      showStatus(result.errors.join(' '), 'warning');
    } else {
      showStatus(`Previewing ${result.team.length} Pokémon.`, 'success');
    }
  });

  previewExportButton.addEventListener('click', async () => {
    previewExportButton.disabled = true;
    previewExportStatus.textContent = 'Exporting…';
    try {
      await TeamCore.copyTeamPaste(previewTeam);
      previewExportStatus.textContent = 'Team export copied to clipboard.';
    } catch (error) {
      console.error('Unable to export preview team:', error);
      previewExportStatus.textContent = error.message;
    } finally {
      previewExportButton.disabled = previewTeam.length === 0;
    }
  });

  document.getElementById('save-button').addEventListener('click', () => {
    const parsed = parseEditorTeam();
    if (!parsed) return;

    const name = presetName.value.trim();
    if (!name) {
      showStatus('Give this team a name before saving.', 'error');
      presetName.focus();
      return;
    }

    let preset = currentPreset();
    if (!preset) {
      preset = { id: makeId(), name, team: [] };
      state.presets.push(preset);
      state.activePresetId = preset.id;
    }
    preset.name = name;
    preset.team = parsed.team;
    preset.notes = teamNotes.value.trim().slice(0, 300);
    state.preferences.layout = layoutSelect.value;
    state.preferences.showLabels = labelsToggle.checked;
    state.preferences.openTeamsheet = teamsheetToggle.checked;
    state.preferences.theme = TeamCore.applyTheme(themeSelect.value);
    syncPresetList();
    renderPreview(preset.team);
    localStorage.removeItem('teamDisplayDraft');
    saveState();
    if (parsed.errors.length) showStatus(`Saved valid Pokémon. Check these entries: ${parsed.errors.join(' ')}`, 'warning');
  });

  document.getElementById('new-preset-button').addEventListener('click', () => {
    const name = presetName.value.trim() || `Team ${state.presets.length + 1}`;
    const parsed = TeamCore.parseShowdownTeam(teamInput.value);
    if (parsed.team.length > 6) {
      showStatus('A team can contain at most 6 Pokémon. Remove extras before creating a team.', 'error');
      return;
    }
    const team = parsed.team;
    const preset = { id: makeId(), name, team, notes: '' };
    state.presets.push(preset);
    state.activePresetId = preset.id;
    syncPresetList();
    loadPresetIntoEditor();
    showStatus(team.length ? `Created "${name}". Review and save your changes.` : `Created "${name}". Paste a team to get started.`, 'success');
  });

  document.getElementById('delete-preset-button').addEventListener('click', () => {
    const preset = currentPreset();
    if (!preset) return;
    if (!window.confirm(`Delete "${preset.name}"?`)) return;
    state.presets = state.presets.filter(item => item.id !== preset.id);
    state.activePresetId = state.presets[0] ? state.presets[0].id : '';
    syncPresetList();
    loadPresetIntoEditor();
    localStorage.removeItem('teamDisplayDraft');
    saveState();
  });

  presetSelect.addEventListener('change', () => {
    state.activePresetId = presetSelect.value;
    loadPresetIntoEditor();
  });

  teamInput.addEventListener('input', () => {
    saveDraft();
    const parsed = TeamCore.parseShowdownTeam(teamInput.value);
    renderPreview(parsed.team.slice(0, 6));
    if (parsed.team.length > 6) {
      showStatus('A team can contain at most 6 Pokémon. Remove extras before saving.', 'error');
    } else if (status.textContent === 'A team can contain at most 6 Pokémon. Remove extras before saving.') {
      showStatus('');
    }
  });
  teamNotes.addEventListener('input', () => {
    saveDraft();
    renderPreview(TeamCore.parseShowdownTeam(teamInput.value).team);
  });
  presetName.addEventListener('input', saveDraft);

  [layoutSelect, labelsToggle, teamsheetToggle, themeSelect].forEach(control => {
    control.addEventListener('change', () => {
      applyPreferences();
      saveState();
    });
  });

  document.getElementById('export-button').addEventListener('click', () => {
    const file = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pokemon-team-library.json';
    link.click();
    URL.revokeObjectURL(url);
    showStatus('Team library exported.', 'success');
  });

  const importInput = document.getElementById('import-file');
  document.getElementById('import-button').addEventListener('click', () => importInput.click());
  importInput.addEventListener('change', () => {
    const file = importInput.files && importInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        state = TeamCore.normalizeState(JSON.parse(String(reader.result)));
        syncPresetList();
        layoutSelect.value = state.preferences.layout;
        labelsToggle.checked = state.preferences.showLabels;
        teamsheetToggle.checked = state.preferences.openTeamsheet;
        themeSelect.value = TeamCore.applyTheme(state.preferences.theme);
        loadPresetIntoEditor();
        saveState();
        showStatus('Team library imported and saved.', 'success');
      } catch (error) {
        console.error('Unable to import team library:', error);
        showStatus(`Import failed: ${error.message}`, 'error');
      } finally {
        importInput.value = '';
      }
    };
    reader.onerror = () => showStatus('Could not read that file.', 'error');
    reader.readAsText(file);
  });

  if (window.Twitch && window.Twitch.ext && window.Twitch.ext.configuration &&
      typeof window.Twitch.ext.configuration.onChanged === 'function') {
    window.Twitch.ext.configuration.onChanged(loadSavedConfiguration);
  }
  loadSavedConfiguration();
});
