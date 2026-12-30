import io

from PIL import Image, ImageOps, UnidentifiedImageError

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
# Covers are shown at most ~300px wide; this leaves headroom for high-DPI screens
# without storing a full phone-camera photo.
MAX_DIMENSIONS = (1200, 1800)
# Reject absurd dimensions before decoding the pixels (decompression-bomb guard).
Image.MAX_IMAGE_PIXELS = 50_000_000

CONTENT_TYPE = "image/jpeg"


class InvalidCoverError(ValueError):
    pass


def process_cover(raw: bytes) -> bytes:
    """Validate an uploaded image and normalize it to a bounded-size JPEG.

    Decoding it for real (not trusting the filename/Content-Type) is the validation;
    re-encoding also drops EXIF/metadata and any non-image payload appended to the file.
    """
    try:
        with Image.open(io.BytesIO(raw)) as image:
            image = ImageOps.exif_transpose(image)  # honor phone-camera rotation
            image.thumbnail(MAX_DIMENSIONS, Image.Resampling.LANCZOS)
            if image.mode in ("RGBA", "LA", "P"):
                image = image.convert("RGBA")
                flattened = Image.new("RGB", image.size, (255, 255, 255))
                flattened.paste(image, mask=image.getchannel("A"))
                image = flattened
            else:
                image = image.convert("RGB")
            out = io.BytesIO()
            image.save(out, format="JPEG", quality=88, optimize=True)
            return out.getvalue()
    except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError, SyntaxError) as exc:
        raise InvalidCoverError("That file isn't a readable image") from exc
