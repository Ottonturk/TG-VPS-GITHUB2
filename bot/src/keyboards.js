export function buildTicketsMenuKeyboard(publicBaseUrl, user) {
  const base = (publicBaseUrl || '').replace(/\/$/, '');
  const params = new URLSearchParams({
    tg_id: String(user?.id || ''),
    username: String(user?.username || '')
  }).toString();

  // Если PUBLIC_BASE_URL задан — ведём через наш трекер кликов, иначе напрямую на партнёра
  const aviasalesUrl = base
    ? `${base}/api/v1/tickets/go/aviasales?${params}`
    : 'https://aviasales.ru';
  const tripUrl = base
    ? `${base}/api/v1/tickets/go/trip?${params}`
    : 'https://trip.com';
  const yandexUrl = base
    ? `${base}/api/v1/tickets/go/yandex?${params}`
    : 'https://yandex.ru';

  return new InlineKeyboard()
    .url('✈️ Aviasales', aviasalesUrl)
    .url('🌐 Trip.com', tripUrl)
    .row()
    .url('🟡 Яндекс Путешествия', yandexUrl)
    .text('🧭 Pilgrim (Демо)', 'action:pilgrim_start')
    .row()
    .text('🏠 В главное меню', 'menu:main');
}

export const pilgrimTripTypeKeyboard = new InlineKeyboard()
  .text('➡️ Только туда', 'pilgrim:type:one_way')
  .text('🔄 Туда и обратно', 'pilgrim:type:round_trip')
  .row()
  .text('❌ Отмена', 'menu:main');

export const backHomeResultKeyboard = new InlineKeyboard()
  .text('🏠 Вернуться на главную', 'menu:main');
