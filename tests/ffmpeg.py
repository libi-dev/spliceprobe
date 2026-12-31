"""Generate short synthetic clips, inspect real ffprobe JSON, then test a matching join."""
from pathlib import Path
import json
import subprocess
import tempfile

cli = Path(__file__).resolve().parents[1] / 'cli.cjs'


def run(*args):
    return subprocess.check_output(args, cwd=folder)


def probe(file):
    return run('ffprobe', '-v', 'error', '-show_streams', '-show_data_hash', 'sha256',
               '-of', 'json', file)


def clip(name, size, sample_rate):
    file = name + '.mp4'
    run('ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', f'testsrc2=size={size}:rate=25',
        '-f', 'lavfi', '-i', f'anullsrc=r={sample_rate}:cl=stereo',
        '-t', '0.4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', file)
    (folder / (name + '.json')).write_bytes(probe(file))


with tempfile.TemporaryDirectory() as temp:
    folder = Path(temp)
    clip('first', '320x180', 48000)
    clip('same', '320x180', 48000)
    clip('changed', '640x360', 44100)
    same = json.loads(run('node', cli, '--check', 'first.json', 'same.json'))
    assert not same['rows'] and not same['gaps']
    diff = json.loads(run('node', cli, 'first.json', 'changed.json'))
    keys = {(i, key) for i, key, *_ in diff['rows']}
    assert {(0, 'width'), (0, 'height'), (1, 'sample_rate'), (0, 'extradata_hash')} <= keys, keys
    print('Detected changes', sorted(keys))
    (folder / 'clips.txt').write_text("file 'first.mp4'\nfile 'same.mp4'\n", encoding='ascii')
    run('ffmpeg', '-v', 'error', '-f', 'concat', '-i', 'clips.txt', '-c', 'copy', 'joined.mp4')
    streams = json.loads(probe('joined.mp4'))['streams']
    assert [s['codec_type'] for s in streams] == ['video', 'audio']
    assert int(streams[0]['nb_frames']) == 20
    print('Matching test clips joined with stream copy. Verified 20 video frames and an audio stream.')
