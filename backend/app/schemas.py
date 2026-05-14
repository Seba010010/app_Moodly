from pydantic import BaseModel
from typing import List, Optional

class CardOut(BaseModel):
    id: int
    text: str
    tag: Optional[str]
    is_negative: bool = False
    user_id: Optional[str] = None
    is_own: bool = False  # True if this card belongs to the requesting user

    class Config:
        orm_mode = True

class CardCreate(BaseModel):
    text: str
    tag: Optional[str] = None
    is_negative: bool = False

class AnswerCreate(BaseModel):
    card_id: int
    value: bool

class EntryCreate(BaseModel):
    user_id: str
    date: str  # YYYY-MM-DD
    answers: List[AnswerCreate]
    notes: Optional[str] = None

class AnswerOut(BaseModel):
    id: int
    card_id: int
    value: bool

    class Config:
        orm_mode = True

class EntryOut(BaseModel):
    id: int
    user_id: str
    date: str
    score: Optional[float]
    notes: Optional[str]
    answers: List[AnswerOut] = []

    class Config:
        orm_mode = True

class UserOut(BaseModel):
    user_id: str
    token: str

class UserRegister(BaseModel):
    email: str
    password: str
    anonymous_user_id: Optional[str] = None  # To link existing anonymous data

class UserLogin(BaseModel):
    email: str
    password: str

class UserProfile(BaseModel):
    user_id: str
    email: Optional[str]
    anonymous: bool
    is_pro: bool

    class Config:
        orm_mode = True
