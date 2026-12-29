from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth import require_roles
from app.database import get_db
from app.models import Observation, Role, User
from app.schemas import ObservationCreate, ObservationOut

router = APIRouter(prefix="/api/observations", tags=["observations"])


@router.post("", response_model=ObservationOut)
def create_observation(
    payload: ObservationCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_roles(Role.ADMIN)),
):
    observation = Observation(**payload.model_dump())
    db.add(observation)
    db.commit()
    db.refresh(observation)
    return observation


@router.get("", response_model=list[ObservationOut])
def list_observations(db: Session = Depends(get_db), user: User = Depends(require_roles(Role.ADMIN, Role.MINISTER))):
    return db.query(Observation).order_by(Observation.observed_at.desc()).limit(1000).all()
