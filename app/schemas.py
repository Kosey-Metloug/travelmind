from pydantic import BaseModel


class PredictIn(BaseModel):
    ratings: dict[str, float]   # {"museums": 4.5, ...} ; unrated categories are simply absent
