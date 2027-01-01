# Smart Support AI Agent

A Python command-line assistant for tracking sample orders, calculating amounts and reviewing simulated refunds. LangChain routes requests to tools, LangGraph saves the conversation in SQLite, and Groq serves `openai/gpt-oss-120b`.

**Demo only.** Orders are sample data. Approving a refund moves no money.

## How a request works

```mermaid
flowchart LR
    A[User] --> B[Agent]
    B --> C[Calculator or order lookup]
    C --> B
    B --> D[Validate refund]
    D -->|Valid| E{Human review}
    E -->|approve| F[Simulate refund]
    E -->|reject| G[Decline request]
    B --> H[Answer and execution report]
```

## Run on Windows

Use PowerShell with Git, Python 3.13 and a Groq API key with access to the configured model.

```powershell
git clone https://github.com/Yuvaraju12/Smart-Support-AI-Agent.git
cd Smart-Support-AI-Agent
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
if (!(Test-Path .env)) { Copy-Item .env.example .env }
notepad .env
```

Set `GROQ_API_KEY` in the local .env file, save it and close the editor. Keep keys, logs and conversation databases private.

```powershell
.\.venv\Scripts\python.exe main.py
```

## Try a conversation

Enter each prompt at **Ask your agent**.

| Prompt | Expected behavior |
| --- | --- |
| Calculate 245 * 18 | Calculator returns 4410 |
| Track order ORD101 | Sample order is shipped |
| Request a refund of 250 for ORD102 | Agent pauses for a decision |

Enter `approve` or `reject` when prompted. Other inputs default to rejection. The refund tool accepts known orders and finite amounts greater than zero and at most 10,000.

Type `exit` to quit. Running the CLI again reuses the same conversation in `agent_memory.db`. The fixed thread is intended for one local user. Avoid entering personal customer data.

## Check the tools

From the repository folder, with .env configured, run

```powershell
.\.venv\Scripts\python.exe evaluate_agent.py
```

This runs ten direct tool checks. To exercise model routing and the approval prompt, use the interactive examples above.

The CLI also reports the request ID, tools used and execution time. This guide covers the Python CLI only.
