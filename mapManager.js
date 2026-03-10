
/**
 * MapManager (KHT-inspired, simplified)
 * - No input sidebar
 * - Module dock controls markers/colors
 * - Clicking a field opens a Claude-style floating info card with charts
 */

(function(){
  const App = {
    map: null,
    base: null,
    module: "oil",
    fieldLayer: null,
    charts: { radar: null, bar: null },
    fields: (window.GEOATLAS_DATA && window.GEOATLAS_DATA.oil_fields) ? window.GEOATLAS_DATA.oil_fields : [],
  };

  const $ = (id) => document.getElementById(id);

  function cssVar(name){
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function toast(msg){
    const el = $("toast");
    el.textContent = msg;
    el.style.display = "block";
    clearTimeout(toast._t);
    toast._t = setTimeout(()=> el.style.display = "none", 2200);
  }

  function initMap(){
    App.map = L.map("kazakhstan-map", { center:[48.0196,66.9237], zoom:5, zoomControl:false });
    App.base = L.tileLayer(LayersConfig.basemaps.light.url, {
      attribution: LayersConfig.basemaps.light.attribution,
      subdomains: "abcd",
      maxZoom: 20
    }).addTo(App.map);

    // controls
    $("zoom-in-btn").addEventListener("click", ()=> App.map.zoomIn());
    $("zoom-out-btn").addEventListener("click", ()=> App.map.zoomOut());
    $("reset-view-btn").addEventListener("click", ()=> App.map.setView([48.0196,66.9237], 5));
    $("dock-reset").addEventListener("click", ()=> {
      App.map.setView([48.0196,66.9237], 5);
      hideCard();
    });
    $("dock-fit").addEventListener("click", ()=> fitToFields());

    App.map.on("click", ()=> hideCard());

    renderFields();
    wireDock();
    fitToFields();
  }

  function moduleToClass(m){
    if(m==="oil") return "oil";
    if(m==="gas") return "gas";
    if(m==="core") return "core";
    if(m==="water") return "water";
    return "oil";
  }

  function renderFields(){
    if(App.fieldLayer){
      App.fieldLayer.remove();
      App.fieldLayer = null;
    }
    const group = L.featureGroup();
    const mClass = moduleToClass(App.module);

    App.fields.forEach(f=>{
      const icon = L.divIcon({
        className: "",
        html: `<div class="field-marker ${mClass}" title="${escapeHtml(f.name)}"></div>`,
        iconSize: [14,14],
        iconAnchor:[7,7]
      });

      const marker = L.marker([f.lat, f.lon], { icon });
      marker.on("click", (e)=>{
        L.DomEvent.stopPropagation(e);
        openFieldCard(f, e.latlng);
      });
      marker.addTo(group);
    });

    group.addTo(App.map);
    App.fieldLayer = group;
  }

  function fitToFields(){
    if(!App.fieldLayer) return;
    const layers = App.fieldLayer.getLayers();
    if(!layers.length) return;
    const bounds = App.fieldLayer.getBounds().pad(0.2);
    App.map.fitBounds(bounds, { animate: true, duration: 0.6 });
  }

  function wireDock(){
    document.querySelectorAll(".dock-btn").forEach(btn=>{
      btn.addEventListener("click", ()=>{
        document.querySelectorAll(".dock-btn").forEach(b=> b.classList.remove("active"));
        btn.classList.add("active");
        App.module = btn.dataset.module;

        renderFields();
        hideCard();

        if(App.module === "oil"){
          toast("Oil module: click a field to view fingerprint charts");
        } else {
          toast("Prototype: module UI only (data coming next)");
        }
      });
    });

    $("card-close").addEventListener("click", (e)=>{
      e.stopPropagation();
      hideCard();
    });
  }

  function openFieldCard(field, latlng){
    const card = $("info-card");
    $("card-title").textContent = field.name;

    const moduleLabel = (App.module==="oil") ? "Oil" :
                        (App.module==="gas") ? "Associated Gas" :
                        (App.module==="core") ? "Core" : "Formation Water";

    $("card-meta").textContent = `${moduleLabel} • Samples: ${field.samples ?? "—"} • ${field.lat.toFixed(4)}, ${field.lon.toFixed(4)}`;

    if(App.module !== "oil"){
      // show a clean placeholder
      $("card-footer").textContent = "Charts will appear here once the module dataset is connected.";
      destroyCharts();
      renderPlaceholderCharts();
      card.style.display = "flex";
      return;
    }

    $("card-footer").textContent = "Prototype v0: values are aggregated (mean) from the provided XLSX.";

    // Charts
    renderRadar(field);
    renderBars(field);

    card.style.display = "flex";
  }

  function hideCard(){
    const card = $("info-card");
    card.style.display = "none";
  }

  function destroyCharts(){
    try{ if(App.charts.radar){ App.charts.radar.destroy(); App.charts.radar=null; } }catch(_){}
    try{ if(App.charts.bar){ App.charts.bar.destroy(); App.charts.bar=null; } }catch(_){}
  }

  function renderPlaceholderCharts(){
    // empty axes to keep layout stable
    const rctx = $("radarChart").getContext("2d");
    const bctx = $("barChart").getContext("2d");

    App.charts.radar = new Chart(rctx, {
      type: "radar",
      data: { labels: ["—"], datasets: [{ label: "Coming soon", data:[1] }] },
      options: { responsive:true, maintainAspectRatio:false, plugins:{ legend:{ display:false } }, scales:{ r:{ suggestedMin:0, suggestedMax:2 } } }
    });
    App.charts.bar = new Chart(bctx, {
      type: "bar",
      data: { labels: ["—"], datasets: [{ label: "Coming soon", data:[1] }] },
      options: { responsive:true, maintainAspectRatio:false, plugins:{ legend:{ display:false } }, scales:{ y:{ beginAtZero:true } } }
    });
  }

  function renderRadar(field){
    destroyCharts(); // destroy both, we will recreate both after
    const labels = Object.keys(field.ratios || {});
    const values = labels.map(k => field.ratios[k]);

    const rctx = $("radarChart").getContext("2d");
    const accent = cssVar("--oil");

    App.charts.radar = new Chart(rctx, {
      type: "radar",
      data: {
        labels,
        datasets: [{
          label: "Normalized ratio",
          data: values,
          borderColor: accent,
          backgroundColor: "rgba(245,158,11,0.14)",
          pointRadius: 2.2,
          borderWidth: 2
        }]
      },
      options: {
        responsive:true,
        maintainAspectRatio:false,
        plugins:{ legend:{ display:false }, tooltip:{ mode:"nearest" } },
        scales:{
          r:{
            ticks:{ display:false },
            grid:{ color:"rgba(15,23,42,.10)" },
            angleLines:{ color:"rgba(15,23,42,.10)" },
            pointLabels:{ color:"rgba(15,23,42,.65)", font:{ size:10, weight:"600" } }
          }
        }
      }
    });
  }

  function renderBars(field){
    const labels = Object.keys(field.raw || {});
    const values = labels.map(k => field.raw[k]);

    const bctx = $("barChart").getContext("2d");
    const accent = cssVar("--oil");

    App.charts.bar = new Chart(bctx, {
      type: "bar",
      data: {
        labels,
        datasets: [{
          label: "Avg intensity",
          data: values,
          borderColor: accent,
          backgroundColor: "rgba(245,158,11,0.22)",
          borderWidth: 1
        }]
      },
      options: {
        responsive:true,
        maintainAspectRatio:false,
        plugins:{ legend:{ display:false } },
        scales:{
          x:{ ticks:{ color:"rgba(15,23,42,.65)", font:{ size:9, weight:"600" } }, grid:{ display:false } },
          y:{ ticks:{ color:"rgba(15,23,42,.55)" }, grid:{ color:"rgba(15,23,42,.08)" }, beginAtZero:true }
        }
      }
    });
  }

  function escapeHtml(str){
    return String(str).replace(/[&<>"']/g, s => ({
      "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"
    }[s]));
  }

  // Boot
  window.addEventListener("DOMContentLoaded", initMap);
})();
