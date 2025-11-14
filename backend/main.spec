# backend.spec

import sys
from pathlib import Path
from PyInstaller.utils.hooks import collect_submodules

block_cipher = None


def _resolve_base_path():
    if '__file__' in globals():
        return Path(__file__).resolve().parent
    for arg in reversed(sys.argv):
        if arg.endswith('.spec'):
            candidate = Path(arg)
            if candidate.exists():
                return candidate.resolve().parent
    return Path.cwd()


BASE_PATH = _resolve_base_path()

datas = []
model_dir = BASE_PATH / 'model'
if model_dir.exists():
    datas.append((str(model_dir / '*.pt'), 'model'))

database_dir = BASE_PATH / 'database'
if database_dir.exists():
    datas.append((str(database_dir / '*.db'), 'database'))

analysis_scripts = [str(BASE_PATH / 'main.py')]

a = Analysis(
    analysis_scripts,
    pathex=[str(BASE_PATH)],
    binaries=[],
    datas=datas,
    hiddenimports=collect_submodules('cv2') + [
        'ultralytics',
        'flask',
        'cv2',
        'serial',
        'serial.tools.list_ports',
    ],
    hookspath=[],
    runtime_hooks=[],
    excludes=[],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher,
)

pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name='backend',
    debug=False,
    strip=False,
    upx=True,
    runtime_tmpdir=None,
    console=True,
)

coll = COLLECT(
    exe,
    a.binaries,
    a.zipfiles,
    a.datas,
    strip=False,
    upx=True,
    name='backend',
)
