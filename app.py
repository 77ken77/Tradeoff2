from flask import Flask, render_template, send_file, request, jsonify
from io import BytesIO
import json

app = Flask(__name__)

@app.route('/')
def index():
    return render_template('index.html')

@app.post('/import')
def import_json():
    """Accept JSON payload and echo back for confirmation."""
    try:
        data = request.get_json(force=True)
        # simple validation of expected top-level keys
        expected_designs = {"Rocker", "Twin", "Ebb"}
        if not isinstance(data, dict) or not expected_designs.issubset(data.keys()):
            return jsonify({"error": "Invalid JSON structure"}), 400
        return jsonify({"status": "ok"})
    except Exception as e:
        return jsonify({"error": str(e)}), 400

@app.get('/export')
def export_json():
    """This route is optional (not required for pure client export).
    Provided so user could fetch a blank template if desired.
    """
    blank = {
        design: {
            'economic': [],
            'power': [],
            'risk': [],
            'safety': [],
            'mobility': []
        } for design in ("Rocker", "Twin", "Ebb")
    }
    buf = BytesIO(json.dumps(blank, indent=2).encode('utf-8'))
    buf.seek(0)
    return send_file(buf, mimetype='application/json', as_attachment=True, download_name='tradeoff_template.json')

if __name__ == '__main__':
    # Run on port 8000 per acceptance criteria
    app.run(host='127.0.0.1', port=8000, debug=True)
