import json
import os
import sys
import wave
from pathlib import Path

import numpy as np
from faster_whisper import WhisperModel

audio, destination, model = sys.argv[1:]
whisper = WhisperModel(model, device="cpu", compute_type="int8", local_files_only=True)
with wave.open(audio, "rb") as source:
    if (source.getframerate(), source.getnchannels(), source.getsampwidth()) != (16000, 1, 2):
        raise ValueError("Expected 16 kHz mono PCM audio")
    samples = np.frombuffer(source.readframes(source.getnframes()), dtype="<i2").astype(np.float32) / 32768
segments, _ = whisper.transcribe(samples, language="ko", word_timestamps=True, vad_filter=True)
words = [
    {"start": word.start, "end": word.end, "text": word.word}
    for segment in segments
    for word in (segment.words or [])
]
target = Path(destination)
temporary = target.with_suffix(".tmp")
temporary.write_text(json.dumps(words, ensure_ascii=False), encoding="utf-8")
os.replace(temporary, target)
