# নমুনা PDF বানায় (reportlab + FreeSans): বাংলা কোডপয়েন্ট যেমন আছে তেমনই সংরক্ষণ হয়, তাই লেখা বের করার পরীক্ষা চলে।
# (এটি আকারে শেপিং করে না, তাই দেখতে বাংলা-সুন্দর নয়; শুধু লেখা-বের-করা যাচাইয়ের জন্য।)
import sys
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
import json
out, spec = sys.argv[1], json.load(open(sys.argv[2], encoding='utf8'))
pdfmetrics.registerFont(TTFont('F', '/usr/share/fonts/truetype/freefont/FreeSans.ttf'))
c = canvas.Canvas(out, pagesize=(420, 595))
for page in spec:
    y = 540
    if page == ['__IMAGE__']:
        c.setFillGray(0.8); c.rect(30, 300, 300, 200, fill=1); c.setFillGray(0); c.rect(60, 400, 200, 30, fill=1); c.showPage(); continue
    for i, line in enumerate(page):
        c.setFont('F', 16 if i == 0 else 11)
        # দীর্ঘ লাইন ভেঙে লেখা (প্রায় ৫০ অক্ষর)
        words, buf = line.split(' '), ''
        for w in words:
            if len(buf) + len(w) > 48: c.drawString(30, y, buf); y -= 16; buf = w
            else: buf = (buf + ' ' + w).strip()
        c.drawString(30, y, buf); y -= 26
    c.showPage()
c.save()
