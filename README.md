# MULESCOPE
**AI-Powered Cross-Bank Mule Account Detection & Network Intelligence Platform**

> **Academic Design Thinking & Innovation Prototype**  
> Uses 100% synthetic banking data across 5 fictional banks. Does not connect to any real banking system or claim RBI integration.

---

## Key Capabilities

1. **Synthetic Multi-Bank Data Engine**
   - 5 fictional banks (`ANB`, `VTB`, `HMB`, `CFB`, `SCB`)
   - 5,000 synthetic accounts & 20,500+ initial synthetic transactions
   - 7 injected mule & layering patterns: Rapid Pass-Through, Fan-In, Fan-Out, Multi-Hop Layering, Circular Flow, Dormant Activation, and Cross-Bank Chains
2. **Hybrid Risk Scoring & Graph Analytics (`NetworkX`)**
   - Behavioral velocity, flow-through ratio, turnaround latency, temporal bursts (1m / 5m / 10m), in-degree/out-degree, 2-hop reachability, cycle detection, and neighbor risk propagation
   - Explainable 0–100 risk scores (`Low`, `Medium`, `High`, `Critical`)
3. **Interactive Network Explorer (`React Flow`)**
   - Multi-hop (2-hop, 3-hop, 4-hop) cross-bank graph visualization with zoom, pan, drag, minimap, bank/time filters, 7 scenario presets, and suspicious path explanations
4. **Live Transaction Monitor & Scenario Simulator**
   - Start, Pause, Resume, Reset controls with 3 live scenarios: *Normal Banking Activity*, *Rapid Mule Network*, and *Cross-Bank Layering*
5. **Time-Based ML Benchmarking**
   - Chronological train/test split (no future leakage) comparing Rule-Based, Logistic Regression, Random Forest / XGBoost, Graph Analytics, and Hybrid Engine (plus optional PyTorch Geometric GraphSAGE status)
6. **Investigation, Alerts, Cases & Analytics**
   - Account forensic dossier, alert triage & case escalation, CSV/JSON report export, and dark/light theme settings

---

## Demo Credentials

- **Email:** `analyst@mulescope.ai`
- **Password:** `demo1234`
- *(Or click **Instant Demo Login** on the login screen)*

---

## Local Setup & Running

### 1. Backend (Python + FastAPI)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
API docs will be available at `http://127.0.0.1:8000/docs`.

### 2. Frontend (React + TypeScript + Vite)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.
