import sys
import os

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8')

try:
    import numpy as np
    import librosa
    import soundfile as sf
    from scipy.ndimage import gaussian_filter1d
except ImportError as e:
    print(f"IMPORT ERROR: {e}. Please install required packages: pip install numpy librosa scipy soundfile", file=sys.stderr)
    sys.exit(1)

def find_chorus_librosa_from_y(y, sr, analyze_sec=None,
                               hop_length=512, margin_sec=15,
                               chorus_len=30, before_chorus=10,
                               path_enhance_sec=1.2):
    try:
        if analyze_sec is not None and len(y) > analyze_sec * sr:
            y = y[:int(analyze_sec * sr)]

        chroma = librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=hop_length)
        R = librosa.segment.recurrence_matrix(chroma, mode='affinity', sym=True)

        n_frames = max(3, int(path_enhance_sec * sr / hop_length))
        R_enh = librosa.segment.path_enhance(R, n_frames)

        if R_enh.max() > 0:
            R_enh = R_enh / R_enh.max()

        rep_score = R_enh.sum(axis=1)
        rep_score = gaussian_filter1d(rep_score, sigma=2)

        rms = librosa.feature.rms(y=y, hop_length=hop_length)[0]

        L = min(len(rep_score), len(rms))
        rep = rep_score[:L]
        rms = rms[:L]

        def norm(a):
            a = np.array(a, dtype=float)
            rng = a.ptp()
            return (a - a.min()) / (rng + 1e-9)

        rep_n = norm(rep)
        rms_n = norm(rms)
        combined = rep_n * rms_n

        margin = int(margin_sec * sr / hop_length)
        if len(combined) <= margin * 2:
            return None, "too_short", 0.0

        core = combined[margin:-margin]
        window_frames = max(1, int(chorus_len * sr / hop_length))

        if len(core) <= window_frames:
            best_start_idx = int(np.argmax(core)) + margin
            score = float(core[best_start_idx - margin])
        else:
            mov = np.convolve(core, np.ones(window_frames)/window_frames, mode='valid')
            rel_best = int(np.argmax(mov))
            best_start_idx = rel_best + margin
            score = float(np.max(mov))

        chorus_start_sec = librosa.frames_to_time(best_start_idx, sr=sr, hop_length=hop_length)
        start = max(0.0, chorus_start_sec - before_chorus)
        return start, "recurrence", score

    except Exception:
        return None, "error", 0.0

def process_file(input_path, output_path):
    try:
        try:
            y, sr = librosa.load(input_path, sr=None)
        except Exception as e:
            print(f"FAILED TO LOAD AUDIO: {e}. Make sure ffmpeg is installed and added to PATH.", file=sys.stderr)
            sys.exit(1)

        start, method, score = find_chorus_librosa_from_y(y, sr)
        if start is None:
            start = 0.0
        
        start_sample = int(start * sr)
        end_sample = start_sample + int(30 * sr) # 30 seconds snippet
        snippet = y[start_sample:end_sample]
        
        sf.write(output_path, snippet, sr)
        print(f"SUCCESS")
    except Exception as e:
        print(f"ERROR: {e}", file=sys.stderr)
        sys.exit(1)

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python snippet_maker.py <input_path> <output_path>")
        sys.exit(1)
    input_path = sys.argv[1]
    output_path = sys.argv[2]
    process_file(input_path, output_path)
