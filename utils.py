import zipfile
import io
import base64
from datetime import datetime
from typing import List, Dict, Tuple, Optional
import re


def create_zip_from_barcodes(barcode_results: List[Dict]) -> Tuple[bytes, str]:
    """
    Create a ZIP file from successfully generated barcodes.
    
    Args:
        barcode_results: List of dicts with 'success', 'barcode' (if success), and 'row_number'
    
    Returns:
        tuple of (zip_bytes, zip_filename)
    """
    zip_buffer = io.BytesIO()
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    zip_filename = f"gs1_barcodes_{timestamp}.zip"
    
    with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zip_file:
        for result in barcode_results:
            if result.get("success") and "barcode" in result:
                file_info = result["barcode"]["file"]
                file_name = file_info["name"]
                base64_data = file_info["base64Data"]
                
                # Decode base64 and add to ZIP
                file_data = bytes(base64.b64decode(base64_data))
                zip_file.writestr(file_name, file_data)
    
    zip_buffer.seek(0)
    return zip_buffer.getvalue(), zip_filename


def convert_date_to_yymmdd(date_str: str) -> Optional[str]:
    """
    Convert various date formats to YYMMDD format.
    
    Supports:
    - YYMMDD (already in correct format)
    - YYYY-MM-DD
    - MM/DD/YYYY
    - MM-DD-YYYY
    - DD/MM/YYYY (European format)
    - DD-MM-YYYY (European format)
    
    Args:
        date_str: Date string in any supported format
    
    Returns:
        Date string in YYMMDD format, or None if conversion fails
    """
    if not date_str or not isinstance(date_str, str):
        return None
    
    date_str = date_str.strip()
    
    # Already in YYMMDD format (6 digits)
    if len(date_str) == 6 and date_str.isdigit():
        # Validate it's a reasonable date
        year = int(date_str[:2])
        month = int(date_str[2:4])
        day = int(date_str[4:6])
        if 0 <= year <= 99 and 1 <= month <= 12 and 1 <= day <= 31:
            return date_str
    
    # Try YYYY-MM-DD format
    if re.match(r'^\d{4}-\d{2}-\d{2}$', date_str):
        try:
            dt = datetime.strptime(date_str, '%Y-%m-%d')
            return dt.strftime('%y%m%d')
        except ValueError:
            pass
    
    # Try MM/DD/YYYY format (US format - try first)
    if re.match(r'^\d{1,2}/\d{1,2}/\d{4}$', date_str):
        try:
            dt = datetime.strptime(date_str, '%m/%d/%Y')
            return dt.strftime('%y%m%d')
        except ValueError:
            # If MM/DD/YYYY fails, try DD/MM/YYYY (European format)
            try:
                dt = datetime.strptime(date_str, '%d/%m/%Y')
                return dt.strftime('%y%m%d')
            except ValueError:
                pass
    
    # Try MM-DD-YYYY format (US format - try first)
    if re.match(r'^\d{1,2}-\d{1,2}-\d{4}$', date_str):
        try:
            dt = datetime.strptime(date_str, '%m-%d-%Y')
            return dt.strftime('%y%m%d')
        except ValueError:
            # If MM-DD-YYYY fails, try DD-MM-YYYY (European format)
            try:
                dt = datetime.strptime(date_str, '%d-%m-%Y')
                return dt.strftime('%y%m%d')
            except ValueError:
                pass
    
    return None


def validate_row_data(row: Dict, convert_date: bool = False) -> List[str]:
    """
    Validate a single row of data.
    
    Args:
        row: dict with 'gtin', 'production_date', 'batch_lot'
        convert_date: If True, convert date to YYMMDD format and update row
    
    Returns:
        list of error messages (empty if valid)
    """
    errors = []
    gtin = str(row.get("gtin", "")).strip()
    prod_date = str(row.get("production_date", "")).strip()
    batch_lot = str(row.get("batch_lot", "")).strip()
    
    if not gtin or not gtin.isdigit() or len(gtin) != 14:
        errors.append("GTIN must be exactly 14 digits")
    
    if not prod_date:
        errors.append("Production date is required")
    else:
        # Validate that date can be converted (but don't enforce YYMMDD format)
        converted_date = convert_date_to_yymmdd(prod_date)
        if not converted_date:
            errors.append("Production date must be in YYYY-MM-DD, MM/DD/YYYY, DD/MM/YYYY, or YYMMDD format")
        elif convert_date:
            # Only convert if explicitly requested (during generation)
            row["production_date"] = converted_date
    
    if not batch_lot or len(batch_lot) > 20:
        errors.append("Batch/Lot must be 1-20 characters")
    elif any(ord(c) < 32 for c in batch_lot):
        errors.append("Batch/Lot contains invalid control characters")
    
    return errors

