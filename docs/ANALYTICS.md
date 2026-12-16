# Analytics methodology

- **Descriptive.** Count catches, sales, points, market stock, and verified engagement from actual events.
- **Diagnostic.** Group opponent captures by type. Use Showdown's type chart to flag potential super-effective STAB against observed species, checking immunities and dual typing.
- **Predictive.** Forecast market demand with exponential smoothing, using 0.35 for the latest interval and 0.65 for the previous estimate. The interface shows a waiting state before sales data is available.
- **Prescriptive.** Rank habitat recommendations using observed matchups, population and weighted travel cost. Players choose whether to send a recommendation or travel.
- **Geospatial.** Dijkstra's algorithm finds minimum energy paths over a fictional coordinate map. Heavy snowfall increases edge cost when entering an affected location.
- **Text.** Captions are normalized for exact group-local duplicate detection and tokenized for unique keywords. Likes are recorded by group ID.
