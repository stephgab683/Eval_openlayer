import './style.css';
import { Map, View } from 'ol';
import TileLayer from 'ol/layer/Tile';
import VectorLayer from 'ol/layer/Vector';
import { OSM, XYZ, Vector as VectorSource } from 'ol/source';
import { GeoJSON } from 'ol/format';
import { ScaleLine } from 'ol/control';
import { fromLonLat } from 'ol/proj';
import { Style, Circle, Fill, Stroke } from 'ol/style';

//fonds de carte choisis issus de stamen
const osmLayer = new TileLayer({ source: new OSM(), visible: true });
const stamenTerrainLayer = new TileLayer({ source: new XYZ({ url: 'https://tiles.stadiamaps.com/tiles/stamen_terrain/{z}/{x}/{y}.png' }), visible: false });
const stamenTonerLayer = new TileLayer({ source: new XYZ({ url: 'https://tiles.stadiamaps.com/tiles/stamen_toner/{z}/{x}/{y}.png' }), visible: false });
const cartoLightLayer = new TileLayer({ source: new XYZ({ url: 'https://{a-d}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png' }), visible: false });
const basemaps = [osmLayer, stamenTerrainLayer, stamenTonerLayer, cartoLightLayer];

//couche des sites UNESCO dans le monde 
const unescoVectorSource = new VectorSource({
    url: 'http://localhost:8080/geoserver/unesco/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=unesco:Site_Unesco&outputFormat=application/json',
    format: new GeoJSON()
});

//événement déclenché quand les sites sont chargés
unescoVectorSource.on('featuresloadend', function() {
    const count = unescoVectorSource.getFeatures().length;
    console.log(`✅ ${count} sites UNESCO chargés !`);
    populateSiteList(); //remplit la liste de recherche
});

//couche des pays du monde
const paysVectorSource = new VectorSource({
    url: 'http://localhost:8080/geoserver/unesco/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=unesco:world-administrative-boundaries&outputFormat=application/json',
    format: new GeoJSON()
});

//création du style qui regroupe chaque pays selon sa grande région (couche Continent_o d'après le json)
function getPaysStyle(feature) {
    const continent = feature.get('Continent_o') || 
                     feature.get('continent') || 
                     feature.get('CONTINENT');
    
    let fillColor;
    
    if (!continent) {
        fillColor = 'rgba(200, 200, 200, 0.4)';
    } else {
        const continentLower = continent.toLowerCase();
        
        if (continentLower.includes('africa')) {
            fillColor = 'rgba(255, 193, 7, 0.65)';
        }
        else if (continentLower.includes('america')) {
            fillColor = 'rgba(76, 175, 80, 0.65)';
        }
        else if (continentLower.includes('asia')) {
            fillColor = 'rgba(244, 67, 54, 0.65)';
        }
        else if (continentLower.includes('europe')) {
            fillColor = 'rgba(33, 150, 243, 0.65)';
        }
        else if (continentLower.includes('oceania')) {
            fillColor = 'rgba(156, 39, 176, 0.65)';
        }
        else {
            fillColor = 'rgba(200, 200, 200, 0.4)';
        }
    }
    
    return new Style({
        fill: new Fill({ color: fillColor }),
        stroke: new Stroke({ color: '#666', width: 0.8 })
    });
}

//style des sites UNESCO selon leur nature
function getUnescoStyle(feature) {
    const category = feature.get('category_short') || feature.get('category');
    const catLower = category ? category.toLowerCase() : '';
    
    let fillColor;
    
    //de type culturel en rouge
    if (catLower.includes('cultural') || catLower === 'c') {
        fillColor = '#e74c3c';  
    } 
    //de type naturel en vert
    else if (catLower.includes('natural') || catLower === 'n') {
        fillColor = '#27ae60';  
    }
    //de type mixte en orange (Mixed OU C/N)
    else if (catLower.includes('mixed') || catLower.includes('c/n') || catLower === 'm') {
        fillColor = '#f39c12';  
    }
    //d'un autre type en gris
    else {
        fillColor = '#999999';  
    }
    
    return new Style({
        image: new Circle({
            radius: 6,
            fill: new Fill({ color: fillColor }),
            stroke: new Stroke({ color: '#2c3e50', width: 2 })
        })
    });
}

//création des couches
const unescoLayer = new VectorLayer({
    source: unescoVectorSource,
    style: getUnescoStyle,
    visible: true,
    zIndex: 2
});
const paysLayer = new VectorLayer({
    source: paysVectorSource,
    style: getPaysStyle,
    visible: true,
    zIndex: 1
});

//affichage de la carte
const map = new Map({
    target: 'map',
    layers: [...basemaps, paysLayer, unescoLayer],
    view: new View({
        center: fromLonLat([0, 30]),
        zoom: 2,
        minZoom: 2,
        maxZoom: 18
    }),
    pixelRatio: 1
});

const canvas = map.getViewport().querySelector('canvas');
if (canvas) canvas.getContext('2d', { willReadFrequently: true });

map.addControl(new ScaleLine({ units: 'metric' }));

//on inclue des boutons pour choisir différents fonds de carte
document.querySelectorAll('.basemap-btn').forEach(button => {
    button.addEventListener('click', function() {
        const selected = this.dataset.basemap;
        basemaps.forEach(layer => layer.setVisible(false));
        switch(selected) {
            case 'osm': osmLayer.setVisible(true); break;
            case 'terrain': stamenTerrainLayer.setVisible(true); break;
            case 'toner': stamenTonerLayer.setVisible(true); break;
            case 'light': cartoLightLayer.setVisible(true); break;
        }
        document.querySelectorAll('.basemap-btn').forEach(btn => btn.classList.remove('active'));
        this.classList.add('active');
    });
});

//affichage/masquage des couches
document.getElementById('toggle-pays').addEventListener('change', function() {
    paysLayer.setVisible(this.checked);
});

document.getElementById('toggle-sites').addEventListener('change', function() {
    unescoLayer.setVisible(this.checked);
});

//zoom sur les régions du monde lors de la sélection du bouton
document.querySelectorAll('.region-btn').forEach(button => {
    button.addEventListener('click', function() {
        const region = this.dataset.region;
        
        //coordonnées pour zoomer sur chaque région sélectionnée
        const regionCoords = {
            'africa': { center: [20, 0], zoom: 3 },
            'americas': { center: [-80, 0], zoom: 3 },
            'asia': { center: [100, 30], zoom: 3 },
            'europe': { center: [15, 50], zoom: 4 },
            'oceania': { center: [140, -25], zoom: 4 },
            'world': { center: [0, 30], zoom: 2 }
        };
        
        if (regionCoords[region]) {
            const coords = regionCoords[region];
            map.getView().animate({
                center: fromLonLat(coords.center),
                zoom: coords.zoom,
                duration: 1000
            });
        }
    });
});

//filtre selon les catégories de sites UNESCO
document.querySelectorAll('input[name="category"]').forEach(radio => {
    radio.addEventListener('change', function() {
        const selectedCategory = this.value;
        unescoVectorSource.getFeatures().forEach(feature => {
            const category = feature.get('category'); //on utilise 'category' directement (Mixed / Cultural / Natural)
            
            if (selectedCategory === '' || category === selectedCategory) {
                feature.setStyle(getUnescoStyle(feature));
            } else {
                feature.setStyle(new Style({})); //masquer les sites non sélectionnés
            }
        });
    });
});

//affichage des popup 
const popup = document.getElementById('info-popup');
const popupContent = document.getElementById('popup-content');

document.querySelector('.close-popup').addEventListener('click', () => popup.style.display = 'none');

map.on('singleclick', function(evt) {
    //affichage des popup d'information lorsque l'on clique sur un site UNESCO
    const feature = map.forEachFeatureAtPixel(evt.pixel, function(f, layer) {
        if (layer === unescoLayer) {  
            return f;
        }
    });
    
    if (feature) { //configuration des popup
        const name = feature.get('name_fr') || feature.get('name_en');
        const category = feature.get('category');
        const year = feature.get('date_inscribed');
        const country = feature.get('states_name_fr') || feature.get('states_name_en');
        
        popupContent.innerHTML = `
            <h3>${name}</h3>
            <p><strong>Catégorie :</strong> ${category || 'N/A'}</p>
            <p><strong>Année :</strong> ${year || 'N/A'}</p>
            <p><strong>Pays :</strong> ${country || 'N/A'}</p>
        `;
        popup.style.display = 'block';
    } else {
        popup.style.display = 'none';
    }
});

map.on('pointermove', function(evt) {
    const pixel = map.getEventPixel(evt.originalEvent);
    const hit = map.hasFeatureAtPixel(pixel, { layerFilter: layer => layer === unescoLayer });
    map.getTargetElement().style.cursor = hit ? 'pointer' : '';
});

//mise en place de l'outils de recherche de site UNESCO par son nom dans une barre de recherche
const searchInput = document.getElementById('site-search');
const siteSelect = document.getElementById('site-select');
let allSites = [];

function populateSiteList() {
    allSites = unescoVectorSource.getFeatures().map(feature => ({
        name: feature.get('name_fr') || feature.get('name_en'),
        feature: feature
    })).sort((a, b) => a.name.localeCompare(b.name));
    updateSiteList(allSites);
}

function updateSiteList(sites) {
    siteSelect.innerHTML = '';
    if (sites.length === 0) {
        siteSelect.innerHTML = '<option>Aucun résultat</option>';
        return;
    }
    sites.slice(0, 100).forEach(site => {
        const option = document.createElement('option');
        option.textContent = site.name;
        option.value = site.name;
        siteSelect.appendChild(option);
    });
}

searchInput.addEventListener('input', function() {
    const searchTerm = this.value.toLowerCase();
    if (searchTerm === '') {
        updateSiteList(allSites);
    } else {
        updateSiteList(allSites.filter(site => site.name.toLowerCase().includes(searchTerm)));
    }
});

siteSelect.addEventListener('change', function() { //configuration des popup lors de la recherche via la barre de recherche
    const site = allSites.find(s => s.name === this.value);
    if (site?.feature) {
        const coordinates = site.feature.getGeometry().getCoordinates();
        map.getView().animate({ center: coordinates, zoom: 12, duration: 1000 });
        
        const name = site.feature.get('name_fr') || site.feature.get('name_en');
        const category = site.feature.get('category');
        const year = site.feature.get('date_inscribed');
        const country = site.feature.get('states_name_fr') || site.feature.get('states_name_en');
        
        popupContent.innerHTML = `
            <h3>${name}</h3>
            <p><strong>Catégorie :</strong> ${category || 'N/A'}</p>
            <p><strong>Année :</strong> ${year || 'N/A'}</p>
            <p><strong>Pays :</strong> ${country || 'N/A'}</p>
        `;
        popup.style.display = 'block';
    }
});