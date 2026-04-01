import streamlit as st
import fitz  # PyMuPDF
import re


def count_words(text: str) -> int:
    if not text:
        return 0
    return len(text.strip().split())


def process_pdf(pdf_bytes: bytes, options: dict) -> dict:
    """Process PDF and return word counts broken down by section.

    Port of src/lib/pdfProcessor.js processPdf().
    Uses PyMuPDF span-level extraction with Y-coordinate grouping
    to reconstruct lines, matching the pdfjs-dist approach.
    """
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")

    found_references = False
    found_appendix = False

    results = {
        "total": 0,
        "main": 0,
        "references": 0,
        "tables_and_figures": 0,
        "appendix": 0,
        "title_page": 0,
        "pages": [],
    }

    for page_num in range(len(doc)):
        page = doc[page_num]
        text_dict = page.get_text("dict")

        # Group text spans by Y-coordinate to reconstruct lines
        items_by_y: dict[float, list[tuple[float, str]]] = {}
        for block in text_dict["blocks"]:
            if block["type"] != 0:  # skip image blocks
                continue
            for line in block["lines"]:
                for span in line["spans"]:
                    text = span["text"]
                    if not text:
                        continue
                    y = round(span["bbox"][1] * 2) / 2
                    x = span["bbox"][0]
                    if y not in items_by_y:
                        items_by_y[y] = []
                    items_by_y[y].append((x, text))

        # Sort by Y ascending (PyMuPDF y increases downward)
        sorted_ys = sorted(items_by_y.keys())

        lines = []
        for y in sorted_ys:
            items = sorted(items_by_y[y], key=lambda item: item[0])
            line_text = " ".join(item[1] for item in items).strip()
            lines.append(line_text)

        page_words_count = 0
        page_excluded_count = 0
        carry_over = ""

        # Title page exclusion (page 1 = index 0)
        if page_num == 0 and options["exclude_title_page"]:
            page_text = " ".join(lines)
            word_count = count_words(page_text)
            results["title_page"] += word_count
            results["pages"].append({
                "page": page_num + 1,
                "count": 0,
                "excluded": word_count,
                "type": "title",
            })
            continue

        for line in lines:
            if not line:
                continue

            # Heal words split by hyphens from the previous line
            if carry_over:
                parts = re.split(r"(\s+)", line, maxsplit=1)
                parts[0] = carry_over + parts[0]
                line = "".join(parts)
                carry_over = ""

            # Check if line ends with a hyphen (word split across lines)
            if line.endswith("-") and not line.endswith(" -"):
                words = line.split()
                last_word = words[-1] if words else ""
                if len(last_word) > 1:
                    carry_over = last_word[:-1]
                    line = line[: line.rfind(last_word)].strip()

            clean_line = re.sub(r"^\d+[.\s]+", "", line).strip().lower()

            # Section header detection
            if not found_references and (
                clean_line == "references"
                or clean_line == "bibliography"
                or clean_line == "literature cited"
                or (clean_line.startswith("references") and len(clean_line) < 20)
            ):
                found_references = True

            if not found_appendix and (
                clean_line == "appendix"
                or clean_line.startswith("appendix ")
                or clean_line.startswith("appendices")
                or (clean_line.startswith("appendix") and len(clean_line) < 20)
            ):
                found_appendix = True

            # Table/Figure caption detection
            is_table_or_figure = bool(
                re.match(r"^(Table|Tab\.|Figure|Fig\.)\s+\d+", line, re.IGNORECASE)
            )

            word_count = count_words(line)

            if found_appendix:
                if options["exclude_appendix"]:
                    results["appendix"] += word_count
                    page_excluded_count += word_count
                else:
                    results["main"] += word_count
                    page_words_count += word_count
            elif found_references:
                if options["exclude_references"]:
                    results["references"] += word_count
                    page_excluded_count += word_count
                else:
                    results["main"] += word_count
                    page_words_count += word_count
            elif is_table_or_figure and options["exclude_tables_and_figures"]:
                results["tables_and_figures"] += word_count
                page_excluded_count += word_count
            else:
                results["main"] += word_count
                page_words_count += word_count

        results["pages"].append({
            "page": page_num + 1,
            "count": page_words_count,
            "excluded": page_excluded_count,
        })
        results["total"] += page_words_count + page_excluded_count

    doc.close()
    return results


# --- Streamlit UI ---

st.set_page_config(page_title="Academic WordCount", page_icon="\U0001F4C4", layout="wide")
st.title("Academic WordCount")
st.caption("Precision word counting for journal submissions")

# Sidebar: exclusion toggles
st.sidebar.header("Journal Requirements")
st.sidebar.caption("Configure what to exclude from the final count based on submission guidelines.")

exclude_title_page = st.sidebar.toggle("Exclude Title Page", value=True)
exclude_references = st.sidebar.toggle("Exclude References", value=True)
exclude_tables_figures = st.sidebar.toggle("Exclude Tables & Figures", value=True)
exclude_appendix = st.sidebar.toggle("Exclude Appendix", value=True)

options = {
    "exclude_title_page": exclude_title_page,
    "exclude_references": exclude_references,
    "exclude_tables_and_figures": exclude_tables_figures,
    "exclude_appendix": exclude_appendix,
}

# File upload
uploaded_file = st.file_uploader("Upload a PDF", type=["pdf"])

if uploaded_file is not None:
    pdf_bytes = uploaded_file.read()

    with st.spinner("Analyzing document structure..."):
        results = process_pdf(pdf_bytes, options)

    # Main result
    st.metric("Final Word Count", f"{results['main']:,}")
    st.caption(f"Original: {results['total']:,} words | {len(results['pages'])} pages")

    # Breakdown
    st.subheader("Breakdown")
    c1, c2, c3, c4 = st.columns(4)

    with c1:
        status = "EXCLUDED" if exclude_title_page else "INCLUDED"
        st.metric("Title Page", f"{results['title_page']:,}", help=status)
    with c2:
        status = "EXCLUDED" if exclude_tables_figures else "INCLUDED"
        st.metric("Tables & Figures", f"{results['tables_and_figures']:,}", help=status)
    with c3:
        status = "EXCLUDED" if exclude_references else "INCLUDED"
        st.metric("References", f"{results['references']:,}", help=status)
    with c4:
        status = "EXCLUDED" if exclude_appendix else "INCLUDED"
        st.metric("Appendix", f"{results['appendix']:,}", help=status)

    # Per-page breakdown
    with st.expander("Per-page breakdown"):
        for p in results["pages"]:
            label = f"Page {p['page']}"
            if p.get("type") == "title":
                label += " (Title Page)"
            st.text(f"{label}: {p['count']} counted, {p['excluded']} excluded")

    st.info("Counts are estimated based on document headers. Verify against journal-specific guidelines.")
