# Roadmap

v1.0.0 treats these as the current stable project-side workflows:

- Collage/Shuffle reconstruction to custom PNG sizes;
- direct highest-source export for standard static-image Pins;
- sequential batch queues from explicit Pin URLs / TXT;
- runtime Pinterest font-map capture plus current Web text-model reconstruction;
- bilingual interactive CLI and portable Windows/Linux Releases.

Pinterest Web internals remain private implementation details rather than a stable public API.

## Next priorities

- broaden support for Pinterest Effects without sacrificing deterministic output;
- implement additional Bezier/vector mask variants;
- improve reference-diff tooling for text/background edge cases;
- add stronger runtime schema version detection and compatibility fixtures;
- support resumable/retryable large batch sessions while keeping conservative sequential defaults;
- add optional macOS portable Release if there is real demand;
- expand regression fixtures across more font types and Collage layouts.

## Explicit non-goals for now

- crawling entire Boards/Profiles/Search pages;
- video/Idea/Story download pipelines;
- bypassing Pinterest authentication or access controls;
- pretending unavailable low-resolution source pixels can be reconstructed perfectly without generative processing.
