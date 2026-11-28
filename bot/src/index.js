import { Bot, session } from 'grammy';
import { backendClient } from './backendClient.js';
import {
  airlinesSubmenuKeyboard,
  airportsSubmenuKeyboard,
  backToMainKeyboard,
  cancelKeyboard,
  flightsSubmenuKeyboard,
  mainMenuKeyboard,
  nearbySubmenuKeyboard,
  ticketsKeyboard
} from './keyboards.js';
import {
  sendAirline,
  sendAirportFull,
  sendAirportLight,
  sendFlightSummary,
  sendFlightTrack,
  sendLiveByBounds,
  sendLiveByFlight,
  sendLiveCount,
  sendUsageReport
} from './handlers.js';

const token = process.env.TELEGRAM_BOT_TOKEN;

const MAIN_MENU_TEXT = '✈️ Радар рейсов Flightradar24\nВыберите нужный раздел в меню ниже:';

if (!token || token === 'your_token_here') {
  console.log('TELEGRAM_BOT_TOKEN not set. Bot running in standby mode.');
  setInterval(() => {}, 60000);
} else {
  const bot = new Bot(token);

  // Подключаем сессии для пошаговых диалогов
  bot.use(
    session({
      initial: () => ({ step: 'IDLE' })
    })
  );

  // Регистрируем постоянную кнопку "≡ Меню" слева от поля ввода
  bot.api
    .setMyCommands([
      { command: 'start', description: 'Главное меню' },
      { command: 'help', description: 'Справка по командам' },
      { command: 'usage', description: 'Расход кредитов API' }
    ])
    .catch((err) => console.error('Failed to set bot commands:', err));

  // --- Слэш-команды (сохранён весь прежний функционал) ---
  bot.command('start', async (ctx) => {
    ctx.session.step = 'IDLE';
    try {
      const health = await backendClient.getHealth();
      await ctx.reply(
        `Бот на связи! (Backend: ${health.status} | FR24: ${health.fr24Configured ? 'да' : 'нет'})\n\n${MAIN_MENU_TEXT}`,
        { reply_markup: mainMenuKeyboard }
      );
    } catch {
      await ctx.reply(`Бот работает, но бэкенд пока недоступен.\n\n${MAIN_MENU_TEXT}`, {
        reply_markup: mainMenuKeyboard
      });
    }
  });

  bot.command('help', async (ctx) => {
    ctx.session.step = 'IDLE';
    await ctx.reply(
      'Используйте интерактивные кнопки в /start или быстрые команды:\n' +
        '/airport ESSA — краткая инфо об аэропорте\n' +
        '/airport_full OMDB — подробная инфо об аэропорте\n' +
        '/airline AFL — инфо об авиакомпании\n' +
        '/flight EK184 — сводка по рейсу\n' +
        '/live AF1463 — позиция рейса в воздухе\n' +
        '/count 50.682,46.218,14.422,22.243 — кол-во бортов в зоне\n' +
        '/track 34242a02 — трек полёта по ID\n' +
        '/usage — расход кредитов API',
      { reply_markup: mainMenuKeyboard }
    );
  });

  bot.command('airport', async (ctx) => {
    const code = ctx.match?.trim();
    if (!code) return ctx.reply('Укажите код аэропорта, например: /airport ESSA');
    await sendAirportLight(ctx, code);
  });

  bot.command('airport_full', async (ctx) => {
    const code = ctx.match?.trim();
    if (!code) return ctx.reply('Укажите код аэропорта, например: /airport_full OMDB');
    await sendAirportFull(ctx, code);
  });

  bot.command('airline', async (ctx) => {
    const icao = ctx.match?.trim();
    if (!icao) return ctx.reply('Укажите ICAO код авиакомпании, например: /airline AFL');
    await sendAirline(ctx, icao);
  });

  bot.command('flight', async (ctx) => {
    const flight = ctx.match?.trim();
    if (!flight) return ctx.reply('Укажите номер рейса, например: /flight EK184');
    await sendFlightSummary(ctx, flight);
  });

  bot.command('live', async (ctx) => {
    const flight = ctx.match?.trim();
    if (!flight) return ctx.reply('Укажите номер рейса, например: /live AF1463');
    await sendLiveByFlight(ctx, flight);
  });

  bot.command('count', async (ctx) => {
    const bounds = ctx.match?.trim();
    if (!bounds) return ctx.reply('Укажите границы: /count 50.682,46.218,14.422,22.243');
    await sendLiveCount(ctx, bounds);
  });

  bot.command('track', async (ctx) => {
    const flightId = ctx.match?.trim();
    if (!flightId) return ctx.reply('Укажите fr24_id рейса, например: /track 34242a02');
    await sendFlightTrack(ctx, flightId);
  });

  bot.command('usage', async (ctx) => {
    await sendUsageReport(ctx, false);
  });

  // --- Навигация по Inline-кнопкам главного меню и подменю ---
  bot.callbackQuery('menu:main', async (ctx) => {
    ctx.session.step = 'IDLE';
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(MAIN_MENU_TEXT, { reply_markup: mainMenuKeyboard });
  });

  bot.callbackQuery('menu:flights', async (ctx) => {
    ctx.session.step = 'IDLE';
    await ctx.answerCallbackQuery();
    await ctx.editMessageText('✈️ Раздел «Поиск рейса»\nВыберите способ поиска:', {
      reply_markup: flightsSubmenuKeyboard
    });
  });

  bot.callbackQuery('menu:airports', async (ctx) => {
    ctx.session.step = 'IDLE';
    await ctx.answerCallbackQuery();
    await ctx.editMessageText('🏢 Раздел «Аэропорты»\nВыберите режим или быстрый пример:', {
      reply_markup: airportsSubmenuKeyboard
    });
  });

  bot.callbackQuery('menu:airlines', async (ctx) => {
    ctx.session.step = 'AWAITING_AIRLINE_ICAO';
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(
      '🛫 Введите 3-буквенный ICAO-код авиакомпании (например, AFL или UAE) либо выберите пример:',
      { reply_markup: airlinesSubmenuKeyboard }
    );
  });

  bot.callbackQuery('menu:nearby', async (ctx) => {
    ctx.session.step = 'AWAITING_BOUNDS_OR_LOCATION';
    await ctx.answerCallbackQuery();
    await ctx.editMessageText(
      '🌍 Поиск самолётов рядом\n' +
        '1. Отправьте свою геолокацию (через скрепку 📎 ➔ Геопозиция);\n' +
        '2. Или введите координаты квадрата north,south,west,east;\n' +
        '3. Или нажмите тестовую зону ниже:',
      { reply_markup: nearbySubmenuKeyboard }
    );
  });

  bot.callbackQuery('menu:usage', async (ctx) => {
    ctx.session.step = 'IDLE';
    await ctx.answerCallbackQuery();
    await sendUsageReport(ctx, true);
  });

  // --- Сценарий «Авиабилеты» ---
  bot.callbackQuery('menu:tickets', async (ctx) => {
    ctx.session.step = 'AWAITING_TICKETS_DATA';
    await ctx.answerCallbackQuery('Доступные авиабилеты');
    await ctx.editMessageText('Здесь скоро будут выгодные авиабилеты для Вас', {
      reply_markup: ticketsKeyboard
    });
  });

  bot.callbackQuery('action:buy_ticket', async (ctx) => {
    ctx.session.step = 'IDLE';
    await ctx.answerCallbackQuery();
    await ctx.editMessageText('Стараемся сделать как можно лучше!', {
      reply_markup: backToMainKeyboard
    });
  });

  // --- Переход в режим ожидания текстового ввода (пошаговые сценарии) ---
  bot.callbackQuery('action:flight_summary', async (ctx) => {
    ctx.session.step = 'AWAITING_FLIGHT_SUMMARY';
    await ctx.answerCallbackQuery();
    await ctx.editMessageText('🔍 Введите номер рейса (например, EK184 или SU100):', {
      reply_markup: cancelKeyboard
    });
  });

  bot.callbackQuery('action:flight_live', async (ctx) => {
    ctx.session.step = 'AWAITING_FLIGHT_LIVE';
    await ctx.answerCallbackQuery();
    await ctx.editMessageText('📡 Введите номер рейса для поиска в воздухе (например, AF1463):', {
      reply_markup: cancelKeyboard
    });
  });

  bot.callbackQuery('action:flight_track', async (ctx) => {
    ctx.session.step = 'AWAITING_TRACK_ID';
    await ctx.answerCallbackQuery();
    await ctx.editMessageText('🗺 Введите внутренний fr24_id рейса (например, 34242a02):', {
      reply_markup: cancelKeyboard
    });
  });

  bot.callbackQuery('action:airport_light', async (ctx) => {
    ctx.session.step = 'AWAITING_AIRPORT_LIGHT';
    await ctx.answerCallbackQuery();
    await ctx.editMessageText('📋 Введите код аэропорта IATA или ICAO (например, ESSA или OMDB):', {
      reply_markup: cancelKeyboard
    });
  });

  bot.callbackQuery('action:airport_full', async (ctx) => {
    ctx.session.step = 'AWAITING_AIRPORT_FULL';
    await ctx.answerCallbackQuery();
    await ctx.editMessageText('📑 Введите код аэропорта для полной карточки (например, OMDB):', {
      reply_markup: cancelKeyboard
    });
  });

  // --- Быстрые действия по нажатию на кнопки-примеры и связанные карточки ---
  bot.callbackQuery(/^quick:airport:(.+)$/, async (ctx) => {
    ctx.session.step = 'IDLE';
    await ctx.answerCallbackQuery();
    await sendAirportLight(ctx, ctx.match[1]);
  });

  bot.callbackQuery(/^quick:airport_full:(.+)$/, async (ctx) => {
    ctx.session.step = 'IDLE';
    await ctx.answerCallbackQuery();
    await sendAirportFull(ctx, ctx.match[1]);
  });

  bot.callbackQuery(/^quick:airline:(.+)$/, async (ctx) => {
    ctx.session.step = 'IDLE';
    await ctx.answerCallbackQuery();
    await sendAirline(ctx, ctx.match[1]);
  });

  bot.callbackQuery(/^quick:live:(.+)$/, async (ctx) => {
    ctx.session.step = 'IDLE';
    await ctx.answerCallbackQuery();
    await sendLiveByFlight(ctx, ctx.match[1]);
  });

  bot.callbackQuery(/^quick:track:(.+)$/, async (ctx) => {
    ctx.session.step = 'IDLE';
    await ctx.answerCallbackQuery();
    await sendFlightTrack(ctx, ctx.match[1]);
  });

  bot.callbackQuery(/^quick:count:(.+)$/, async (ctx) => {
    ctx.session.step = 'IDLE';
    await ctx.answerCallbackQuery();
    await sendLiveCount(ctx, ctx.match[1]);
  });

  bot.callbackQuery(/^quick:live_bounds:(.+)$/, async (ctx) => {
    ctx.session.step = 'IDLE';
    await ctx.answerCallbackQuery();
    await sendLiveByBounds(ctx, ctx.match[1]);
  });

  // --- Обработка геолокации (для сценария «Самолёты рядом») ---
  bot.on('message:location', async (ctx) => {
    const { latitude, longitude } = ctx.message.location;
    ctx.session.step = 'IDLE';
    const north = (latitude + 1.0).toFixed(3);
    const south = (latitude - 1.0).toFixed(3);
    const west = (longitude - 1.5).toFixed(3);
    const east = (longitude + 1.5).toFixed(3);
    const bounds = `${north},${south},${west},${east}`;
    await sendLiveCount(ctx, bounds);
  });

  // --- Обработка обычного текста в зависимости от текущего шага диалога ---
  bot.on('message:text', async (ctx) => {
    const text = ctx.message.text.trim();


 if (text.startsWith('/')) return;
const step = ctx.session.step;
ctx.session.step = 'IDLE';
switch (step) {
case 'AWAITING_FLIGHT_SUMMARY':
return sendFlightSummary(ctx, text);
case 'AWAITING_FLIGHT_LIVE':
return sendLiveByFlight(ctx, text);
case 'AWAITING_TRACK_ID':
return sendFlightTrack(ctx, text);
case 'AWAITING_AIRPORT_LIGHT':
return sendAirportLight(ctx, text);
case 'AWAITING_AIRPORT_FULL':
return sendAirportFull(ctx, text);
case 'AWAITING_AIRLINE_ICAO':
return sendAirline(ctx, text);
case 'AWAITING_BOUNDS_OR_LOCATION':
return sendLiveCount(ctx, text);
default:
return ctx.reply('Выберите действие в меню:', { reply_markup: mainMenuKeyboard });
}
});
bot.catch((err) => {
console.error('Telegram Bot error:', err.error);
});
bot.start();
console.log('Telegram bot started via Long Polling');
}   