$('#draggable').draggable({
    handle: '.handle', // only allow dragging using the .handle section
    containment: '#map-container'
}).resizable();

$("#draggable-close").on('click', () => {
    showDraggable();
})

$('#clear-selection').on('click', function () {
    removeShapes();
});

/**
 * Variables
 */
const wmsLayers = {
    'Capas': [
        { layer: 'Subdireccion_Gestion_Cultural_Artistica:Datos_becas', layerName: 'Campamentos creativos', init: true },
        { layer: 'Barrios', layerName: 'Barrios', init: true },
        { layer: 'UnidadPlaneamientoLocal_22072025', layerName: 'UPL', init: true },
        { layer: 'UPZ', layerName: 'UPZ', init: false },
        { layer: 'Localidad_22072025', layerName: 'Localidad', init: true },
    ]
}

const zoomScale = [
    '1:500.000.000',
    '1:250.000.000',
    '1:150.000.000',
    '1:70.000.000',
    '1:35.000.000',
    '1:15.000.000',
    '1:10.000.000',
    '1:4.000.000',
    '1:2.000.000',
    '1:1.000.000',
    '1:500.000',
    '1:250.000',
    '1:150.000',
    '1:70.000',
    '1:35.000',
    '1:15.000',
    '1:8.000',
    '1:4.000',
    '1:2.500',
    '1:1.000',
    '1:500',
    '1:250',
];

const excludedLayers = [];
const urlgeoserver = 'https://geoserver.scrd.gov.co/geoserver/wms';

const datatableOptions = {
    order: [[1, 'asc']],
    columnDefs: [
        {
            orderable: false,
            targets: 0,
        },
    ],
    language: {
        lengthMenu: 'Ver _MENU_ registros por página',
        zeroRecords: 'No hay información, lo sentimos.',
        info: 'Mostrando página _PAGE_ de _PAGES_',
        infoEmpty: 'No hay registros disponibles',
        infoFiltered: '(Filtrado de _MAX_ registros totales)',
        search: 'Filtrar:',
        paginate: {
            first: '<<',
            last: '>>',
            next: '>',
            previous: '<',
        },
    },
}
var containerLatLngMap;
var activeLayers = [];
var bounds = [];
var userLocationMarker;
var containerZoomMap;

var pinIcon = L.icon({
    iconUrl: './css/images/pin.png',
    iconSize: [32, 32],
    iconAnchor: [16, 32],
});

/**
 * Inicialización de mapa
 */
var map = L.map('map', {
    center: [4.664628, -74.064095],
    zoom: 11,
    zoomControl: false,
});

/**
 * Mapas base
 */
const openStreetMap = L.tileLayer(
    'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    {
        attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 21,
        minZoom: 3,
        keepBuffer: 6,
    }
);
const satelital = L.tileLayer('https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', {
    attribution: '&copy; Google',
    maxZoom: 21,
    minZoom: 3,
    keepBuffer: 6,
})

const carto = L.tileLayer(
    'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    {
        attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 21,
        minZoom: 3,
        keepBuffer: 6,
    }
).addTo(map);

/**
 * Definir estructura árbol de capas
 */
const layerTree = {
    label: 'Mapas',
    children: [
        {
            label: ` Carto`,
            layer: carto,
        },
        {
            label: ` OpenStreetMap`,
            layer: openStreetMap,
        },
        {
            label: ` Satelital`,
            layer: satelital,
        },
    ],
};

var highlightLayerGroup = L.layerGroup().addTo(map);

/**
 * Agregar el control arbol de capas al mapa
 */
const treeControl = L.control.layers
    .tree(layerTree, undefined, {
        position: 'topleft',
        // namedToggle: true,
        selectorBack: true,
        closedSymbol: '<i class="fas fa-plus"></i>', // Icon when collapsed
        openedSymbol: '<i class="fas fa-minus"></i>', // Icon when expanded
        collapsed: false,
    })
    .addTo(map);

/**
 * Agregar nuevas capas al árbol de capas
 */
let array = [];

for (const [category, layers] of Object.entries(wmsLayers)) {
    let childrenArray = [];

    for (const layerData of layers) {
        let tempLayer = L.tileLayer.wms(urlgeoserver, {
            layers: layerData.layer,
            format: 'image/png',
            transparent: true,
            maxZoom: 21,
            version: '1.1.0',
            className: layerData.layerName,
        });

        if (!excludedLayers.includes(layerData.layer)) {
            if (layerData.init) {
                tempLayer.addTo(map);
                activeLayers.push(layerData.layer);
                showClearButton();
                getAttributesLayer(layerData.layer, layerData.layerName)
            }
        }

        childrenArray.push({
            label: ` ${layerData.layerName}`,
            layer: tempLayer,
        });
    }
    array.push({
        label: ` ${category}`,
        selectAllCheckbox: true,
        children: childrenArray,
        checked: false,
    });
}

treeControl.setOverlayTree(array);

/**
 * Agregar controles de zoom
 */
L.control.zoom({
    zoomInTitle: 'Acercar',
    zoomOutTitle: 'Alejar',
}).addTo(map);

/**
 * Agregar sección para mostrar latitud y longitud
 */
const coordsDiv = L.Control.extend({
    options: { position: 'bottomright' },

    onAdd: () => {
        containerLatLngMap = L.DomUtil.create('div', 'leaflet-control-coordinates');
        containerLatLngMap.innerHTML = `Lat: 4.6503, Lng: -74.0884`;
        L.DomEvent.disableClickPropagation(containerLatLngMap);
        return containerLatLngMap;
    },
});

map.addControl(new coordsDiv());

/**
 * Agregar sección para mostrar la escala
 */
const zoom = L.Control.extend({
    options: { position: 'bottomright' },

    onAdd: () => {
        containerZoomMap = L.DomUtil.create('div', 'leaflet-control-coordinates');
        containerZoomMap.innerHTML = `Escala: ${zoomScale[map.getZoom()]}`;
        return containerZoomMap;
    },
});

map.addControl(new zoom());

/**
 * Agregar botón al panel para ocultar y mostrar la leyenda
 */
const legendControl = L.Control.extend({
    options: { position: 'topleft' },

    onAdd: () => {
        const container = L.DomUtil.create('div', 'leaflet-draw-section leaflet-bar');
        container.innerHTML = '<a href="#"><span class="fas fa-map-pin"></span></a>';
        container.title = 'Mostrar/Ocultar leyenda';
        L.DomEvent.disableClickPropagation(container);

        // Click Event
        L.DomEvent.on(container, 'click', (e) => {
            showLegend();
        });

        return container;
    },
});

map.addControl(new legendControl());

/**
 * Agregar botón al panel para ocultar y mostrar la ventana flotante
 */
const draggableControl = L.Control.extend({
    options: { position: 'topleft' },

    onAdd: () => {
        const container = L.DomUtil.create('div', 'leaflet-bar');
        container.innerHTML = '<a href="#"><i class="fas fa-table"></i></a>';
        container.title = 'Mostrar/Ocultar ventana flotante';
        L.DomEvent.disableClickPropagation(container);

        // Click Event
        L.DomEvent.on(container, 'click', (e) => {
            showDraggable();
        });

        return container;
    },
});

map.addControl(new draggableControl());

/**
* Agregar sección de leyenda
*/
const legend = L.Control.extend({
    options: { position: 'bottomleft' },

    onAdd: () => {
        const containerLegendMap = L.DomUtil.create('div', 'card legend mb-3');
        containerLegendMap.id = 'legend';
        containerLegendMap.style.display = 'none';
        containerLegendMap.innerHTML += `<div class="card-header">
        <div class="row">
        <div class="col-lg-11 col-10"><span><b>Leyenda</b></span></div>
        <div class="col-lg-1 col-2 text-center"><span><i class="fas fa-times" id="legend-close"></i></span></div>
        </div></div>
        <div class="card-body"><p class="card-text row" id="legend-info"></p></div>`;
        L.DomEvent.disableClickPropagation(containerLegendMap);
        L.DomEvent.on(containerLegendMap, 'mousewheel', L.DomEvent.stopPropagation);
        L.DomEvent.on(containerLegendMap, 'DOMMouseScroll', L.DomEvent.stopPropagation);

        setTimeout(() => {
            const closeButton = document.getElementById('legend-close');
            if (closeButton) {
                closeButton.addEventListener('click', () => {
                    showLegend();
                });
            }
        });

        return containerLegendMap;
    },
});

map.addControl(new legend());

/**
 * Agregar botón al panel para mostrar la brújula 
 */
const compass = L.Control.extend({
    options: { position: 'bottomright' },

    onAdd: () => {
        const container = L.DomUtil.create('div', 'leaflet-bar');
        container.innerHTML = `<a href="#" class=""><img src="./css/images/compass.png" class="img-fluid" /></a>`;
        container.title = 'Brújula';
        L.DomEvent.disableClickPropagation(container);
        L.DomEvent.on(container, 'mousewheel', L.DomEvent.stopPropagation);
        L.DomEvent.on(container, 'DOMMouseScroll', L.DomEvent.stopPropagation);
        return container;
    },
});

map.addControl(new compass());

/**
 * Agregar botón para obtener la localización del mapa
 */
const localizacion = L.Control.extend({
    options: { position: 'bottomright' },

    onAdd: () => {
        const container = L.DomUtil.create('div', 'leaflet-bar');
        container.innerHTML = `<a href="#"><i class="fas fa-location-arrow"></i></a>`;
        container.title = 'Localización';
        L.DomEvent.disableClickPropagation(container);

        // Click Event
        L.DomEvent.on(container, 'click', (e) => {
            getUserLocation();
        });

        return container;
    },
});

map.addControl(new localizacion());

/**
 * Agregar botón al panel para reiniciar mapa
 */
const reinitMap = L.Control.extend({
    options: { position: 'bottomright' },

    onAdd: () => {
        const container = L.DomUtil.create('div', 'leaflet-bar');
        container.innerHTML = `<a href="#" class="button"><i class="fas fa-home"></i></a>`;
        container.title = 'Reiniciar mapa';
        L.DomEvent.disableClickPropagation(container);
        L.DomEvent.on(container, 'mousewheel', L.DomEvent.stopPropagation);
        L.DomEvent.on(container, 'DOMMouseScroll', L.DomEvent.stopPropagation);

        // Click Event
        L.DomEvent.on(container, 'click', (e) => {
            window.location.reload();
        });

        return container;
    },
});

map.addControl(new reinitMap());

/**
 * Mostrar datos en la sección de leyenda
 */
addLegend();

/**
 * Función para detectar el click en el mapa
 */
map.on('click', (e) => {
    getDataMarker(e);
});

/**
 * Función para detectar el doble click en el mapa
 */
map.on('dblclick', (e) => {
    getDataMarker(e);
});

/**
 * Función para detectar el movimiento del mouse en el mapa
 */
map.on('mousemove', (e) => {
    containerLatLngMap.innerHTML = `Lat: ${e.latlng.lat.toFixed(6)}, Lng: ${e.latlng.lng.toFixed(6)}`;
});

/**
 * Función para detectar el cambio de escala en el mapa
 */
map.on('zoomend', () => {
    containerZoomMap.innerHTML = `Escala: ${zoomScale[map.getZoom()]}`;
});

/**
 * Función para mostrar/ocultar la leyenda
 */
function showLegend() {
    const legend = document.getElementById('legend');
    if (legend) {
        legend.style.display = legend.style.display === 'none' ? 'block' : 'none';
    }
}

/**
* Función para detectar las capas seleccionadas por el usuario
*/
map.on('layeradd layerremove', (e) => {
    let layer = e.layer.options.layers;
    let layerName = e.layer.options.className;

    if (!layer) {
        return
    }

    if (e.type === 'layeradd') {
        if (!excludedLayers.includes(layer)) {
            activeLayers.push(layer);
            getAttributesLayer(layer, layerName)
        }
    }

    if (e.type === 'layerremove') {
        activeLayers = activeLayers.filter((l) => l !== layer);
        cleanTabs(layerName)
        removeShapes();
    }

    showClearButton();
    updateInfoLayer();
    addLegend();
});

/**
 * Función para limpiar las pestañas de la ventana flotante
 * @param layername Nombre de pestaña a limpiar Ej. Actores
 */
function cleanTabs(layerName) {
    const safeLayerName = layerName.replaceAll(' ', '');
    $(`#${safeLayerName}-tab`).remove();
    $(`#${safeLayerName}-tab-pane`).remove();
}

/**
 * Función para obtener los atributos de las capas seleccionadas
 * @param layer Capa a consultar Ej. Artistas_Espacio_Publico
 * @param layerIndex Posicion de la capa en el array de tabs Ej. 1
 */
async function getAttributesLayer(layer, layerName) {
    const safeLayerName = layerName.replaceAll(' ', '')
    var url = `${urlgeoserver}?service=WFS&version=1.1.0&request=GetFeature&typeName=${layer}&outputFormat=application/json`;
    try {
        const response = await fetch(url);
        const data = await response.json();
        let features = data.features;

        $('.active').removeClass('active');

        $('#attributesTab').append(`<li class="nav-item"><button class="nav-link active" id="${safeLayerName}-tab" data-bs-toggle="tab" data-bs-target="#${safeLayerName}-tab-pane" type="button" role="tab">${layerName}</button></li>`)

        let html = `<table class="table" id="${safeLayerName}-table"><thead><tr>`;
        html += `<th>Seleccionar</th>`;


        Object.keys(features[0]['properties']).forEach((e) => {
            html += `<th>${e}</th>`;
        })

        html += `</tr></thead><tbody>`;

        features.forEach((feature) => {
            let typeShape = feature.geometry.type;
            let coordinates;

            coordinates = typeShape === 'Point' ? [feature.geometry.coordinates] : [feature.geometry.coordinates[0][0]];

            html += `<tr id="${feature.id}">`;
            html += `<td><div><input class="form-check-input" type="checkbox" id="${feature.id}-checkbox" onclick='handleRowClick(${JSON.stringify(coordinates)}, "${typeShape}")'></div></td>`;

            Object.entries(feature.properties).forEach(([key, value]) => {
                html += `<td>${value}</td>`;
            });

            html += `</tr>`;
        })

        html += `</tbody></table>`;

        $('#attributesTabContent').append(`<div class="tab-pane fade show active" id="${safeLayerName}-tab-pane" role="tabpanel">${html}</div>`)

        $(`#${safeLayerName}-table`).DataTable(datatableOptions);

    } catch (error) {
        console.error('Error al obtener atributos:', error);
    }
}

/**
 * Función para detectar el check de cada fila de la tabla
 * @param {*} coordinates Coordenadas del elemento a resaltar
 */
function handleRowClick(coordinates, typeShape) {
    var latlng = '';

    if (typeShape === 'Point') {
        latlng = L.latLng(coordinates[0][1], coordinates[0][0]);
    } else {
        latlng = coordinates[0].map((coord) => [coord[1], coord[0]]);
    }

    let found = false;

    highlightLayerGroup.eachLayer((layer) => {
        if (
            typeShape === 'Point' &&
            layer instanceof L.CircleMarker &&
            layer.getLatLng().equals(latlng)
        ) {
            highlightLayerGroup.removeLayer(layer);

            bounds = bounds.filter(
                (coord) =>
                    !(coord.lat === latlng.lat && coord.lng === latlng.lng)
            );
            fitBounds();
            found = true;
        } else if (typeShape !== 'Point' && layer instanceof L.Polygon) {
            const layerLatLngs = layer.getLatLngs()[0];
            const incomingLatLngs = latlng.map((p) => L.latLng(p[0], p[1]));

            if (arePolygonsEqual(layerLatLngs, incomingLatLngs)) {
                highlightLayerGroup.removeLayer(layer);

                bounds = bounds.filter(
                    (b) => !incomingLatLngs.some((p) => p.equals(b))
                );

                fitBounds();
                found = true;
            }
        }
    });

    if (!found) {
        addShape(typeShape, latlng);
    }
}

/**
 * Función para detectar el polígono a eliminar
 * @param poly1 Coordenadas de la capa
 * @param poly2 Coordenadas de la capa
 * @returns Coordenadas del polígono a eliminar
 */
function arePolygonsEqual(poly1, poly2) {
    const clean = (arr) => {
        // Eliminar último punto si es igual al primero (Leaflet cierra el polígono)
        if (arr.length > 1 && arr[0].equals(arr[arr.length - 1])) {
            arr = arr.slice(0, -1);
        }

        // Serializar y ordenar
        return arr.map((p) => `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`).sort();
    };

    const s1 = clean(poly1);
    const s2 = clean(poly2);

    if (s1.length !== s2.length) return false;

    return s1.every((val, idx) => val === s2[idx]);
}

/**
 * Función para dibujar el círculo en el mapa
 * @param type Tipo de forma
 * @param {*} latlng Coordenadas para dibujar el círculo
 */
function addShape(type, latlng) {
    let shape;
    let options = {
        color: '#3388ff',
        weight: 2,
        fillColor: '#3388ff',
        fillOpacity: 0.5,
    };

    if (type === 'Point') {
        options['radius'] = 10;
        shape = L.circleMarker(latlng, options);
        bounds.push(latlng);
    } else {
        shape = L.polygon(latlng, options);
        const latLngPoints = latlng.map((p) => L.latLng(p[0], p[1]));
        bounds.push(...latLngPoints);
    }

    highlightLayerGroup.addLayer(shape);
    fitBounds();
}

/**
 * Función para ajustar los limites
 */
function fitBounds() {
    if (bounds.length > 0) {
        map.fitBounds(L.latLngBounds(bounds));
    }
}

/**
 * Función para obtener los datos del marcador seleccinado por el usuario
 * @param e evento realizado por el usuario, por ejemplo click o doble click
 */
function getDataMarker(e) {
    if (activeLayers.length > 0) {

        let layersString = activeLayers.toString();
        var url_json = urlgeoserver +
            L.Util.getParamString({
                request: 'GetFeatureInfo',
                service: 'WMS',
                srs: 'EPSG:4326',
                styles: '',
                version: '1.1.1',
                format: 'image/png',
                maxZoom: 21,
                transparent: true,
                bbox: map.getBounds().toBBoxString(),
                height: map.getSize().y,
                width: map.getSize().x,
                layers: layersString,
                query_layers: layersString,
                info_format: 'application/json',
                x: Math.floor(e.containerPoint.x),
                y: Math.floor(e.containerPoint.y),
            });

        fetch(url_json)
            .then((response) => response.json())
            .then((data) => {
                if (data.features.length == 0) {
                    return
                }

                let layerClicked = data.features[0].id.split('.')[0];
                let layerId = data.features[0].id;

                for (const [category, layers] of Object.entries(wmsLayers)) {
                    foundLayer = layers.find((layer) => layer.layer.split(":")[1] === layerClicked);
                    if (foundLayer) {
                        if (e.type == 'click') {
                            var popupData = `<div class="popup"><div class="card mb-3"><h6 class="card-header">${foundLayer.layerName}</h6>
                            <div class="card-body"><div class="table-responsive"><table class='table'><tbody>`;
                            Object.keys(data.features[0].properties).forEach((e) => {
                                if (e === 'url_video') {
                                    return
                                }

                                popupData += `<tr><th>${e}</th>`;

                                if (e === 'url_imagen') {
                                    let imagenUrl = data.features[0].properties[e];

                                    if (imagenUrl) {
                                        popupData += `<td><img width="420" height="300" src="${data.features[0].properties[e]}" /></td>`;
                                    } else {
                                        popupData += `<td>No hay imagen asociada</td>`;
                                    }

                                } else if (e === 'youtube') {
                                    let videoUrl = data.features[0].properties['url_video'];

                                    if (videoUrl) {
                                        popupData += `<td><iframe width="420" height="300" src="https://www.youtube.com/embed/${videoUrl}" frameborder="0" allowfullscreen></iframe></td>`;
                                    } else {
                                        popupData += `<td>No hay video asociado</td>`;
                                    }

                                } else {
                                    popupData += `<td>${data.features[0].properties[e]
                                        ? data.features[0].properties[e]
                                        : ''
                                        }</td>`;
                                }

                            });
                            popupData += `</tr></div></div></div></div></tbody></table>`;

                            L.popup({
                                minWidth: 500,
                                maxWidth: 700,
                                autoPan: true,
                            })
                                .setLatLng(e.latlng)
                                .setContent(popupData)
                                .openOn(map);
                        } else {
                            let tableId = CSS.escape(`${foundLayer.layerName}-table`);
                            let table = $(`#${tableId}`).DataTable();
                            let pageInfo = table.page.info();
                            let rowIndex = parseInt(layerId.split('.')[1]);

                            // Encontrar la página que contiene la fila
                            let targetPage = Math.floor(rowIndex / pageInfo.length);

                            // Ir a la página 
                            table.page(targetPage).draw(false);

                            //Encontrar el elemento y hacer clic
                            let checkbox = document.getElementById(`${layerId}-checkbox`);
                            if (checkbox) {
                                checkbox.click();
                            }
                        }
                    }
                }

            }).catch((error) =>
                console.error('Error al obtener los atributos:', error)
            );
    }
}

/**
* Función para actualizar los datos de la capa en el mapa
*/
function updateInfoLayer(cqlFilterType = '', point = '', radius = 0) {
    var CQL_FILTER = '';

    if (cqlFilterType == 'DWITHIN') {
        CQL_FILTER = `DWITHIN(geom,POINT(${point}),${radius},meters)`;
    }

    map.eachLayer((layer) => {
        if (layer.hasOwnProperty('wmsParams')) {
            var wmsParams = {
                layers: layer.options.layers,
                format: 'image/png',
                transparent: true,
                maxZoom: 21,
                CQL_FILTER: CQL_FILTER,
            };
            layer.setParams(wmsParams);
        }
    });
}

/**
* Función para agregar datos a la sección de leyenda
*/
function addLegend() {
    var e = document.getElementById('legend-info');
    e.innerHTML = ``;
    map.eachLayer((layer) => {
        if (layer.hasOwnProperty('wmsParams')) {
            var legendUrl = `${urlgeoserver}?REQUEST=GetLegendGraphic&VERSION=1.0.0&FORMAT=image/png&LAYER=${layer.options.layers}`;
            e.innerHTML += `<div class="col-lg-12 col-sm-12 p-2">${layer.options.className}<br /><img src="${legendUrl}"><div>`;
        }
    });
}

/**
 * Función para remover los círculos creados por la selección de la tabla o del doble clic
 */
function removeShapes() {
    const elements = document.getElementsByClassName(
        'form-check-input'
    );

    for (let i = 0; i < elements.length; i++) {
        const checkbox = elements[i];
        if (checkbox.checked) {
            checkbox.click();
        }
    }

    highlightLayerGroup.getLayers().forEach((layer) => {
        if (layer instanceof L.CircleMarker || layer instanceof L.Polygon) {
            highlightLayerGroup.removeLayer(layer);
        }
    });
}

/**
 * Función para mostrar y/o ocultar la ventana flotante
 */
function showDraggable() {
    const draggable = document.getElementById('draggable');
    if (draggable) {
        draggable.style.display = draggable.style.display === 'none' ? 'block' : 'none';
    }
}

/**
 * Función para mostrar y/o ocultar el botón de limpiar objetos
 */
function showClearButton() {
    if (activeLayers.length > 0) {
        $('#clear-selection').show();
    } else {
        $('#clear-selection').hide();
    }
}

/**
 * Función para obtener la localización del usuario
 */
function getUserLocation() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            async (position) => {
                const { latitude, longitude } = position.coords;
                map.setView([latitude, longitude]);

                checkUserLocation();

                Swal.fire({
                    icon: 'question',
                    showDenyButton: true,
                    showCancelButton: false,
                    denyButtonColor: '#3085d6',
                    confirmButtonText: `Ver todos los objetos`,
                    denyButtonText: `Ver los objetos cerca de mi`,
                }).then((result) => {
                    if (result.isDenied) {
                        const latLng = L.latLng(latitude, longitude);
                        const projectedPoint =
                            L.Projection.SphericalMercator.project(latLng);
                        const point = `${projectedPoint.x} ${projectedPoint.y}`;
                        updateInfoLayer('DWITHIN', point, 3000);
                    } else {
                        updateInfoLayer();
                    }
                });

                userLocationMarker = L.marker([latitude, longitude], {
                    draggable: false,
                    icon: pinIcon,
                }).addTo(map);
            },
            (error) => {
                Swal.fire({
                    text: 'No podemos acceder a tu ubicación :(',
                    icon: 'warning',
                    showCancelButton: false,
                    showConfirmButton: false,
                    allowEscapeKey: false,
                    allowOutsideClick: false,
                    timer: 3000,
                });
            }
        );
    } else {
        alert('Geolocation is not supported by this browser.');
    }
}

/**
 * Función para verificar si ya existe un marcador para la localización del usuario, si el marcador existe borrarlo
 */
function checkUserLocation() {
    if (userLocationMarker && map.hasLayer(userLocationMarker)) {
        map.removeLayer(userLocationMarker);
    }
}