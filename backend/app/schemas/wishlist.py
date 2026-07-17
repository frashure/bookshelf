from pydantic import BaseModel

from app.schemas.edition import EditionSummary, WorkRef


class WishlistItem(BaseModel):
    edition: EditionSummary
    work: WorkRef
