import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from httpx import RequestError
from supabase import ClientOptions, create_client
from supabase_auth.errors import AuthError

bearer = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
):
    unauthorized = HTTPException(
        status_code=401,
        detail="Authentication required or token invalid/expired",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if credentials is None:
        raise unauthorized

    token = credentials.credentials
    load_dotenv(Path(__file__).resolve().parents[1] / ".env", override=False)
    supabase_url = os.getenv("SUPABASE_URL")
    supabase_key = os.getenv("SUPABASE_KEY")
    if not supabase_url or not supabase_key:
        raise HTTPException(503, "Supabase authentication is not configured")
    client = create_client(
        supabase_url, supabase_key,
        options=ClientOptions(auto_refresh_token=False, persist_session=False),
    )
    try:
        response = client.auth.get_user(token)
    except (AuthError, RequestError) as error:
        if getattr(error, "status", 503) in (400, 401, 403, 404):
            raise unauthorized from None
        raise HTTPException(
            status_code=503,
            detail="Authentication service unavailable. Please try again.",
        ) from None

    if response is None or response.user is None:
        raise unauthorized

    client.postgrest.auth(token)
    return response.user.id, client
