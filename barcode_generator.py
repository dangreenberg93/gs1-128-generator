import barcode
from barcode.writer import ImageWriter
import io
import base64
from PIL import Image, ImageDraw, ImageFont


def _get_barcode_class():
    """
    Prefer native GS1-128 if available; otherwise Code128 + FNC1 prefix.
    """
    try:
        return barcode.get_barcode_class("gs1_128"), "gs1_128"
    except Exception:
        return barcode.get_barcode_class("code128"), "code128"


def _load_font(size: int):
    """
    Try common Linux fonts; fall back to PIL default font.
    """
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    ]
    for path in candidates:
        try:
            return ImageFont.truetype(path, size=size)
        except Exception:
            pass
    return ImageFont.load_default()


def _add_text_footer(png_bytes: bytes, text: str) -> bytes:
    """
    Takes a PNG (barcode only), adds a white footer area, draws `text` centered
    under the barcode, and returns new PNG bytes.
    """
    img = Image.open(io.BytesIO(png_bytes)).convert("RGB")
    
    # Footer sizing
    padding_y = 10
    font = _load_font(18)
    
    # Measure text
    tmp_draw = ImageDraw.Draw(img)
    bbox = tmp_draw.textbbox((0, 0), text, font=font)
    text_w = bbox[2] - bbox[0]
    text_h = bbox[3] - bbox[1]
    footer_h = text_h + padding_y * 2
    
    new_w = img.width
    new_h = img.height + footer_h
    
    # Create new image with white background
    out = Image.new("RGB", (new_w, new_h), "white")
    out.paste(img, (0, 0))
    
    draw = ImageDraw.Draw(out)
    x = max(0, (new_w - text_w) // 2)
    y = img.height + padding_y
    draw.text((x, y), text, font=font, fill="black")
    
    buf = io.BytesIO()
    out.save(buf, format="PNG")
    return buf.getvalue()


def generate_gs1_128_barcode(gtin, production_date, batch_lot):
    """
    Generate a GS1-128 barcode from GTIN, production date, and batch/lot number.
    
    Args:
        gtin: 14-digit GTIN
        production_date: 6-digit production date in YYMMDD format
        batch_lot: Batch/Lot number (1-20 characters)
    
    Returns:
        dict with success status, image data, and metadata
    """
    # Validate inputs
    if not gtin or not str(gtin).isdigit() or len(str(gtin)) != 14:
        return {"success": False, "error": "GTIN must be exactly 14 digits"}
    
    if not production_date or len(str(production_date)) != 6 or not str(production_date).isdigit():
        return {"success": False, "error": "Production date must be in YYMMDD format (e.g., 220101)"}
    
    if not batch_lot or len(str(batch_lot)) > 20:
        return {"success": False, "error": "Batch/Lot number must be 1-20 characters"}
    
    batch_lot = str(batch_lot).strip()
    if any(ord(c) < 32 for c in batch_lot):
        return {"success": False, "error": "Batch/Lot contains invalid control characters"}
    
    try:
        gtin = str(gtin).strip()
        production_date = str(production_date).strip()
        
        # GS1 element string (encoded payload; NO parentheses)
        element_string = f"01{gtin}11{production_date}10{batch_lot}"
        
        # Human-readable string (display-only; parentheses OK)
        human_readable = f"(01){gtin}(11){production_date}(10){batch_lot}"
        
        barcode_cls, mode = _get_barcode_class()
        
        # FNC1 prefix for generic Code128 encoders
        FNC1 = "ñ"
        encoded_data = element_string if mode == "gs1_128" else (FNC1 + element_string)
        
        # Generate barcode image (bars only)
        barcode_instance = barcode_cls(encoded_data, writer=ImageWriter())
        buffer = io.BytesIO()
        barcode_instance.write(
            buffer,
            options={
                # wider bars overall (and therefore wider barcode)
                "module_width": 0.40,
                
                # shorter barcode height
                "module_height": 40.0,
                
                # less left/right whitespace
                "quiet_zone": 2.0,
                
                "background": "white",
                "foreground": "black",
                "write_text": False,  # since we draw footer with PIL
            },
        )
        raw_png = buffer.getvalue()
        
        # Burn the human-readable text into the final PNG
        final_png = _add_text_footer(raw_png, human_readable)
        
        image_base64 = base64.b64encode(final_png).decode("utf-8")
        image_size = len(final_png)
        filename = f"GS1-128_GTIN{gtin}_{production_date}_{batch_lot}.png"
        
        return {
            "success": True,
            "barcode": {
                "image": image_base64,
                "image_url": f"data:image/png;base64,{image_base64}",
                "human_readable": human_readable,
                "gs1_element_string": element_string,
                "encoding_mode": mode,
                "file": {
                    "name": filename,
                    "type": "image/png",
                    "sizeBytes": image_size,
                    "base64Data": image_base64,
                },
            },
        }
    except Exception as e:
        return {"success": False, "error": f"Error generating barcode: {str(e)}"}


