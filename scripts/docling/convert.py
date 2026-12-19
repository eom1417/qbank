"""QBank document engine (DEC owner decision 2026-12-19): one PDF page window -> compact JSON.

Called by the import worker (src/server/capabilities/sources/adapters/docling.ts) with
`python convert.py <pdf> <first> <last>`; prints one JSON object on stdout. CPU only, offline
(models installed at build time), OCR off: scanned pages keep QBank's own Tesseract path.
Every item of every content layer is kept, in Docling's reading order; nothing is dropped
because of its label. Boxes are PDF points with a top-left origin.
"""
import json
import os
import sys

# The container caps OpenMP at one thread for Tesseract (Dockerfile); the engine sets its own.
os.environ.pop("OMP_THREAD_LIMIT", None)
THREADS = int(os.environ.get("QBANK_DOCLING_THREADS", "2"))

from docling.datamodel.accelerator_options import AcceleratorDevice, AcceleratorOptions
from docling.datamodel.base_models import InputFormat
from docling.datamodel.pipeline_options import PdfPipelineOptions, TableFormerMode
from docling.document_converter import DocumentConverter, PdfFormatOption
from docling_core.types.doc import ContentLayer, PictureItem, TableItem, TextItem


def converter():
    opts = PdfPipelineOptions()
    opts.do_ocr = False
    opts.do_table_structure = True
    opts.table_structure_options.mode = TableFormerMode.ACCURATE
    opts.table_structure_options.do_cell_matching = True
    opts.generate_picture_images = False
    opts.accelerator_options = AcceleratorOptions(num_threads=THREADS, device=AcceleratorDevice.CPU)
    return DocumentConverter(format_options={InputFormat.PDF: PdfFormatOption(pipeline_options=opts)})


def box(prov, heights):
    b = prov.bbox.to_top_left_origin(heights[prov.page_no])
    return {"x0": round(b.l, 2), "y0": round(b.t, 2), "x1": round(b.r, 2), "y1": round(b.b, 2)}


def cells(table, heights, page):
    out = []
    for cell in table.data.table_cells:
        b = cell.bbox.to_top_left_origin(heights[page]) if cell.bbox else None
        out.append({
            "row": cell.start_row_offset_idx, "col": cell.start_col_offset_idx,
            "rowSpan": cell.row_span, "colSpan": cell.col_span, "text": cell.text,
            "header": bool(cell.column_header),
            "box": None if b is None else {"x0": b.l, "y0": b.t, "x1": b.r, "y1": b.b},
        })
    return out


def item_of(item, heights):
    if not item.prov:
        return None
    prov = item.prov[0]
    base = {"label": str(item.label.value), "page": prov.page_no, "box": box(prov, heights)}
    if isinstance(item, TableItem):
        data = item.data
        return {**base, "kind": "table", "rows": data.num_rows, "cols": data.num_cols,
                "cells": cells(item, heights, prov.page_no)}
    if isinstance(item, PictureItem):
        return {**base, "kind": "picture"}
    if isinstance(item, TextItem):
        return {**base, "kind": "text", "text": item.text}
    return None


def main():
    pdf, first, last = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
    doc = converter().convert(pdf, page_range=(first, last)).document
    heights = {no: page.size.height for no, page in doc.pages.items()}
    pages = [{"page": no, "width": p.size.width, "height": p.size.height} for no, p in doc.pages.items()]
    layers = set(ContentLayer)
    items = []
    for item, _level in doc.iterate_items(included_content_layers=layers):
        found = item_of(item, heights)
        if found is not None:
            items.append(found)
    json.dump({"pages": pages, "items": items}, sys.stdout)


if __name__ == "__main__":
    main()
