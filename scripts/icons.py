"""Genera los iconos originales de MiMapa. Requiere Pillow solo para regenerarlos."""
from pathlib import Path
from PIL import Image, ImageDraw

output = Path(__file__).resolve().parents[1] / 'public' / 'icons'
output.mkdir(parents=True, exist_ok=True)
for filename, size in [('icon-192.png', 192), ('icon-512.png', 512), ('maskable-512.png', 512), ('apple-touch-icon.png', 180)]:
    image = Image.new('RGB', (1024, 1024), '#11695e')
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((210, 210, 814, 814), 125, fill='#eaf1df')
    draw.polygon([(315, 360), (445, 315), (580, 365), (710, 320), (710, 675), (580, 720), (445, 670), (315, 715)], fill='#11695e')
    draw.line([(445, 330), (445, 653)], fill='#eaf1df', width=15)
    draw.line([(580, 385), (580, 700)], fill='#eaf1df', width=15)
    draw.ellipse((541, 390, 691, 540), fill='#e8b264')
    draw.polygon([(551, 505), (680, 505), (616, 596)], fill='#e8b264')
    draw.ellipse((589, 438, 643, 492), fill='#11695e')
    image.resize((size, size), Image.Resampling.LANCZOS).save(output / filename)
print('Cuatro iconos PWA generados.')
