'use strict';

// Minimal web server for the site:
//  - serves the static files from ./public
//  - POST /api/booking forwards booking requests to Telegram
// The Telegram token is read from the environment and never reaches the browser.
// No npm dependencies (Node 18+ built-ins only).

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = parseInt(process.env.PORT || '8080', 10);
const PUBLIC_DIR = path.resolve(process.env.PUBLIC_DIR || path.join(__dirname, 'public'));
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const CHAT_ID = process.env.TELEGRAM_CHAT_ID || '';
// Set TRUST_PROXY=true when running behind a reverse proxy / Cloudflare tunnel
// so rate limiting uses the real client IP instead of the proxy's IP.
const TRUST_PROXY = /^(1|true|yes)$/i.test(process.env.TRUST_PROXY || '');

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_LIMIT_MAX = 5;                     // requests per IP per window
const MAX_BODY_BYTES = 10 * 1024;

if (!BOT_TOKEN || !CHAT_ID) {
    console.warn('WARNING: TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not set; bookings will fail.');
}

const SERVICES = {
    'private-inshore-trip': 'Private Inshore Trip',
    'private-offshore-trip': 'Private Offshore Trip'
};

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm',
    '.woff2': 'font/woff2',
    '.txt': 'text/plain; charset=utf-8'
};

const SECURITY_HEADERS = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'SAMEORIGIN'
};

// ---------- rate limiting ----------
const hits = new Map();

function clientIp(req) {
    if (TRUST_PROXY) {
        const cf = req.headers['cf-connecting-ip'];
        if (cf) return String(cf).trim();
        const xff = req.headers['x-forwarded-for'];
        if (xff) return String(xff).split(',')[0].trim();
    }
    return req.socket.remoteAddress || 'unknown';
}

function rateLimited(ip) {
    const now = Date.now();
    const recent = (hits.get(ip) || []).filter(t => now - t < RATE_LIMIT_WINDOW_MS);
    if (recent.length >= RATE_LIMIT_MAX) {
        hits.set(ip, recent);
        return true;
    }
    recent.push(now);
    hits.set(ip, recent);
    return false;
}

setInterval(() => {
    const now = Date.now();
    for (const [ip, times] of hits) {
        if (times.every(t => now - t >= RATE_LIMIT_WINDOW_MS)) hits.delete(ip);
    }
}, RATE_LIMIT_WINDOW_MS).unref();

// ---------- helpers ----------
function sendJson(res, status, obj) {
    res.writeHead(status, {
        ...SECURITY_HEADERS,
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
    });
    res.end(JSON.stringify(obj));
}

function readBody(req) {
    return new Promise((resolve, reject) => {
        let size = 0;
        const chunks = [];
        req.on('data', chunk => {
            size += chunk.length;
            if (size > MAX_BODY_BYTES) {
                reject(Object.assign(new Error('Payload too large'), { status: 413 }));
                req.destroy();
                return;
            }
            chunks.push(chunk);
        });
        req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        req.on('error', reject);
    });
}

function str(v, max) {
    return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

function validateBooking(b) {
    const name = str(b.name, 100);
    const phone = str(b.phone, 30);
    const service = str(b.service, 50);
    const date = str(b.date, 10);
    const people = parseInt(b.people, 10);
    const message = str(b.message, 1000);

    if (!name) return { error: 'Please enter your name.' };
    if (!/^[0-9+()\-.\s]{7,30}$/.test(phone)) return { error: 'Please enter a valid phone number.' };
    if (!SERVICES[service]) return { error: 'Please choose a service.' };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date))) return { error: 'Please choose a valid date.' };
    if (!Number.isInteger(people) || people < 1 || people > 6) return { error: 'Number of people must be 1–6.' };

    return { value: { name, phone, service: SERVICES[service], date, people, message } };
}

async function sendToTelegram(b) {
    const text =
        '📋 New Booking Request\n' +
        `👤 Name: ${b.name}\n` +
        `📞 Phone: ${b.phone}\n` +
        `🎣 Service: ${b.service}\n` +
        `📅 Date: ${b.date}\n` +
        `👥 People: ${b.people}\n` +
        (b.message ? `💬 Notes: ${b.message}` : '');

    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: CHAT_ID, text }),
        signal: AbortSignal.timeout(10000)
    });
    const data = await res.json().catch(() => ({}));
    if (!data.ok) {
        // Log Telegram's reason server-side only; never echo it to the visitor.
        throw new Error(`Telegram API error: ${data.description || res.status}`);
    }
}

// ---------- handlers ----------
async function handleBooking(req, res) {
    const ip = clientIp(req);
    if (rateLimited(ip)) {
        return sendJson(res, 429, { ok: false, error: 'Too many requests. Please try again later or call us.' });
    }

    let body;
    try {
        body = JSON.parse(await readBody(req));
    } catch (err) {
        return sendJson(res, err.status || 400, { ok: false, error: 'Invalid request.' });
    }
    if (!body || typeof body !== 'object') {
        return sendJson(res, 400, { ok: false, error: 'Invalid request.' });
    }

    // Honeypot: real visitors never fill the hidden "website" field.
    if (str(body.website, 200)) {
        return sendJson(res, 200, { ok: true });
    }

    const { error, value } = validateBooking(body);
    if (error) return sendJson(res, 400, { ok: false, error });

    try {
        await sendToTelegram(value);
        sendJson(res, 200, { ok: true });
    } catch (err) {
        const reason = err.cause ? `${err.message} (${err.cause.code || err.cause.message})` : err.message;
        console.error(new Date().toISOString(), 'Booking send failed:', reason);
        sendJson(res, 502, { ok: false, error: 'Could not send your request. Please try again or call us.' });
    }
}

function serveStatic(req, res) {
    let urlPath;
    try {
        urlPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch {
        res.writeHead(400, SECURITY_HEADERS);
        return res.end('Bad request');
    }
    if (urlPath.endsWith('/')) urlPath += 'index.html';

    const filePath = path.resolve(PUBLIC_DIR, '.' + urlPath);
    // Block path traversal and dotfiles.
    if (!filePath.startsWith(PUBLIC_DIR + path.sep) || urlPath.split('/').some(p => p.startsWith('.'))) {
        res.writeHead(404, SECURITY_HEADERS);
        return res.end('Not found');
    }

    fs.stat(filePath, (err, stat) => {
        if (err || !stat.isFile()) {
            res.writeHead(404, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8' });
            return res.end('Not found');
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
            ...SECURITY_HEADERS,
            'Content-Type': MIME[ext] || 'application/octet-stream',
            'Content-Length': stat.size,
            'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=86400'
        });
        if (req.method === 'HEAD') return res.end();
        fs.createReadStream(filePath).pipe(res);
    });
}

const server = http.createServer((req, res) => {
    const pathname = req.url.split('?')[0];

    if (pathname === '/api/booking') {
        if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
        return handleBooking(req, res).catch(err => {
            console.error('Unexpected error:', err);
            sendJson(res, 500, { ok: false, error: 'Server error.' });
        });
    }
    if (pathname === '/healthz') return sendJson(res, 200, { ok: true });

    if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, SECURITY_HEADERS);
        return res.end('Method not allowed');
    }
    serveStatic(req, res);
});

// On startup, check the Telegram settings so problems show up in `docker logs`.
async function checkTelegram() {
    if (!BOT_TOKEN || !CHAT_ID) return;
    try {
        const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getMe`, {
            signal: AbortSignal.timeout(10000)
        });
        const data = await res.json().catch(() => ({}));
        if (data.ok) {
            console.log(`Telegram OK: bot @${data.result.username}, chat id ${CHAT_ID}`);
        } else {
            console.error(`Telegram check FAILED: ${data.description || res.status} (check TELEGRAM_BOT_TOKEN in .env)`);
        }
    } catch (err) {
        console.error(`Telegram check FAILED: cannot reach api.telegram.org (${err.cause ? err.cause.code || err.cause.message : err.message})`);
    }
}

server.listen(PORT, () => {
    console.log(`Serving ${PUBLIC_DIR} on port ${PORT}`);
    checkTelegram();
});

process.on('SIGTERM', () => server.close(() => process.exit(0)));
