import { pool } from '../db/postgres.js';
import { fr24Client } from '../clients/fr24Client.js';
import { config } from '../config/env.js';

async function sendTelegramMessage(chatId, text) {
  const token = config.telegramBotToken;
  if (!token || token === 'your_token_here') return;

  const url = 'https://api.' + 'telegram.org' + '/bot' + token + '/sendMessage';

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text })
    });
    if (!res.ok) {
      const errBody = await res.text();
      console.error(`Telegram notify failed for ${chatId}: ${res.status} ${errBody}`);
    }
  } catch (err) {
    console.error(`Telegram notify network error for ${chatId}:`, err.message);
  }
}

export async function checkFavoriteFlightsOnce() {
  if (!pool || !config.fr24.token || config.fr24.token === 'your_fr24_token_here') {
    return;
  }

  try {
    const subsRes = await pool.query(
      `SELECT id, telegram_id, item_code, last_known_status
       FROM user_favorites
       WHERE item_type = 'flight' AND notify_enabled = TRUE`
    );

    const subs = subsRes.rows;
    if (!subs.length) return;

    // Собираем уникальные коды рейсов, чтобы сделать минимум запросов в FR24
    const uniqueCodes = [...new Set(subs.map((s) => s.item_code.toUpperCase()))];

    // FR24 принимает до 15 рейсов в одном запросе через запятую
    const chunks = [];
    for (let i = 0; i < uniqueCodes.length; i += 15) {
      chunks.push(uniqueCodes.slice(i, i + 15));
    }

    const activeFlightsMap = new Map();

    for (const chunk of chunks) {
      try {
        const raw = await fr24Client.getLivePositionsLight({
          flights: chunk.join(','),
          limit: 30
        });
        for (const item of raw.data || []) {
          const codeKey = (item.flight || item.callsign || '').toUpperCase();
          if (codeKey) {
            activeFlightsMap.set(codeKey, item);
          }
          // Также сопоставим по запрошенному коду из чанка (если совпал callsign)
          for (const reqCode of chunk) {
            if (item.callsign && item.callsign.toUpperCase().startsWith(reqCode)) {
              activeFlightsMap.set(reqCode, item);
            }
          }
        }
      } catch (err) {
        console.error('Flight notifier FR24 batch error:', err.message);
      }
    }

    for (const sub of subs) {
      const code = sub.item_code.toUpperCase();
      const liveItem = activeFlightsMap.get(code);
      const currentStatus = liveItem ? 'in_air' : 'on_ground';
      const prevStatus = sub.last_known_status;

      if (prevStatus !== currentStatus) {
        await pool.query(
          'UPDATE user_favorites SET last_known_status = $1, last_checked_at = NOW() WHERE id = $2',
          [currentStatus, sub.id]
        );

        // Уведомление о ВЗЛЁТЕ (стал in_air)
        if (currentStatus === 'in_air') {
          const alt = liveItem.alt ? Math.round(liveItem.alt * 0.3048) : 0;
          const speed = liveItem.gspeed ? Math.round(liveItem.gspeed * 1.852) : 0;
          const msg =
            '🛫 Рейс ' + code + ' в воздухе!\n' +
            'Высота: ' + alt + ' м | Скорость: ' + speed + ' км/ч | Курс: ' + (liveItem.track ?? '—') + '°\n' +
            'Координаты: [' + liveItem.lat + ', ' + liveItem.lon + ']';
          await sendTelegramMessage(sub.telegram_id, msg);
        }

        // Уведомление о ПОСАДКЕ (был in_air, теперь исчез с радара)
        if (prevStatus === 'in_air' && currentStatus === 'on_ground') {
          const msg = '🛬 Рейс ' + code + ' совершил посадку (или завершил полёт).';
          await sendTelegramMessage(sub.telegram_id, msg);
        }
      } else {
        await pool.query('UPDATE user_favorites SET last_checked_at = NOW() WHERE id = $1', [sub.id]);
      }
    }
  } catch (err) {
    console.error('Flight notifier worker error:', err.message);
  }
}

export function startFlightNotifier() {
  const intervalMs = config.notifyIntervalMinutes * 60 * 1000;
  console.log(`Flight notifier scheduled every ${config.notifyIntervalMinutes} minutes`);

  // Первая проверка через 30 секунд после запуска сервера, далее каждые 20 минут
  setTimeout(() => {
    checkFavoriteFlightsOnce();
  }, 30 * 1000);

  setInterval(() => {
    checkFavoriteFlightsOnce();
  }, intervalMs);
}
