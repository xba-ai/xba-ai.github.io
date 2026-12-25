# Local video engine

XBA uses the unmodified ESM builds of @ffmpeg/ffmpeg 0.12.15 (MIT) and the single-thread @ffmpeg/core 0.12.10 (GPL-2.0-or-later). The npm tarballs are:

- https://registry.npmjs.org/@ffmpeg/ffmpeg/-/ffmpeg-0.12.15.tgz
- https://registry.npmjs.org/@ffmpeg/core/-/core-0.12.10.tgz

Upstream source and build scripts: https://github.com/ffmpegwasm/ffmpeg.wasm. The core is built from FFmpeg and external codec libraries: https://ffmpegwasm.netlify.app/docs/overview/#libraries. See upstream's build guide at https://ffmpegwasm.netlify.app/docs/contribution/core/. The upstream FFmpeg source baseline is https://github.com/FFmpeg/FFmpeg/tree/n5.1.4.
