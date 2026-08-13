#!/usr/bin/env python3
"""
VORA-Global — offline voice-authenticity microservice.

Loads a Hugging Face audio deepfake-detection model ONCE and serves a tiny
HTTP endpoint the Next.js app calls. No API key required — everything runs
locally.

    POST /classify   body = raw audio bytes (wav/mp3/flac/ogg/webm)
                     returns JSON: {available, aiProbability, verdict, scores}

    GET  /health     returns {status:"ok", model:...}

Run standalone:   python voice_service.py         (listens on :8000)
Configure port:   VOICE_SERVICE_PORT=8000

Requires (already installed during setup):
    transformers, torch, soundfile, librosa, numpy
Optional for webm/opus decoding: ffmpeg on PATH.
"""
import hashlib
import io
import json
import os
import sys
import tempfile
from collections import OrderedDict
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import numpy as np

# Best-of-batch in our bandwidth-matched eval: correctly identifies real human
# speech with zero false alarms and catches some realistic AI voices. Open
# models are not strong at this task in general — treat output as one signal.
MODEL_ID = os.environ.get("VOICE_MODEL", "mo-thecreator/Deepfake-audio-detection")
PORT = int(os.environ.get("VOICE_SERVICE_PORT", "8000"))
# Result cache: identical demo/re-uploaded clips skip CPU inference.
CACHE_MAX = int(os.environ.get("VOICE_RESULT_CACHE_MAX", "32"))

# Labels that indicate AI-generated / spoofed audio.
AI_LABELS = ("fake", "spoof", "synthetic", "ai", "generated", "deepfake", "clone")

_model = None
_fe = None
_id2label = None
_result_cache: OrderedDict = OrderedDict()


def _cache_get(key: str):
    if key not in _result_cache:
        return None
    _result_cache.move_to_end(key)
    hit = dict(_result_cache[key])
    hit["cached"] = True
    return hit


def _cache_put(key: str, payload: dict):
    _result_cache[key] = payload
    _result_cache.move_to_end(key)
    while len(_result_cache) > CACHE_MAX:
        _result_cache.popitem(last=False)


def load_model():
    """Load the model once, lazily, and cache it."""
    global _model, _fe, _id2label
    if _model is not None:
        return
    os.environ.setdefault("HF_HUB_OFFLINE", "1")  # use local cache; don't hit network
    import torch  # noqa
    from transformers import AutoFeatureExtractor, AutoModelForAudioClassification

    print(f"[voice_service] loading model {MODEL_ID} ...", flush=True)
    _fe = AutoFeatureExtractor.from_pretrained(MODEL_ID)
    _model = AutoModelForAudioClassification.from_pretrained(
        MODEL_ID, low_cpu_mem_usage=True
    ).eval()
    _id2label = {i: l.lower() for i, l in _model.config.id2label.items()}
    print(f"[voice_service] ready. labels={_id2label}", flush=True)


def decode_audio(raw: bytes):
    """Decode arbitrary audio bytes to a mono 16 kHz float32 waveform."""
    import soundfile as sf
    import librosa

    # First try soundfile (wav/flac/ogg).
    try:
        wav, sr = sf.read(io.BytesIO(raw))
    except Exception:
        # Fallback: write to temp file and let librosa/audioread handle it
        # (mp3, and webm/opus if ffmpeg is available).
        suffix = ".bin"
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tf:
            tf.write(raw)
            tmp = tf.name
        try:
            wav, sr = librosa.load(tmp, sr=16000, mono=True)
        finally:
            try:
                os.remove(tmp)
            except OSError:
                pass
        return np.asarray(wav, dtype="float32")

    if getattr(wav, "ndim", 1) > 1:
        wav = wav.mean(axis=1)
    if sr != 16000:
        wav = librosa.resample(np.asarray(wav, dtype="float32"), orig_sr=sr, target_sr=16000)
    return np.asarray(wav, dtype="float32")


def audio_heuristics(wav):
    """Plain, non-AI rule-of-thumb checks on the waveform. Returns (dict, issues)."""
    n = len(wav)
    dur = n / 16000.0
    peak = float(np.max(np.abs(wav))) or 1e-9
    # Normalize a copy for amplitude-based checks.
    norm = wav / peak
    silence_ratio = float(np.mean(np.abs(norm) < 0.01))
    clipping_ratio = float(np.mean(np.abs(norm) > 0.98))
    # Loudness envelope over ~50ms windows; uniformity = 1 - normalized spread.
    win = 800  # 50 ms at 16 kHz
    if n >= win:
        frames = [np.sqrt(np.mean(norm[i:i + win] ** 2)) for i in range(0, n - win, win)]
        frames = np.asarray(frames)
        mean_e = float(np.mean(frames)) or 1e-9
        cv = float(np.std(frames) / mean_e)  # coefficient of variation
        uniformity = float(max(0.0, 1.0 - min(1.0, cv)))
    else:
        uniformity = 0.0

    h = {
        "durationSec": round(dur, 2),
        "silenceRatio": round(silence_ratio, 3),
        "clippingRatio": round(clipping_ratio, 3),
        "loudnessUniformity": round(uniformity, 3),
    }

    issues = []
    if dur < 2:
        issues.append("Clip is very short — too little audio to judge reliably.")
    if silence_ratio > 0.6:
        issues.append("Mostly silence — over 60% of the clip has almost no sound.")
    if clipping_ratio > 0.02:
        issues.append("Audio is clipping/distorted — may be recorded off a speaker (re-recorded).")
    if uniformity > 0.85:
        issues.append("Loudness is unusually flat and even — common in synthetic/AI speech.")
    return h, issues


def classify(raw: bytes):
    import torch

    load_model()
    wav = decode_audio(raw)
    if wav.size == 0:
        raise ValueError("empty or undecodable audio")

    heur, issues = audio_heuristics(wav)

    inputs = _fe(wav, sampling_rate=16000, return_tensors="pt")
    with torch.no_grad():
        logits = _model(**inputs).logits
    probs = torch.softmax(logits, dim=-1)[0].tolist()
    scores = {_id2label[i]: round(float(probs[i]), 4) for i in range(len(probs))}
    ai = sum(v for k, v in scores.items() if any(t in k for t in AI_LABELS))
    ai = max(0.0, min(1.0, ai))
    verdict = "likely_ai" if ai >= 0.8 else "likely_human" if ai <= 0.2 else "uncertain"

    if verdict == "likely_ai":
        issues = ["The voice matches known AI-generated speech patterns."] + issues

    return {
        "available": True,
        "aiProbability": round(ai, 4),
        "verdict": verdict,
        "scores": scores,
        "heuristics": heur,
        "issues": issues,
    }


class Handler(BaseHTTPRequestHandler):
    def _send(self, code, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.startswith("/health"):
            self._send(200, {"status": "ok", "model": MODEL_ID, "loaded": _model is not None})
        else:
            self._send(404, {"error": "not found"})

    def do_POST(self):
        if not self.path.startswith("/classify"):
            self._send(404, {"error": "not found"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length) if length else b""
            if not raw:
                self._send(400, {"available": False, "verdict": "unavailable",
                                 "aiProbability": None, "detail": "empty body"})
                return
            self._send(200, classify(raw))
        except Exception as e:  # never crash the server
            self._send(200, {"available": False, "verdict": "unavailable",
                             "aiProbability": None, "detail": str(e)[:300]})

    def log_message(self, *args):
        pass  # quiet


def main():
    load_model()  # warm up before accepting traffic
    # 0.0.0.0 required for Railway/Render/Docker; localhost is fine for local demos.
    host = os.environ.get("HOST", "0.0.0.0")
    port = int(os.environ.get("PORT", os.environ.get("VOICE_SERVICE_PORT", "8000")))
    server = ThreadingHTTPServer((host, port), Handler)
    print(f"[voice_service] listening on http://{host}:{port}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[voice_service] shutting down", flush=True)


if __name__ == "__main__":
    sys.exit(main())
