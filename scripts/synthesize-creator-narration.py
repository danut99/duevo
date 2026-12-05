import json
from pathlib import Path
import sys
import wave

import numpy as np


def load_voice(language, model_dir):
    if language == "en":
        from kokoro_onnx import Kokoro
        import onnxruntime as rt

        model = model_dir / "kokoro-v1.0.onnx"
        voices = model_dir / "voices-v1.0.bin"
        options = rt.SessionOptions()
        options.intra_op_num_threads = 4
        options.inter_op_num_threads = 1
        session = rt.InferenceSession(str(model), options, providers=["CPUExecutionProvider"])
        voice = Kokoro.from_session(session, str(voices))

        def synthesize(text, speed):
            return voice.create(text, voice="af_heart", speed=speed, lang="en-us")

    elif language == "ro":
        from piper import PiperVoice, SynthesisConfig

        voice = PiperVoice.load(model_dir / "ro_RO-mihai-medium.onnx")

        def synthesize(text, speed):
            config = SynthesisConfig(length_scale=1 / speed)
            samples = [chunk.audio_float_array for chunk in voice.synthesize(text, config)]
            return np.concatenate(samples), voice.config.sample_rate

    else:
        raise ValueError(f"No Creator narration voice for {language}")
    return synthesize


def fit_scene(synthesize, text, duration):
    speed = 1.0
    for _ in range(3):
        samples, sample_rate = synthesize(text, speed)
        audible = np.flatnonzero(np.abs(samples) > 0.004)
        if not audible.size:
            raise ValueError(f"Narration was silent: {text}")
        margin = round(sample_rate * 0.06)
        samples = samples[max(0, audible[0] - margin):audible[-1] + margin + 1]
        if len(samples) <= duration * sample_rate:
            return samples, sample_rate
        speed *= len(samples) / (duration * sample_rate) * 1.03
    raise ValueError(f"Narration does not fit its scene: {text}")


def render_track(clip, synthesize):
    cuts = clip["cuts"]
    mix = None
    for index, text in enumerate(clip["lines"]):
        starts_at = cuts[index] + 0.06
        ends_at = cuts[index + 1] - 0.08
        samples, sample_rate = fit_scene(synthesize, text, ends_at - starts_at)
        if mix is None:
            mix = np.zeros(round(cuts[-1] * sample_rate), dtype=np.float32)
        first_sample = round(starts_at * sample_rate)
        mix[first_sample:first_sample + len(samples)] = samples

    peak = float(np.max(np.abs(mix)))
    pcm = np.round(mix * (32767 * 0.8 / peak)).astype("<i2")
    destination = Path(clip["file"])
    destination.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(destination), "wb") as track:
        track.setnchannels(1)
        track.setsampwidth(2)
        track.setframerate(sample_rate)
        track.writeframes(pcm.tobytes())
    print(f"Generated narration for {clip['id']}", flush=True)


if __name__ == "__main__":
    language, model_directory = sys.argv[1:]
    clips = json.loads(sys.stdin.buffer.read().decode("utf-8"))
    synthesize_clip = load_voice(language, Path(model_directory))
    for item in clips:
        try:
            render_track(item, synthesize_clip)
        except ValueError as error:
            raise SystemExit(f"{item['id']}: {error}") from error
