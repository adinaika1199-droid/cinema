/**
 * Utility helpers for localised plant text.
 * All plant data lives in Firebase Firestore — no local fallback arrays.
 */

const LEGACY_PLANT_TEXT = {
  'бакча': { ky: 'Бакча', ru: 'Сад', en: 'Garden' },
  'үй өсүмдүгү': { ky: 'Үй өсүмдүгү', ru: 'Комнатное растение', en: 'Houseplant' },
  'үй өсүмдүктөрү': { ky: 'Үй өсүмдүктөрү', ru: 'Комнатные растения', en: 'Houseplants' },
  'ачык аба': { ky: 'Ачык аба', ru: 'На открытом воздухе', en: 'Outdoor' },
  'бак дарагы': { ky: 'Бак дарагы', ru: 'Садовое дерево', en: 'Garden tree' },
}

const translateLegacyPlantText = (text, language) => {
  if (typeof text !== 'string') return ''
  return LEGACY_PLANT_TEXT[text.trim().toLocaleLowerCase()]?.[language] || text
}

/** Returns the localised string from a {ky, ru, en} object or plain string. */
export function localizedPlantText(value, language) {
  if (!value) return ''
  if (typeof value !== 'object') return translateLegacyPlantText(value, language)

  const candidates = [value[language], value.en, value.ky, value.ru, ...Object.values(value)]
  const text = candidates.find((candidate) => typeof candidate === 'string' && candidate.trim())
  return translateLegacyPlantText(text, language)
}

/**
 * Builds a flat, normalised search string from all localised fields of a plant.
 * Used by the Plants page to filter against a user query without hitting the network.
 */
export function buildSearchIndex(plant) {
  const fields = [
    plant.name,
    plant.scientificName,
    plant.category,
    plant.description,
    plant.water,
    plant.light,
    plant.soil,
    plant.leaves,
    plant.roots,
    plant.flowering,
    plant.care,
    plant.tags,
    plant.temperature,
    plant.humidity,
  ]

  const tokens = fields.flatMap((field) => {
    if (!field) return []
    if (typeof field === 'string') return [field]
    if (Array.isArray(field)) {
      return field.flatMap((item) =>
        typeof item === 'string' ? [item] : Object.values(item),
      )
    }
    return Object.values(field)
  })

  return tokens
    .join(' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
}

export const LOCAL_FALLBACK_PLANTS = [
  { id: 'aloe', name: { ky: 'Алоэ', ru: 'Алое', en: 'Aloe' }, scientificName: 'Aloe vera', category: { ky: 'Үй өсүмдүгү', ru: 'Комнатное растение', en: 'Houseplant' }, categoryKey: 'succulent', image: '/plants/aloe.jpg', water: { ky: 'Жумада 1 жолу', ru: 'Раз в неделю', en: 'Once a week' }, light: { ky: 'Жарык жарым көлөкө', ru: 'Яркий рассеянный свет', en: 'Bright indirect light' }, description: { ky: 'Суккулент өсүмдүк.', ru: 'Суккулентное растение.', en: 'A succulent plant.' }, temperature: '18–24°C', humidity: 'Нормальная' },
  { id: 'cactus', name: { ky: 'Кактус', ru: 'Кактус', en: 'Cactus' }, scientificName: 'Cactaceae', category: { ky: 'Кактустар', ru: 'Кактусы', en: 'Succulents' }, categoryKey: 'succulent', image: '/plants/cactus.jpg', water: { ky: '2-3 жумада 1 жолу', ru: 'Раз в 2-3 недели', en: 'Every 2-3 weeks' }, light: { ky: 'Күн нуру көп', ru: 'Много солнца', en: 'Full sun' }, description: { ky: 'Шөл өсүмдүгү.', ru: 'Пустынное растение.', en: 'A desert plant.' }, temperature: '20–28°C', humidity: 'Низкая' },
  { id: 'monstera', name: { ky: 'Монстера', ru: 'Монстера', en: 'Monstera' }, scientificName: 'Monstera deliciosa', category: { ky: 'Үй өсүмдүгү', ru: 'Комнатное растение', en: 'Houseplant' }, categoryKey: 'indoor', image: '/plants/ficus-lyrata.jpg', water: { ky: 'Жумада 1 жолу', ru: 'Раз в неделю', en: 'Once a week' }, light: { ky: 'Жарык жарым көлөкө', ru: 'Яркий рассеянный свет', en: 'Bright indirect light' }, description: { ky: 'Ийри жалбырактуу тропикалык өсүмдүк.', ru: 'Тропическое растение с крупными листьями.', en: 'A tropical plant with large leaves.' }, temperature: '18–26°C', humidity: 'Средняя' },
  { id: 'rose', name: { ky: 'Роза', ru: 'Роза', en: 'Rose' }, scientificName: 'Rosa', category: { ky: 'Гүлдөр', ru: 'Цветы', en: 'Flowers' }, categoryKey: 'flower', image: '/plants/rose.jpg', water: { ky: '2-3 күндө 1 жолу', ru: 'Через 2-3 дня', en: 'Every 2-3 days' }, light: { ky: 'Күн нуру', ru: 'Солнечный свет', en: 'Full sunlight' }, description: { ky: 'Көркөм гүлдүү өсүмдүк.', ru: 'Красивое цветочное растение.', en: 'A beautiful flowering plant.' }, temperature: '15–24°C', humidity: 'Средняя' },
  { id: 'sunflower', name: { ky: 'Күн карама', ru: 'Подсолнух', en: 'Sunflower' }, scientificName: 'Helianthus annuus', category: { ky: 'Гүлдөр', ru: 'Цветы', en: 'Flowers' }, categoryKey: 'flower', image: '/plants/sunflower.jpg', water: { ky: 'Жетилгенде байкоо', ru: 'Поливать по мере высыхания', en: 'Water when dry' }, light: { ky: 'Толук күн нуру', ru: 'Прямое солнце', en: 'Full sun' }, description: { ky: 'Күнгө караган чоң гүл.', ru: 'Крупный солнечный цветок.', en: 'A tall sun-loving flower.' }, temperature: '18–30°C', humidity: 'Средняя' },
  { id: 'dahlia', name: { ky: 'Георгина', ru: 'Георгина', en: 'Dahlia' }, scientificName: 'Dahlia', category: { ky: 'Гүлдөр', ru: 'Цветы', en: 'Flowers' }, categoryKey: 'flower', image: '/plants/dahlia.jpg', water: { ky: 'Жумада 1-2 жолу', ru: '1-2 раза в неделю', en: '1-2 times weekly' }, light: { ky: 'Күн нуру', ru: 'Солнце', en: 'Sunny' }, description: { ky: 'Жайкы көп түстүү гүл.', ru: 'Яркий летний цветок.', en: 'A colorful summer flower.' }, temperature: '16–24°C', humidity: 'Средняя' },
  { id: 'tulip', name: { ky: 'Жоогазын', ru: 'Тюльпан', en: 'Tulip' }, scientificName: 'Tulipa', category: { ky: 'Гүлдөр', ru: 'Цветы', en: 'Flowers' }, categoryKey: 'flower', image: '/plants/tulip.jpg', water: { ky: 'Топурак кургакта', ru: 'При высыхании почвы', en: 'When soil is dry' }, light: { ky: 'Жарык күн нуру', ru: 'Яркий свет', en: 'Bright light' }, description: { ky: 'Көктөм гүлү.', ru: 'Весенний цветок.', en: 'A spring flower.' }, temperature: '10–18°C', humidity: 'Средняя' },
  { id: 'calathea', name: { ky: 'Калатея', ru: 'Калатея', en: 'Calathea' }, scientificName: 'Goeppertia', category: { ky: 'Үй өсүмдүгү', ru: 'Комнатное растение', en: 'Houseplant' }, categoryKey: 'indoor', image: '/plants/calathea.jpg', water: { ky: 'Топуракты бир аз нымдуу кармаңыз', ru: 'Поддерживайте лёгкую влажность грунта', en: 'Keep the mix lightly moist' }, light: { ky: 'Жаркын чачыранды жарык', ru: 'Яркий рассеянный свет', en: 'Bright indirect light' }, description: { ky: 'Оймо жалбырактуу тропикалык өсүмдүк.', ru: 'Тропическое растение с узорными листьями.', en: 'A tropical plant with patterned foliage.' }, temperature: '18–27°C', humidity: '60–80%' },
  { id: 'echeveria', name: { ky: 'Эхеверия', ru: 'Эхеверия', en: 'Echeveria' }, scientificName: 'Echeveria', category: { ky: 'Суккулент', ru: 'Суккулент', en: 'Succulent' }, categoryKey: 'succulent', image: '/plants/echeveria.jpg', water: { ky: 'Топурак толук кургаганда', ru: 'После полного просыхания грунта', en: 'After the mix dries completely' }, light: { ky: 'Жаркын күн нуру', ru: 'Яркий солнечный свет', en: 'Bright sunlight' }, description: { ky: 'Жалбырактары розетка болуп өскөн күн сүйүүчү суккулент.', ru: 'Светолюбивый суккулент с розеткой листьев.', en: 'A sun-loving succulent with rosettes of leaves.' }, temperature: '18–27°C', humidity: 'Төмөн' },
  { id: 'ficus-lyrata', name: { ky: 'Лира жалбырактуу фикус', ru: 'Фикус лирата', en: 'Fiddle-leaf fig' }, scientificName: 'Ficus lyrata', category: { ky: 'Үй өсүмдүгү', ru: 'Комнатное растение', en: 'Houseplant' }, categoryKey: 'indoor', image: '/plants/ficus-lyrata.jpg', water: { ky: 'Үстүңкү катмар кургаганда', ru: 'Когда подсохнет верхний слой', en: 'When the top layer dries' }, light: { ky: 'Жаркын чачыранды жарык', ru: 'Яркий рассеянный свет', en: 'Bright filtered light' }, description: { ky: 'Чоң лира сымал жалбырактуу тропикалык дарак.', ru: 'Тропическое дерево с крупными лировидными листьями.', en: 'A tropical tree with large, fiddle-shaped leaves.' }, temperature: '18–27°C', humidity: '40–60%' },
  { id: 'impatiens', name: { ky: 'Бальзамин', ru: 'Бальзамин', en: 'Impatiens' }, scientificName: 'Impatiens', category: { ky: 'Гүлдөр', ru: 'Цветы', en: 'Flowers' }, categoryKey: 'flower', image: '/plants/impatiens.jpg', water: { ky: 'Бир калыпта нымдуу кармаңыз', ru: 'Поддерживайте равномерную влажность', en: 'Keep evenly moist' }, light: { ky: 'Жаркын көлөкө', ru: 'Светлая тень', en: 'Bright shade' }, description: { ky: 'Көлөкөлүү жерде көп гүлдөгөн өсүмдүк.', ru: 'Обильно цветёт в светлой тени.', en: 'A prolific bloomer for bright shade.' }, temperature: '18–25°C', humidity: 'Орточодон жогору' },
  { id: 'kalanchoe', name: { ky: 'Каланхоэ', ru: 'Каланхоэ', en: 'Kalanchoe' }, scientificName: 'Kalanchoe blossfeldiana', category: { ky: 'Гүлдүү суккулент', ru: 'Цветущий суккулент', en: 'Flowering succulent' }, categoryKey: 'succulent', image: '/plants/kalanchoe.jpg', water: { ky: 'Топурак кургаганда', ru: 'После просыхания грунта', en: 'After the mix dries' }, light: { ky: 'Жаркын жарык', ru: 'Яркий свет', en: 'Bright light' }, description: { ky: 'Узак гүлдөгөн, сууну жалбырагында сактаган өсүмдүк.', ru: 'Долгоцветущее растение, запасающее воду в листьях.', en: 'A long-flowering plant that stores water in its leaves.' }, temperature: '18–24°C', humidity: 'Кадимки' },
  { id: 'peperomia', name: { ky: 'Пеперомия', ru: 'Пеперомия', en: 'Peperomia' }, scientificName: 'Peperomia', category: { ky: 'Үй өсүмдүгү', ru: 'Комнатное растение', en: 'Houseplant' }, categoryKey: 'indoor', image: '/plants/peperomia.jpg', water: { ky: 'Топурактын жарымы кургаганда', ru: 'Когда просохнет половина грунта', en: 'When half the mix has dried' }, light: { ky: 'Орточо чачыранды жарык', ru: 'Средний рассеянный свет', en: 'Medium indirect light' }, description: { ky: 'Чакан жана кам көрүүгө жеңил тропикалык өсүмдүк.', ru: 'Компактное тропическое растение, простое в уходе.', en: 'A compact tropical plant that is easy to care for.' }, temperature: '18–26°C', humidity: 'Кадимки' },
]
