# Server test fixtures

- `off/`: real Open Food Facts API responses recorded on 2026-11-19 with
  `scripts/record_off_fixtures.py` (4 barcodes: 3 found, 1 not found). Data © Open Food Facts
  contributors, [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). No personal data: the
  contact email travels only in the request User-Agent, which is not recorded.
- `commons/`: real Wikimedia Commons API search responses recorded on 2026-11-24 (`paella`: 8
  files; a nonsense query: no results). Metadata from Wikimedia Commons; each file's licence and
  author are in the response. No personal data: the request User-Agent named only the project.
