from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from . import models
from .database import engine, get_db
from . import crud, schemas, auth
import uuid

# create DB
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title='Moodly Backend (MVP)')

# CORS - permissive for local development / Expo
# NOTE: for production, restrict allow_origins to the real frontend origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# seed some demo cards if missing
@app.on_event('startup')
def startup_seed():
    db = next(get_db())
    cards = crud.get_cards(db)
    if not cards:
        demo_cards = [
            {'text': 'Me sentí productivo', 'tag': 'trabajo', 'is_negative': False},
            {'text': 'Hice ejercicio', 'tag': 'salud', 'is_negative': False},
            {'text': 'Comí sano', 'tag': 'salud', 'is_negative': False},
            {'text': 'Me sentí ansioso', 'tag': 'bienestar', 'is_negative': True},
            {'text': 'Tuve una buena noche de sueño', 'tag': 'salud', 'is_negative': False},
            {'text': 'Pasé tiempo con familia', 'tag': 'relaciones', 'is_negative': False},
            {'text': 'Aprendí algo nuevo', 'tag': 'desarrollo', 'is_negative': False},
            {'text': 'Me sentí estresado', 'tag': 'bienestar', 'is_negative': True},
            {'text': 'Tuve una conversación significativa', 'tag': 'relaciones', 'is_negative': False},
            {'text': 'Completé mis tareas', 'tag': 'trabajo', 'is_negative': False},
        ]
        for card_data in demo_cards:
            c = models.Card(text=card_data['text'], tag=card_data['tag'], is_negative=card_data['is_negative'])
            db.add(c)
        db.commit()

@app.post('/auth/anon', response_model=schemas.UserOut)
def auth_anon():
    # create anonymous user and return token
    user_id = str(uuid.uuid4())
    db = next(get_db())
    user = crud.create_user(db, user_id=user_id)
    token = auth.create_access_token({'sub': user_id})
    return {'user_id': user_id, 'token': token}

@app.get('/cards', response_model=list[schemas.CardOut])
def get_cards(db: Session = Depends(get_db), tag: str = None, current_user=Depends(auth.get_current_user_optional)):
    user_id = current_user.id if current_user else None
    cards = crud.get_cards(db, user_id=user_id)
    if tag:
        cards = [c for c in cards if c.tag == tag]
    # Add is_own field
    result = []
    for c in cards:
        card_dict = {
            'id': c.id,
            'text': c.text,
            'tag': c.tag,
            'is_negative': c.is_negative,
            'user_id': c.user_id,
            'is_own': c.user_id == user_id if user_id else False
        }
        result.append(card_dict)
    return result

@app.get('/cards/mine', response_model=list[schemas.CardOut])
def get_my_cards(db: Session = Depends(get_db), current_user=Depends(auth.get_current_user)):
    """Get only the current user's custom cards."""
    cards = crud.get_user_cards(db, user_id=current_user.id)
    return [{'id': c.id, 'text': c.text, 'tag': c.tag, 'is_negative': c.is_negative, 'user_id': c.user_id, 'is_own': True} for c in cards]

@app.post('/cards', response_model=schemas.CardOut)
def create_card(card: schemas.CardCreate, db: Session = Depends(get_db), current_user=Depends(auth.get_current_user)):
    """Create a new custom card for the current user."""
    created = crud.create_card(db, text=card.text, tag=card.tag, is_negative=card.is_negative, user_id=current_user.id)
    return {'id': created.id, 'text': created.text, 'tag': created.tag, 'is_negative': created.is_negative, 'user_id': created.user_id, 'is_own': True}

@app.delete('/cards/{card_id}')
def delete_card(card_id: int, db: Session = Depends(get_db), current_user=Depends(auth.get_current_user)):
    """Delete a custom card (only if it belongs to the current user)."""
    deleted = crud.delete_card(db, card_id=card_id, user_id=current_user.id)
    if not deleted:
        raise HTTPException(status_code=404, detail='Card not found or not yours')
    return {'success': True}

@app.get('/categories')
def get_categories(db: Session = Depends(get_db), current_user=Depends(auth.get_current_user_optional)):
    # Get unique tags from all cards the user can see
    user_id = current_user.id if current_user else None
    cards = crud.get_cards(db, user_id=user_id)
    tags = list(set(c.tag for c in cards if c.tag))
    return {'categories': sorted(tags)}

@app.post('/entries', response_model=schemas.EntryOut)
def create_entry(entry: schemas.EntryCreate, db: Session = Depends(get_db), current_user=Depends(auth.get_current_user)):
    # ensure user matches token
    if current_user.id != entry.user_id:
        raise HTTPException(status_code=403, detail='user mismatch')
    created = crud.create_entry(db, user_id=entry.user_id, date=entry.date, answers=[a.dict() for a in entry.answers], notes=entry.notes)
    return created

@app.get('/entries/{user_id}', response_model=list[schemas.EntryOut])
def list_entries(user_id: str, db: Session = Depends(get_db), current_user=Depends(auth.get_current_user)):
    if current_user.id != user_id:
        raise HTTPException(status_code=403, detail='user mismatch')
    return crud.get_entries_for_user(db, user_id=user_id)

# ==================== Email Authentication Endpoints ====================

@app.post('/auth/register', response_model=schemas.UserOut)
def register(data: schemas.UserRegister, db: Session = Depends(get_db)):
    """Register a new user with email and password."""
    # Check if email already exists
    existing = crud.get_user_by_email(db, email=data.email)
    if existing:
        raise HTTPException(status_code=400, detail='Email already registered')
    
    # Create new user
    user_id = str(uuid.uuid4())
    hashed_pw = auth.hash_password(data.password)
    user = crud.create_registered_user(db, user_id=user_id, email=data.email, hashed_password=hashed_pw)
    
    # If anonymous_user_id provided, link their data
    if data.anonymous_user_id:
        crud.link_anonymous_user(db, anonymous_user_id=data.anonymous_user_id, new_user_id=user_id)
    
    token = auth.create_access_token({'sub': user_id})
    return {'user_id': user_id, 'token': token}

@app.post('/auth/login', response_model=schemas.UserOut)
def login(data: schemas.UserLogin, db: Session = Depends(get_db)):
    """Login with email and password."""
    user = crud.get_user_by_email(db, email=data.email)
    if not user or not user.hashed_password:
        raise HTTPException(status_code=401, detail='Invalid email or password')
    
    if not auth.verify_password(data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail='Invalid email or password')
    
    token = auth.create_access_token({'sub': user.id})
    return {'user_id': user.id, 'token': token}

@app.get('/auth/me')
def get_profile(current_user=Depends(auth.get_current_user)):
    """Get current user profile."""
    return {
        'user_id': current_user.id,
        'email': current_user.email,
        'anonymous': current_user.anonymous,
        'is_pro': current_user.is_pro
    }
