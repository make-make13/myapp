import os
import sys
import json
import shutil
import tempfile
import subprocess
import math
import traceback

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8')

# Env vars
os.environ["OPENBLAS_NUM_THREADS"] = "1"
os.environ["OMP_NUM_THREADS"] = "1"
os.environ["MKL_NUM_THREADS"] = "1"
os.environ["NUMEXPR_NUM_THREADS"] = "1"

try:
    import numpy as np
    import librosa
    import soundfile as sf
except ImportError as e:
    print(json.dumps({"type": "error", "message": f"Import error: {e}. Please install required packages."}))
    sys.exit(1)

# Configuration
SEP_CLI = "demucs"
FFMPEG_BIN = "ffmpeg"
DEMUX_TIMEOUT = 600
SEP_SCORE_THRESHOLD = 0.35

def rms_db(y):
    if y is None or len(y) == 0:
        return -999.0
    rms = np.sqrt(np.mean(np.asarray(y, dtype=float)**2))
    return 20.0 * math.log10(rms + 1e-12)

def compute_sep_score(vocal_path, accom_path):
    try:
        y_v, sr_v = librosa.load(vocal_path, sr=None, mono=True)
        y_a, sr_a = librosa.load(accom_path, sr=None, mono=True)
        if sr_v != sr_a:
            y_a = librosa.resample(y_a, orig_sr=sr_a, target_sr=sr_v)
        db_v = rms_db(y_v)
        db_a = rms_db(y_a)
        lin_v = 10**(db_v/20.0)
        lin_a = 10**(db_a/20.0) + 1e-12
        return float(lin_v / lin_a)
    except Exception:
        return 1.0

def run_separator_cli(input_path, out_dir, two_stems=True, timeout=DEMUX_TIMEOUT):
    try:
        if shutil.which(SEP_CLI) is None:
            return None, None, "cli_missing"
        os.makedirs(out_dir, exist_ok=True)

        cmd = [SEP_CLI, "--two-stems=vocals", "-o", out_dir, input_path]

        proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=timeout)
        if proc.returncode != 0:
            return None, None, f"cli_error: {proc.stderr.decode('utf-8', errors='ignore')}"

        vocal = None
        accom = None
        base = os.path.splitext(os.path.basename(input_path))[0]
        candidate_dirs = [
            os.path.join(out_dir, "htdemucs", base),
            os.path.join(out_dir, "mdx_extra", base),
            os.path.join(out_dir, base),
            out_dir
        ]
        for d in candidate_dirs:
            if not os.path.isdir(d):
                continue
            for fname in os.listdir(d):
                name = fname.lower()
                path = os.path.join(d, fname)
                if "voc" in name and vocal is None:
                    vocal = path
                if ("no_vocals" in name or "accompaniment" in name or "instrumental" in name or "accomp" in name) and accom is None:
                    accom = path
            if vocal and accom:
                return vocal, accom, "ok"

        return vocal, accom, "partial"
    except subprocess.TimeoutExpired:
        return None, None, "timeout"
    except Exception as e:
        return None, None, f"error: {e}"

def ffmpeg_mid_side_cancel(input_path, out_path):
    cmd = [
        FFMPEG_BIN, "-y", "-i", input_path,
        "-af", "pan=stereo|c0=0.5*c0-0.5*c1|c1=0.5*c1-0.5*c0",
        "-c:a", "pcm_s16le", out_path
    ]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    return proc.returncode == 0

def make_minus_for_snippet(snippet_path, out_minus_path, tmpdir=None):
    tmpdir = tmpdir or tempfile.mkdtemp(prefix="sep_")
    try:
        vocal, accom, status = run_separator_cli(snippet_path, tmpdir)
        if status == "ok" and vocal and accom:
            score = compute_sep_score(vocal, accom)
            if score < SEP_SCORE_THRESHOLD:
                shutil.copy(accom, out_minus_path)
                return True, "demucs_success"
        
        # Fallback
        fallback_tmp = os.path.join(tmpdir, "fallback_minus.wav")
        ok = ffmpeg_mid_side_cancel(snippet_path, fallback_tmp)
        if ok:
            shutil.copy(fallback_tmp, out_minus_path)
            return True, "ffmpeg_fallback"
        
        return False, f"all_methods_failed (status: {status})"
    except Exception as e:
        return False, str(e)
    finally:
        try:
            shutil.rmtree(tmpdir)
        except Exception:
            pass

def process_all(snippets_dir, finish_dir):
    os.makedirs(finish_dir, exist_ok=True)
    files = [f for f in sorted(os.listdir(snippets_dir)) if f.lower().endswith(('.mp3', '.wav', '.flac'))]
    
    print(json.dumps({"type": "start", "total": len(files)}), flush=True)
    
    for i, fname in enumerate(files):
        snippet_path = os.path.join(snippets_dir, fname)
        base_name = os.path.splitext(fname)[0]
        
        minus_idx = i * 2 + 1
        orig_idx = i * 2 + 2
        
        minus_name = f"{minus_idx:03d}_{base_name}.wav"
        orig_name = f"{orig_idx:03d}_{base_name}.wav"
        
        out_minus_path = os.path.join(finish_dir, minus_name)
        out_orig_path = os.path.join(finish_dir, orig_name)
        
        # Copy original (convert to wav if needed, or just copy)
        try:
            y, sr = librosa.load(snippet_path, sr=None, mono=False)
            sf.write(out_orig_path, y.T if y.ndim == 2 else y, sr)
        except Exception as e:
            shutil.copy(snippet_path, out_orig_path) # fallback copy
            
        # Generate minus
        ok, note = make_minus_for_snippet(snippet_path, out_minus_path)
        
        if ok:
            print(json.dumps({"type": "progress", "current": fname, "status": "ok", "note": note}), flush=True)
        else:
            print(json.dumps({"type": "error_track", "current": fname, "message": note}), flush=True)

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(json.dumps({"type": "error", "message": "Usage: python minus_maker.py <snippets_dir> <finish_dir>"}))
        sys.exit(1)
        
    snippets_dir = sys.argv[1]
    finish_dir = sys.argv[2]
    process_all(snippets_dir, finish_dir)
