# Tradeoff Analysis Web App

Single-page Flask + Bootstrap application to compare three bioreactor designs: Rocker, Twin, and Ebb across Economic, Power, Risk, Safety, and Mobility criteria.

## Features
- Dynamic tables with add/delete rows.
- Automatic calculations per table.
- LocalStorage persistence (no server DB).
- Import / Export JSON.
- Sticky summary bar (cost, power, weight).

## Run Locally
```bash
python -m venv .venv
# Windows PowerShell
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```
Visit: http://127.0.0.1:8000

## JSON Structure
Each design has 5 arrays: economic, power, risk, safety, mobility.

## License
MIT (add if desired)
