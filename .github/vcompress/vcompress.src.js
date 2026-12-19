// Shrinks a phone video in the browser before it is uploaded to team chat.
// Built into vcompress.js with esbuild (see the header in that file). Uses Mediabunny + WebCodecs.
import {Input, Output, Conversion, BlobSource, BufferTarget, Mp4OutputFormat, MP4, QTFF, WEBM, MATROSKA, canEncodeVideo, canEncodeAudio} from 'mediabunny';

// opts: {maxSide: longest side in px, bitrate: video bits/s, onProgress(0..1)}
// Returns {blob, w, h, before, after} or null when the original should be sent as is.
async function compress(file, opts) {
  opts = opts || {};
  const maxSide = opts.maxSide || 1920, vbr = opts.bitrate || 3500000, abr = opts.audioBitrate || 128000;
  if (typeof VideoEncoder === 'undefined' || typeof VideoDecoder === 'undefined') return null;
  const input = new Input({source: new BlobSource(file), formats: [MP4, QTFF, WEBM, MATROSKA]});
  try {
    const vt = await input.getPrimaryVideoTrack();
    if (!vt) return null;
    const w0 = vt.displayWidth, h0 = vt.displayHeight, dur = await input.computeDuration();
    if (!w0 || !h0 || !(dur > 0)) return null;
    const k = Math.min(1, maxSide / Math.max(w0, h0));
    const even = x => Math.max(2, Math.round(x / 2) * 2);
    const w = even(w0 * k), h = even(h0 * k);
    const nowBr = file.size * 8 / dur;
    if (k === 1 && nowBr < vbr * 1.4 + abr) return null;          // already small enough
    if (!(await canEncodeVideo('avc', {width: w, height: h, bitrate: vbr}))) return null;
    const at = await input.getPrimaryAudioTrack();
    const aacOk = await canEncodeAudio('aac', {bitrate: abr}).catch(() => false);
    const output = new Output({format: new Mp4OutputFormat({fastStart: 'in-memory'}), target: new BufferTarget()});
    const conv = await Conversion.init({
      input, output, tracks: 'primary', showWarnings: false,
      video: {width: k < 1 ? w : undefined, height: k < 1 ? h : undefined, fit: 'contain', codec: 'avc', bitrate: vbr, forceTranscode: true},
      audio: at ? (aacOk ? {codec: 'aac', bitrate: abr} : {codec: 'aac'}) : {discard: true},
    });
    // never send a video without its sound, or with no picture: fall back to the original
    if (!conv.isValid || conv.discardedTracks.some(d => d.track === at || d.track === vt)) return null;
    if (opts.onProgress) conv.onProgress = p => { try { opts.onProgress(Math.max(0, Math.min(1, p))); } catch (e) {} };
    if (opts.signal) opts.signal.addEventListener('abort', () => conv.cancel().catch(() => {}));
    await conv.execute();
    const buf = output.target.buffer;
    if (!buf || !buf.byteLength) return null;
    const blob = new Blob([buf], {type: 'video/mp4'});
    if (blob.size > file.size * 0.9) return null;                  // didn't save much: keep the original
    return {blob, w, h, before: file.size, after: blob.size};
  } finally {
    try { input.dispose && input.dispose(); } catch (e) {}
  }
}
window.tpiVideo = {compress, ok: typeof VideoEncoder !== 'undefined'};
