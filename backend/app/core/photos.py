"""Profile pictures for people and customers: one image each, kept in file storage, served back through the API."""
from fastapi import HTTPException, UploadFile, status
from fastapi.responses import FileResponse

from app.core.storage import get_storage

TYPES = {"image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp", "image/gif": ".gif"}
MAX_BYTES = 2 * 1024 * 1024
# the first bytes of each allowed type: the content is checked, not only what the browser says it is
MAGIC = ((b"\x89PNG", ".png"), (b"\xff\xd8\xff", ".jpg"), (b"RIFF", ".webp"), (b"GIF8", ".gif"))


async def read_image(file: UploadFile) -> tuple[bytes, str]:
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "The picture is larger than 2 MB")
    ext = next((e for sig, e in MAGIC if data.startswith(sig)), None)
    if ext is None or (ext == ".webp" and data[8:12] != b"WEBP"):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Use a PNG, JPG, WEBP or GIF picture")
    return data, ext


def replace(old: str | None, data: bytes, ext: str) -> str:
    st = get_storage()
    name = st.save(data, ext)
    if old:
        try:
            st.delete(old)
        except (OSError, ValueError):
            pass
    return name


def remove(old: str | None) -> None:
    if old:
        try:
            get_storage().delete(old)
        except (OSError, ValueError):
            pass


def serve(name: str | None) -> FileResponse:
    if not name:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No picture")
    try:
        p = get_storage().path(name)
    except ValueError:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No picture")
    if not p.exists():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No picture")
    media = next((t for t, e in TYPES.items() if name.endswith(e)), "application/octet-stream")
    return FileResponse(p, media_type=media, headers={"Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff"})
