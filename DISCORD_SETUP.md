# Portfolio Discord Bot Setup

## Discord Bot beállítása

### 1. Discord Bot létrehozása

1. Menj a [Discord Developer Portal](https://discord.com/developers/applications)-ra
2. Kattints a "New Application" gombra
3. Add meg a bot nevét (pl. "Portfolio Contact Bot")
4. A bal oldali menüben kattints a "Bot" opcióra
5. Kattints a "Add Bot" gombra
6. Másold ki a "Token" értéket

### 2. Bot konfigurálása

1. A "Privileged Gateway Intents" szekcióban kapcsold be:
   - MESSAGE CONTENT INTENT (opcionális)
   - SERVER MEMBERS INTENT (opcionális)

### 3. Bot meghívása szerverére (opcionális)

Ha szeretnéd a botot egy szerverre is meghívni:

1. A "OAuth2" > "URL Generator" oldalon válaszd ki:
   - **Scopes**: `bot`
   - **Bot Permissions**: `Send Messages`
2. Másold ki a generált URL-t és nyisd meg böngészőben
3. Válaszd ki a szervert és add hozzá a botot

### 4. User ID megszerzése

1. Discordban kapcsold be a Developer Mode-ot:
   - Settings > Advanced > Developer Mode
2. Jobb klikk a saját profilodra és válaszd a "Copy User ID"-t

### 5. Portfolio konfigurálása

1. Nyisd meg a `server.js` fájlt
2. Cseréld ki a következő értékeket:
   ```javascript
   const DISCORD_BOT_TOKEN = 'IDE_A_BOT_TOKEN';
   const YOUR_DISCORD_USER_ID = 'IDE_A_USER_ID';
   ```

### 6. Szerver indítása

```bash
npm start
```

## Működés

Amikor valaki kitölti a contact formot a weboldalon:
1. Az adatok elküldésre kerülnek a szervernek
2. A szerver Discord bot-on keresztül küld neked egy privát üzenetet
3. A felhasználó visszajelzést kap a sikeres küldésről

## Hibaelhárítás

- **"Cannot find module 'discord.js'"**: Futtasd a `npm install` parancsot
- **"Invalid token"**: Ellenőrizd a bot token-t
- **"Cannot send messages to this user"**: Győződj meg róla, hogy a bot tud privát üzenetet küldeni neked
  - A bot és te is ugyanazon a szerveren vagytok VAGY
  - Engedélyezted a privát üzeneteket ismeretlenektől

## Discord Bot Token biztonsága

⚠️ **FONTOS**: Soha ne commitold a valódi bot token-t git repository-ba!

Használj .env fájlt vagy környezeti változókat:

```javascript
const DISCORD_BOT_TOKEN = process.env.DISCORD_BOT_TOKEN || 'YOUR_DISCORD_BOT_TOKEN_HERE';
const YOUR_DISCORD_USER_ID = process.env.YOUR_DISCORD_USER_ID || 'YOUR_DISCORD_USER_ID_HERE';
```
