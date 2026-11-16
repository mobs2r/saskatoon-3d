// The anomaly touch (user 09:40): SOME signage reads in Russian, as if this Saskatoon slipped sideways. Selective (seeded by building id):
// common shop words are translated (CAFE -> КАФЕ, BOOKS -> КНИГИ ...), proper names are transliterated so they stay recognisable.
const WORDS = { CAFE: 'КАФЕ', 'CAFÉ': 'КАФЕ', COFFEE: 'КОФЕ', PIZZA: 'ПИЦЦА', BOOKS: 'КНИГИ', BOOK: 'КНИГА', BAR: 'БАР', PUB: 'ПАБ', PHARMACY: 'АПТЕКА', DRUGS: 'АПТЕКА', BANK: 'БАНК',
  RESTAURANT: 'РЕСТОРАН', DELI: 'ГАСТРОНОМ', SHOES: 'ОБУВЬ', CLOTHING: 'ОДЕЖДА', HAIR: 'ПАРИКМАХЕРСКАЯ', SALON: 'САЛОН', VIDEO: 'ВИДЕО', PAWN: 'ЛОМБАРД', LIQUOR: 'ВИНО-ВОДКА',
  GROCERY: 'ПРОДУКТЫ', FOODS: 'ПРОДУКТЫ', FOOD: 'ЕДА', THEATRE: 'ТЕАТР', MARKET: 'РЫНОК', BAKERY: 'ХЛЕБ', TATTOO: 'ТАТУ', FLOWERS: 'ЦВЕТЫ', JUICE: 'СОК', SHOP: 'МАГАЗИН',
  STORE: 'МАГАЗИН', MUSIC: 'МУЗЫКА', RECORDS: 'ПЛАСТИНКИ', GALLERY: 'ГАЛЕРЕЯ', DENTAL: 'СТОМАТОЛОГИЯ', OPTICAL: 'ОПТИКА', SUSHI: 'СУШИ', GRILL: 'ГРИЛЬ', HOUSE: 'ДОМ',
  THE: '', AND: 'И', '&': 'И', OF: '', BIKES: 'ВЕЛОСИПЕДЫ', SPORTS: 'СПОРТ', TOYS: 'ИГРУШКИ', GIFTS: 'ПОДАРКИ', LAUNDRY: 'ПРАЧЕЧНАЯ', CLEANERS: 'ХИМЧИСТКА', BEER: 'ПИВО', WINE: 'ВИНО',
  MEATS: 'МЯСО', BUTCHER: 'МЯСО', ICE: 'ЛЁД', CREAM: 'КРЕМ', TEA: 'ЧАЙ', NAILS: 'МАНИКЮР', PHOTO: 'ФОТО', TAXI: 'ТАКСИ', HOTEL: 'ГОСТИНИЦА', INSURANCE: 'СТРАХОВАНИЕ' };
const DI = [['MC', 'МАК'], ['AY', 'ЕЙ'], ['EY', 'ЕЙ'], ['OU', 'АУ'], ['OW', 'АУ'], ['AU', 'О'], ['SH', 'Ш'], ['CH', 'Ч'], ['TH', 'Т'], ['PH', 'Ф'], ['OO', 'У'], ['EE', 'И'], ['KH', 'Х'], ['YA', 'Я'], ['YU', 'Ю'], ['TS', 'Ц'], ['CK', 'К'], ['QU', 'КВ']];
const SG = { A: 'А', B: 'Б', C: 'К', D: 'Д', E: 'Е', F: 'Ф', G: 'Г', H: 'Х', I: 'И', J: 'ДЖ', K: 'К', L: 'Л', M: 'М', N: 'Н', O: 'О', P: 'П', Q: 'К', R: 'Р', S: 'С', T: 'Т', U: 'У', V: 'В', W: 'В', X: 'КС', Y: 'Й', Z: 'З', "'": 'ь' };
export function translit(w) { let s = w.toUpperCase().replace(/([^AEOU])Y$/, '$1I'), out = ''; for (let i = 0; i < s.length;) { const d = DI.find(([a]) => s.startsWith(a, i)); if (d) { out += d[1]; i += 2; continue; } out += SG[s[i]] ?? s[i]; i++; } return out; }
export function toRussian(name) { return name.split(/(\s+)/).map(t => { if (/^\s+$/.test(t)) return t; const k = t.toUpperCase().replace(/[.,!]/g, ''); if (k in WORDS) return WORDS[k]; return /[A-Za-z]/.test(t) ? translit(t) : t; }).join('').replace(/\s+/g, ' ').trim(); }
const hs = (n) => { let x = Math.sin(n * 91.7 + 13.3) * 43758.5453; return x - Math.floor(x); };
// ~1 sign in 5 flips; never the landmark / hero names passed in keep
export function maybeRussian(name, seed, keep) { if (!name || keep || hs(seed) > 0.2) return name; const r = toRussian(name); return r || name; }
