
import os
import ast
import operator
import math
import sqlite3

from pathlib import Path
from dotenv import load_dotenv
from langchain.agents import create_agent
from langchain.tools import tool
from langchain_groq import ChatGroq
from langgraph.checkpoint.sqlite import SqliteSaver


# 1. Project configuration
BASE_DIR = Path(__file__).resolve().parent

load_dotenv(BASE_DIR / ".env")

api_key = os.getenv("GROQ_API_KEY")

if not api_key:
    raise ValueError("GROQ_API_KEY is missing from .env")


# 2. Initialize LLM
llm = ChatGroq(
    model="openai/gpt-oss-120b",
    api_key=api_key,
    temperature=0,
    timeout=20,
    max_retries=2,
)


# 3. Safe calculator tool
@tool
def calculator(expression: str) -> str:
    """Calculate basic arithmetic expressions."""

    if len(expression) > 200:
        return "Error: Expression is too long."

    ops = {
        ast.Add: operator.add,
        ast.Sub: operator.sub,
        ast.Mult: operator.mul,
        ast.Div: operator.truediv,
    }

    def evaluate(node):

        if isinstance(node, ast.Constant) and type(node.value) in (int, float):
            result = node.value

        elif isinstance(node, ast.BinOp) and type(node.op) in ops:
            result = ops[type(node.op)](
                evaluate(node.left),
                evaluate(node.right),
            )

        elif isinstance(node, ast.UnaryOp) and isinstance(
            node.op, (ast.USub, ast.UAdd)
        ):
            value = evaluate(node.operand)

            result = (
                -value
                if isinstance(node.op, ast.USub)
                else value
            )

        else:
            raise ValueError("Unsupported expression")

        if not math.isfinite(result) or abs(result) > 1e100:
            raise ValueError("Invalid or excessively large result")

        return result

    try:
        tree = ast.parse(expression, mode="eval")
        return str(evaluate(tree.body))

    except (
        ValueError,
        SyntaxError,
        ZeroDivisionError,
        OverflowError,
        RecursionError,
    ) as exc:
        return f"Calculation error: {exc}"


# 4. Order status tool
@tool
def get_order_status(order_id: str) -> str:
    """Retrieve the status of a sample order."""

    sample_orders = {
        "ORD101": "Shipped",
        "ORD102": "Delivered",
        "ORD103": "Processing",
        "ORD104": "Delivered",
    }

    return sample_orders.get(
        order_id.strip().upper(),
        "Order not found",
    )


# 5. Main application
def main():

    # Persistent SQLite memory
    db_path = BASE_DIR / "agent_memory.db"

    connection = sqlite3.connect(
        str(db_path),
        check_same_thread=False,
    )

    try:
        memory = SqliteSaver(connection)
        memory.setup()

        # Create multi-tool agent
        agent = create_agent(
            model=llm,
            tools=[calculator, get_order_status],
            checkpointer=memory,
            system_prompt=(
                "You are a professional AI assistant. "
                "Use calculator for arithmetic. "
                "Use get_order_status for order information. "
                "Use previous conversation messages when relevant. "
                "Remember information shared by the user. "
                "Do not invent user information or tool results."
            ),
        )

        # Persistent conversation ID
        config = {
            "configurable": {
                "thread_id": "user_001"
            },
            "recursion_limit": 15,
        }

        print("\n===================================")
        print("     PROFESSIONAL MULTI-TOOL AGENT")
        print("===================================")
        print("SQLite persistent memory: ENABLED")
        print("Database:", db_path)
        print("Type exit to stop the agent")

        while True:

            question = input(
                "\nAsk your agent: "
            ).strip()

            if question.lower() == "exit":
                print("Agent stopped. Memory saved!")
                break

            if not question:
                continue

            try:

                # Read previous conversation
                previous_messages = agent.get_state(
                    config
                ).values.get("messages", [])

                print(
                    "Stored messages:",
                    len(previous_messages)
                )

                # Execute agent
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

                # Show only new execution messages
                new_messages = result["messages"][
                    len(previous_messages):
                ]

                for message in new_messages:

                    if getattr(message, "tool_calls", None):

                        for call in message.tool_calls:
                            print("\nACTION:", call["name"])
                            print("ARGUMENTS:", call["args"])

                    elif message.type == "tool":
                        print(
                            "OBSERVATION:",
                            message.content,
                        )

                print(
                    "\nFINAL:",
                    result["messages"][-1].content,
                )

            except Exception as exc:
                print(
                    f"\nAgent error: "
                    f"{type(exc).__name__}: {exc}"
                )

    except (KeyboardInterrupt, EOFError):
        print("\nAgent stopped.")

    finally:
        connection.close()
        print("Database connection closed.")


# 6. Start application
if __name__ == "__main__":
    main()
