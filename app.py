
import os
import ast
import operator
import math

from dotenv import load_dotenv
from langchain_groq import ChatGroq
from langchain.tools import tool
from langchain_core.messages import AIMessage, ToolMessage
from langgraph.prebuilt import create_react_agent
from langgraph.errors import GraphRecursionError

# Load environment variables
load_dotenv()

# 1. Validate API key
api_key = os.getenv("GROQ_API_KEY")

if not api_key:
    raise ValueError(
        "GROQ_API_KEY is missing. Check your .env file."
    )

# 2. Initialize the LLM

llm = ChatGroq(
    model="llama-3.3-70b-versatile",
    api_key=api_key,
    temperature=0,
    timeout=20,
    max_retries=2,
)

# 3. Create a safe calculator tool
@tool
def calculator(expression: str) -> str:
    """Calculate arithmetic expressions like 25 * 16 or (10 + 5) / 3."""

    if len(expression) > 200:
        return "Calculation error: expression is too long."

    allowed_operators = {
        ast.Add: operator.add,
        ast.Sub: operator.sub,
        ast.Mult: operator.mul,
        ast.Div: operator.truediv,
        ast.Pow: operator.pow,
        ast.USub: operator.neg,
        ast.UAdd: operator.pos,
    }

    def evaluate(node):
        # Numbers only
        if isinstance(node, ast.Constant) and type(node.value) in (int, float):
            return node.value

        # Binary operations
        if isinstance(node, ast.BinOp) and type(node.op) in allowed_operators:
            left = evaluate(node.left)
            right = evaluate(node.right)

            # Limit exponent size
            if isinstance(node.op, ast.Pow) and abs(right) > 10:
                raise ValueError("Exponent is too large.")

            result = allowed_operators[type(node.op)](left, right)

            # Reject non-finite or excessively large results
            if not math.isfinite(result) or abs(result) > 1e100:
                raise ValueError("Result is too large or invalid.")

            return result

        # Unary operations, such as -5
        if isinstance(node, ast.UnaryOp) and type(node.op) in allowed_operators:
            return allowed_operators[type(node.op)](
                evaluate(node.operand)
            )

        raise ValueError("Unsupported arithmetic expression.")

    try:
        tree = ast.parse(expression, mode="eval")
        return str(evaluate(tree.body))

    except (
        ValueError,
        SyntaxError,
        ZeroDivisionError,
        OverflowError,
        TypeError,
    ) as exc:
        return f"Calculation error: {exc}"


# 4. Create the ReAct agent
agent = create_react_agent(
    model=llm,
    tools=[calculator],
    prompt=(
        "You are a helpful assistant. "
        "Use the calculator tool for arithmetic calculations. "
        "Base your final answer on the tool result. "
        "Keep your final answer concise."
    ),
)

# 5. Run the agent and inspect its execution
if __name__ == "__main__":
    question = input("Ask your agent: ").strip()

    if not question:
        print("Please enter a question.")
        raise SystemExit(1)

    try:
        result = agent.invoke(
            {
                "messages": [
                    {"role": "user", "content": question}
                ]
            },
            config={
                "recursion_limit": 10
            },
        )

        print("\n===== AGENT EXECUTION TRACE =====")

        for message in result["messages"]:

            # Agent requests a tool
            if isinstance(message, AIMessage) and message.tool_calls:
                for call in message.tool_calls:
                    print("\nACTION")
                    print("Tool:", call["name"])
                    print("Arguments:", call["args"])

            # Tool returns an observation
            elif isinstance(message, ToolMessage):
                print("\nOBSERVATION")
                print("Tool:", message.name)
                print("Result:", message.content)

            # Agent responds with text
            elif isinstance(message, AIMessage) and message.content:
                print("\nASSISTANT")
                print(message.content)

        print("\n===== EXECUTION COMPLETED =====")

    except GraphRecursionError:
        print("\nAgent stopped: recursion limit reached.")

    except Exception as exc:
        print(f"\nAgent failed: {type(exc).__name__}: {exc}")