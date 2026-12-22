"""Generate the app's PNG icons using the Python standard library."""
import struct
import zlib


def chunk(kind, data):
    return struct.pack('!I', len(data)) + kind + data + struct.pack('!I', zlib.crc32(kind + data) & 0xffffffff)


def icon(size):
    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            a, b = x / size, y / size
            color = (2, int(75 + 75 * a), int(134 + 65 * a))
            if .25 < a < .75 and .18 < b < .82:
                color = (255, 255, 255)
                if .33 < a < .67 and any(abs(b - line) < .018 for line in (.39, .50, .61)):
                    color = (2, 95, 155)
            rows.extend(color)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('!2I5B', size, size, 8, 2, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(rows, 9)) + chunk(b'IEND', b'')
    with open(f'icon-{size}.png', 'wb') as output:
        output.write(png)


for dimension in (192, 512):
    icon(dimension)
