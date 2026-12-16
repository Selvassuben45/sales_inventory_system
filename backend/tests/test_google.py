from unittest.mock import Mock

import pytest
from fastapi import HTTPException, Response
from google.oauth2 import id_token

from app import auth


def test_google_login(monkeypatch):
    monkeypatch.setattr(auth.settings, "google_client_id", "test-client")
    claims = {"sub": "123", "email": "sales@example.org", "email_verified": True}
    verify = Mock(return_value=claims)
    monkeypatch.setattr(id_token, "verify_oauth2_token", verify)
    db = Mock()
    monkeypatch.setattr(
        auth, "roles", lambda db, uid: {"CUSTOMER"} if uid == 23 else {"SALES"}
    )
    data = auth.GoogleLogin(credential="test")
    with pytest.raises(HTTPException) as error:
        auth.google_login(data, Response(), db)
    assert error.value.status_code == 403
    claims["hd"] = "example.org"
    db.scalar.return_value = Mock(email=claims["email"], is_active=False)
    with pytest.raises(HTTPException) as error:
        auth.google_login(data, Response(), db)
    assert error.value.status_code == 403
    db.scalar.return_value = Mock(email=claims["email"], id=22)
    issue = Mock(return_value={"id": 22})
    monkeypatch.setattr(auth, "issue", issue)
    assert auth.google_login(data, Response(), db) == {"id": 22}
    assert verify.call_args.kwargs["audience"] == "test-client"
    verify.side_effect = ValueError()
    with pytest.raises(HTTPException) as error:
        auth.google_login(data, Response(), db)
    assert error.value.status_code == 401
    issue.assert_called_once()
    verify.side_effect = None
    db.scalar.return_value = None
    with pytest.raises(HTTPException):
        auth.google_login(data, Response(), db)
    data.customer = True
    create = Mock(return_value=Mock(email=claims["email"], id=23, is_active=True))
    monkeypatch.setattr(auth, "create", create)
    auth.google_login(data, Response(), db)
    assert create.call_args.args[1].email == claims["email"]
    assert create.call_args.args[1].full_name == "sales"
    assert create.call_args.kwargs["customer"]
    assert issue.call_args.args[1].id == 23
