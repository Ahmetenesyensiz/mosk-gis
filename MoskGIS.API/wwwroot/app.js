const API = '/api/geofeatures';

// ================================================================
// HARİTA KURULUMU
// ================================================================

const map = L.map('map').setView([40.18, 29.06], 13);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors'
}).addTo(map);

const tucbsWMS = L.tileLayer.wms('https://cbsservis.tkgm.gov.tr/mapcache/', {
    layers: 'tkgm_altyapi',
    format: 'image/png',
    transparent: true,
    version: '1.1.1',
    opacity: 0.6,
    attribution: '© TKGM TUCBS'
});

// ================================================================
// KATMAN GRUPLARI
// ================================================================

const layerGroups = {
    Point: L.layerGroup().addTo(map),
    LineString: L.layerGroup().addTo(map),
    Polygon: L.layerGroup().addTo(map)
};

const featureLayers = {}; // id → { layer, group }

// ================================================================
// LEAFLET-GEOMAN
// ================================================================

map.pm.addControls({
    position: 'topleft',
    drawMarker: true,
    drawPolyline: true,
    drawPolygon: true,
    drawCircle: false,
    drawRectangle: false,
    drawCircleMarker: false,
    drawText: false,
    editMode: true,
    dragMode: true,
    cutPolygon: false,
    removalMode: false
});

// ================================================================
// DURUM DEĞİŞKENLERİ
// ================================================================

let pendingLayer = null;
let activeEditId = null;
let editingMetaId = null;
let spatialQueryMode = false;
let spatialQueryLayer = null;
let highlightLayers = [];
let queryPolygonGeoJson = null;

// ================================================================
// MODAL
// ================================================================

function openModal(name = '', desc = '') {
    document.getElementById('input-name').value = name;
    document.getElementById('input-desc').value = desc;
    document.getElementById('modal-overlay').classList.remove('hidden');
    document.getElementById('input-name').focus();
}

function closeModal() {
    document.getElementById('modal-overlay').classList.add('hidden');
    if (pendingLayer) {
        map.removeLayer(pendingLayer);
        pendingLayer = null;
    }
    editingMetaId = null;
}

document.getElementById('btn-cancel').addEventListener('click', closeModal);

document.getElementById('btn-save').addEventListener('click', async () => {
    const name = document.getElementById('input-name').value.trim();
    if (!name) { alert('Ad alanı zorunludur.'); return; }
    const description = document.getElementById('input-desc').value.trim();

    if (pendingLayer) {
        await saveNewFeature(name, description);
        return;
    }
    if (editingMetaId !== null) {
        await saveMetaEdit(editingMetaId, name, description);
        return;
    }
});

// ================================================================
// YENİ GEOMETRİ KAYDI
// ================================================================

async function saveNewFeature(name, description) {
    const geoJson = JSON.stringify(pendingLayer.toGeoJSON().geometry);
    try {
        const res = await fetch(API, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, description, geoJson })
        });
        if (!res.ok) throw new Error(await res.text());
        const saved = await res.json();
        pendingLayer = null;
        closeModal();
        addFeatureToMap(saved);
        loadFeatures();
    } catch (err) {
        alert('Kayıt hatası: ' + err.message);
    }
}

// ================================================================
// PM:CREATE — TEK HANDLER
// ================================================================

map.on('pm:create', (e) => {
    if (spatialQueryMode) {
        spatialQueryMode = false;
        document.getElementById('map').classList.remove('drawing-mode');
        spatialQueryLayer = e.layer;
        queryPolygonGeoJson = JSON.stringify(e.layer.toGeoJSON().geometry);

        e.layer.setStyle({
            color: '#00897b',
            fillColor: '#00897b',
            fillOpacity: 0.15,
            dashArray: '6, 4'
        });

        const btn = document.getElementById('btn-spatial-query');
        btn.textContent = 'Sorguyu Çalıştır';
        btn.disabled = false;
        return;
    }

    pendingLayer = e.layer;
    map.removeLayer(pendingLayer);
    openModal();
});

// ================================================================
// HARİTAYA GEOMETRİ EKLE
// ================================================================

function addFeatureToMap(feature) {
    const geoJsonObj = JSON.parse(feature.geoJson);

    const layer = L.geoJSON(geoJsonObj, {
        pointToLayer: (_, latlng) => L.circleMarker(latlng, {
            radius: 8,
            fillColor: '#4fc3f7',
            color: '#1565c0',
            weight: 2,
            fillOpacity: 0.8
        }),
        style: {
            color: '#ff6b35',
            weight: 3,
            fillOpacity: 0.2
        }
    });

    layer.bindPopup(buildPopupHtml(feature));

    const group = layerGroups[feature.geometryType] || layerGroups['Polygon'];
    layer.addTo(group);
    featureLayers[feature.id] = { layer, group };
}

function buildPopupHtml(feature) {
    return `
        <div style="min-width:200px">
            <strong style="font-size:14px">${feature.name}</strong>
            ${feature.description
            ? `<br><span style="color:#666;font-size:12px">${feature.description}</span>`
            : ''}
            <br><small style="color:#999">${feature.geometryType}</small>
            <div style="margin-top:10px;display:flex;gap:5px">
                <button onclick="startMetaEdit(${feature.id});map.closePopup();"
                    style="flex:1;padding:6px 4px;background:#1565c0;color:white;border:none;border-radius:4px;cursor:pointer;font-size:11px">
                    ✏️ Ad/Açıklama
                </button>
                <button onclick="startGeometryEdit(${feature.id});map.closePopup();"
                    style="flex:1;padding:6px 4px;background:#6a1b9a;color:white;border:none;border-radius:4px;cursor:pointer;font-size:11px">
                    ⬡ Şekil
                </button>
                <button onclick="deleteFeature(${feature.id});map.closePopup();"
                    style="flex:1;padding:6px 4px;background:#c62828;color:white;border:none;border-radius:4px;cursor:pointer;font-size:11px">
                    🗑️ Sil
                </button>
            </div>
        </div>`;
}

// ================================================================
// TÜM GEOMETRİLERİ YÜKLE
// ================================================================

async function loadFeatures() {
    try {
        const res = await fetch(API);
        const features = await res.json();

        Object.values(layerGroups).forEach(g => g.clearLayers());
        Object.keys(featureLayers).forEach(k => delete featureLayers[k]);

        const container = document.getElementById('features-container');
        container.innerHTML = '';

        if (features.length === 0) {
            container.innerHTML = '<p class="empty-msg">Henüz çizim yapılmadı.</p>';
            return;
        }

        features.forEach(f => {
            addFeatureToMap(f);
            addFeatureToSidebar(f);
        });
    } catch (err) {
        console.error('Geometriler yüklenemedi:', err);
    }
}

// ================================================================
// SIDEBAR
// ================================================================

function addFeatureToSidebar(feature) {
    const container = document.getElementById('features-container');
    const item = document.createElement('div');
    item.className = 'feature-item';
    item.dataset.id = feature.id;

    const typeConfig = {
        Point: { icon: '📍', color: '#4fc3f7' },
        LineString: { icon: '〰️', color: '#81c784' },
        Polygon: { icon: '⬡', color: '#ffb74d' }
    };
    const cfg = typeConfig[feature.geometryType] || typeConfig.Polygon;

    item.innerHTML = `
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px">
            <span style="font-size:14px">${cfg.icon}</span>
            <div class="fname">${feature.name}</div>
        </div>
        <div class="ftype" style="color:${cfg.color}">${feature.geometryType}</div>
        ${feature.description ? `<div class="fdesc">${feature.description}</div>` : ''}
        <div class="factions">
            <button class="btn-meta-edit"
                    title="Ad ve açıklamayı düzenle"
                    onclick="startMetaEdit(${feature.id})">
                ✏️ Ad/Açıklama
            </button>
            <button class="btn-geo-edit"
                    title="Şekli harita üzerinde düzenle"
                    onclick="startGeometryEdit(${feature.id})">
                ⬡ Şekil
            </button>
            <button class="btn-delete"
                    title="Sil"
                    onclick="deleteFeature(${feature.id})">
                🗑️
            </button>
        </div>`;

    item.addEventListener('click', (e) => {
        if (e.target.tagName === 'BUTTON') return;
        const entry = featureLayers[feature.id];
        if (!entry) return;
        const inner = entry.layer.getLayers()[0];
        if (!inner) return;
        if (inner.getLatLng) {
            map.setView(inner.getLatLng(), 16);
        } else if (inner.getBounds) {
            map.fitBounds(inner.getBounds(), { padding: [40, 40] });
        }
    });

    container.appendChild(item);
}

// ================================================================
// META DÜZENLEME — Ad / Açıklama
// ================================================================

function startMetaEdit(id) {
    if (activeEditId !== null) {
        alert('Lütfen önce geometrik düzenlemeyi tamamlayın.');
        return;
    }

    const nameEl = document.querySelector(`.feature-item[data-id="${id}"] .fname`);
    const descEl = document.querySelector(`.feature-item[data-id="${id}"] .fdesc`);
    const currentName = nameEl?.textContent?.trim() || '';
    const currentDesc = descEl?.textContent?.trim() || '';

    editingMetaId = id;
    openModal(currentName, currentDesc);
}

async function saveMetaEdit(id, name, description) {
    const entry = featureLayers[id];
    if (!entry) return;

    const inner = entry.layer.getLayers()[0];
    const geoJson = JSON.stringify(inner.toGeoJSON().geometry);

    try {
        const res = await fetch(`${API}/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, description, geoJson })
        });
        if (!res.ok) throw new Error(await res.text());
        editingMetaId = null;
        closeModal();
        loadFeatures();
    } catch (err) {
        alert('Güncelleme hatası: ' + err.message);
    }
}

// ================================================================
// GEOMETRİK DÜZENLEME — Şekli harita üzerinde değiştir
// ================================================================

function startGeometryEdit(id) {
    if (activeEditId !== null) {
        alert('Lütfen önce mevcut düzenlemeyi tamamlayın.');
        return;
    }

    const entry = featureLayers[id];
    if (!entry) return;

    activeEditId = id;
    entry.layer.pm.enable({ allowSelfIntersection: false });

    const item = document.querySelector(`.feature-item[data-id="${id}"]`);
    if (item) {
        item.style.border = '2px solid #4fc3f7';
        item.style.boxShadow = '0 0 8px rgba(79,195,247,0.4)';
        item.querySelector('.factions').innerHTML = `
            <button class="btn-meta-edit" onclick="saveGeometryEdit(${id})">✓ Kaydet</button>
            <button class="btn-delete"    onclick="cancelGeometryEdit(${id})">✗ İptal</button>`;
    }
}

async function saveGeometryEdit(id) {
    const entry = featureLayers[id];
    if (!entry) return;

    entry.layer.pm.disable();

    const inner = entry.layer.getLayers()[0];
    const updatedGeoJson = JSON.stringify(inner.toGeoJSON().geometry);

    const nameEl = document.querySelector(`.feature-item[data-id="${id}"] .fname`);
    const descEl = document.querySelector(`.feature-item[data-id="${id}"] .fdesc`);
    const name = nameEl?.textContent?.trim() || '';
    const description = descEl?.textContent?.trim() || '';

    try {
        const res = await fetch(`${API}/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, description, geoJson: updatedGeoJson })
        });
        if (!res.ok) throw new Error(await res.text());
        activeEditId = null;
        loadFeatures();
    } catch (err) {
        alert('Güncelleme hatası: ' + err.message);
    }
}

function cancelGeometryEdit(id) {
    const entry = featureLayers[id];
    if (entry) entry.layer.pm.disable();
    activeEditId = null;
    loadFeatures();
}

// ================================================================
// SİL
// ================================================================

async function deleteFeature(id) {
    if (!confirm('Bu geometriyi silmek istediğinizden emin misiniz?')) return;
    try {
        const res = await fetch(`${API}/${id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('Silme başarısız');

        const entry = featureLayers[id];
        if (entry) {
            entry.group.removeLayer(entry.layer);
            delete featureLayers[id];
        }
        document.querySelector(`.feature-item[data-id="${id}"]`)?.remove();
    } catch (err) {
        alert('Silme hatası: ' + err.message);
    }
}

// ================================================================
// KATMAN TOGGLE
// ================================================================

document.getElementById('toggle-points').addEventListener('change', (e) => {
    e.target.checked ? map.addLayer(layerGroups.Point) : map.removeLayer(layerGroups.Point);
});
document.getElementById('toggle-lines').addEventListener('change', (e) => {
    e.target.checked ? map.addLayer(layerGroups.LineString) : map.removeLayer(layerGroups.LineString);
});
document.getElementById('toggle-polygons').addEventListener('change', (e) => {
    e.target.checked ? map.addLayer(layerGroups.Polygon) : map.removeLayer(layerGroups.Polygon);
});
document.getElementById('toggle-wms').addEventListener('change', (e) => {
    e.target.checked ? map.addLayer(tucbsWMS) : map.removeLayer(tucbsWMS);
});

// ================================================================
// MEKANSAL ANALİZ
// ================================================================

document.getElementById('btn-spatial-query').addEventListener('click', async () => {
    const btn = document.getElementById('btn-spatial-query');

    if (btn.dataset.mode === 'clear') {
        clearSpatialQuery();
        return;
    }

    if (queryPolygonGeoJson) {
        await runSpatialQuery();
        return;
    }

    activateSpatialQueryMode();
});

// Toolbar butonuna basılınca tetiklenir (programatik enableDraw için değil)
map.on('pm:globaldrawmodetoggled', (e) => {
    const mapEl = document.getElementById('map');
    if (e.enabled) {
        map.closePopup();
        mapEl.classList.add('drawing-mode');
    } else {
        mapEl.classList.remove('drawing-mode');
    }
});

function activateSpatialQueryMode() {
    spatialQueryMode = true;

    // programatik enableDraw, pm:globaldrawmodetoggled tetiklemez
    // bu yüzden class'ı manuel ekliyoruz
    map.closePopup();
    document.getElementById('map').classList.add('drawing-mode');

    map.pm.enableDraw('Polygon', {
        snappable: true,
        snapDistance: 20
    });

    const btn = document.getElementById('btn-spatial-query');
    btn.textContent = 'Çizim yapılıyor...';
    btn.disabled = true;

    document.getElementById('query-results').innerHTML =
        '<p class="hint" style="color:#4fc3f7">Haritaya sorgu alanı çizin, sonra "Sorguyu Çalıştır"a basın.</p>';
}

async function runSpatialQuery() {
    const btn = document.getElementById('btn-spatial-query');
    btn.disabled = true;
    btn.textContent = 'Sorgulanıyor...';

    clearHighlights();

    try {
        const res = await fetch(`${API}/spatial-query`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ polygonGeoJson: queryPolygonGeoJson })
        });
        if (!res.ok) throw new Error(await res.text());

        const results = await res.json();
        displayQueryResults(results);

    } catch (err) {
        document.getElementById('query-results').innerHTML =
            `<p style="color:#ef9a9a">Hata: ${err.message}</p>`;
    } finally {
        btn.textContent = 'Temizle';
        btn.disabled = false;
        btn.dataset.mode = 'clear';
    }
}

function displayQueryResults(features) {
    const container = document.getElementById('query-results');

    if (features.length === 0) {
        container.innerHTML = '<p class="hint">Bu alan içinde geometri bulunamadı.</p>';
        return;
    }

    container.innerHTML = `<p style="color:#a5d6a7;font-size:12px;margin-bottom:6px">
        ${features.length} geometri bulundu:</p>`;

    features.forEach(f => {
        const div = document.createElement('div');
        div.className = 'query-result-item';
        div.textContent = `${f.name} (${f.geometryType})`;
        container.appendChild(div);

        const highlight = L.geoJSON(JSON.parse(f.geoJson), {
            pointToLayer: (_, latlng) => L.circleMarker(latlng, {
                radius: 12,
                fillColor: '#ffd600',
                color: '#ff6f00',
                weight: 3,
                fillOpacity: 0.7
            }),
            style: { color: '#ffd600', weight: 4, fillOpacity: 0.3 }
        }).addTo(map);

        highlightLayers.push(highlight);
    });
}

function clearHighlights() {
    highlightLayers.forEach(l => map.removeLayer(l));
    highlightLayers = [];
}

function clearSpatialQuery() {
    if (spatialQueryLayer) {
        map.removeLayer(spatialQueryLayer);
        spatialQueryLayer = null;
    }
    queryPolygonGeoJson = null;
    clearHighlights();

    const btn = document.getElementById('btn-spatial-query');
    btn.textContent = 'Alan İçindeki Geometrileri Bul';
    btn.disabled = false;
    btn.dataset.mode = '';

    document.getElementById('query-results').innerHTML = '';
}

// ================================================================
// BAŞLANGIÇ
// ================================================================

loadFeatures();