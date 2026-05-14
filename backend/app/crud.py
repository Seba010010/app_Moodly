from sqlalchemy.orm import Session
from sqlalchemy import or_
from . import models
from typing import List, Optional

def get_cards(db: Session, user_id: Optional[str] = None) -> List[models.Card]:
    """Get all global cards plus user's own cards if user_id provided."""
    if user_id:
        return db.query(models.Card).filter(
            or_(models.Card.user_id == None, models.Card.user_id == user_id)
        ).all()
    return db.query(models.Card).filter(models.Card.user_id == None).all()

def get_user_cards(db: Session, user_id: str) -> List[models.Card]:
    """Get only the user's custom cards (not global)."""
    return db.query(models.Card).filter(models.Card.user_id == user_id).all()

def create_card(db: Session, text: str, tag: Optional[str], is_negative: bool, user_id: str) -> models.Card:
    """Create a new user-owned card."""
    card = models.Card(text=text, tag=tag, is_negative=is_negative, user_id=user_id)
    db.add(card)
    db.commit()
    db.refresh(card)
    return card

def delete_card(db: Session, card_id: int, user_id: str) -> bool:
    """Delete a card if it belongs to the user. Returns True if deleted."""
    card = db.query(models.Card).filter(
        models.Card.id == card_id,
        models.Card.user_id == user_id  # Only delete own cards
    ).first()
    if card:
        db.delete(card)
        db.commit()
        return True
    return False

def create_user(db: Session, user_id: str):
    user = models.User(id=user_id)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user

def get_user(db: Session, user_id: str):
    return db.query(models.User).filter(models.User.id == user_id).first()

def get_user_by_email(db: Session, email: str):
    return db.query(models.User).filter(models.User.email == email).first()

def create_registered_user(db: Session, user_id: str, email: str, hashed_password: str):
    """Create a new registered (non-anonymous) user."""
    user = models.User(
        id=user_id,
        email=email,
        hashed_password=hashed_password,
        anonymous=False
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user

def link_anonymous_user(db: Session, anonymous_user_id: str, new_user_id: str):
    """Transfer all entries from anonymous user to the new registered user."""
    # Update all entries from old user to new user
    db.query(models.Entry).filter(
        models.Entry.user_id == anonymous_user_id
    ).update({models.Entry.user_id: new_user_id})
    db.commit()

def create_entry(db: Session, user_id: str, date: str, answers: List[dict], notes: str = None):
    # compute simple score: percent of true answers
    true_count = sum(1 for a in answers if a.get('value'))
    score = (true_count / max(1, len(answers)))
    entry = models.Entry(user_id=user_id, date=date, score=score, notes=notes)
    db.add(entry)
    db.commit()
    db.refresh(entry)
    # create answers
    for a in answers:
        ans = models.Answer(entry_id=entry.id, card_id=a.get('card_id'), value=a.get('value'))
        db.add(ans)
    db.commit()
    db.refresh(entry)
    return entry

def get_entries_for_user(db: Session, user_id: str):
    return db.query(models.Entry).filter(models.Entry.user_id == user_id).order_by(models.Entry.date.desc()).all()
