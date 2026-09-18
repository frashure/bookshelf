# bisac_codes.json

Vendored BISAC subject code/heading/label data, used for genre standardization
(`app/services/bisac.py`).

- Source: https://github.com/rlueder/isbn-bisac-tools, commit
  `3c1cd7896529e52e9ef7f0b8f1d355ad67a9363b`, file `data/bisac-data.json`
  (MIT licensed).
- Transformed from the original: dropped the `notes` field (BISG usage
  guidance, not needed for matching), flattened `categories[].subjects[]`
  into a single list with each entry's parent `heading` denormalized onto
  it, and normalized non-breaking spaces to regular spaces in `label`.
- BISAC Subject Headings are owned by the Book Industry Study Group (BISG).
  This vendored copy is used here for internal genre classification only.
