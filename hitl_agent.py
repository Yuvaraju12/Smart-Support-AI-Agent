
from langchain_groq import ChatGroq
from langchain_core.tools import tool
from langchain.agents import create_agent
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.types import interrupt, Command
from dotenv import load_dotenv
import os

load_dotenv()

api_key = os.getenv("GROQ_API_KEY")
if not api_key:
    raise ValueError("GROQ_API_KEY is missing from .env")

llm = ChatGroq(
   model="openai/gpt-oss-120b",
    api_key=api_key,
    temperature=0,
)

@tool
def request_refund(order_id: str, amount: float) -> str:
    """Request a refund. Requires human approval first."""

    decision = interrupt({
        "message": "Approve this refund?",
        "order_id": order_id,
        "amount": amount,
    })

    if decision != "approve":
        return "Refund rejected by human."

    # Demo only: no actual refund is issued.
    return f"Refund approved for order {order_id}, amount {amount}."

agent = create_agent(
    model=llm,
    tools=[request_refund],
    checkpointer=InMemorySaver(),
)

config = {"configurable": {"thread_id": "refund-demo-1"}}


if __name__ == "__main__":
    config = {
        "configurable": {
            "thread_id": "refund-demo-1"
        }
    }

    question = (
        "Request a refund of 500 for order ORD123. "
        "You must call the request_refund tool."
    )

    result = agent.invoke(
        {"messages": [{"role": "user", "content": question}]},
        config=config,
    )

    interrupts = result.get("__interrupt__", ())

    if not interrupts:
        print("The agent did not pause.")
        print("Last message:", result["messages"][-1].content)
        raise SystemExit(1)

    print("\n===== AGENT PAUSED FOR APPROVAL =====")

    for item in interrupts:
        print(item.value)

    approval = input("\nType approve or reject: ").strip().lower()

    if approval not in {"approve", "reject"}:
        print("Invalid choice. Please enter approve or reject.")
        raise SystemExit(1)

    result = agent.invoke(
        Command(resume=approval),
        config=config,
    )

    print("\n===== FINAL RESULT =====")
    print(result["messages"][-1].content)