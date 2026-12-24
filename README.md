# SpliceProbe

Compare two ffprobe reports before joining videos. Spot mismatched streams, dimensions, audio layouts and time bases.

**Offline browser app · Node.js CLI · MIT**

![Sample input and results in SpliceProbe](docs/preview.png)

## Try it locally

Open [index.html](index.html) from the extracted source, or download that one HTML file and open it in a modern browser. The sample runs on load. Replace the example using the file picker or paste your own text, then select **Run**. All processing stays on your device.

Run ffprobe -v error -show_streams -show_data_hash sha256 -of json clip.mp4 for each clip. Load the reports in playback order. The comparison pairs streams by position.

### Example

- [First clip JSON](examples/input-1.txt)
- [Second clip JSON](examples/input-2.txt)

The example produces **4 differences · 2 vs 2 streams**. [Inspect the full JSON result](examples/result.json).

| Stream | Attribute | First | Second | Review |
| --- | --- | --- | --- | --- |
| 0 | time_base | 1/90000 | 1/60000 | Mismatch |
| 0 | width | 1920 | 1280 | Mismatch |
| 0 | height | 1080 | 720 | Mismatch |
| 1 | sample_rate | 48000 | 44100 | Mismatch |

## Command line

Node.js 20 or later. No install step or runtime packages. From the project folder run

~~~sh
node cli.cjs --demo
node cli.cjs examples/input-1.txt examples/input-2.txt
node --test test.cjs
~~~

The default output is JSON. Replace one input path with a single dash to read standard input. Invalid inputs return exit code 2.

## Behavior to verify

Equivalent input yields no differences. See the [regression test](test.cjs) for an executable example.

## Limits

Checks stream metadata and available extradata hashes. Frame rate differences are advisory. Matching metadata cannot guarantee a clean edit or timestamp continuity.

Each input must be nonempty UTF-8 text up to 2 MiB. Review reports before sharing because they may contain your data. The result table shows one page at a time. Downloads contain the full output regardless of filtering.

## Contributing

The implementation is in [core.cjs](core.cjs). Add a synthetic case to [test.cjs](test.cjs) when changing behavior. Run node build.cjs after editing the engine, viewer or template to regenerate index.html. Developed with Codex and released under the [MIT license](LICENSE).
