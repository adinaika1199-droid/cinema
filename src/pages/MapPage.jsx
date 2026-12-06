import { MapPin, Leaf } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import './MapPage.css'

export default function MapPage() {
  const { t } = useTranslation()
  const points = [
    ['42.8746', '74.5698', t('mapPage.treeAction')],
    ['42.8505', '74.6151', t('mapPage.ecoEvent')],
    ['42.8914', '74.6202', t('mapPage.gardenArea')],
  ]

  return <main className="page-section"><div className="container">
    <div className="page-heading"><span className="kicker">Eco Map</span><h1>{t('mapPage.title')}</h1></div>
    <div className="map-layout">
      <div className="map-placeholder"><div className="map-grid" />{points.map((point, index) => <span className={`map-marker marker-${index}`} key={point[2]} title={point[2]}><MapPin fill="currentColor" /></span>)}</div>
      <aside className="map-list"><h3>{t('mapPage.nearby')}</h3>{points.map((point) => <div key={point[2]}><span><Leaf /></span><div><strong>{point[2]}</strong><small>{point[0]}, {point[1]}</small></div></div>)}</aside>
    </div>
  </div></main>
}
