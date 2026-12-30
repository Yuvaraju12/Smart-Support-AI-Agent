
import os
import sqlite3
import time
import json
import re
import math

from pathlib import Path
from uuid import uuid4
from dotenv import load_dotenv
from langchain.agents import create_agent
from langchain.tools import tool
from langchain_groq import ChatGroq
from langgraph.checkpoint.sqlite import SqliteSaver
from langgraph.types import interrupt, Command

from multi_tool_agent import calculator, get_order_status
from agent_logger import logger


# 1. Configuration
BASE_DIR = Path(__file__).resolve().parent

load_dotenv(BASE_DIR / ".env")

api_key = os.getenv("GROQ_API_KEY")

if not api_key:
    raise ValueError("GROQ_API_KEY is missing")


# 2. LLM configuration
llm = ChatGroq(
    model="openai/gpt-oss-120b",
    api_key=api_key,
    temperature=0,
    timeout=20,
    max_retries=2,
)


# 3. Human-in-the-Loop refund tool
@tool
def request_refund(order_id: str, amount: float) -> str:
    """Request human approval for a simulated refund."""

    order_id = order_id.strip().upper()

    if not re.fullmatch(r"ORD\d{3}", order_id):
        return "Invalid order ID."

    if order_id not in {"ORD101", "ORD102", "ORD103"}:
        return "Order not found."

    if not math.isfinite(amount) or not 0 < amount <= 10000:
        return "Invalid refund amount."

    decision = interrupt({
        "action": "refund",
        "order_id": order_id,
        "amount": amount,
    })

    if decision != "approve":
        logger.info("Refund request rejected")
        return "Refund rejected by human."

    logger.info("Simulated refund approved")

    return (
        f"Demo refund approved for {order_id}. "
        f"Amount: {amount}. No actual payment was made."
    )


# 4. Main application
def main():

    connection = sqlite3.connect(
        str(BASE_DIR / "agent_memory.db"),
        check_same_thread=False,
    )

    try:
        memory = SqliteSaver(connection)
        memory.setup()

        agent = create_agent(
            model=llm,
            tools=[
                calculator,
                get_order_status,
                request_refund,
            ],
            checkpointer=memory,
            system_prompt=(
                "You are a customer support AI agent. "
                "Use tools for calculations and order information. "
                "Refund requests require human approval. "
                "Never claim a real refund was issued. "
                "Do not invent tool results. "
                "Use previous conversation context when relevant."
            ),
        )

        config = {
            "configurable": {
                "thread_id": "final_agent_001"
            },
            "recursion_limit": 20,
        }

        logger.info("Agent started")

        print("\n================================")
        print("   SMART SUPPORT AI AGENT")
        print("================================")
        print("Memory: Enabled")
        print("Tools: Calculator, Orders, Refund")
        print("Human approval: Enabled")
        print("Type exit to stop")

        while True:

            question = input("\nAsk your agent: ").strip()

            if question.lower() == "exit":
                break

            if not question:
                continue

            request_id = str(uuid4())
            start = time.perf_counter()

            try:
                logger.info("Request started: %s", request_id)

                snapshot = agent.get_state(config)

                if snapshot.next:
                    print("A previous request is unfinished.")
                    print("Use a new thread ID or resolve the pending request.")
                    break

                previous = snapshot.values.get("messages", [])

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

                # Human approval
                while result.get("__interrupt__"):

                    decisions = {}

                    for item in result["__interrupt__"]:

                        print("\nHUMAN APPROVAL REQUIRED")
                        print(json.dumps(item.value, indent=2))

                        decision = input(
                            "Approve or reject: "
                        ).strip().lower()

                        if decision not in {"approve", "reject"}:
                            decision = "reject"

                        decisions[item.id] = decision

                    result = agent.invoke(
                        Command(resume=decisions),
                        config=config,
                    )

                # Execution trace
                messages = result["messages"][len(previous):]

                tools_used = []

                for message in messages:

                    for call in getattr(message, "tool_calls", []):

                        name = call["name"]
                        tools_used.append(name)

                        logger.info("Tool called: %s", name)

                        print("ACTION:", name)

                    if message.type == "tool":
                        print("OBSERVATION:", message.content)

                elapsed = round(
                    time.perf_counter() - start, 2
                )

                # Structured execution report
                output = {
                    "request_id": request_id,
                    "answer": result["messages"][-1].content,
                    "tools_used": tools_used,
                    "execution_status": "completed",
                    "execution_time_seconds": elapsed,
                }

                print("\nFINAL RESPONSE:")
                print(json.dumps(output, indent=2, ensure_ascii=False))

                logger.info(
                    "Request completed: %s | %.2f seconds",
                    request_id,
                    elapsed,
                )

            except Exception as exc:

                logger.error(
                    "Request failed: %s | %s",
                    request_id,
                    type(exc).__name__,
                )

                print(json.dumps({
                    "request_id": request_id,
                    "execution_status": "error",
                    "error_type": type(exc).__name__,
                }, indent=2))

    except (KeyboardInterrupt, EOFError):
        print("\nAgent stopped")

    finally:
        connection.close()
        logger.info("Agent stopped")


if __name__ == "__main__":
    main()
