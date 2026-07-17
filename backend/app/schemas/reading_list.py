from pydantic import BaseModel

from app.schemas.edition import EditionSummary, WorkRef
from app.schemas.reading_log import ReadingLogRead


class ReadingListItem(BaseModel):
    edition: EditionSummary
    work: WorkRef
    log: ReadingLogRead
