from datetime import date

from pydantic import BaseModel, ConfigDict


class AuthorRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    bio: str | None = None
    birth_date: date | None = None


class AuthorInput(BaseModel):
    """Author reference used when creating/updating a Work; matched by name or created new.

    bio/birth_date are optional enrichment, opportunistically populated from
    Open Library's /authors/{id}.json when the lookup source is Open Library.
    """

    name: str
    bio: str | None = None
    birth_date: date | None = None
