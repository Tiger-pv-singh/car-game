import { loadPhotos, deletePhoto, estimatePhotoStorageKB } from '../../core/storage.js';

/**
 * Bird Gallery app: reads compressed JPEGs from localStorage,
 * supports species filtering, full-size preview lightbox, download, and delete.
 */
export function createGalleryApp() {
  return {
    id: 'gallery',
    title: 'Bird Gallery',
    icon: '📷',
    width: 620,
    height: 440,
    mount(container, api) {
      let filter = 'all';
      let selectedId = null;

      container.innerHTML = `
        <div class="gal-root">
          <div class="gal-toolbar">
            <div class="gal-filters" id="gal-filters"></div>
            <div class="gal-meta" id="gal-meta">0 photos</div>
          </div>
          <div class="gal-grid" id="gal-grid"></div>
          <div class="gal-lightbox hidden" id="gal-lightbox"></div>
        </div>
      `;

      const filtersEl = container.querySelector('#gal-filters');
      const metaEl = container.querySelector('#gal-meta');
      const gridEl = container.querySelector('#gal-grid');
      const lightboxEl = container.querySelector('#gal-lightbox');

      const render = () => {
        const photos = loadPhotos();
        const kb = estimatePhotoStorageKB();
        metaEl.textContent = `${photos.length} photo${photos.length === 1 ? '' : 's'} · ${kb} KB`;

        // Species filter chips
        const speciesMap = new Map([['all', 'All']]);
        photos.forEach((p) => speciesMap.set(p.species, p.commonName || p.species));
        filtersEl.innerHTML = '';
        speciesMap.forEach((label, key) => {
          const btn = document.createElement('button');
          btn.className = `gal-filter-btn ${filter === key ? 'active' : ''}`;
          btn.textContent = label;
          btn.addEventListener('click', () => {
            filter = key;
            render();
          });
          filtersEl.appendChild(btn);
        });

        const visible = filter === 'all' ? photos : photos.filter((p) => p.species === filter);
        gridEl.innerHTML = '';

        if (visible.length === 0) {
          gridEl.innerHTML = `
            <div class="gal-empty">
              <div class="gal-empty-icon">🐦</div>
              <div>No bird photos yet!</div>
              <div class="gal-empty-sub">Stand up, walk to the bedroom window, press <b>E</b> to open your telephoto lens, and snap a visitor.</div>
            </div>
          `;
          lightboxEl.classList.add('hidden');
          return;
        }

        visible.forEach((p) => {
          const card = document.createElement('button');
          card.className = 'gal-card';
          card.innerHTML = `
            <div class="gal-thumb-wrap">
              <img src="${p.dataUrl}" alt="${p.commonName}" loading="lazy" />
              <span class="gal-badge">${p.zoom || 1}×</span>
            </div>
            <div class="gal-card-title">${p.commonName}</div>
            <div class="gal-card-sub">${p.mood} · ${p.timestamp}</div>
          `;
          card.addEventListener('click', () => {
            selectedId = p.id;
            openLightbox(p);
          });
          gridEl.appendChild(card);
        });

        if (selectedId) {
          const match = photos.find((x) => x.id === selectedId);
          if (match) openLightbox(match);
          else lightboxEl.classList.add('hidden');
        }
      };

      const openLightbox = (p) => {
        lightboxEl.classList.remove('hidden');
        lightboxEl.innerHTML = `
          <div class="gal-lb-card">
            <img src="${p.dataUrl}" alt="${p.commonName}" />
            <div class="gal-lb-info">
              <div>
                <strong>${p.commonName}</strong>
                <div class="gal-card-sub">${p.mood} · ${p.zoom || 1}× lens · ${p.timestamp}</div>
              </div>
              <div class="gal-lb-actions">
                <a class="gal-btn" href="${p.dataUrl}" download="chill-room-${p.species}-${p.id}.jpg">⬇ Download</a>
                <button class="gal-btn gal-btn-del" id="gal-del-btn">🗑 Delete</button>
                <button class="gal-btn" id="gal-close-lb">Close</button>
              </div>
            </div>
          </div>
        `;
        lightboxEl.querySelector('#gal-close-lb').addEventListener('click', () => {
          selectedId = null;
          lightboxEl.classList.add('hidden');
        });
        lightboxEl.querySelector('#gal-del-btn').addEventListener('click', () => {
          deletePhoto(p.id);
          selectedId = null;
          lightboxEl.classList.add('hidden');
          if (api.onPhotosChanged) api.onPhotosChanged();
          render();
        });
      };

      render();
      return { refresh: render };
    }
  };
}
