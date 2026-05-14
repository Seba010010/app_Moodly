from sqlalchemy import Column, Integer, String, Boolean, Date, Float, ForeignKey, Text
from sqlalchemy.orm import relationship
from .database import Base
import datetime

class User(Base):
    __tablename__ = 'users'
    id = Column(String, primary_key=True, index=True)
    email = Column(String, unique=True, nullable=True, index=True)
    hashed_password = Column(String, nullable=True)
    created_at = Column(Date, default=datetime.date.today)
    is_pro = Column(Boolean, default=False)
    anonymous = Column(Boolean, default=True)
    prefs = Column(Text, nullable=True)

    entries = relationship('Entry', back_populates='user')

class Card(Base):
    __tablename__ = 'cards'
    id = Column(Integer, primary_key=True, index=True)
    text = Column(String, nullable=False)
    tag = Column(String, nullable=True)
    is_negative = Column(Boolean, default=False)  # If True, "No" is actually positive
    user_id = Column(String, ForeignKey('users.id'), nullable=True)  # null = global card

    user = relationship('User', backref='cards')

class Entry(Base):
    __tablename__ = 'entries'
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String, ForeignKey('users.id'))
    date = Column(String, index=True)  # store as YYYY-MM-DD string for simplicity
    score = Column(Float, nullable=True)
    notes = Column(Text, nullable=True)

    user = relationship('User', back_populates='entries')
    answers = relationship('Answer', back_populates='entry', cascade='all, delete-orphan')

class Answer(Base):
    __tablename__ = 'answers'
    id = Column(Integer, primary_key=True, index=True)
    entry_id = Column(Integer, ForeignKey('entries.id'))
    card_id = Column(Integer, ForeignKey('cards.id'))
    value = Column(Boolean)

    entry = relationship('Entry', back_populates='answers')
    # card relationship optional
