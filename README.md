# Academic WordCount

Precision word counting for academic journal submissions. Upload a PDF and get an accurate word count with automatic detection and exclusion of title pages, references, tables & figures, and appendices.

## Features

- Smart section detection (References, Bibliography, Appendix, Tables, Figures)
- Configurable exclusion toggles per journal requirements
- Hyphen-healing across line breaks
- Per-page word count breakdown

## Web App (Streamlit)

### Prerequisites
- Python 3.9+

### Setup
```bash
pip install -r requirements.txt
streamlit run streamlit_app.py
```

## Desktop App (Electron)

### Prerequisites
- Node.js 18+

### Setup
```bash
npm install
npm run electron:dev    # development
npm run electron:build  # build macOS .dmg
```

## How It Works

The tool extracts text from PDFs at the span level, reconstructs lines using coordinate data, and classifies content into sections based on header detection. Word counts are computed per-section, and users toggle which sections to exclude from the final count.
