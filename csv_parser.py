import csv
import io
from typing import List, Dict, Optional


def normalize_column_name(name: str) -> str:
    """
    Normalize column names for flexible matching.
    Converts to lowercase and replaces spaces/underscores.
    """
    return name.lower().strip().replace(" ", "_").replace("-", "_")


def find_column_index(headers: List[str], target_names: List[str]) -> Optional[int]:
    """
    Find the index of a column by trying multiple possible names.
    Returns None if not found.
    """
    normalized_headers = [normalize_column_name(h) for h in headers]
    normalized_targets = [normalize_column_name(t) for t in target_names]
    
    for target in normalized_targets:
        try:
            return normalized_headers.index(target)
        except ValueError:
            continue
    return None


def parse_csv(csv_content: str) -> Dict:
    """
    Parse CSV content with flexible column name matching.
    
    Args:
        csv_content: String content of CSV file
    
    Returns:
        dict with 'rows' (list of parsed data) and 'errors' (list of errors)
    """
    errors = []
    rows = []
    
    # Read CSV
    csv_reader = csv.reader(io.StringIO(csv_content))
    csv_lines = list(csv_reader)
    
    if len(csv_lines) == 0:
        return {"rows": [], "errors": ["CSV file is empty"]}
    
    # First line is headers
    headers = csv_lines[0]
    data_lines = csv_lines[1:]
    
    # Find required columns
    gtin_idx = find_column_index(headers, ["gtin", "gtin14", "barcode"])
    prod_date_idx = find_column_index(
        headers, 
        ["production_date", "productiondate", "prod_date", "date", "production date"]
    )
    batch_lot_idx = find_column_index(
        headers,
        ["batch_lot", "batchlot", "lot", "batch", "lot_number", "batch number", "lot number"]
    )
    
    # Check if all required columns found
    if gtin_idx is None:
        errors.append("Could not find GTIN column. Expected: gtin, gtin14, or barcode")
    if prod_date_idx is None:
        errors.append("Could not find Production Date column. Expected: production_date, prod_date, date, etc.")
    if batch_lot_idx is None:
        errors.append("Could not find Batch/Lot column. Expected: batch_lot, lot, batch, etc.")
    
    if errors:
        return {"rows": [], "errors": errors}
    
    # Parse data rows
    for row_num, row in enumerate(data_lines, start=2):  # Start at 2 (row 1 is headers)
        # Handle rows with fewer columns than headers
        while len(row) <= max(gtin_idx, prod_date_idx, batch_lot_idx):
            row.append("")
        
        gtin = row[gtin_idx].strip() if gtin_idx < len(row) else ""
        prod_date = row[prod_date_idx].strip() if prod_date_idx < len(row) else ""
        batch_lot = row[batch_lot_idx].strip() if batch_lot_idx < len(row) else ""
        
        # Skip empty rows
        if not gtin and not prod_date and not batch_lot:
            continue
        
        # Validate row
        row_errors = []
        
        if not gtin:
            row_errors.append("GTIN is required")
        elif not gtin.isdigit() or len(gtin) != 14:
            row_errors.append(f"GTIN must be exactly 14 digits (got: {len(gtin)} digits)")
        
        if not prod_date:
            row_errors.append("Production date is required")
        # Date format validation will be done during generation, accept any format here
        
        if not batch_lot:
            row_errors.append("Batch/Lot is required")
        elif len(batch_lot) > 20:
            row_errors.append(f"Batch/Lot must be 1-20 characters (got: {len(batch_lot)})")
        
        rows.append({
            "row_number": row_num,
            "gtin": gtin,
            "production_date": prod_date,
            "batch_lot": batch_lot,
            "errors": row_errors
        })
    
    return {"rows": rows, "errors": errors}


