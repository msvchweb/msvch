import json
import os
import sys
import wave
from pathlib import Path

import numpy as np
from faster_whisper import WhisperModel

audio, destination, model = sys.argv[1:4]
device = sys.argv[4] if len(sys.argv) > 4 else "cpu"
if device == "cuda" and os.name == "nt":
    folder = Path(model).parent / "cuda"
    if folder.is_dir():
        cuda_path = os.add_dll_directory(str(folder))
        os.environ["PATH"] = str(folder) + os.pathsep + os.environ["PATH"]
whisper = WhisperModel(model, device=device, compute_type="int8_float16" if device == "cuda" else "int8",
                       local_files_only=True)
print("loaded", flush=True)
with wave.open(audio, "rb") as source:
    if (source.getframerate(), source.getnchannels(), source.getsampwidth()) != (16000, 1, 2):
        raise ValueError("Expected 16 kHz mono PCM audio")
    samples = np.frombuffer(source.readframes(source.getnframes()), dtype="<i2").astype(np.float32) / 32768
segments, _ = whisper.transcribe(samples, language="ko", word_timestamps=True, vad_filter=True)
words = []
last = -30
for segment in segments:
    words.extend({"start": w.start, "end": w.end, "text": w.word} for w in segment.words or [])
    if segment.end >= last + 30:
        last = int(segment.end)
        print("progress", last, flush=True)
target = Path(destination)
temporary = target.with_suffix(".tmp")
temporary.write_text(json.dumps(words, ensure_ascii=False), encoding="utf-8")
os.replace(temporary, target)
