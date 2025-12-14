# GS1-128 Barcode Generator

A modern web application for generating GS1-128 barcodes in bulk from CSV files or manual entry, built with Flask and React.

## Features

- 📤 **CSV Upload** - Drag and drop or click to upload CSV files
- ✏️ **Manual Entry** - Add rows manually with an intuitive table interface
- 📅 **Smart Date Picker** - Supports multiple date formats (YYMMDD, MM/DD/YYYY, YYYY-MM-DD)
- 🎨 **Modern UI** - Built with shadcn/ui components and Tailwind CSS
- 📦 **Batch Generation** - Generate multiple barcodes at once
- 📥 **ZIP Download** - Download all generated barcodes as a ZIP file
- 👁️ **Preview** - Preview generated barcodes before downloading

## Technology Stack

- **Backend**: Flask (Python web framework)
- **Frontend**: React with Vite
- **UI Components**: shadcn/ui
- **Styling**: Tailwind CSS
- **Barcode Generation**: python-barcode library

## Local Development Setup

### Prerequisites

- Python 3.11+
- Node.js 18+

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd random-projects
   ```

2. **Install Python dependencies**
   ```bash
   pip install -r requirements.txt
   ```

3. **Install Node dependencies**
   ```bash
   npm install
   ```

4. **Build the frontend**
   ```bash
   npm run build
   ```

5. **Run the application**
   ```bash
   python app.py
   ```

   The app will be available at `http://localhost:5000`

### Development Mode

For frontend development with hot reload:
```bash
npm run dev
```

This will start Vite dev server on port 5173 (proxying API calls to Flask on port 5000).

## CSV Format

The CSV file should have the following columns:
- **GTIN**: 14 digits
- **Production Date**: Accepts multiple formats (YYMMDD, MM/DD/YYYY, YYYY-MM-DD, DD/MM/YYYY)
- **Batch/Lot**: Alphanumeric string (1-20 characters)

Example CSV:
```csv
GTIN,Production Date,Batch/Lot
12345678901234,01/15/2024,BATCH001
12345678901234,220115,LOT002
```

## Deployment to Google Cloud Run

1. **Build and push the Docker image**
   ```bash
   gcloud builds submit --tag gcr.io/[PROJECT-ID]/barcode-generator
   ```

2. **Deploy to Cloud Run**
   ```bash
   gcloud run deploy barcode-generator \
     --image gcr.io/[PROJECT-ID]/barcode-generator \
     --platform managed \
     --region us-central1 \
     --allow-unauthenticated
   ```

Or use the Cloud Run console to deploy directly from the container image.

## Project Structure

```
├── app.py                 # Flask application
├── barcode_generator.py   # Barcode generation logic
├── csv_parser.py          # CSV parsing utilities
├── utils.py               # Helper functions
├── requirements.txt       # Python dependencies
├── package.json           # Node dependencies
├── Dockerfile             # Container configuration
├── src/
│   ├── App.jsx           # Main React component
│   ├── main.jsx          # React entry point
│   ├── components/       # React components
│   └── lib/              # Utility functions
├── static/
│   └── dist/             # Built frontend assets
└── templates/
    └── index.html        # HTML template
```

## License

MIT
