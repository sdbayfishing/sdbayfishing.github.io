// A rough copy of the whole chart, kept underneath the sharp one. The sharp map only reaches a little past the frame,
// so a quick zoom out shrinks it to a patch in the middle. This shows around it until the new view is drawn.
const Underlay = L.Layer.extend({
  onAdd(map) {
    this.canvas = L.DomUtil.create("canvas", "leaflet-zoom-animated", map.getPane("under"));
    this.canvas.width = 2400;
    const box = map.options.maxBounds.pad(0.15);
    this.scale = Math.log2(this.canvas.width / (map.project(box.getNorthEast(), 0).x - map.project(box.getNorthWest(), 0).x)); // The zoom it's drawn at
    this.corner = box.getNorthWest();
    this.origin = map.project(this.corner, this.scale);
    this.canvas.height = Math.round(map.project(box.getSouthEast(), this.scale).y - this.origin.y);
    this.move({ zoom: map.getZoom(), center: map.getCenter() });
  },
  onRemove() { this.canvas.remove(); },
  getEvents() {
    const settle = () => this.move({ zoom: this._map.getZoom(), center: this._map.getCenter() });
    return { zoomanim: this.move, zoom: settle, viewreset: settle, moveend: settle };
  },
  move({ zoom, center }) { L.DomUtil.setTransform(this.canvas, this._map._latLngToNewLayerPoint(this.corner, zoom, center), this._map.getZoomScale(zoom, this.scale)); },
  trace(g, rings) { // Rings of [latitude, longitude]
    g.beginPath();
    for (const ring of rings) {
      ring.forEach((p, i) => { const { x, y } = this._map.project(p, this.scale); g[i ? "lineTo" : "moveTo"](x - this.origin.x, y - this.origin.y); });
      g.closePath();
    }
  },
  sheet(paint) {
    const canvas = document.createElement("canvas");
    canvas.width = this.canvas.width;
    canvas.height = this.canvas.height;
    paint(canvas.getContext("2d"), canvas);
    return canvas;
  },
  // Land and water, drawn once for each kind of map
  chart(style) {
    this.charts ??= {};
    return (this.charts[style] ??= this.sheet((g, { width, height }) => {
      g.fillStyle = style === "depths" ? depthColor(0) : "#0b0d0e";
      g.fillRect(0, 0, width, height);
      if (style === "depths") for (const { feet, areas } of DEPTHS) {
        this.trace(g, areas.flat().map((ring) => ring.map(([lon, lat]) => [lat, lon])));
        g.fillStyle = depthColor(feet);
        g.fill("evenodd");
      }
      this.trace(g, LAND);
      g.fillStyle = "#23211b";
      g.fill();
      g.strokeStyle = "#e6dcc3";
      g.stroke();
    }));
  },
  // The chart with the weather's color on top, matching what the weather layer shows
  paint(style, layer, values) {
    const g = this.canvas.getContext("2d"), { width, height } = this.canvas;
    g.globalCompositeOperation = "source-over";
    g.drawImage(this.chart(style), 0, 0);
    if (!values || style === "depths") return;
    const wash = this.sheet((w) => {
      const under = (x, y) => this._map.unproject([this.origin.x + x, this.origin.y + y], this.scale);
      const small = colorSheet(layer, values, width, height, under);
      w.drawImage(small, 0, 0, small.width * CELL, small.height * CELL);
      if (layer.from === "sea") { w.globalCompositeOperation = "destination-out"; this.trace(w, LAND); w.fill(); }
    });
    g.globalCompositeOperation = "screen";
    g.drawImage(wash, 0, 0);
  },
});
