# Приёмник заказов (Cloudflare Worker, бесплатно)

Нужен, чтобы форма в мини-приложении передавала боту всё: имя, телефон, область, район, улицу и комментарий.
Пока `docs/worker.txt` пустой, магазин работает в упрощённом режиме (телефон + область + район в форме, остальное в чате бота).

1. https://dash.cloudflare.com → **Workers & Pages** → **Create** → **Create Worker** → имя `shop-orders` → **Deploy**.
2. **Edit code** → удалить всё → вставить содержимое `worker/worker.js` → **Deploy**.
3. **Storage & Databases → KV → Create namespace** → имя `ORDERS`.
4. Worker `shop-orders` → **Settings → Bindings → Add → KV namespace** → переменная `ORDERS` → выбрать namespace `ORDERS` → Save.
5. **Settings → Variables and Secrets → Add** → тип **Secret**, имя `BOT_TOKEN`, значение — токен бота (тот же, что в GitHub secret TELEGRAM_BOT_TOKEN) → Deploy.
6. Скопировать адрес Worker (вида `https://shop-orders.<аккаунт>.workers.dev`) и записать его одной строкой в файл `docs/worker.txt`.

Безопасность: заказ принимается только с валидной подписью Telegram (initData), хранится 24 часа и удаляется после того, как бот его забрал; забрать может только бот (по хешу токена).
