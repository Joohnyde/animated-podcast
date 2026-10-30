"""Explicit user-run download only. Analysis never invokes this script."""
import argparse,os,shutil
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--emotion',action='store_true');p.add_argument('--laughter',action='store_true');a=p.parse_args()
if not (a.emotion or a.laughter):p.error('Select --emotion and/or --laughter. See licenses before download.')
os.environ.pop('HF_HUB_OFFLINE',None)
if a.emotion:
    from huggingface_hub import snapshot_download
    snapshot_download('emotion2vec/emotion2vec_plus_large',local_dir='models/emotion2vec_plus_large')
    print('Emotion downloaded. Record model revision/license for your production use.')
if a.laughter:
    import tensorflow_hub as hub
    src=hub.resolve('https://tfhub.dev/google/yamnet/1')
    shutil.copytree(src,'models/yamnet',dirs_exist_ok=True)
    print('YAMNet downloaded.')
