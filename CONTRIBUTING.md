# Contributing to OpenHedge

Contributions across quantitative portfolio optimization, new zero-key market data connectors, execution adapters, and agent onboarding protocols are welcome.

## Development Setup

### 1. Python Engine & API Server (Zero Required Dependencies)

```bash
python3 -m openhedge serve
```

Run the end-to-end verification suite:

```bash
python3 -m unittest discover -s tests -v
```

### 2. React Cockpit Frontend (`frontend/`)

The compiled production UI ships inside `openhedge/web/` so users can run OpenHedge with Python alone. When modifying frontend components:

```bash
cd frontend
npm install
npm run dev      # Vite dev server on :5173 proxying /api to :8787
npm run build    # Compiles production bundle into ../openhedge/web
```

## Design Principles

1. **Medium-Frequency Structural Edge Over Toy HFT:** Focus on 8-hour to multi-week dispersion, funding carry, macro convexity, and behavioral smart-money shadows where AI Agents and solo quants hold genuine structural advantages.
2. **Zero-Key First:** Core market feeds and portfolio analytics must work out-of-the-box without mandatory paid API keys.
3. **Combos Over Naked Tickers:** New strategies and agent skills should express beta-aware multi-leg structures with explicit automated OMS exits.
