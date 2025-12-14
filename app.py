from flask import Flask, render_template, request, jsonify, send_file
import io
import json
import os
from barcode_generator import generate_gs1_128_barcode
from csv_parser import parse_csv
from utils import create_zip_from_barcodes, validate_row_data

app = Flask(__name__)
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max file size


@app.route('/')
def index():
    """Main UI page."""
    return render_template('index.html')


@app.route('/api/generate', methods=['POST'])
def generate_barcodes():
    """
    Generate barcodes from JSON payload.
    Expected format: {"rows": [{"gtin": "...", "production_date": "...", "batch_lot": "..."}, ...]}
    """
    try:
        data = request.get_json()
        
        if not data or 'rows' not in data:
            return jsonify({"success": False, "error": "Invalid request format. Expected 'rows' array."}), 400
        
        rows = data['rows']
        
        if not isinstance(rows, list):
            return jsonify({"success": False, "error": "'rows' must be an array"}), 400
        
        results = []
        
        for idx, row in enumerate(rows):
            # Create a copy of row to preserve original for error display
            row_copy = row.copy()
            
            # Validate and convert date during generation
            validation_errors = validate_row_data(row_copy, convert_date=True)
            if validation_errors:
                results.append({
                    "success": False,
                    "row_number": idx + 1,
                    "error": "; ".join(validation_errors),
                    "data": row  # Keep original data for display
                })
                continue
            
            # Generate barcode with converted date
            result = generate_gs1_128_barcode(
                row_copy.get("gtin"),
                row_copy.get("production_date"),  # This is now in YYMMDD format
                row_copy.get("batch_lot")
            )
            
            # Add row number for tracking
            result["row_number"] = idx + 1
            result["data"] = row
            results.append(result)
        
        # Create ZIP file
        zip_bytes, zip_filename = create_zip_from_barcodes(results)
        
        # Convert ZIP to base64 for download
        import base64
        zip_base64 = base64.b64encode(zip_bytes).decode('utf-8')
        
        # Count successes and failures
        success_count = sum(1 for r in results if r.get("success"))
        failure_count = len(results) - success_count
        
        return jsonify({
            "success": True,
            "results": results,
            "summary": {
                "total": len(results),
                "successful": success_count,
                "failed": failure_count
            },
            "zip": {
                "filename": zip_filename,
                "data": zip_base64,
                "sizeBytes": len(zip_bytes)
            }
        })
    
    except Exception as e:
        return jsonify({"success": False, "error": f"Server error: {str(e)}"}), 500


@app.route('/api/parse-csv', methods=['POST'])
def parse_csv_upload():
    """
    Parse uploaded CSV file and return structured data.
    """
    try:
        if 'file' not in request.files:
            return jsonify({"success": False, "error": "No file uploaded"}), 400
        
        file = request.files['file']
        
        if file.filename == '':
            return jsonify({"success": False, "error": "No file selected"}), 400
        
        # Read CSV content
        csv_content = file.read().decode('utf-8')
        
        # Parse CSV
        parsed = parse_csv(csv_content)
        
        if parsed["errors"]:
            return jsonify({
                "success": False,
                "errors": parsed["errors"],
                "rows": parsed["rows"]
            }), 400
        
        return jsonify({
            "success": True,
            "rows": parsed["rows"]
        })
    
    except UnicodeDecodeError:
        return jsonify({"success": False, "error": "File must be UTF-8 encoded"}), 400
    except Exception as e:
        return jsonify({"success": False, "error": f"Error parsing CSV: {str(e)}"}), 500


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(debug=False, host='0.0.0.0', port=port)


