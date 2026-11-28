import { InlineKeyboard } from 'grammy';

export const mainMenuKeyboard = new InlineKeyboard()
  .text('✈️ Поиск рейса', 'menu:flights')
  .text('🏢 Аэропорты', 'menu:airports')
  .row()
  .text('🌍 Самолёты рядом', 'menu:nearby')
  .text('🛫 Авиакомпании', 'menu:airlines')
  .row()
  .text('📊 Расход кредитов', 'menu:usage')
  .text('🎫 Авиабилеты', 'menu:tickets');

export const backToMainKeyboard = new InlineKeyboard()
  .text('🏠 В главное меню', 'menu:main');

export const cancelKeyboard = new InlineKeyboard()
  .text('❌ Отмена', 'menu:main');

export const flightsSubmenuKeyboard = new InlineKeyboard()
  .text('🔍 По номеру рейса (EK184)', 'action:flight_summary')
  .row()
  .text('📡 Позиция в воздухе (Live)', 'action:flight_live')
  .row()
  .text('🗺 Трек по ID рейса', 'action:flight_track')
  .row()
  .text('🏠 В главное меню', 'menu:main');

export const airportsSubmenuKeyboard = new InlineKeyboard()
  .text('📋 Краткая справка (ввести код)', 'action:airport_light')
  .row()
  .text('📑 Полная карточка + ВПП', 'action:airport_full')
  .row()
  .text('🇸🇪 ESSA (Стокгольм)', 'quick:airport:ESSA')
  .text('🇦🇪 OMDB (Дубай)', 'quick:airport:OMDB')
  .row()
  .text('🏠 В главное меню', 'menu:main');

export const airlinesSubmenuKeyboard = new InlineKeyboard()
  .text('🇷🇺 AFL (Aeroflot)', 'quick:airline:AFL')
  .text('🇦🇪 UAE (Emirates)', 'quick:airline:UAE')
  .row()
  .text('🏠 В главное меню', 'menu:main');

export const nearbySubmenuKeyboard = new InlineKeyboard()
  .text('🇪🇺 Центр Европы (тест)', 'quick:count:50.682,46.218,14.422,22.243')
  .row()
  .text('🏠 В главное меню', 'menu:main');

export const usageKeyboard = new InlineKeyboard()
  .text('🔄 Обновить', 'menu:usage')
  .text('🏠 В главное меню', 'menu:main');

export const ticketsKeyboard = new InlineKeyboard()
  .text('💵 Купить билет', 'action:buy_ticket')
  .row()
  .text('🏠 В главное меню', 'menu:main');

export function airportResultKeyboard(code, isFull = false) {
  const kb = new InlineKeyboard();
  if (!isFull) {
    kb.text('📑 Полная информация + ВПП', `quick:airport_full:${code}`).row();
  }
  return kb.text('🏠 В главное меню', 'menu:main');
}

export function flightSummaryResultKeyboard(flightCode, fr24Id, destIcao) {
  const kb = new InlineKeyboard();
  if (flightCode && flightCode !== 'N/A') {
    kb.text('📡 Где он сейчас? (Live)', `quick:live:${flightCode}`).row();
  }
  if (fr24Id) {
    kb.text('🗺 Трек полёта', `quick:track:${fr24Id}`).row();
  }
  if (destIcao && destIcao !== 'N/A') {
    kb.text(`🏢 Аэропорт прилёта (${destIcao})`, `quick:airport:${destIcao}`).row();
  }
  return kb.text('🏠 В главное меню', 'menu:main');
}

export function nearbyCountResultKeyboard(bounds) {
  return new InlineKeyboard()
    .text('✈️ Показать первые 5 бортов', `quick:live_bounds:${bounds}`)
    .row()
    .text('🏠 В главное меню', 'menu:main');
}
