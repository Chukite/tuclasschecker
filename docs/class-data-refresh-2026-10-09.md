# Class database refresh — 9 October 2026

Completed at 20:59 Asia/Bangkok against the configured Appwrite database
`tu_classes`, table `class_sections`, using the sibling `tu-classinfo-tui`
registrar client and normalizer.

| Result | Rows |
| --- | ---: |
| Existing database snapshot | 40,898 |
| Fresh undergraduate sections, years 2567–2569, semesters 1–3, all four campuses | 42,042 |
| New sections inserted | 1,283 |
| Existing sections updated | 3,715 |
| Unchanged sections skipped | 37,044 |
| Existing rows absent from the fresh undergraduate extraction, retained | 139 |
| Final planned database rows | 42,181 |
| Deleted rows | 0 |

The 4,998 changed/new rows were sent in 50 bulk requests. All returned rows
were checked against the validated payload, including source JSON. One further
database request independently read back 85 rows, covering every changed field,
every affected term, new sections, and all 68 preserved IDs whose registrar
identity changed. No write retries or recovery reads were needed.

The comparison used a single completed database snapshot. It ignored changes
to fetch timestamps and raw HTML alone, saving 37,044 writes compared with
uploading every fetched section. A small cursor probe and an interrupted large
page request also occurred; these figures are not a measurement of Appwrite's
billed read counters.

## Data handling

- Pagination counts, unique IDs, source identities, required fields, numeric
  types, seat arithmetic, and string sizes passed validation before writes.
- Existing IDs were retained for 68 reviewed section renumberings or
  replacements, including the two manually added law sections.
- Fresh details were checked for current-year sections and historical sections
  with changed search data. Existing richer details were retained elsewhere.
- Five detail requests returned an empty array: three EE311 sections in
  1/2569 and one TEST07 section each in 1/2568 and 1/2569. Existing descriptions
  and instructors were retained where available; unavailable data was not
  invented.
- Generic `Account กลาง` entries were excluded from the refreshed instructor
  display fields. Original registrar data remains in `source_json`.
- The 139 retained rows comprise 108 undergraduate entries absent from current
  search and 31 existing graduate entries outside the undergraduate extraction.
  Their disappearance was not treated as proof of cancellation.
- No schema changes were required.

## Validation and local audit files

These checks passed using `tu-classinfo-tui/.venv/Scripts/python.exe`:

```text
python -m unittest discover -s tests -v                 # 10 tests
python data/sync-20261009/test_plan.py -v               # 5 safety tests
python data/sync-20261009/plan.py                       # complete preflight
python data/sync-20261009/apply.py                      # writes and live readback
```

The before snapshot, fresh TU data, detail cache, identity mappings, validated
delta, write journal, and verification summary are stored in the ignored
directory `E:\Chukite\tu-classinfo-tui\data\sync-20261009`. Credentials were
read in memory and were not included in these artifacts.

The applied delta SHA-256 is
`e181bbaec1833cfc7d0f2baf8783d6983ef1c1582a89b65cb925d22f0213ec3f`.

## Website cache

This operation refreshed the database. Existing Next.js/CDN course responses
use the project's configured cache policy (seven days by default), so an
already cached search can continue to show older data until refreshed. See
the course cache guidance in `README.md`.
