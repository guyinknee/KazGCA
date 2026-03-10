
/**
 * Geochemical Atlas Layers Config (KHT-inspired, simplified)
 */
window.LayersConfig = {
  modules: [
    { id: "oil",   label: "Oil",            colorVar: "--oil"   },
    { id: "gas",   label: "Associated Gas", colorVar: "--gas"   },
    { id: "core",  label: "Core",           colorVar: "--core"  },
    { id: "water", label: "Formation Water",colorVar: "--water" }
  ],
  basemaps: {
    light: {
      id: "light",
      name: "CARTO Voyager",
      url: "https://{s}.basemaps.cartocdn.com/rastertiles/voyager_labels_under/{z}/{x}/{y}{r}.png",
      attribution: "© OpenStreetMap contributors © CARTO"
    }
  }
};
