import hashlib
import hmac
import secrets
from datetime import timedelta

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from sqlalchemy import select

from .core import database, now, settings
from .models import Assignment, Login, Role, User


def check(condition, status=409, message="Operation conflicts with current state"):
    if not condition:
        raise HTTPException(status, message)


def origin(request: Request):
    if request.method != "GET" and "origin" in request.headers:
        check(
            request.headers["origin"] in settings.cors_origins.split(","),
            403,
            "Invalid origin",
        )


api = APIRouter(prefix="/api/v1", dependencies=[Depends(origin)])
DB = Depends(database, scope="function")
hasher = PasswordHasher()


class Input(BaseModel):
    model_config = ConfigDict(
        extra="forbid", str_strip_whitespace=True, str_min_length=1, str_max_length=500
    )


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: EmailStr
    password: str = Field(min_length=10, max_length=128)


class Signup(Credentials):
    password: str = Field(min_length=10, max_length=128, pattern=r"\S")
    full_name: str = Field(min_length=1, max_length=120, pattern=r"\S")


class Roles(Input):
    roles: set[str] = Field(min_length=1)


class Active(Input):
    reason: str | None = Field(default=None, max_length=500)
    is_active: bool


def roles(db, uid):
    return set(
        db.scalars(
            select(Role.name)
            .join(Assignment, Assignment.role_id == Role.id)
            .where(Assignment.user_id == uid)
        )
    )


def profile(db, u):
    return {
        "id": u.id,
        "full_name": u.full_name,
        "email": u.email,
        "is_active": u.is_active,
        "roles": sorted(roles(db, u.id)),
    }


def assign(db, u, names, actor):
    selected = list(db.scalars(select(Role).where(Role.name.in_(names))))
    check(len(selected) == len(names), 422, "Unknown role")
    for a in db.scalars(select(Assignment).filter_by(user_id=u.id)):
        if a.role_id not in [r.id for r in selected]:
            db.delete(a)
    for r in selected:
        if not db.get(Assignment, (u.id, r.id)):
            db.add(Assignment(user_id=u.id, role_id=r.id, created_by=actor))
    db.flush()


def create(db, data, actor=None, *, customer=False):
    u = User(
        email=data.email.lower(),
        full_name=data.full_name.strip(),
        password_hash=hasher.hash(data.password),
        created_by=actor,
    )
    db.add(u)
    db.flush()
    assign(db, u, {"CUSTOMER" if customer else "SALES"}, actor or u.id)
    return u


@api.post("/auth/signup", status_code=201)
def signup(data: Signup, db=DB):
    return profile(db, create(db, data, customer=True))


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def signature(s):
    return hmac.digest(settings.secret_key.encode(), s.encode(), "sha256").hex()


def issue(db, u, res, session=None):
    raw = secrets.token_urlsafe(48)
    if not session:
        session = Login(
            user_id=u.id,
            created_by=u.id,
            refresh_token_hash=digest(raw),
            expires_at=now() + timedelta(days=settings.refresh_token_expire_days),
        )
        db.add(session)
        db.flush()
    else:
        session.change(u.id, refresh_token_hash=digest(raw))
    ttl = settings.access_token_expire_minutes * 60
    import time

    value = f"{session.id}.{int(time.time()) + ttl}"
    for name, token, age, path in [
        ("access", value + "." + signature(value), ttl, "/"),
        (
            "refresh",
            raw,
            int((session.expires_at - now()).total_seconds()),
            "/api/v1/auth",
        ),
    ]:
        res.set_cookie(
            name,
            token,
            max_age=age,
            httponly=True,
            secure=settings.app_env == "production",
            samesite="strict",
            path=path,
        )
    return profile(db, u)


@api.post("/auth/login")
def login(data: Credentials, response: Response, db=DB):
    return password_login(db, data, response, False)


@api.post("/auth/customer/login")
def customer_login(data: Credentials, response: Response, db=DB):
    return password_login(db, data, response, True)


def check_portal(db, u, customer):
    names = roles(db, u.id)
    check(
        names == {"CUSTOMER"} if customer else bool(names) and "CUSTOMER" not in names,
        403,
        "Use staff sign-in for this account"
        if customer
        else "Use customer sign-in for this account",
    )


def password_login(db, data, response, customer):
    u = db.scalar(select(User).filter_by(email=data.email.lower()))
    try:
        ok = u and u.is_active and hasher.verify(u.password_hash, data.password)
    except VerifyMismatchError:
        ok = False
    check(ok, 401, "Invalid credentials")
    check_portal(db, u, customer)
    u.change(u.id, last_login_at=now())
    return issue(db, u, response)


class GoogleLogin(BaseModel):
    credential: str = Field(min_length=1, max_length=8192)
    customer: bool = False


@api.get("/auth/providers")
def providers():
    return {"google_client_id": settings.google_client_id}


@api.post("/auth/google")
def google_login(data: GoogleLogin, response: Response, db=DB):
    check(settings.google_client_id, 503, "Google sign-in is disabled")
    from google.auth.exceptions import GoogleAuthError
    from google.auth.transport.requests import Request as GoogleRequest
    from google.oauth2.id_token import verify_oauth2_token

    try:
        claims = verify_oauth2_token(
            data.credential, GoogleRequest(), audience=settings.google_client_id
        )
    except (ValueError, GoogleAuthError):
        raise HTTPException(401, "Could not verify Google sign-in") from None
    email = (claims.get("email") or "").lower()
    check(
        claims.get("email_verified") is True
        and claims.get("sub")
        and (email.endswith("@gmail.com") or claims.get("hd")),
        403,
        "Use a verified Gmail or Google Workspace account",
    )
    check("@" in email and len(email) <= 254, 403, "Missing Google email")
    u = db.scalar(select(User).filter_by(email=email).with_for_update())
    if u is None:
        check(
            data.customer,
            403,
            "Staff accounts require an administrator. Use customer signup to shop.",
        )
        name = (claims.get("name") or "").strip() or email.split("@")[0]
        u = create(
            db,
            Signup(
                email=email, full_name=name[:120], password=secrets.token_urlsafe(48)
            ),
            customer=True,
        )
    check(
        u.is_active and u.email.lower() == email,
        403,
        "An active Stockroom account is required",
    )
    check_portal(db, u, data.customer)
    u.change(u.id, last_login_at=now())
    return issue(db, u, response)


def valid(db, s):
    check(s and not s.revoked_at and s.expires_at > now(), 401, "Session expired")
    u = db.get(User, s.user_id)
    check(u.is_active, 401, "Inactive account")
    return u


def current(request: Request, db=DB):
    import time

    parts = request.cookies.get("access", "").split(".")
    check(
        len(parts) == 3
        and parts[0].isdigit()
        and parts[1].isdigit()
        and parts[2].isascii()
        and hmac.compare_digest(signature(".".join(parts[:2])), parts[2])
        and int(parts[1]) > time.time(),
        401,
        "Sign in required",
    )
    u = valid(db, db.get(Login, int(parts[0])))
    u.permissions = roles(db, u.id)
    return u


Authenticated = Depends(current)


def staff(u=Authenticated):
    check(
        u.permissions and "CUSTOMER" not in u.permissions, 403, "Staff access required"
    )
    return u


def shopper(u=Authenticated):
    check(u.permissions == {"CUSTOMER"}, 403, "Customer account required")
    return u


Actor = Depends(staff)
Shopper = Depends(shopper)


def require(*names):
    def permission(u=Actor):
        check(u.permissions.intersection(names), 403, "Insufficient permission")
        return u

    return Depends(permission)


Admin = require("ADMIN")
Manager = require("ADMIN", "MANAGER")
Sales = require("SALES")


def refresh_session(db, request):
    return db.scalar(
        select(Login)
        .filter_by(refresh_token_hash=digest(request.cookies.get("refresh", "")))
        .with_for_update()
    )


@api.post("/auth/refresh")
def refresh(request: Request, response: Response, db=DB):
    s = refresh_session(db, request)
    return issue(db, valid(db, s), response, s)


@api.post("/auth/logout")
def logout(request: Request, response: Response, db=DB):
    s = refresh_session(db, request)
    if s:
        s.change(s.user_id, revoked_at=now())
    response.delete_cookie("access")
    response.delete_cookie("refresh", path="/api/v1/auth")
    return {"ok": True}


@api.get("/auth/me")
def me(db=DB, u=Authenticated):
    return profile(db, u)


@api.get("/roles")
def role_list(db=DB, u=Admin):
    return list(db.scalars(select(Role.name)))


@api.get("/users")
def users(db=DB, u=Admin):
    accounts = db.scalars(select(User)).all()
    names = {x.id: x.full_name for x in accounts}
    return [
        dict(
            profile(db, x),
            deactivated_at=x.deactivated_at,
            deactivated_by=names.get(x.deactivated_by),
            deactivation_reason=x.deactivation_reason,
        )
        for x in accounts
    ]


@api.post("/users", status_code=201)
def add_user(data: Signup, db=DB, u=Admin):
    return profile(db, create(db, data, u.id))


def target(db, uid, u):
    x = db.get(User, uid, with_for_update=True)
    check(x, 404, "User missing")
    check(x != u, 409, "Cannot change own privileges")
    return x


@api.put("/users/{uid}/roles")
def change_roles(uid: int, data: Roles, db=DB, u=Admin):
    x = target(db, uid, u)
    check(
        "CUSTOMER" not in roles(db, uid) and "CUSTOMER" not in data.roles,
        403,
        "Customer accounts cannot be mixed with staff roles",
    )
    assign(db, x, data.roles, u.id)
    x.change(u.id)
    return profile(db, x)


@api.patch("/users/{uid}")
def activate(uid: int, data: Active, db=DB, u=Admin):
    x = target(db, uid, u)
    check(x.is_active != data.is_active, 409, "Account status already changed")
    x.change(u.id, is_active=data.is_active)
    if not x.is_active:
        reason = (data.reason or "").strip()
        check(reason, 422, "Enter a deactivation reason")
        x.deactivated_at = now()
        x.deactivated_by = u.id
        x.deactivation_reason = reason
        for s in db.scalars(select(Login).filter_by(user_id=uid, revoked_at=None)):
            s.change(u.id, revoked_at=now())
    return profile(db, x)
