from pydantic import BaseModel, ConfigDict


class GenreRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str | None
    heading: str
    label: str
