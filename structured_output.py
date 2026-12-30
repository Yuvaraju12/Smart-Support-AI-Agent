
import os

from typing import Literal
from pathlib import Path
from dotenv import load_dotenv
from pydantic import BaseModel, Field
from langchain_groq import ChatGroq

# Load environment variables
load_dotenv(Path(__file__).resolve().parent / ".env")

api_key = os.getenv("GROQ_API_KEY")

if not api_key:
    raise ValueError("GROQ_API_KEY is missing")


# Define output schema
class AgentResponse(BaseModel):

    answer: str = Field(
        description="Answer to the user question"
    )

    category: Literal[
        "calculation",
        "order_status",
        "general"
    ]

    status: Literal["success", "error"]


# Initialize model
llm = ChatGroq(
    model="openai/gpt-oss-120b",
    api_key=api_key,
    temperature=0,
    timeout=20,
    max_retries=2,
)

# Enable structured output
structured_llm = llm.with_structured_output(
    AgentResponse
)


# Run application
if __name__ == "__main__":

    print("===== STRUCTURED OUTPUT DEMO =====")

    while True:

        question = input(
            "\nAsk your agent: "
        ).strip()

        if question.lower() == "exit":
            break

        if not question:
            continue

        try:
            result = structured_llm.invoke([
                (
                    "system",
                    "Answer the question using the required schema. "
                    "Do not invent order information. "
                    "If information is unavailable, return error."
                ),
                ("human", question)
            ])

            print("\nJSON OUTPUT:")
            print(result.model_dump_json(indent=4))

        except Exception as exc:
            print("Error:", type(exc).__name__, str(exc))
