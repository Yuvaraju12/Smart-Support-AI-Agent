import os
import time
import sqlite3
from pathlib import Path
from uuid import uuid4
from urllib.parse import urlsplit
from threading import RLock, Lock
from copy import deepcopy
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Depends
from backend.auth import router, admin, current_user
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from langchain.agents import create_agent
from langchain.agents.middleware import HumanInTheLoopMiddleware
from langchain.tools import tool
from langchain_groq import ChatGroq
from langgraph.checkpoint.sqlite import SqliteSaver
from contextlib import asynccontextmanager
from langgraph.types import Command

from multi_tool_agent import calculator, get_order_status
from agent_logger import logger


# 1. Environment variables

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")

api_key = os.getenv("GROQ_API_KEY")

if not api_key:
    raise ValueError("GROQ_API_KEY is missing")


# 2. Initialize LLM

llm = ChatGroq(
    model="openai/gpt-oss-120b",
    api_key=api_key,
    temperature=0,
    timeout=20,
    max_retries=2,
)


# 3. Approval storage and thread locks

approvals = {}
REFUND_DB = BASE_DIR / "refund_history.db"


def initialize_refund_db():
    with sqlite3.connect(REFUND_DB, timeout=10) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS refunds (
                order_id TEXT PRIMARY KEY,
                reason TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        """)


initialize_refund_db()

lock = RLock()
thread_locks = {}


def get_thread_lock(thread_id):

    with lock:
        return thread_locks.setdefault(
            thread_id, Lock()
        )


# 4. Secure demo refund tool

@tool
def process_refund(order_id: str, reason: str) -> str:
    """Process a demo refund for a delivered order after human approval."""

    order_id = order_id.strip().upper()

    status = get_order_status.invoke(
        {"order_id": order_id}
    )

    if status != "Delivered":
        return "Refund denied: order is not delivered."

    reason = reason.strip()
    if not reason or len(reason) > 2000:
        return "Refund denied: provide a valid refund reason."

    # Atomic database insert prevents duplicate demo refunds.
    with sqlite3.connect(REFUND_DB, timeout=10) as conn:
        cursor = conn.execute(
            """
            INSERT INTO refunds (order_id, reason)
            VALUES (?, ?)
            ON CONFLICT(order_id) DO NOTHING
            """,
            (order_id, reason),
        )
        inserted = cursor.rowcount == 1

    if not inserted:
        return "Refund already processed for this order."

    logger.info(
        "Demo refund executed: %s",
        order_id
    )

    return f"Demo refund successfully processed for {order_id}."


# 5. Initialize AI agent

MEMORY_DB = BASE_DIR / "support_memory.db"
memory_connection = sqlite3.connect(
    str(MEMORY_DB), timeout=10, check_same_thread=False
)
memory = SqliteSaver(memory_connection)
memory.setup()

agent = create_agent(
    model=llm,

    tools=[
        calculator,
        get_order_status,
        process_refund,
    ],

    middleware=[
        HumanInTheLoopMiddleware(
            interrupt_on={
                "process_refund": {
                    "allowed_decisions": [
                        "approve",
                        "reject",
                    ]
                }
            },
            description_prefix="Human approval required",
        )
    ],

    checkpointer=memory,

    system_prompt=(
        "You are Smart Support AI, "
        "a professional customer support assistant. "
        "Use calculator for arithmetic. "
        "Use get_order_status for order tracking. "
        "For refunds, check the order status first. "
        "Only delivered orders are eligible. "
        "Ask for the refund reason if missing. "
        "Use process_refund for eligible refund requests. "
        "Never claim a refund succeeded unless the tool confirms a new refund. "
        "If the tool reports an existing refund, explain that no new refund was issued. "
        "All refunds are simulations, not real payments. "
        "Remember relevant conversation context. "
        "Do not invent tool results."
    ),
)


# 6. Initialize FastAPI

@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        yield
    finally:
        memory_connection.close()


app = FastAPI(
    lifespan=lifespan,
    title="Smart Support AI API",
    description="Agentic AI with Human Approval",
    version="2.0.0",
)


app.include_router(router)


@app.exception_handler(RequestValidationError)
async def validation_error(request, exc):
    # Avoid echoing invalid credentials in a response.
    return JSONResponse(status_code=422, content={"detail": "Check your email and password length (12-128 characters)." if request.url.path.startswith("/auth/") else "Check the request fields."})


# 7. CORS configuration

# Use the exact public dashboard origin, without a path, on a hosted backend.
frontend_origin = os.getenv("FRONTEND_ORIGIN", "").strip().rstrip("/")
if frontend_origin:
    origin = urlsplit(frontend_origin)
    if (origin.scheme != "https" or not origin.hostname or origin.path
            or origin.query or origin.fragment or "@" in origin.netloc
            or "*" in frontend_origin or any(c.isspace() for c in frontend_origin)):
        raise ValueError("FRONTEND_ORIGIN must be one exact HTTPS origin without a path")
    origins = [frontend_origin]
else:
    origins = ["http://localhost:5173", "http://127.0.0.1:5173"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


# 8. Request and response models

class ChatRequest(BaseModel):

    message: str = Field(
        min_length=1,
        max_length=4000
    )

    thread_id: str | None = Field(
        default=None,
        max_length=100,
    )


class ChatResponse(BaseModel):

    request_id: str
    thread_id: str
    answer: str
    tools_used: list[str]
    status: str
    execution_time: float
    approval_id: str | None = None


class ApprovalRequest(BaseModel):

    decision: Literal["approve", "reject"]


# 9. Agent configuration

def get_config(thread_id):

    return {
        "configurable": {
            "thread_id": thread_id
        },
        "recursion_limit": 20,
    }


# 10. Extract agent response

def build_response(
    result,
    thread_id,
    request_id,
    start,
    previous_count=0,
):

    tools_used = []

    messages = result.get("messages", [])

    for message in messages[previous_count:]:

        for call in getattr(message, "tool_calls", []):

            tools_used.append(call["name"])

    interrupts = result.get("__interrupt__", [])

    if interrupts:

        approval_id = str(uuid4())

        actions = []

        for item in interrupts:

            actions.extend(
                item.value.get("action_requests", [])
            )

        with lock:

            approvals[approval_id] = {
                "approval_id": approval_id,
                "thread_id": thread_id,
                "actions": actions,
                "status": "pending",
            }

        logger.info(
            "Approval required: %s",
            approval_id,
        )

        return ChatResponse(
            request_id=request_id,
            thread_id=thread_id,
            answer="Refund request is waiting for human approval.",
            tools_used=tools_used,
            status="pending_approval",
            execution_time=round(
                time.perf_counter() - start, 2
            ),
            approval_id=approval_id,
        )

    return ChatResponse(
        request_id=request_id,
        thread_id=thread_id,
        answer=str(messages[-1].content) if messages else "",
        tools_used=tools_used,
        status="success",
        execution_time=round(
            time.perf_counter() - start, 2
        ),
    )


# 11. Home endpoint

@app.get("/")
def home():

    return {
        "project": "Smart Support AI",
        "status": "running",
        "version": "2.0.0",
    }


# 12. Health endpoint

@app.get("/health")
def health():

    return {
        "status": "healthy",
        "backend": "FastAPI",
    }


# 13. Chat endpoint

@app.post("/chat", response_model=ChatResponse)
def chat(request: ChatRequest, user=Depends(current_user)):

    question = request.message.strip()

    if not question:

        raise HTTPException(
            status_code=400,
            detail="Message cannot be empty",
        )

    request_id = str(uuid4())

    from uuid import UUID
    try:
        suffix = str(UUID(request.thread_id.removeprefix(user["id"] + ":"))) if request.thread_id else str(uuid4())
    except ValueError:
        raise HTTPException(400, "Invalid conversation ID.") from None
    thread_id = user["id"] + ":" + suffix

    start = time.perf_counter()

    config = get_config(thread_id)

    with get_thread_lock(thread_id):

        with lock:

            for approval in approvals.values():

                if (
                    approval["thread_id"] == thread_id
                    and approval["status"] in (
                        "pending",
                        "processing",
                        "error"
                    )
                ):

                    raise HTTPException(
                        status_code=409,
                        detail="Resolve the existing approval first.",
                    )

        try:

            logger.info(
                "API request started: %s",
                request_id,
            )

            state = agent.get_state(config)
            if any(task.interrupts for task in state.tasks):
                raise HTTPException(
                    status_code=409,
                    detail="This conversation has an unresolved approval. Start a new chat if the approval record was lost after restart.",
                )
            previous = state.values.get("messages", [])

            result = agent.invoke(
                {
                    "messages": [
                        {
                            "role": "user",
                            "content": question,
                        }
                    ]
                },
                config=config,
            )

            return build_response(
                result,
                thread_id,
                request_id,
                start,
                len(previous),
            )

        except HTTPException:
            raise

        except Exception as exc:

            logger.error(
                "Agent error: %s",
                type(exc).__name__,
            )

            raise HTTPException(
                status_code=500,
                detail="Agent execution failed",
            ) from exc


# 14. Get all approvals

@app.get("/approvals")
def get_approvals(user=Depends(current_user)):

    with lock:

        return deepcopy(
            [a for a in approvals.values() if user["role"] == "admin" or a["thread_id"].startswith(user["id"] + ":")]
        )


# 15. Approve or reject

@app.post("/approvals/{approval_id}")
def resolve_approval(
    approval_id: str,
    request: ApprovalRequest,
    reviewer=Depends(admin),
):

    with lock:

        existing = approvals.get(approval_id)

        if existing is None:

            raise HTTPException(
                status_code=404,
                detail="Approval not found"
            )

        thread_id = existing["thread_id"]

    with get_thread_lock(thread_id):

        with lock:

            approval = approvals.get(approval_id)

            if not approval:

                raise HTTPException(
                    status_code=404,
                    detail="Approval not found",
                )

            if approval["status"] != "pending":

                raise HTTPException(
                    status_code=409,
                    detail="Approval is not pending",
                )

            if not approval["actions"]:

                raise HTTPException(
                    status_code=409,
                    detail="No actions to approve",
                )

            config = get_config(thread_id)

            start = time.perf_counter()

            decisions = []

            for action in approval["actions"]:

                decision = {
                    "type": request.decision
                }

                if request.decision == "reject":

                    decision["message"] = (
                        "Human reviewer rejected the refund."
                    )

                decisions.append(decision)

            approval["status"] = "processing"

        # Global lock is released before agent execution

        try:

            previous = agent.get_state(config).values.get(
                "messages", []
            )

            result = agent.invoke(
                Command(
                    resume={
                        "decisions": decisions
                    }
                ),
                config=config,
            )

            with lock:

                approval["status"] = (
                    "approved"
                    if request.decision == "approve"
                    else "rejected"
                )

            logger.info(
                "Approval %s: %s",
                approval_id,
                approval["status"],
            )

            return build_response(
                result,
                thread_id,
                str(uuid4()),
                start,
                len(previous),
            )

        except Exception as exc:

            with lock:

                approval["status"] = "error"

            logger.error(
                "Approval execution failed: %s",
                type(exc).__name__,
            )

            raise HTTPException(
                status_code=500,
                detail="Approval execution failed",
            ) from exc
        
