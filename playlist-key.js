function setupPlaylistKey(page, { layers, themeOrder, modules, artworkUrl, createSongListPreview, collator, profilePreview }) {
  const descriptions = {
    "sex": "desire, pleasure, intimacy, kink, lust, shame and sexuality, excitement derived from the forbidden",
    "life": "ambition, passion, livelihood, anger, struggles over survival, agency, dignity, or freedom",
    "healing": "recovery, community bonds,  processing harm, generational trauma, practicing care, or repairing relationships",
    "sunlight": "openness, joy, self-expression and freedom, defiant confidence, bravado, excess, or hope despite uncertainty",
    "nature": "growth and groundedness, relationships to place, time, bodies, and belonging",
    "magic": "escape, imagination, literal magic or drug metaphors, creation, losses of reality, dissolving familiar boundaries",
    "serenity": "calm, stillness, acceptance, emotional spaciousness, and complexity",
    "spirit": "diffusion and influence [of soul, of culture, of memory] through people, places, time, and emotions"
  };
  const bands = new Map();
  const strips = page.querySelector(".key-strips");
  let active;
  let hovered;
  let focused;
  let profileBand;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function renderState() {
    const highlighted = active ?? hovered ?? focused;
    for (const band of bands.values()) {
      const open = band === active;
      band.wrapper.classList.toggle("is-open", open);
      band.wrapper.classList.toggle("is-previewed", !active && band === highlighted);
      band.word.classList.toggle("is-highlighted", band === highlighted);
      band.strip.setAttribute("aria-expanded", String(open));
      band.word.setAttribute("aria-expanded", String(open));
      band.panel.hidden = !open && band !== profileBand;
    }
  }

  function closePanel({ restoreFocus = true } = {}) {
    if (!active) return;
    const { origin, preview } = active;
    active = undefined;
    preview.clear();
    renderState();
    if (restoreFocus) origin.focus({ preventScroll: true });
  }

  function populatePanel(band, layer, scoreIndex, key) {
    const { panel, wrapper } = band;
    const panelColor = getComputedStyle(wrapper).getPropertyValue("--key-color").trim();
    const header = element("header", "key-panel-header");
    const heading = element("h2", "key-theme-title", layer.theme);
    heading.id = panel.id + "-title";
    const shape = element("span", "section-subhead key-shape", layer.colorName + " " + layer.shape);
    heading.append(shape);
    const description = element("p", "key-description", descriptions[key]);
    const copy = element("div");
    copy.append(heading, description);
    const artwork = element("div", "key-layer-art");
    const tile = element("img");
    const layerSrc = artworkUrl([layer], "mono", undefined, panelColor);
    const layerAlt = "Monochrome " + layer.shape.toLowerCase() + " layer";
    tile.width = tile.height = 100;
    artwork.append(tile);

    header.append(artwork, copy);

    const groups = element("div", "key-song-groups");
    const songList = createSongListPreview(groups, {
      clearOnRowLeave: true,
      reset() {
        tile.src = layerSrc;
        tile.alt = layerAlt;
      },
      show(entry) {
        tile.src = artworkUrl(entry.selected, "mono", undefined, panelColor);
        tile.alt = "Monochrome tile for " + entry.track.title;
      }
    });
    songList.clear();

    const alphabetized = [...modules].sort((a, b) =>
      collator.compare(a.track.title, b.track.title) || collator.compare(a.track.artist, b.track.artist)
    );
    for (const score of [5, 4, 3]) {
      const group = element("section", "key-score-group");
      const label = element("h3", "section-subhead key-score-label", score + "/5");
      label.id = panel.id + "-score-" + score;
      group.setAttribute("aria-labelledby", label.id);
      const list = element("ul", "song-recommendation-list");
      list.replaceChildren(...alphabetized
        .filter(entry => entry.track.scores[scoreIndex] === score)
        .map(songList.item));
      group.append(label, list);
      groups.append(group);
    }
    const note = element("p", "section-subhead key-score-label", "Layer only shows when the song scores a 3/5 or above");
    const scroller = element("div", "key-panel-scroll");
    scroller.tabIndex = 0;
    scroller.setAttribute("role", "region");
    scroller.setAttribute("aria-label", layer.theme + " song scores");
    scroller.append(groups, note);
    panel.append(header, scroller);
    band.scroller = scroller;
    return songList;
  }

  for (const theme of themeOrder) {
    const scoreIndex = layers.findIndex(layer => layer.theme === theme);
    const layer = layers[scoreIndex];
    const key = theme.toLowerCase();
    const wrapper = element("div", "key-band");
    const color = "var(--key-color-" + key + ", var(--theme-" + key + "))";
    wrapper.style.setProperty("--key-color", color);
    const strip = element("button", "key-strip-toggle");
    strip.type = "button";
    strip.setAttribute("aria-label", layer.colorName + " · " + theme);
    const word = page.querySelector('[data-key-theme="' + key + '"]');
    word.style.setProperty("--key-color", color);
    const panel = element("section", "key-color-panel");
    panel.id = "key-color-" + key;
    panel.setAttribute("aria-labelledby", panel.id + "-title");
    panel.tabIndex = -1;
    panel.hidden = true;
    wrapper.append(strip, panel);
    strips.append(wrapper);

    const band = { wrapper, strip, word, panel, color, layer, scoreIndex, key };
    bands.set(key, band);
    for (const control of [strip, word]) {
      control.setAttribute("aria-controls", panel.id);
      control.addEventListener("pointerenter", event => {
        if (event.pointerType === "touch") return;
        hovered = band;
        renderState();
      });
      control.addEventListener("pointerleave", () => {
        if (hovered === band) hovered = undefined;
        renderState();
      });
      control.addEventListener("focus", () => {
        if (control.matches(":focus-visible")) {
          focused = band;
          renderState();
        }
      });
      control.addEventListener("blur", () => {
        if (focused === band) focused = undefined;
        renderState();
      });
      control.addEventListener("click", () => {
        if (active === band) {
          closePanel();
          return;
        }
        active?.preview.clear();
        band.preview ??= populatePanel(band, layer, scoreIndex, key);
        active = band;
        band.origin = control;
        renderState();
        band.scroller.scrollTop = 0;
        band.scroller.focus({ preventScroll: true });
      });
    }
  }

  document.addEventListener("keydown", event => {
    if (!page.hidden && active && event.key === "Escape") closePanel();
  });
  document.addEventListener("click", event => {
    if (page.hidden || !active) return;
    if (active.wrapper.contains(event.target) || active.word.contains(event.target)) return;
    closePanel({ restoreFocus: false });
  });

  function resetProfilePreview() {
    profilePreview.classList.remove("is-visible");
    if (!profileBand) return;
    const { panel, wrapper } = profileBand;
    profileBand = undefined;
    wrapper.append(panel);
    renderState();
  }

  function showProfilePreview(theme) {
    const band = bands.get(theme.toLowerCase());
    if (profileBand !== band) {
      resetProfilePreview();
      band.preview ??= populatePanel(band, band.layer, band.scoreIndex, band.key);
      profileBand = band;
      profilePreview.style.setProperty("--key-color", band.color);
      profilePreview.append(band.panel);
      band.panel.hidden = false;
    }
    profilePreview.classList.add("is-visible");
  }

  function dismissProfilePreview(theme) {
    if (profileBand?.key === theme.toLowerCase()) profilePreview.classList.remove("is-visible");
  }

  function reset() {
    active?.preview.clear();
    active = hovered = focused = undefined;
    resetProfilePreview();
    renderState();
  }

  renderState();
  return { showProfilePreview, dismissProfilePreview, resetProfilePreview, reset };
}
