from fastapi import Depends, FastAPI, HTTPException
from httpx import RequestError
from postgrest.exceptions import APIError

from grad_digest.auth import get_current_user
from grad_digest.schemas import ProfileSubmission

app = FastAPI(title="Grad Digest API", version="0.1.0")


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/profile")
def get_profile(user: tuple = Depends(get_current_user)):
    user_id, client = user
    try:
        response = (
            client.table("profiles")
            .select("*, education(*), work_experience(*)")
            .eq("user_id", user_id)
            .execute()
        )
    except (APIError, RequestError):
        raise HTTPException(503, "Could not load your profile. Please try again.") from None
    if not response.data:
        raise HTTPException(404, "Profile not found")
    return response.data[0]


@app.put("/api/profile")
def update_profile(profile: ProfileSubmission, user: tuple = Depends(get_current_user)):
    _, client = user
    try:
        return client.rpc(
            "save_profile", {"payload": profile.model_dump(mode="json")}
        ).execute().data
    except (APIError, RequestError):
        raise HTTPException(503, "Could not save your profile. Please try again.") from None
