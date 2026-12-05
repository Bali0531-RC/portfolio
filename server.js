const express = require('express');
const path = require('path');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 9523;

// Discord bot configuration from environment
const DISCORD_BOT_TOKEN = process.env.DISCORD_BOT_TOKEN; // required
const YOUR_DISCORD_USER_ID = process.env.DISCORD_USER_ID; // required

if (!DISCORD_BOT_TOKEN || !YOUR_DISCORD_USER_ID) {
    console.warn('⚠️ Missing DISCORD_BOT_TOKEN or DISCORD_USER_ID in environment. Contact form will fail.');
}

// Security headers
app.use(helmet({
    contentSecurityPolicy: false, // keep simple; static site
    referrerPolicy: { policy: 'no-referrer' }
}));

// Body parsing with size limits
app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: true, limit: '20kb' }));

// Basic rate limit for contact endpoint
const contactLimiter = rateLimit({
    windowMs: 30 * 1000, // 30 seconds
    max: 3, // max 3 requests per window per IP
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: 'Too many requests. Please try again later.' }
});

// v2 is the live site: its files are served from the root (v1 files are no longer routed).
const v2Dir = path.join(__dirname, 'public', 'v2');
app.use(express.static(v2Dir, { maxAge: '1h', etag: true }));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h', etag: true, index: false }));

// Create a single Discord client instance
let discordClient = null;
let discordReadyPromise = null;

function initDiscordClient() {
    if (discordClient || !DISCORD_BOT_TOKEN) return;
    const { Client, GatewayIntentBits } = require('discord.js');

    discordClient = new Client({
        intents: [GatewayIntentBits.Guilds] // sending DMs doesn't require listening to DM events
    });

    discordReadyPromise = new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Discord bot ready timeout')), 10000);
        discordClient.once('ready', () => {
            clearTimeout(timeout);
            console.log('✅ Discord bot is ready!');
            resolve();
        });
    });

    console.log('🔑 Logging in to Discord...');
    discordClient.login(DISCORD_BOT_TOKEN).catch((err) => {
        console.error('💥 Discord login failed:', err);
    });
}

initDiscordClient();

// Discord message sending function using the singleton client
async function sendDiscordMessage(name, email, subject, message) {
    try {
        if (!discordClient || !DISCORD_BOT_TOKEN) {
            throw new Error('Discord client not initialized');
        }

        // Ensure client ready
        if (discordReadyPromise) {
            await discordReadyPromise;
        }

        const user = await discordClient.users.fetch(YOUR_DISCORD_USER_ID);
        const embed = {
            color: 0x00ff88,
            title: '📧 New Portfolio Contact Message',
            fields: [
                { name: '👤 Name', value: name, inline: true },
                { name: '📨 Email', value: email, inline: true },
                { name: '📋 Subject', value: subject, inline: false },
                { name: '💬 Message', value: message.length > 1000 ? message.substring(0, 1000) + '...' : message, inline: false }
            ],
            timestamp: new Date().toISOString(),
            footer: { text: 'Portfolio Contact Form' }
        };

        await user.send({ embeds: [embed] });
        return true;
    } catch (error) {
        console.error('💥 Discord message failed:', error);
        return false;
    }
}

// Contact form endpoint
app.post('/api/contact', contactLimiter, async (req, res) => {
    const { name, email, subject, message, website } = req.body || {};

    // Honeypot: if filled, silently accept to mislead bots
    if (typeof website === 'string' && website.trim() !== '') {
        return res.status(200).json({ success: true, message: 'Message received.' });
    }

    // Basic validation
    if (!name || !email || !subject || !message) {
        return res.status(400).json({ success: false, error: 'All fields are required' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return res.status(400).json({ success: false, error: 'Invalid email address' });
    }

    if (String(name).trim().length < 2 || String(subject).trim().length < 5 || String(message).trim().length < 10) {
        return res.status(400).json({ success: false, error: 'Please provide a more complete message.' });
    }

    // Timeout safeguard
    const timeoutId = setTimeout(() => {
        if (!res.headersSent) {
            res.status(200).json({ success: true, message: 'Message received! Processing in background...' });
        }
    }, 25000);

    try {
        const discordSuccess = await sendDiscordMessage(
            String(name).trim().slice(0, 100).replace(/[<>]/g, ''),
            String(email).trim().slice(0, 100).toLowerCase(),
            String(subject).trim().slice(0, 200).replace(/[<>]/g, ''),
            String(message).trim().slice(0, 2000).replace(/[<>]/g, '')
        );

        clearTimeout(timeoutId);

        if (!res.headersSent) {
            if (discordSuccess) {
                res.json({ success: true, message: "Message sent successfully! I'll get back to you soon." });
            } else {
                res.status(500).json({ success: false, error: 'Failed to send message. Please try again.' });
            }
        }
    } catch (error) {
        clearTimeout(timeoutId);
        if (!res.headersSent) {
            res.status(500).json({ success: false, error: 'Server error. Please try again.' });
        }
    }
});

// Route for the main page
app.get('/', (req, res) => {
    res.sendFile(path.join(v2Dir, 'index.html'));
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ success: false, error: 'Not found' });
});

// Start the server
app.listen(PORT, () => {
    console.log(`🚀 Portfolio server running on http://localhost:${PORT}`);
    console.log(`📁 Serving files from: ${path.join(__dirname, 'public')}`);
    console.log(`🤖 Discord bot integration: ${DISCORD_BOT_TOKEN ? 'ACTIVE' : 'NOT CONFIGURED'}`);
});
