(function() {
	// ── Map Setup ──
	const map = L.map('map', {
		zoomControl: false,
		attributionControl: false
	}).setView([30, 10], 3);

	// ── Tile Layers ──
	const layers = {
		streets: L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
			maxZoom: 19
		}),
		satellite: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
			maxZoom: 18
		}),
		terrain: L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
			maxZoom: 17
		}),
		dark: L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png', {
			maxZoom: 19
		})
	};

	layers.streets.addTo(map);
	let activeLayer = 'streets';
	let currentMarker = null;

	// ── Layer Switching ──
	document.querySelectorAll('.map-app__layer-btn').forEach(btn => {
		btn.addEventListener('click', () => {
			const layerName = btn.dataset.layer;
			if (layerName === activeLayer) return;

			map.removeLayer(layers[activeLayer]);
			layers[layerName].addTo(map);
			activeLayer = layerName;

			document.querySelectorAll('.map-app__layer-btn').forEach(b => b.classList.remove('map-app__layer-btn--active'));
			btn.classList.add('map-app__layer-btn--active');
		});
	});

	// ── Zoom Controls ──
	document.getElementById('zoomInBtn').addEventListener('click', () => map.zoomIn());
	document.getElementById('zoomOutBtn').addEventListener('click', () => map.zoomOut());

	// ── Locate Me ──
	document.getElementById('locateBtn').addEventListener('click', () => {
		map.locate({
			setView: true,
			maxZoom: 14
		});
	});

	map.on('locationfound', (e) => {
		placeMarker(e.latlng, 'Your Location');
	});

	// ── Reset View ──
	document.getElementById('resetBtn').addEventListener('click', () => {
		map.setView([30, 10], 3);
		if (currentMarker) {
			map.removeLayer(currentMarker);
			currentMarker = null;
		}
		resetInfoPanel();
	});

	// ── Coordinates Display ──
	map.on('mousemove', (e) => {
		document.getElementById('coordText').textContent =
			`${e.latlng.lat.toFixed(4)}, ${e.latlng.lng.toFixed(4)}`;
	});

	// ── Scale Bar ──
	function updateScale() {
		const zoom = map.getZoom();
		const metersPerPixel = 40075016.686 * Math.cos(map.getCenter().lat * Math.PI / 180) / Math.pow(2, zoom + 8);
		const scaleMeters = metersPerPixel * 50;
		const scaleText = document.getElementById('scaleText');

		if (scaleMeters >= 1000) {
			scaleText.textContent = `${(scaleMeters / 1000).toFixed(0)} km`;
		} else {
			scaleText.textContent = `${scaleMeters.toFixed(0)} m`;
		}
	}
	map.on('zoomend', updateScale);
	updateScale();

	// ── Map Click ──
	map.on('click', async (e) => {
		placeMarker(e.latlng);
		reverseGeocode(e.latlng);
	});

	// ── Custom Marker ──
	const markerIcon = L.divIcon({
		className: 'custom-marker',
		html: `<div style="
      width: 24px; height: 24px;
      background: #22c55e;
      border: 3px solid #fff;
      border-radius: 50%;
      box-shadow: 0 2px 12px rgba(34,197,94,0.5);
    "></div>`,
		iconSize: [24, 24],
		iconAnchor: [12, 12]
	});

	function placeMarker(latlng, name) {
		if (currentMarker) map.removeLayer(currentMarker);
		currentMarker = L.marker(latlng, {
			icon: markerIcon
		}).addTo(map);
		if (name) {
			currentMarker.bindPopup(`<b>${name}</b>`).openPopup();
		}
	}

	// ── Reverse Geocode ──
	async function reverseGeocode(latlng) {
		try {
			const res = await fetch(
				`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latlng.lat}&lon=${latlng.lng}&zoom=14&addressdetails=1`, {
					headers: {
						'Accept-Language': 'en'
					}
				}
			);
			const data = await res.json();
			if (data && data.display_name) {
				showInfoCard(data, latlng);
			}
		} catch (err) {
			console.warn('Reverse geocode failed:', err);
		}
	}

	// ── Info Panel ──
	function showInfoCard(data, latlng) {
		const panel = document.getElementById('infoPanel');
		const addr = data.address || {};
		const name = addr.city || addr.town || addr.village || addr.county || data.display_name.split(',')[0];
		const country = addr.country || '';
		const type = data.type ? data.type.replace(/_/g, ' ') : 'Location';

		panel.innerHTML = `
      <div class="map-app__info-card">
        <h2>${name}</h2>
        <div class="info-type">${type}</div>
        <div class="map-app__info-row">
          <i data-lucide="map-pin"></i>
          <span>${data.display_name}</span>
        </div>
        ${country ? `<div class="map-app__info-row">
          <i data-lucide="flag"></i>
          <span>${country}</span>
        </div>` : ''}
        <div class="map-app__info-row">
          <i data-lucide="crosshair"></i>
          <span>${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)}</span>
        </div>
        ${addr.postcode ? `<div class="map-app__info-row">
          <i data-lucide="hash"></i>
          <span>${addr.postcode}</span>
        </div>` : ''}
        <div class="map-app__info-actions">
          <button class="map-app__info-action" onclick="navigator.clipboard.writeText('${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)}')">
            <i data-lucide="copy"></i>
            Copy
          </button>
          <button class="map-app__info-action" onclick="window.open('https://www.openstreetmap.org/?mlat=${latlng.lat}&mlon=${latlng.lng}#map=15/${latlng.lat}/${latlng.lng}')">
            <i data-lucide="external-link"></i>
            Open OSM
          </button>
        </div>
      </div>
    `;
		lucide.createIcons();
	}

	function resetInfoPanel() {
		document.getElementById('infoPanel').innerHTML = `
      <div class="map-app__info-placeholder">
        <i data-lucide="map-pin"></i>
        <p>Search for a place or click on the map to see details</p>
      </div>
    `;
		lucide.createIcons();
	}

	// ── Search ──
	const searchInput = document.getElementById('searchInput');
	const searchResults = document.getElementById('searchResults');
	let searchTimeout;

	searchInput.addEventListener('input', () => {
		clearTimeout(searchTimeout);
		const query = searchInput.value.trim();
		if (query.length < 3) {
			searchResults.classList.remove('map-app__search-results--visible');
			return;
		}
		searchTimeout = setTimeout(() => searchPlaces(query), 400);
	});

	searchInput.addEventListener('keydown', (e) => {
		if (e.key === 'Enter') {
			clearTimeout(searchTimeout);
			const query = searchInput.value.trim();
			if (query.length >= 2) searchPlaces(query);
		}
	});

	document.getElementById('searchBtn').addEventListener('click', () => {
		const query = searchInput.value.trim();
		if (query.length >= 2) searchPlaces(query);
	});

	async function searchPlaces(query) {
		try {
			const res = await fetch(
				`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5&addressdetails=1`, {
					headers: {
						'Accept-Language': 'en'
					}
				}
			);
			const results = await res.json();
			displayResults(results);
		} catch (err) {
			console.warn('Search failed:', err);
		}
	}

	function displayResults(results) {
		if (!results.length) {
			searchResults.innerHTML = '<div style="padding:12px;font-size:13px;color:var(--text-3)">No results found</div>';
			searchResults.classList.add('map-app__search-results--visible');
			return;
		}

		searchResults.innerHTML = results.map(r => `
      <div class="map-app__result-item" data-lat="${r.lat}" data-lng="${r.lon}">
        <i data-lucide="map-pin"></i>
        <div>
          <div class="map-app__result-name">${r.display_name.split(',').slice(0, 2).join(',')}</div>
          <div class="map-app__result-detail">${r.display_name.split(',').slice(2, 4).join(',')}</div>
        </div>
      </div>
    `).join('');

		searchResults.classList.add('map-app__search-results--visible');
		lucide.createIcons();

		searchResults.querySelectorAll('.map-app__result-item').forEach(item => {
			item.addEventListener('click', () => {
				const lat = parseFloat(item.dataset.lat);
				const lng = parseFloat(item.dataset.lng);
				const latlng = L.latLng(lat, lng);
				map.setView(latlng, 14);
				placeMarker(latlng);
				reverseGeocode(latlng);
				searchResults.classList.remove('map-app__search-results--visible');
			});
		});
	}

	// ── Toggle Sidebar ──
	const sidebar = document.getElementById('sidebar');
	document.getElementById('toggleSidebar').addEventListener('click', () => {
		sidebar.classList.toggle('map-app__sidebar--hidden');
	});

	// ── Init Icons ──
	lucide.createIcons();
})();