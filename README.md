# Fishing-Charters-Website

Welcome to <em>NY Bad Intentions Fishing Charters!</em> <br>
This website offers fishing charters in Brooklyn, NY. Licensed captain Myles and his friend Yasha will guide you through Brooklyn’s coastal waters and show you where the fish are hiding. 


## About Project

This website was created for educational purposes to help me practice my programming skills and gain new knowledge.

## General Sections

- **Home page** — Introduction and short description. 
- **Gallery** — catalog photos (catches, boat and crew). 
- **Pulaski** — Trip to Pulaski, NY.  
- **About** — About Captain Myles.
- **Services** — Offers and types of trips.
- **Price** — Price information.
- **Book a Charter** — Booking a trip through a form connected to a Telegram bot (via a small server-side API, so the bot token is never exposed in the browser). As soon as a customer fills out the form and clicks the “Submit Request” button, I receive a notification on Telegram with all the information the user entered and submitted. 
- **Contact** — Phone number, Instagram page and address. 

## Technology

- HTML
- CSS
- JavaScript
- Responsive design
- Telegram Bot
- Node.js (tiny server, no dependencies) + Docker

## Website Link 

You can open the website here:

→ **[Open](https://nybadintentions.gelashvili.pro)** ←


## Running with Docker (TrueNAS)

The site runs as one container: `server.js` serves the pages and handles
`POST /api/booking`, which forwards the request to Telegram. The bot token
lives only in a `.env` file on the server and is never committed or sent to the browser.

1. Copy the project folder (with your photos next to `index.html`) to the NAS.
2. Create `.env` from the template and fill in the bot token and chat ID:
   ```bash
   cp .env.example .env
   ```
3. Build and start:
   ```bash
   docker compose up -d --build
   ```
4. Point your reverse proxy / tunnel at port `8080`.

After changing site files, run `docker compose up -d --build` again.
