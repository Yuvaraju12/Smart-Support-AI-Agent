"""Local, single-worker authentication. Run python -m backend.auth to create an admin."""
from contextlib import closing
from getpass import getpass
from pathlib import Path
import secrets
import sqlite3
import time
from uuid import uuid4
from typing import Literal

import jwt
from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash
from pydantic import BaseModel, EmailStr, Field, ConfigDict, ValidationError, SecretStr

router = APIRouter(prefix="/auth", tags=["Account"])
DB = Path(__file__).resolve().parents[1] / "support_users.db"
# Intentionally expires every session on server restart.
KEY = secrets.token_bytes(32)
bearer = HTTPBearer(auto_error=False)
hasher = PasswordHash.recommended()
dummy = hasher.hash(secrets.token_urlsafe())
sessions = set()

with closing(sqlite3.connect(DB)) as db:
    db.execute("""CREATE TABLE IF NOT EXISTS accounts(
        id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('customer','admin'))
    )""")
    db.execute("""CREATE TABLE IF NOT EXISTS profile_plans(
        account_id TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
        display_name TEXT NOT NULL DEFAULT '',
        plan TEXT NOT NULL DEFAULT 'Free' CHECK(plan IN ('Free','Pro')),
        changed_at INTEGER
    )""")
    db.commit()


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: EmailStr
    password: SecretStr = Field(min_length=12, max_length=128)


def create_account(data, role):
    with closing(sqlite3.connect(DB, timeout=10)) as db:
        try:
            db.execute("INSERT INTO accounts VALUES(?,?,?,?)",
                       (str(uuid4()), data.email.casefold(),
                        hasher.hash(data.password.get_secret_value()), role))
            db.commit()
        except sqlite3.IntegrityError:
            raise HTTPException(409, "Account already exists. Sign in instead.") from None


@router.post("/register", status_code=201)
def register(data: Credentials):
    create_account(data, "customer")
    return {"created": True}


@router.post("/login")
def login(data: Credentials, response: Response):
    with closing(sqlite3.connect(DB)) as db:
        row = db.execute("SELECT id,password_hash,role FROM accounts WHERE email=?",
                         (data.email.casefold(),)).fetchone()
    if not hasher.verify(data.password.get_secret_value(), row[1] if row else dummy) or not row:
        raise HTTPException(401, "Incorrect email or password.")
    now = int(time.time())
    sid = str(uuid4())
    token = jwt.encode(dict(sub=row[0], jti=sid, exp=now+1800, iat=now), KEY, algorithm="HS256")
    sessions.add(sid)
    response.headers["Cache-Control"] = "no-store"
    return {"access_token": token, "token_type":"bearer", "email":data.email,
            "role":row[2], "expires_in":1800}


def current_user(auth: HTTPAuthorizationCredentials | None = Depends(bearer)):
    denied = HTTPException(401, "Sign in again.", headers={"WWW-Authenticate":"Bearer"})
    if not auth:
        raise denied
    try:
        claims = jwt.decode(auth.credentials, KEY, algorithms=["HS256"],
                            options={"require":["exp","sub","jti","iat"]})
    except jwt.InvalidTokenError:
        raise denied from None
    if claims["jti"] not in sessions:
        raise denied
    with closing(sqlite3.connect(DB)) as db:
        row = db.execute("SELECT role FROM accounts WHERE id=?", (claims["sub"],)).fetchone()
    if not row:
        raise denied
    return {"id":claims["sub"], "role":row[0], "sid":claims["jti"]}


def admin(user=Depends(current_user)):
    if user["role"] != "admin":
        raise HTTPException(403, "Administrator access required.")
    return user


@router.post("/logout")
def logout(user=Depends(current_user)):
    sessions.discard(user["sid"])
    return {"signed_out": True}



class ProfileEdit(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=60)


class PlanEdit(BaseModel):
    model_config = ConfigDict(extra="forbid")
    plan: Literal["Free", "Pro"]


def profile(account_id):
    with closing(sqlite3.connect(DB)) as db:
        db.row_factory = sqlite3.Row
        row = db.execute("""
            SELECT a.email, a.role, COALESCE(p.display_name,'') AS name,
                   COALESCE(p.plan,'Free') AS plan, p.changed_at
            FROM accounts a LEFT JOIN profile_plans p ON p.account_id=a.id
            WHERE a.id=?""", (account_id,)).fetchone()
        if not row:
            raise HTTPException(401, "Sign in again.")
        return dict(row)


@router.get("/profile")
def get_profile(user=Depends(current_user)):
    return profile(user["id"])


@router.post("/profile")
def edit_profile(data: ProfileEdit, user=Depends(current_user)):
    with closing(sqlite3.connect(DB, timeout=10)) as db:
        db.execute("""INSERT INTO profile_plans(account_id, display_name) VALUES (?,?)
            ON CONFLICT(account_id) DO UPDATE SET display_name=excluded.display_name""",
            (user["id"], data.name))
        db.commit()
    return profile(user["id"])


# Local demo only. No payment processing or privileged access.
@router.post("/demo-plan")
def edit_plan(data: PlanEdit, user=Depends(current_user)):
    with closing(sqlite3.connect(DB, timeout=10)) as db:
        db.execute("""INSERT INTO profile_plans(account_id,plan,changed_at) VALUES(?,?,?)
            ON CONFLICT(account_id) DO UPDATE SET plan=excluded.plan, changed_at=excluded.changed_at
            WHERE profile_plans.plan<>excluded.plan""",
            (user["id"], data.plan, int(time.time())))
        db.commit()
    return profile(user["id"])


if __name__ == "__main__":
    try:
        email = input("New admin email: ").strip()
        password = getpass("New admin password (12-128 characters): ")
        if password != getpass("Confirm password: "):
            raise SystemExit("Passwords did not match.")
        create_account(Credentials(email=email, password=password), "admin")
        print("Admin created.")
    except (ValidationError, HTTPException):
        raise SystemExit("Use a valid unused email and 12-128 character password.") from None
