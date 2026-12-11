// Utilidades de coordenadas geográficas (formato GeoJSON: [longitud, latitud]).

const LIMITES = { latMin: -90, latMax: 90, lngMin: -180, lngMax: 180 };

// Comprueba que unas coordenadas GeoJSON [lng, lat] son dos números finitos dentro de rango.
function coordenadasValidas(coordenadas) {
  if (!Array.isArray(coordenadas) || coordenadas.length !== 2) return false;
  const [lng, lat] = coordenadas;
  return (
    typeof lng === 'number' &&
    typeof lat === 'number' &&
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= LIMITES.lngMin &&
    lng <= LIMITES.lngMax &&
    lat >= LIMITES.latMin &&
    lat <= LIMITES.latMax
  );
}

// Crea un punto GeoJSON a partir de latitud y longitud.
const puntoDesde = (lat, lng) => ({ type: 'Point', coordinates: [lng, lat] });

module.exports = { LIMITES, coordenadasValidas, puntoDesde };
