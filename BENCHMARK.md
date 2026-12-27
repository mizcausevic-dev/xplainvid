# How long a render takes

A speed number means nothing without a machine and a method, so this file has both. No result here is a best case.

## The test

One fixed video: "What XplainVid does", the first finished video on the home page. It has 26.5 seconds, three scenes (one of
them 3D), 1080p, 30 frames per second, with sound.

**Command line**, from a clone of this repository. Each run includes starting the browser and encoding the MP4:

```bash
node tools/benchmark.mjs
```

**In the browser:** on the home page, under "What XplainVid does", choose **Remix this project**. In Studio choose **Export**,
1080p, 30 fps, MP4 (choose "Export with sample content" when asked). The result shows **Render time**. Do it three times and
take the middle one. Close other programs first, and write down the processor, graphics card, browser and version.

## Results

| Date | Machine | System | Where | Runs (seconds) | Median |
|---|---|---|---|---|---|
| 2026-12-27 | Intel(R) Xeon(R) Processor @ 2.30GHz, 4 threads, 16 GB, no graphics card (cloud container) | Linux 6.18.44, Node 22.24.0 | command line | 72.3, 71.1, 69.6 | 71.1 s |

That is 0.37 times real time: slower than the video plays. This machine has no graphics card, so the 3D scene is drawn by the
processor. Machines with a graphics card should do better, but none has been measured with this method yet.
