// The detailed map: real roads and place names in this board's ink and bone colors.
// Map data from OpenStreetMap, served free by OpenFreeMap. If it can't load, the hand-drawn chart shows instead.
function harborStyle() {
  const ink = "#0b0d0e", bone = "#e6dcc3";
  const land = { type: "geojson", tolerance: 0.1, data: { type: "FeatureCollection", features: LAND.map((ring) => ({
    type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[...ring, ring[0]].map(([lat, lon]) => [lon, lat])] } })) } };
  const width = (...stops) => ["interpolate", ["exponential", 1.5], ["zoom"], ...stops];
  const road = (id, classes, color, widths, minzoom = 0) => ({ id, type: "line", source: "map", "source-layer": "transportation", minzoom,
    filter: ["in", ["get", "class"], ["literal", classes]], layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": color, "line-width": widths } });
  const text = (id, layer, options) => ({ id, type: "symbol", source: "map", "source-layer": layer, minzoom: options.from ?? 0, filter: options.filter ?? ["has", "name"],
    layout: { "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]], "text-font": [options.font ?? "Noto Sans Regular"], "text-size": options.size, "text-max-width": 8, ...options.layout },
    paint: { "text-color": options.color ?? bone, "text-halo-color": ink, "text-halo-width": 1.6 } });
  const classIs = (...names) => ["in", ["get", "class"], ["literal", names]];
  // The depth map: colored bands, a line at each depth with its number along it, and single readings up close
  const depths = { type: "geojson", tolerance: 0.2, data: { type: "FeatureCollection", features: DEPTHS.map(({ feet, areas }) => ({
    type: "Feature", properties: { feet, color: depthColor(feet), label: feet.toLocaleString("en-US") }, geometry: { type: "MultiPolygon", coordinates: areas } })) } };
  const readings = { type: "geojson", data: { type: "FeatureCollection", features: SOUNDINGS.map(({ feet, at: [lat, lon] }) => ({
    type: "Feature", properties: { feet }, geometry: { type: "Point", coordinates: [lon, lat] } })) } };
  const bold = ["in", ["get", "feet"], ["literal", [30, 120, 600, 3000]]];
  const hidden = { visibility: "none" };
  const shore = [[46, "#26282a"], [44, ink], [33, "#37372f"], [31, ink], [21, "#565142"], [19, ink], [11, "#857d69"], [8.5, ink]];
  return {
    version: 8, glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: { land, depths, readings, map: { type: "vector", url: "https://tiles.openfreemap.org/planet" } },
    layers: [
      { id: "sea", type: "background", paint: { "background-color": ink } },
      ...shore.map(([w, color], i) => ({ id: `shore-${i}`, type: "line", source: "land", layout: { "line-join": "round" }, paint: { "line-color": color, "line-width": w } })),
      { id: "depth-floor", type: "background", layout: hidden, paint: { "background-color": depthColor(0) } },
      { id: "depth-bands", type: "fill", source: "depths", layout: hidden, paint: { "fill-color": ["get", "color"] } },
      { id: "depth-lines", type: "line", source: "depths", layout: { ...hidden, "line-join": "round" }, filter: [">", ["get", "feet"], 0], paint: { "line-color": bone, "line-opacity": ["case", bold, 0.5, 0.2], "line-width": ["case", bold, 1.3, 0.8] } },
      { id: "depth-numbers", type: "symbol", source: "depths", minzoom: 8, filter: [">", ["get", "feet"], 0],
        layout: { ...hidden, "symbol-placement": "line", "symbol-spacing": 260, "text-max-angle": 60, "text-field": ["get", "label"], "text-font": ["Noto Sans Italic"], "text-size": 12, "text-padding": 14, "symbol-sort-key": ["case", bold, 0, 1] },
        paint: { "text-color": bone, "text-halo-color": ["get", "color"], "text-halo-width": 2 } },
      { id: "depth-readings", type: "symbol", source: "readings", minzoom: 12.5,
        layout: { ...hidden, "text-field": ["to-string", ["get", "feet"]], "text-font": ["Noto Sans Regular"], "text-size": 11, "text-padding": 16 },
        paint: { "text-color": ink, "text-opacity": 0.75 } },
      { id: "land", type: "fill", source: "land", paint: { "fill-color": "#23211b" } },
      { id: "green", type: "fill", source: "map", "source-layer": "landcover", filter: classIs("wood", "grass", "wetland"), paint: { "fill-color": "#2b2c20" } },
      { id: "sand", type: "fill", source: "map", "source-layer": "landcover", filter: classIs("sand"), paint: { "fill-color": "#3b3628" } },
      { id: "lakes", type: "fill", source: "map", "source-layer": "water", filter: ["!=", ["get", "class"], "ocean"], paint: { "fill-color": ink } },
      { id: "creeks", type: "line", source: "map", "source-layer": "waterway", minzoom: 10, paint: { "line-color": ink, "line-width": 1.5 } },
      { id: "runways", type: "line", source: "map", "source-layer": "aeroway", minzoom: 10, filter: ["==", ["geometry-type"], "LineString"], paint: { "line-color": "#4a463a", "line-width": width(10, 1, 15, 22) } },
      { id: "buildings", type: "fill", source: "map", "source-layer": "building", minzoom: 14, paint: { "fill-color": "#322f26" } },
      road("lanes", ["minor", "service"], "#3d3a30", width(12, 0.5, 16, 6), 12),
      road("streets", ["tertiary", "secondary"], "#4e4a3d", width(10, 0.6, 16, 9), 10),
      road("avenues", ["primary"], "#686250", width(9, 0.8, 16, 11), 9),
      road("highways-edge", ["motorway", "trunk"], ink, width(7, 1.8, 16, 20)),
      road("highways", ["motorway", "trunk"], "#948b75", width(7, 0.8, 16, 14)),
      { id: "piers", type: "line", source: "map", "source-layer": "transportation", minzoom: 12, filter: classIs("pier"), paint: { "line-color": bone, "line-width": width(12, 1.2, 16, 4) } },
      { id: "coast", type: "line", source: "land", layout: { "line-join": "round" }, paint: { "line-color": bone, "line-width": 1.8 } },
      { id: "border", type: "line", source: "map", "source-layer": "boundary", filter: ["all", ["==", ["get", "admin_level"], 2], ["!=", ["get", "maritime"], 1]], paint: { "line-color": "#c9a58f", "line-width": 1.5, "line-dasharray": [5, 3] } },
      text("street-names", "transportation_name", { from: 13, size: 12, color: "#b8af9a", layout: { "symbol-placement": "line" } }),
      text("route-numbers", "transportation_name", { from: 9, size: 11, font: "Noto Sans Bold", filter: ["all", classIs("motorway", "trunk"), ["has", "ref"]], layout: { "text-field": ["get", "ref"], "symbol-placement": "line", "symbol-spacing": 350, "text-rotation-alignment": "viewport" } }),
      text("water-names", "water_name", { size: 14, font: "Noto Sans Italic", color: "#a89f8a" }),
      text("neighborhoods", "place", { from: 12, size: 12, color: "#b8af9a", filter: classIs("suburb", "neighbourhood", "quarter", "island") }),
      text("towns", "place", { from: 8, size: width(8, 12, 13, 17), filter: classIs("town", "village") }),
      text("cities", "place", { size: width(7, 14, 13, 24), font: "Noto Sans Bold", filter: classIs("city") }),
    ],
  };
}
