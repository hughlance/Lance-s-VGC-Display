(function (root) {
  'use strict';

  const DEFAULT_PREFERENCES = {
    layout: 'vertical',
    showLabels: true,
    openTeamsheet: false,
    theme: 'violet'
  };
  const ASSET_BASE = 'https://hughlance.github.io/resources';
  const THEMES = ['violet', 'ocean', 'ember', 'forest'];
  const SPRITE_NAME_ALIASES = {
    Farfetchd: ['Farfetch’d'],
    'Kommo-O': ['Kommo-o'],
    'Mr-Mime': ['Mr. Mime'],
    'Mr-Rime': ['Mr. Rime'],
    Sirfetchd: ['Sirfetch’d']
  };

  function parseShowdownTeam(teamText) {
    const team = [];
    const errors = [];
    const entries = String(teamText || '')
      .replace(/\r\n?/g, '\n')
      .split(/\n\s*\n+/)
      .map(entry => entry.trim())
      .filter(Boolean);

    entries.forEach((entry, entryIndex) => {
      const lines = entry.split('\n').map(line => line.trim()).filter(Boolean);
      const firstLine = lines[0] || '';
      const itemMatch = firstLine.match(/^(.*?)\s*@\s*(.+)$/);
      const namePart = (itemMatch ? itemMatch[1] : firstLine).trim();
      const pokemon = { species: '', item: itemMatch ? itemMatch[2].trim() : '', moves: [] };
      let match = namePart.match(/^(.+?)\s+\(([^()]+)\)\s+\(([MF])\)$/i);

      if (match) {
        pokemon.nickname = match[1].trim();
        pokemon.species = match[2].trim();
        pokemon.gender = match[3].toUpperCase();
      } else {
        match = namePart.match(/^(.+?)\s+\(([MF])\)$/i);
        if (match) {
          pokemon.species = match[1].trim();
          pokemon.gender = match[2].toUpperCase();
        } else {
          match = namePart.match(/^(.+?)\s+\(([^()]+)\)$/);
          if (match) {
            pokemon.nickname = match[1].trim();
            pokemon.species = match[2].trim();
          } else {
            pokemon.species = namePart;
          }
        }
      }

      if (!pokemon.species) {
        errors.push(`Entry ${entryIndex + 1}: Pokémon species is missing.`);
        return;
      }

      lines.slice(1).forEach(line => {
        let fieldMatch;
        if ((fieldMatch = line.match(/^Ability:\s*(.*)$/i))) {
          pokemon.ability = fieldMatch[1].trim();
        } else if ((fieldMatch = line.match(/^EVs:\s*(.*)$/i))) {
          pokemon.evs = fieldMatch[1].trim();
        } else if ((fieldMatch = line.match(/^IVs:\s*(.*)$/i))) {
          pokemon.ivs = fieldMatch[1].trim();
        } else if ((fieldMatch = line.match(/^Level:\s*(.*)$/i))) {
          pokemon.level = fieldMatch[1].trim();
        } else if ((fieldMatch = line.match(/^Tera Type:\s*(.*)$/i))) {
          pokemon.teraType = fieldMatch[1].trim();
        } else if ((fieldMatch = line.match(/^Shiny:\s*(.*)$/i))) {
          pokemon.shiny = fieldMatch[1].trim();
        } else if ((fieldMatch = line.match(/^(.+?)\s+Nature$/i))) {
          pokemon.nature = fieldMatch[1].trim();
        } else if (line.startsWith('- ')) {
          pokemon.moves.push(line.slice(2).trim());
        } else {
          errors.push(`Entry ${entryIndex + 1}: Unrecognized line "${line}".`);
        }
      });

      if (!pokemon.moves.length) delete pokemon.moves;
      team.push(pokemon);
    });

    if (team.length > 6) {
      errors.push(`A team can contain at most 6 Pokémon (found ${team.length}).`);
    }

    return { team, errors };
  }

  function normalizeTeam(team) {
    if (!Array.isArray(team)) {
      throw new Error('Team data must be an array.');
    }

    if (team.length > 6) {
      throw new Error(`A team can contain at most 6 Pokémon (found ${team.length}).`);
    }

    return team.map((pokemon, index) => {
      if (!pokemon || typeof pokemon !== 'object' || typeof pokemon.species !== 'string' || !pokemon.species.trim()) {
        throw new Error(`Team member ${index + 1} has no valid species.`);
      }

      const normalized = {};
      ['species', 'nickname', 'gender', 'item', 'ability', 'level', 'teraType', 'shiny', 'evs', 'ivs', 'nature']
        .forEach(key => {
          if (typeof pokemon[key] === 'string' && pokemon[key].trim()) {
            normalized[key] = pokemon[key].trim();
          }
        });
      if (Array.isArray(pokemon.moves)) {
        normalized.moves = pokemon.moves.filter(move => typeof move === 'string' && move.trim()).map(move => move.trim());
      }
      return normalized;
    });
  }

  function createDefaultState() {
    return {
      version: 2,
      activePresetId: '',
      presets: [],
      preferences: Object.assign({}, DEFAULT_PREFERENCES)
    };
  }

  function normalizeState(value) {
    if (Array.isArray(value)) {
      const team = normalizeTeam(value);
      return {
        version: 2,
        activePresetId: 'main-team',
        presets: [{ id: 'main-team', name: 'Main Team', team }],
        preferences: Object.assign({}, DEFAULT_PREFERENCES)
      };
    }

    if (!value || typeof value !== 'object' || !Array.isArray(value.presets)) {
      throw new Error('Saved configuration is not a valid team or team library.');
    }

    const presets = value.presets.map((preset, index) => {
      if (!preset || typeof preset !== 'object') {
        throw new Error(`Saved team ${index + 1} is invalid.`);
      }
      const id = typeof preset.id === 'string' && preset.id ? preset.id : `team-${index + 1}`;
      const name = typeof preset.name === 'string' && preset.name.trim() ? preset.name.trim() : `Team ${index + 1}`;
      const team = normalizeTeam(preset.team);
      return {
        id,
        name,
        team,
        notes: typeof preset.notes === 'string' ? preset.notes.slice(0, 300) : ''
      };
    });
    const preferences = Object.assign({}, DEFAULT_PREFERENCES, value.preferences || {});
    preferences.layout = preferences.layout === 'horizontal' ? 'horizontal' : 'vertical';
    preferences.showLabels = preferences.showLabels !== false;
    preferences.openTeamsheet = preferences.openTeamsheet === true;
    preferences.theme = THEMES.includes(preferences.theme) ? preferences.theme : DEFAULT_PREFERENCES.theme;
    delete preferences.scale;
    const activePresetId = presets.some(preset => preset.id === value.activePresetId)
      ? value.activePresetId
      : (presets[0] ? presets[0].id : '');

    return { version: 2, activePresetId, presets, preferences };
  }

  function applyTheme(theme) {
    const selectedTheme = THEMES.includes(theme) ? theme : DEFAULT_PREFERENCES.theme;
    if (root.document && root.document.documentElement) {
      root.document.documentElement.dataset.theme = selectedTheme;
    }
    return selectedTheme;
  }

  function getActivePreset(state) {
    return state.presets.find(preset => preset.id === state.activePresetId) || state.presets[0] || null;
  }

  function formatShowdownTeam(team) {
    return normalizeTeam(team).map(pokemon => {
      let firstLine = pokemon.nickname
        ? `${pokemon.nickname} (${pokemon.species})`
        : pokemon.species;
      if (pokemon.gender) firstLine += ` (${pokemon.gender})`;
      if (pokemon.item) firstLine += ` @ ${pokemon.item}`;

      const lines = [firstLine];
      if (pokemon.ability) lines.push(`Ability: ${pokemon.ability}`);
      if (pokemon.level) lines.push(`Level: ${pokemon.level}`);
      if (pokemon.teraType) lines.push(`Tera Type: ${pokemon.teraType}`);
      if (pokemon.shiny && pokemon.shiny.toLowerCase() !== 'no') lines.push(`Shiny: ${pokemon.shiny}`);
      if (pokemon.evs) lines.push(`EVs: ${pokemon.evs}`);
      if (pokemon.ivs) lines.push(`IVs: ${pokemon.ivs}`);
      if (pokemon.nature) lines.push(`${pokemon.nature} Nature`);
      if (pokemon.moves) pokemon.moves.forEach(move => lines.push(`- ${move}`));
      return lines.join('\n');
    }).join('\n\n');
  }

  async function copyTeamPaste(team) {
    const paste = formatShowdownTeam(team);
    if (!paste) throw new Error('There is no team to copy.');

    let clipboardError = null;
    if (root.navigator && root.navigator.clipboard && typeof root.navigator.clipboard.writeText === 'function') {
      try {
        await root.navigator.clipboard.writeText(paste);
        return;
      } catch (error) {
        clipboardError = error;
      }
    }

    const textarea = document.createElement('textarea');
    textarea.value = paste;
    textarea.setAttribute('readonly', '');
    textarea.setAttribute('aria-hidden', 'true');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';

    try {
      document.body.appendChild(textarea);
      textarea.select();
      if (typeof document.execCommand !== 'function' || !document.execCommand('copy')) {
        throw new Error('The browser denied clipboard access.');
      }
    } catch (error) {
      const detail = clipboardError ? ` Clipboard API error: ${clipboardError.message}` : '';
      throw new Error(`Could not copy the team. Check browser clipboard permissions.${detail}`);
    } finally {
      if (textarea.parentNode) textarea.parentNode.removeChild(textarea);
    }
  }

  function isMegaStone(item) {
    const key = String(item || '').trim().toLowerCase().replace(/[\s_]+/g, '-');
    return key !== 'eviolite' && /ite(?:-[xyz])?$/.test(key);
  }

  function assetUrls(folder, name, extensions) {
    const original = String(name || '').trim();
    if (!original) return [];
    const originalDashed = original.replace(/[.'’']/g, '').replace(/\s+/g, '-');
    const dashed = originalDashed.toLowerCase();
    const compact = dashed.replace(/-/g, '');
    const titleCase = dashed.split('-')
      .map(part => `${part[0].toUpperCase()}${part.slice(1)}`)
      .join('-');
    const keys = folder === 'items'
      ? [originalDashed, dashed, compact, titleCase, titleCase.replace(/-/g, '')]
      : [dashed, compact];
    const candidates = Array.from(new Set(keys))
      .flatMap(key => extensions.flatMap(extension => [
        `${ASSET_BASE}/${folder}/${encodeURIComponent(key)}.${extension}`,
        `resources/${folder}/${encodeURIComponent(key)}.${extension}`
      ]));
    return Array.from(new Set(candidates));
  }

  function showdownSpeciesFileName(name) {
    return String(name || '')
      .trim()
      .replace(/[.'’']/g, '')
      .replace(/[\s_]+/g, '-')
      .split('-')
      .filter(Boolean)
      .map(part => `${part[0].toUpperCase()}${part.slice(1).toLowerCase()}`)
      .join('-');
  }

  function pokemonSpriteUrls(pokemon) {
    const speciesName = showdownSpeciesFileName(pokemon.species);
    const speciesNames = [speciesName, ...(SPRITE_NAME_ALIASES[speciesName] || [])];
    const normalSprites = speciesNames.flatMap(name => [
      `${ASSET_BASE}/normal/${encodeURIComponent(name)}.png`,
      `resources/normal/${encodeURIComponent(name)}.png`
    ]);
    const shiny = String(pokemon.shiny || '').trim().toLowerCase();
    if (!shiny || ['no', 'false', '0'].includes(shiny)) return normalSprites;
    return [
      ...speciesNames.flatMap(name => [
        `${ASSET_BASE}/shiny/${encodeURIComponent(`${name}-Shiny`)}.png`,
        `resources/shiny/${encodeURIComponent(`${name}-Shiny`)}.png`
      ]),
      ...normalSprites
    ];
  }

  function addTextLine(parent, label, value) {
    if (value === undefined || value === null || value === '') return;
    const line = document.createElement('p');
    line.className = 'detail-line';
    const labelNode = document.createElement('strong');
    labelNode.textContent = `${label}: `;
    line.append(labelNode, document.createTextNode(String(value)));
    parent.appendChild(line);
  }

  function addImage(parent, sources, alt, className, fallback) {
    const image = document.createElement('img');
    const candidates = Array.isArray(sources) ? sources.slice() : (sources ? [sources] : []);
    image.src = candidates.shift() || fallback;
    image.alt = alt;
    image.className = className || '';
    image.loading = 'lazy';
    image.addEventListener('error', () => {
      if (candidates.length) {
        image.src = candidates.shift();
      } else if (fallback && image.src !== new URL(fallback, document.baseURI).href) {
        image.src = fallback;
      } else {
        image.hidden = true;
      }
    });
    parent.appendChild(image);
    return image;
  }

  function initializeImageFallbacks() {
    document.querySelectorAll('img[data-fallback-src]').forEach(image => {
      image.addEventListener('error', () => {
        const fallback = image.dataset.fallbackSrc;
        if (fallback && image.getAttribute('src') !== fallback) {
          image.setAttribute('src', fallback);
        }
      }, { once: true });
    });
  }

  function renderTeam(container, team, preferences, notes, viewMode) {
    if (!container) return;
    container.replaceChildren();
    const prefs = Object.assign({}, DEFAULT_PREFERENCES, preferences || {});
    const entries = Array.isArray(team) ? team : [];
    const isOverlay = viewMode === 'overlay';
    container.classList.toggle('layout-horizontal', prefs.layout === 'horizontal');
    container.classList.toggle('labels-hidden', !prefs.showLabels);
    container.classList.toggle('overlay-view', isOverlay);

    if (!entries.length) {
      const empty = document.createElement('p');
      empty.className = 'empty-team';
      empty.textContent = 'No team has been added yet.';
      container.appendChild(empty);
      return;
    }

    entries.forEach(pokemon => {
      const card = document.createElement('details');
      card.className = 'pokemon-card';
      card.open = !isOverlay && prefs.openTeamsheet === true;
      if (isOverlay) {
        card.addEventListener('mouseenter', () => {
          card.open = true;
        });
        card.addEventListener('mouseleave', () => {
          if (!card.contains(document.activeElement)) card.open = false;
        });
        card.addEventListener('focusin', () => {
          card.open = true;
        });
        card.addEventListener('focusout', event => {
          if (!card.contains(event.relatedTarget)) card.open = false;
        });
      }
      if (isMegaStone(pokemon.item)) card.classList.add('mega-stone-holder');

      const summary = document.createElement('summary');
      if (isOverlay) {
        summary.addEventListener('click', event => {
          event.preventDefault();
          card.open = true;
        });
      }
      const sprite = pokemonSpriteUrls(pokemon);
      addImage(summary, sprite, pokemon.species, 'pokemon-sprite', 'resources/placeholder.svg');

      const identity = document.createElement('span');
      identity.className = 'pokemon-identity';
      const name = document.createElement('span');
      name.className = 'pokemon-name';
      name.textContent = pokemon.nickname || pokemon.species;
      identity.appendChild(name);
      if (pokemon.nickname) {
        const species = document.createElement('span');
        species.className = 'pokemon-species';
        species.textContent = pokemon.species;
        identity.appendChild(species);
      }
      if (pokemon.item) {
        const itemName = document.createElement('span');
        itemName.className = 'pokemon-item-name';
        itemName.textContent = pokemon.item;
        identity.appendChild(itemName);
      }
      summary.appendChild(identity);

      if (pokemon.item) {
        const itemImage = addImage(
          summary,
          assetUrls('items', pokemon.item, ['png', 'webp']),
          pokemon.item,
          'held-item',
          'resources/placeholder.svg'
        );
        itemImage.title = pokemon.item;
      }
      card.appendChild(summary);

      const details = document.createElement('div');
      details.className = 'pokemon-details';
      if (isOverlay) {
        const detailName = document.createElement('strong');
        detailName.className = 'pokemon-detail-name';
        detailName.textContent = pokemon.nickname || pokemon.species;
        details.appendChild(detailName);
      }
      if (pokemon.item) {
        const itemLine = document.createElement('p');
        itemLine.className = 'detail-line item-line';
        const itemLabel = document.createElement('strong');
        itemLabel.textContent = 'Item: ';
        itemLine.appendChild(itemLabel);
        addImage(itemLine, assetUrls('items', pokemon.item, ['png', 'webp']), pokemon.item, 'detail-item-icon', 'resources/placeholder.svg');
        itemLine.appendChild(document.createTextNode(pokemon.item));
        details.appendChild(itemLine);
      }
      if (pokemon.ability) addTextLine(details, 'Ability', pokemon.ability);
      if (pokemon.level) addTextLine(details, 'Level', pokemon.level);
      if (pokemon.teraType) {
        const teraLine = document.createElement('p');
        teraLine.className = 'detail-line tera-line';
        const label = document.createElement('strong');
        label.textContent = 'Tera Type: ';
        teraLine.appendChild(label);
        addImage(teraLine, assetUrls('Tera', pokemon.teraType, ['webp']), `${pokemon.teraType} Tera type`, 'tera-icon', 'resources/Tera/normal.webp');
        const teraName = document.createElement('span');
        teraName.textContent = pokemon.teraType;
        teraLine.appendChild(teraName);
        details.appendChild(teraLine);
      }
      if (pokemon.nature) addTextLine(details, 'Nature', pokemon.nature);
      if (pokemon.evs && prefs.openTeamsheet) addTextLine(details, 'EVs', pokemon.evs);
      if (pokemon.ivs) addTextLine(details, 'IVs', pokemon.ivs);
      if (Array.isArray(pokemon.moves) && pokemon.moves.length) {
        const moves = document.createElement('div');
        moves.className = 'moves-list';
        const heading = document.createElement('strong');
        heading.textContent = 'Moves';
        const list = document.createElement('ul');
        pokemon.moves.forEach(move => {
          const item = document.createElement('li');
          item.textContent = move;
          list.appendChild(item);
        });
        moves.append(heading, list);
        details.appendChild(moves);
      }
      card.appendChild(details);
      container.appendChild(card);
    });

    if (!isOverlay && typeof notes === 'string' && notes.trim()) {
      const note = document.createElement('aside');
      note.className = 'team-note';
      const heading = document.createElement('strong');
      heading.textContent = 'Team notes';
      const text = document.createElement('p');
      text.textContent = notes.trim();
      note.append(heading, text);
      container.appendChild(note);
    }
  }

  const api = {
    applyTheme,
    createDefaultState,
    copyTeamPaste,
    formatShowdownTeam,
    getActivePreset,
    isMegaStone,
    normalizeState,
    normalizeTeam,
    parseShowdownTeam,
    pokemonSpriteUrls,
    renderTeam
  };
  root.TeamCore = api;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initializeImageFallbacks);
    } else {
      initializeImageFallbacks();
    }
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
