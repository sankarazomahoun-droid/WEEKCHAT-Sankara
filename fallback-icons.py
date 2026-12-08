# Icones de secours : ecrit ic_launcher*.png a toutes les densites depuis assets/icon-only.png
# et supprime les icones adaptatives (mipmap-anydpi-v26) pour que ces PNG soient utilises.
import os, shutil
from PIL import Image
res = os.path.join(os.path.dirname(__file__), '..', 'android', 'app', 'src', 'main', 'res')
src = Image.open(os.path.join(os.path.dirname(__file__), '..', 'assets', 'icon-only.png')).convert('RGBA')
sizes = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}
for d, px in sizes.items():
    folder = os.path.join(res, 'mipmap-' + d); os.makedirs(folder, exist_ok=True)
    im = src.resize((px, px), Image.LANCZOS)
    for name in ('ic_launcher.png', 'ic_launcher_round.png', 'ic_launcher_foreground.png'):
        im.save(os.path.join(folder, name))
shutil.rmtree(os.path.join(res, 'mipmap-anydpi-v26'), ignore_errors=True)
print('icones de secours ecrites')
