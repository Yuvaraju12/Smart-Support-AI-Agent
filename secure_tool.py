
from langchain_core.tools import tool

@tool
def request_refund(order_id: str, amount: float) -> str:
    """Validate a refund request. Demo only; no actual refund is issued."""

    # Validate order ID
    if not order_id.startswith("ORD") or len(order_id) < 6:
        return "Rejected: Invalid order ID."

    # Validate amount
    if amount <= 0:
        return "Rejected: Amount must be greater than zero."

    if amount > 10000:
        return "Rejected: Human review required for amounts above 10000."

    # Demo only: do not issue a real refund
    return f"Validation passed for {order_id}, amount {amount}."

if __name__ == "__main__":
    print(request_refund.invoke({
        "order_id": "ORD123",
        "amount": 500
    }))

    print(request_refund.invoke({
        "order_id": "INVALID",
        "amount": 500
    }))

    print(request_refund.invoke({
        "order_id": "ORD123",
        "amount": -100
    }))