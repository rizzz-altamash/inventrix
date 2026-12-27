from fastapi import APIRouter, HTTPException, Request, Response

router = APIRouter(prefix="/v1")


@router.post("/access", status_code=204)
async def check_access(request: Request) -> Response:
    verifier = request.app.state.access_verifier
    if verifier is None:
        raise HTTPException(503)
    headers = request.headers.getlist("authorization")
    if len(headers) != 1 or not headers[0].startswith("Bearer "):
        raise HTTPException(401)
    if request.url.query:
        raise HTTPException(400)
    async for chunk in request.stream():
        if chunk:
            raise HTTPException(400)
    claims = verifier.verify(headers[0][7:])
    security = getattr(request.app.state, "security", None)
    if security is not None:
        from ..workspace import consume
        await consume(security, claims, stage="/v1/access")
    return Response(status_code=204)
