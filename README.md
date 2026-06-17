# 🎫 FanFare — Dynamic Ticket Pricing System

A full-stack application that dynamically prices sports event and concert tickets in real time using a multi-variable demand formula.

## Architecture

| Layer | Technology |
|-------|-----------|
| **Backend** | Python, FastAPI, SQLAlchemy (async), SQLite (aiosqlite) |
| **Frontend** | React.js, Vite, Tailwind CSS v3, Axios, Lucide React |
| **Pricing Engine** | Custom demand matrix: `P = P_base × (1 + α·F + β·S + γ·V) × Θ × Ω` |

## Quick Start

### 1. Backend
```bash
cd backend
pip install -r requirements.txt
python seed.py          # Seed 6 sample events
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev             # http://localhost:5173
```

## Features

- **Dynamic Pricing Engine**: Prices adjust in real time based on fanbase strength, social buzz, booking velocity, time decay, and seat scarcity.
- **Customer Portal**: Live countdown timers, tier-based booking with availability meters, price surge/drop indicators, and confirmation modals.
- **Admin Dashboard**: Simulation controls to test pricing inputs, visual multiplier charts, and global revenue/occupancy stats.
- **Concurrency-Safe Bookings**: Optimistic locking prevents overselling — no two customers can book the same last seat.
- **Price Guards**: Floor (P_base) and ceiling (3.5 × P_base) ensure prices stay within business bounds.
- **Auto-Closure**: Expired events are automatically closed by a background task.

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/events` | List all events with live prices |
| GET | `/api/events/{id}` | Event detail with tier breakdown |
| POST | `/api/bookings` | Create a booking (concurrency-safe) |
| POST | `/api/events/{id}/simulate` | Admin: simulate pricing inputs |
| GET | `/api/stats` | Admin: global metrics |
| GET | `/api/health` | Health check |

## License

MIT
