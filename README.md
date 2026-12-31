# SpliceProbe

**Compare two clips before you join them with FFmpeg.** See missing audio, reordered tracks, codec changes and timing differences side by side. Open one offline HTML file or run the Node.js CLI.

[**Try the interactive demo**](https://libi-dev.github.io/spliceprobe/) · [Download the offline viewer](https://github.com/libi-dev/spliceprobe/releases/latest/download/SpliceProbe.html) · [Download the CLI](https://github.com/libi-dev/spliceprobe/releases/latest/download/SpliceProbe-cli.zip)

[![Checks](https://github.com/libi-dev/spliceprobe/actions/workflows/checks.yml/badge.svg)](https://github.com/libi-dev/spliceprobe/actions/workflows/checks.yml) · [MIT license](LICENSE) · [Releases](https://github.com/libi-dev/spliceprobe/releases)

[![SpliceProbe showing four comparisons, including a missing audio track and reordered streams](docs/demo.gif)](https://libi-dev.github.io/spliceprobe/)

## Both clips say H.264 and AAC. Why check anything else?

In the [first example](https://libi-dev.github.io/spliceprobe/), both clips have H.264 video and stereo AAC audio. The table highlights five differences.

| Stream | Field | Clip A | Clip B |
| --- | --- | ---: | ---: |
| Video | Width | 1920 | 1280 |
| Video | Height | 1080 | 720 |
| Video | Time base | 1/90000 | 1/60000 |
| Audio | Sample rate | 48000 Hz | 44100 Hz |
| Audio | Time base | 1/48000 | 1/44100 |

FFmpeg's [concat demuxer](https://ffmpeg.org/ffmpeg-formats.html#concat) expects matching streams, codecs and time bases. Stream copy won't resize the second clip or resample its audio. Spotting these differences early helps you decide whether to normalize the clips before joining them.

Try **Missing audio**, then **Reordered tracks**. The second example has audio in both clips, but at different positions. You can try all four examples without installing FFmpeg.

[First sample](examples/input-1.txt) · [Second sample](examples/input-2.txt) · [Expected JSON](examples/result.json) · [Static screenshot](docs/preview.png)

## Compare your clips

1. Use [ffprobe](https://ffmpeg.org/ffprobe.html) from your FFmpeg installation to create two local JSON reports. Run these commands in the directory containing your clips.

   ```sh
   ffprobe -v error -show_streams -show_data_hash sha256 -of json -o clip-a.json clip-a.mp4
   ffprobe -v error -show_streams -show_data_hash sha256 -of json -o clip-b.json clip-b.mp4
   ```

2. [Open SpliceProbe](https://libi-dev.github.io/spliceprobe/) or save [SpliceProbe.html](https://github.com/libi-dev/spliceprobe/releases/latest/download/SpliceProbe.html) and open it offline. Expand **Open or paste your own ffprobe JSON**. Select the two reports in playback order and click **Compare reports**.
3. Review stream layout first. Search for a field such as `sample_rate` or `time_base`. **Export JSON** saves the full comparison even when a filter is active.

The viewer processes JSON locally. It never needs your video files. Use UTF-8 reports up to 2 MiB each. Source reports can include private tags and filenames. Review them before sharing.

## Command line

Extract the [CLI ZIP](https://github.com/libi-dev/spliceprobe/releases/latest/download/SpliceProbe-cli.zip) or clone this repository. Run from the extracted directory with Node.js 20 or later. No package installation is required.

```sh
node cli.cjs --demo
node cli.cjs examples/input-1.txt examples/input-2.txt
node cli.cjs --check clip-a.json clip-b.json > comparison.json
```

Use `-` for one report on standard input. For example, with `clip-a.json` already saved, you can inspect the next clip in a shell pipeline.

```sh
ffprobe -v error -show_streams -show_data_hash sha256 -of json clip-b.mp4 | node cli.cjs --check clip-a.json -
```

| Exit code | Meaning |
| --- | --- |
| 0 | Comparison completed. With `--check`, no differences or core field gaps were detected. |
| 1 | `--check` found differences, including timing advisories, or incomplete core fields. |
| 2 | Invalid arguments, unreadable input or an invalid report. |

## Read the results

- **Layout** means a stream is absent or the two stream types differ at the same position. SpliceProbe compares array positions starting at zero. It does not remap tracks by language or stream ID.
- **Mismatch** means both reports provide different values. Checks include codec, profile, level, time base, codec configuration hash, video dimensions, pixel format, aspect ratio, field order, color metadata, audio sample rate, channels, layout and sample format.
- **Timing** highlights a difference in average frame rate. Equivalent ratios such as `30/1` and `60/2` compare equally.
- **Missing** means a compared field is available in only one report. When both omit the time base, video dimensions or pixel format, or audio sample rate or channel count, the viewer warns and the JSON lists those fields in `gaps`. Each stream needs a codec name and type.

**A metadata match cannot guarantee a clean edit.** Optional values absent from both reports are skipped. Codec extradata hashes describe configuration, not video content. The tool doesn't decode packets, inspect keyframes, check timestamp continuity or modify media. Play across the edit point to confirm the result.

## Development

```sh
node --test test.cjs
node build.cjs
python tests/ffmpeg.py
python -m pip install playwright==1.61.0
python tests/browser.py
```

The [integration test](tests/ffmpeg.py) generates three short test clips with FFmpeg and libx264. It compares real ffprobe output, joins the matching pair with stream copy, and checks the resulting frame count and audio stream. The [browser test](tests/browser.py) runs with Chrome offline. The build regenerates both HTML files and the example reports.

Found a report SpliceProbe interprets incorrectly? [Share a minimal example](https://github.com/libi-dev/spliceprobe/issues/new?template=report.md) with invented metadata and the expected result.

[MIT](LICENSE)
