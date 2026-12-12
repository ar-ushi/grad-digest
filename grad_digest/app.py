from uuid import UUID

from fastapi import Depends, FastAPI, HTTPException
from httpx import RequestError
from postgrest.exceptions import APIError

from grad_digest.auth import get_current_user
from grad_digest.schemas import ProfileSubmission, ProgramSubmission, ProgramUpdate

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

@app.get('/api/programs')
def get_programs(user: tuple = Depends(get_current_user)):
    user_id, client = user
    try:
        response = (
            client.table("programs").select('*').order("created_at", desc=True)
            .eq("user_id", user_id)
            .execute()
        )
    except (APIError, RequestError):
        raise HTTPException(503, "Could not load your programs. Please try again.") from None
    if not response.data:
        return []
    return response.data

@app.post("/api/programs", status_code=201)
def update_programs(programs: ProgramSubmission, user: tuple = Depends(get_current_user)):
    user_id, client = user
    payload = {**programs.model_dump(mode="json"), "user_id": user_id}
    try:
        response = client.table("programs").insert(payload).execute()
        return response.data[0]
    except (APIError, RequestError):
        raise HTTPException(503, "Could not save your programs. Please try again.") from None


@app.patch("/api/programs/{program_id}")
def update_program(program_id: UUID, program: ProgramUpdate, user: tuple = Depends(get_current_user)):
    user_id, client = user
    payload = program.model_dump(mode="json")
    try:
        response = (
            client.table("programs")
            .update(payload)
            .eq("id", str(program_id))
            .eq("user_id", user_id)
            .execute()
        )
        return response.data[0]
    except (APIError, RequestError):
        raise HTTPException(503, "Could not update your program. Please try again.") from None
