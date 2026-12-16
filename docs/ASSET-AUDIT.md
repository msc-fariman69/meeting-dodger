# Runtime asset audit

[The master manifest](../public/assets/asset-manifest.json) inventories 41 runtime media files, comprising 26 images, one spritesheet and 14 WAV clips. Its paths are relative to the app base and its byte counts and SHA-256 hashes describe the distributed files.

- The fixed corridor illustration is 900 × 1600. Perspective, ground shadows and moving floor marks are rendered over it.
- The runner uses `sprites/runner-poses.png` to prepare a 12-frame atlas at startup. The legacy eight-frame sheet remains in the inventory. The menu uses `ui/player-start.png` and Game Over uses `ui/fallen-runner.png`.
- The transparent company mark is `ui/724.png`. It appears in loading, menu, results and favicon. The two generated runner PNGs in the repository have had their embedded provenance chunks removed without changing their pixels.
- WAV clips are locally bundled. Their master asset IDs use the `sfx:` prefix. No font or music download is required.
- Concept boards and local QA captures are maintained separately from the GitHub checkout and production build. Confirm approval for public distribution of branded media before making the repository or a game deployment public.

Verify manifest hashes after editing media. Run the [verification procedure](VERIFY-IMPLEMENTATION-PROMPT.md) to check loading, fallback behavior and character presentation.
