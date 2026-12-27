export function normalizeFirestorePlant(data) {
  const localized = (value) => typeof value === 'object' && value !== null
    ? value
    : { ky: value || '', ru: value || '', en: value || '' }
  const name = localized(data.name)
  const category = localized(data.category || data.type || 'Indoor')
  const categoryText = [data.category, data.type, data.categoryKey, data.typeKey, data.name, data.scientificName]
    .flatMap((value) => typeof value === 'object' && value !== null ? Object.values(value) : [value || ''])
    .join(' ')
    .toLocaleLowerCase()
  const categoryKey = /outdoor|наруж|ачык|бакча|садов|garden tree|бак дарагы/.test(categoryText) ? 'garden'
    : /cactus|кактус|succulent|суккулент|эчеверия|эхеверия|kalanchoe|каланхоэ/.test(categoryText) ? 'succulent'
      : /flower|цвет|гүл|orchid|орхиде|rose|роза|tulip|тюльпан|sunflower|подсолн|dahlia|георгин|impatiens|бальзамин/.test(categoryText) ? 'flower'
        : 'indoor'

  const assetKey = String(data.id || data.slug || '')
    .toLocaleLowerCase()
    .replace(/[^a-z0-9-]/g, '')
  const knownAssets = new Set(['aloe', 'cactus', 'calathea', 'dahlia', 'echeveria', 'ficus-lyrata', 'impatiens', 'kalanchoe', 'peperomia', 'rose', 'sunflower', 'tulip'])
  const image = data.image
    || data.imageUrl
    || data.photoUrl
    || data.photo
    || data.url
    || (knownAssets.has(assetKey) ? `/plants/${assetKey}.jpg` : '/plants/aloe.jpg')

  return {
    ...data,
    name,
    category,
    categoryKey,
    scientificName: data.scientificName || '',
    light: localized(data.light),
    water: localized(data.water),
    description: localized(data.description),
    soil: localized(data.soil),
    leaves: localized(data.leaves),
    roots: localized(data.roots),
    care: localized(data.care),
    origin: localized(data.origin || data.nativeRange),
    lifespan: localized(data.lifespan),
    flowering: localized(data.flowering || data.bloomingPeriod),
    size: localized(data.size || data.matureSize),
    type: localized(data.type || data.plantType),
    fertilizer: localized(data.fertilizer || data.fertilizerGuidance),
    pruning: localized(data.pruning || data.repotting),
    homeSuitable: localized(data.homeSuitable || data.suitableForHome),
    benefits: localized(data.benefits),
    diseases: localized(data.diseases || data.problems || data.pests),
    gallery: data.gallery || data.photos || data.images || data.photoGallery || [],
    image,
    temperature: data.temperature || '',
    humidity: data.humidity || '',
    _fromFirestore: true,
  }
}
